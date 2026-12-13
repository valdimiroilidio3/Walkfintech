import crypto from "node:crypto";
import { queryPostgres, withPostgresTransaction } from "@/lib/db/postgres";
import type { CurrencyCode } from "@/lib/services/ledger-pg.service";

export interface PgTransferResult {
  id: string;
  reference: string;
  status: string;
  amountMinor: number;
  currency: CurrencyCode;
  recipientName: string;
  createdAt: string;
  uncertainTimeout?: boolean;
}

export async function lookupTransferByIdempotencyKeyPg(
  userId: string,
  idempotencyKey: string,
): Promise<PgTransferResult | null> {
  const res = await queryPostgres<{
    id: string;
    reference: string;
    status: string;
    amount_minor: string | number;
    currency: CurrencyCode;
    counterparty_name: string | null;
    created_at: string;
  }>(
    `SELECT id, reference, status, amount_minor, currency, counterparty_name, created_at
     FROM transactions
     WHERE user_id = $1 AND idempotency_key = $2 AND type = 'transfer'
     LIMIT 1`,
    [userId, idempotencyKey],
  );
  const r = res.rows[0];
  if (!r) return null;
  return {
    id: r.id,
    reference: r.reference,
    status: r.status,
    amountMinor: Math.abs(Number(r.amount_minor)),
    currency: r.currency,
    recipientName: r.counterparty_name || "Destinatário",
    createdAt: new Date(r.created_at).toISOString(),
  };
}

export async function createTransferPg(params: {
  userId: string;
  kind: "beneficiary" | "own_account";
  fromAccountId: string;
  beneficiaryId?: string;
  toAccountId?: string;
  amountMinor: number;
  description: string;
  demoScenario?: "success" | "pending" | "fail" | "timeout_reconcile";
  idempotencyKey?: string | null;
}): Promise<PgTransferResult> {
  if (!Number.isSafeInteger(params.amountMinor) || params.amountMinor <= 0) {
    throw new Error("Montante inválido.");
  }

  return withPostgresTransaction(async (client) => {
    if (params.idempotencyKey) {
      const existing = await client.query<{
        id: string;
        reference: string;
        status: string;
        amount_minor: string | number;
        currency: CurrencyCode;
        counterparty_name: string | null;
        created_at: string;
      }>(
        `SELECT id, reference, status, amount_minor, currency, counterparty_name, created_at
         FROM transactions
         WHERE user_id = $1 AND idempotency_key = $2 AND type = 'transfer'
         LIMIT 1`,
        [params.userId, params.idempotencyKey],
      );
      if (existing.rows[0]) {
        const r = existing.rows[0];
        return {
          id: r.id,
          reference: r.reference,
          status: r.status,
          amountMinor: Math.abs(Number(r.amount_minor)),
          currency: r.currency,
          recipientName: r.counterparty_name || "Destinatário",
          createdAt: new Date(r.created_at).toISOString(),
        };
      }
    }

    const accRes = await client.query<{ id: string; currency: CurrencyCode }>(
      "SELECT id, currency FROM accounts WHERE id = $1 AND user_id = $2 LIMIT 1",
      [params.fromAccountId, params.userId],
    );
    const account = accRes.rows[0];
    if (!account) {
      throw new Error("Conta de origem não encontrada.");
    }

    const balRes = await client.query<{ balance_minor: string | number }>(
      "SELECT COALESCE(SUM(amount_minor), 0) AS balance_minor FROM ledger_entries WHERE account_id = $1",
      [account.id],
    );
    const balanceMinor = Number(balRes.rows[0]?.balance_minor ?? 0);
    if (balanceMinor < params.amountMinor) {
      throw new Error(`Saldo insuficiente em ${account.currency}.`);
    }

    const recipientName =
      params.kind === "own_account" ? "Conta própria" : "Beneficiário";
    const txId = `tx_${crypto.randomUUID()}`;
    const reference = `TRF-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
    const now = new Date().toISOString();
    const description = params.description?.trim() || `Transferência para ${recipientName}`;

    await client.query(
      `INSERT INTO transactions (id, user_id, account_id, reference, type, direction, category, status, amount_minor, currency, title, description, counterparty_name, idempotency_key, created_at, updated_at)
       VALUES ($1, $2, $3, $4, 'transfer', 'debit', 'transfer', 'completed', $5, $6, $7, $8, $9, $10, $11, $12)`,
      [
        txId,
        params.userId,
        account.id,
        reference,
        -params.amountMinor,
        account.currency,
        `Transferência · ${recipientName}`,
        description,
        recipientName,
        params.idempotencyKey ?? null,
        now,
        now,
      ],
    );

    await client.query(
      `INSERT INTO ledger_entries (id, transaction_id, account_id, system_account_code, currency, amount_minor, created_at)
       VALUES ($1, $2, $3, NULL, $4, $5, $6), ($7, $2, NULL, 'EXTERNAL_CLEARING', $4, $8, $6)`,
      [
        `ldg_${crypto.randomUUID()}`,
        txId,
        account.id,
        account.currency,
        -params.amountMinor,
        now,
        `ldg_${crypto.randomUUID()}`,
        params.amountMinor,
      ],
    );

    return {
      id: txId,
      reference,
      status: "completed",
      amountMinor: params.amountMinor,
      currency: account.currency,
      recipientName,
      createdAt: now,
    };
  });
}
