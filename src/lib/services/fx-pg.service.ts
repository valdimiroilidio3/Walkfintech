import crypto from "node:crypto";
import { queryPostgres, withPostgresTransaction } from "@/lib/db/postgres";
import { getExchangeRate } from "@/lib/services/fx.service";
import type { CurrencyCode } from "@/lib/types";

let schemaReady = false;

async function ensureFxSchemaPg(): Promise<void> {
  if (schemaReady) return;
  await queryPostgres(`
    CREATE TABLE IF NOT EXISTS fx_quotes (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      from_currency TEXT NOT NULL,
      to_currency TEXT NOT NULL,
      source_amount_minor BIGINT NOT NULL,
      target_amount_minor BIGINT NOT NULL,
      rate DOUBLE PRECISION NOT NULL,
      fee_minor BIGINT NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active',
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      executed_at TIMESTAMPTZ
    );
  `);
  schemaReady = true;
}

export async function createPersistedFxQuotePg(params: {
  userId: string;
  fromCurrency: CurrencyCode;
  toCurrency: CurrencyCode;
  sourceAmountMinor: number;
}) {
  await ensureFxSchemaPg();
  if (params.fromCurrency === params.toCurrency) {
    throw new Error("Selecione moedas diferentes para conversão.");
  }
  const sourceAmountMinor = Math.round(Number(params.sourceAmountMinor));
  if (!Number.isFinite(sourceAmountMinor) || sourceAmountMinor <= 0) {
    throw new Error("Montante de origem inválido.");
  }

  const rateRecord = getExchangeRate(params.fromCurrency, params.toCurrency);
  if (!rateRecord) {
    throw new Error("Taxa de câmbio indisponível para este par.");
  }
  const rate = rateRecord.marketRateScaled / 1_000_000;
  const feeMinor = Math.max(0, Math.round(sourceAmountMinor * 0.004));
  const netSourceMinor = Math.max(1, sourceAmountMinor - feeMinor);
  const targetAmountMinor = Math.max(1, Math.round(netSourceMinor * rate));

  const id = `fxq_${crypto.randomUUID()}`;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 5 * 60_000).toISOString();
  const createdAt = now.toISOString();

  await queryPostgres(
    `INSERT INTO fx_quotes
       (id, user_id, from_currency, to_currency, source_amount_minor, target_amount_minor, rate, fee_minor, status, expires_at, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'active', $9, $10)`,
    [
      id,
      params.userId,
      params.fromCurrency,
      params.toCurrency,
      sourceAmountMinor,
      targetAmountMinor,
      rate,
      feeMinor,
      expiresAt,
      createdAt,
    ],
  );

  return {
    id,
    userId: params.userId,
    fromCurrency: params.fromCurrency,
    toCurrency: params.toCurrency,
    sourceAmountMinor,
    targetAmountMinor,
    rate,
    feeMinor,
    status: "active",
    expiresAt,
    createdAt,
  };
}

export async function executeFxQuotePg(params: {
  userId: string;
  quoteId: string;
  idempotencyKey?: string | null;
}) {
  await ensureFxSchemaPg();
  const reference = `FX-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
  const txOutId = `tx_fx_out_${crypto.randomUUID()}`;
  const txInId = `tx_fx_in_${crypto.randomUUID()}`;

  return withPostgresTransaction(async (client) => {
    const qRes = await client.query<{
      id: string;
      user_id: string;
      from_currency: string;
      to_currency: string;
      source_amount_minor: string | number;
      target_amount_minor: string | number;
      rate: number;
      fee_minor: string | number;
      status: string;
      expires_at: string;
    }>(
      `SELECT id, user_id, from_currency, to_currency, source_amount_minor, target_amount_minor,
              rate, fee_minor, status, expires_at
       FROM fx_quotes
       WHERE id = $1 AND user_id = $2
       FOR UPDATE`,
      [params.quoteId, params.userId],
    );

    const quote = qRes.rows[0];
    if (!quote) {
      throw new Error("Cotação não encontrada.");
    }
    if (quote.status !== "active") {
      throw new Error("Esta cotação já foi utilizada ou expirou.");
    }
    if (new Date(quote.expires_at).getTime() <= Date.now()) {
      await client.query(`UPDATE fx_quotes SET status = 'expired' WHERE id = $1`, [
        quote.id,
      ]);
      throw new Error("A cotação expirou. Gere uma nova cotação.");
    }

    const sourceAmountMinor = Number(quote.source_amount_minor);
    const targetAmountMinor = Number(quote.target_amount_minor);

    const fromAcc = await client.query<{ id: string }>(
      `SELECT id FROM accounts WHERE user_id = $1 AND currency = $2 LIMIT 1`,
      [params.userId, quote.from_currency],
    );
    const toAcc = await client.query<{ id: string }>(
      `SELECT id FROM accounts WHERE user_id = $1 AND currency = $2 LIMIT 1`,
      [params.userId, quote.to_currency],
    );

    const fromAccountId = fromAcc.rows[0]?.id;
    const toAccountId = toAcc.rows[0]?.id;
    if (!fromAccountId || !toAccountId) {
      throw new Error("Conta de origem ou destino não encontrada.");
    }

    const balRes = await client.query<{ balance: string }>(
      `SELECT COALESCE(SUM(amount_minor), 0) AS balance FROM ledger_entries WHERE account_id = $1`,
      [fromAccountId],
    );
    const currentBalance = Number(balRes.rows[0]?.balance ?? 0);
    if (currentBalance < sourceAmountMinor) {
      throw new Error("Saldo insuficiente na conta de origem.");
    }

    const desc = `Câmbio ${quote.from_currency} → ${quote.to_currency}`;

    await client.query(
      `INSERT INTO transactions
         (id, user_id, account_id, type, status, amount_minor, currency, category, description, reference, created_at)
       VALUES
         ($1, $2, $3, 'fx_out', 'completed', $4, $5, 'Câmbio', $6, $7, NOW()),
         ($8, $2, $9, 'fx_in', 'completed', $10, $11, 'Câmbio', $6, $7, NOW())`,
      [
        txOutId,
        params.userId,
        fromAccountId,
        -sourceAmountMinor,
        quote.from_currency,
        desc,
        reference,
        txInId,
        toAccountId,
        targetAmountMinor,
        quote.to_currency,
      ],
    );

    await client.query(
      `INSERT INTO ledger_entries (id, transaction_id, account_id, amount_minor, currency, created_at)
       VALUES
         ($1, $2, $3, $4, $5, NOW()),
         ($6, $7, $8, $9, $10, NOW())`,
      [
        `le_${crypto.randomUUID()}`,
        txOutId,
        fromAccountId,
        -sourceAmountMinor,
        quote.from_currency,
        `le_${crypto.randomUUID()}`,
        txInId,
        toAccountId,
        targetAmountMinor,
        quote.to_currency,
      ],
    );

    await client.query(
      `UPDATE fx_quotes SET status = 'executed', executed_at = NOW() WHERE id = $1`,
      [quote.id],
    );

    return {
      quoteId: quote.id,
      reference,
      fromCurrency: quote.from_currency as CurrencyCode,
      toCurrency: quote.to_currency as CurrencyCode,
      sourceAmountMinor,
      targetAmountMinor,
      rate: quote.rate,
      feeMinor: Number(quote.fee_minor),
      status: "completed" as const,
    };
  });
}
