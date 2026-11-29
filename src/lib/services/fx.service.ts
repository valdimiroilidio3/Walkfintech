import { getDb, runInTransaction } from "../db";
import {
  calculateFxQuote,
  isQuoteExpired,
} from "../fx-engine";
import { formatScaledRate } from "../money";
import { generateId } from "../security/crypto";
import { generateReference } from "../utils";
import { logAuditEvent } from "./auth.service";
import {
  getUserAccountByCurrency,
  postBalancedLedgerEntries,
} from "./ledger.service";
import { isNotificationChannelEnabled } from "./user.service";
import type {
  CurrencyCode,
  ExchangeQuoteRecord,
  ExchangeRateRecord,
} from "../types";

export function listExchangeRates(): ExchangeRateRecord[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM exchange_rates ORDER BY base_currency, quote_currency")
    .all();

  return rows.map((r) => ({
    baseCurrency: String(r.base_currency) as CurrencyCode,
    quoteCurrency: String(r.quote_currency) as CurrencyCode,
    marketRateScaled: Number(r.market_rate_scaled),
    walkSpreadBps: Number(r.walk_spread_bps),
    feeBps: Number(r.fee_bps),
    minFeeMinor: Number(r.min_fee_minor),
    providerName: String(r.provider_name),
    isSynthetic: Boolean(r.is_synthetic),
    updatedAt: String(r.updated_at),
  }));
}

export function getExchangeRate(
  baseCurrency: CurrencyCode,
  quoteCurrency: CurrencyCode
): ExchangeRateRecord | null {
  const db = getDb();
  const row = db
    .prepare(
      "SELECT * FROM exchange_rates WHERE base_currency = ? AND quote_currency = ?"
    )
    .get(baseCurrency, quoteCurrency);

  if (!row) return null;
  return {
    baseCurrency: String(row.base_currency) as CurrencyCode,
    quoteCurrency: String(row.quote_currency) as CurrencyCode,
    marketRateScaled: Number(row.market_rate_scaled),
    walkSpreadBps: Number(row.walk_spread_bps),
    feeBps: Number(row.fee_bps),
    minFeeMinor: Number(row.min_fee_minor),
    providerName: String(row.provider_name),
    isSynthetic: Boolean(row.is_synthetic),
    updatedAt: String(row.updated_at),
  };
}

export function createPersistedFxQuote(params: {
  userId: string;
  fromCurrency: CurrencyCode;
  toCurrency: CurrencyCode;
  sourceAmountMinor: number;
  simulateUnavailable?: boolean;
  now?: Date;
}): ExchangeQuoteRecord {
  if (params.simulateUnavailable) {
    throw new Error(
      "Fornecedor de taxas temporariamente indisponível (simulação de resiliência ativa). Tenta novamente dentro de instantes."
    );
  }

  const rateRecord = getExchangeRate(params.fromCurrency, params.toCurrency);
  if (!rateRecord) {
    throw new Error("Par de moedas indisponível para conversão.");
  }

  const calc = calculateFxQuote({
    fromCurrency: params.fromCurrency,
    toCurrency: params.toCurrency,
    sourceAmountMinor: params.sourceAmountMinor,
    rateRecord,
    now: params.now,
  });

  const quoteId = generateId("fxq");
  const db = getDb();
  db.prepare(`
    INSERT INTO exchange_quotes (
      id, user_id, from_currency, to_currency, source_amount_minor,
      market_rate_scaled, offered_rate_scaled, fee_minor, net_source_amount_minor,
      estimated_receive_minor, provider_name, is_synthetic, status, created_at, expires_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)
  `).run(
    quoteId,
    params.userId,
    calc.fromCurrency,
    calc.toCurrency,
    calc.sourceAmountMinor,
    calc.marketRateScaled,
    calc.offeredRateScaled,
    calc.feeMinor,
    calc.netSourceAmountMinor,
    calc.estimatedReceiveMinor,
    calc.providerName,
    calc.isSynthetic ? 1 : 0,
    calc.calculatedAt,
    calc.expiresAt
  );

  return {
    id: quoteId,
    userId: params.userId,
    fromCurrency: calc.fromCurrency,
    toCurrency: calc.toCurrency,
    sourceAmountMinor: calc.sourceAmountMinor,
    marketRateScaled: calc.marketRateScaled,
    offeredRateScaled: calc.offeredRateScaled,
    feeMinor: calc.feeMinor,
    netSourceAmountMinor: calc.netSourceAmountMinor,
    estimatedReceiveMinor: calc.estimatedReceiveMinor,
    providerName: calc.providerName,
    isSynthetic: calc.isSynthetic,
    status: "active",
    createdAt: calc.calculatedAt,
    expiresAt: calc.expiresAt,
  };
}

export interface FxExecutionResult {
  quoteId: string;
  reference: string;
  fromCurrency: CurrencyCode;
  toCurrency: CurrencyCode;
  debitedMinor: number;
  feeMinor: number;
  creditedMinor: number;
  offeredRateDisplay: string;
  debitTransactionId: string;
  creditTransactionId: string;
  isSimulated: boolean;
  replayedFromIdempotency: boolean;
  executedAt: string;
}

/**
 * Atomically executes a persisted FX quote using double-entry ledger entries
 * and enforces idempotency + quote expiry + sufficient available balance.
 */
export function executeFxQuote(params: {
  userId: string;
  quoteId: string;
  idempotencyKey?: string | null;
  now?: Date;
}): FxExecutionResult {
  const db = getDb();

  // Check idempotency cache first
  if (params.idempotencyKey) {
    const cached = db
      .prepare(
        "SELECT response_json FROM idempotency_keys WHERE user_id = ? AND scope = 'fx_execute' AND idempotency_key = ?"
      )
      .get(params.userId, params.idempotencyKey);

    if (cached) {
      const parsed = JSON.parse(String(cached.response_json)) as FxExecutionResult;
      return { ...parsed, replayedFromIdempotency: true };
    }
  }

  const now = params.now ?? new Date();
  const nowIso = now.toISOString();

  const quoteRow = db
    .prepare("SELECT * FROM exchange_quotes WHERE id = ? AND user_id = ?")
    .get(params.quoteId, params.userId);

  if (!quoteRow) {
    throw new Error("Cotação não encontrada ou não pertence a esta conta.");
  }

  if (String(quoteRow.status) === "executed") {
    throw new Error("Esta cotação já foi executada.");
  }

  if (String(quoteRow.status) === "expired" || isQuoteExpired(String(quoteRow.expires_at), now)) {
    db.prepare("UPDATE exchange_quotes SET status = 'expired' WHERE id = ?").run(
      params.quoteId
    );
    throw new Error("A cotação expirou. Atualiza a taxa antes de confirmar a conversão.");
  }

  const fromCurrency = String(quoteRow.from_currency) as CurrencyCode;
  const toCurrency = String(quoteRow.to_currency) as CurrencyCode;
  const sourceAmountMinor = Number(quoteRow.source_amount_minor);
  const feeMinor = Number(quoteRow.fee_minor);
  const netSourceMinor = Number(quoteRow.net_source_amount_minor);
  const receiveMinor = Number(quoteRow.estimated_receive_minor);
  const offeredRateScaled = Number(quoteRow.offered_rate_scaled);

  const fromAccount = getUserAccountByCurrency(params.userId, fromCurrency);
  const toAccount = getUserAccountByCurrency(params.userId, toCurrency);

  if (!fromAccount || !toAccount) {
    throw new Error("Contas de origem ou destino indisponíveis.");
  }
  if (fromAccount.status !== "active" || toAccount.status !== "active") {
    throw new Error("Uma das contas selecionadas está bloqueada.");
  }
  if (fromAccount.availableMinor < sourceAmountMinor) {
    throw new Error("Saldo disponível insuficiente na conta de origem.");
  }

  const reference = generateReference("WLK-FX");
  const offeredRateDisplay = `1 ${fromCurrency} = ${formatScaledRate(offeredRateScaled, 4)} ${toCurrency}`;
  const debitTxId = generateId("tx");
  const creditTxId = generateId("tx");

  const result = runInTransaction((tx) => {
    // Re-check quote status atomically inside transaction
    const q = tx
      .prepare("SELECT status FROM exchange_quotes WHERE id = ? AND user_id = ?")
      .get(params.quoteId, params.userId);
    if (!q || String(q.status) !== "active") {
      throw new Error("Cotação já utilizada ou expirada.");
    }

    tx.prepare("UPDATE exchange_quotes SET status = 'executed' WHERE id = ?").run(
      params.quoteId
    );

    const metadata = JSON.stringify({
      quoteId: params.quoteId,
      marketRateScaled: Number(quoteRow.market_rate_scaled),
      offeredRateScaled,
      providerName: String(quoteRow.provider_name),
      synthetic: true,
    });

    // 1) Debit transaction on source account
    tx.prepare(`
      INSERT INTO transactions (
        id, reference, user_id, account_id, currency, direction, type, status,
        amount_minor, fee_minor, category, title, counterparty_name, description,
        card_id, fx_quote_id, fx_rate_applied, is_simulated, metadata_json,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 'debit', 'fx_conversion', 'completed', ?, ?, 'Câmbio', ?, ?, ?, NULL, ?, ?, 1, ?, ?, ?)
    `).run(
      debitTxId,
      `${reference}-D`,
      params.userId,
      fromAccount.id,
      fromCurrency,
      sourceAmountMinor,
      feeMinor,
      `Câmbio ${fromCurrency} → ${toCurrency}`,
      `WALK FX (${toCurrency})`,
      `Conversão confirmada · Taxa ${offeredRateDisplay}`,
      params.quoteId,
      offeredRateDisplay,
      metadata,
      nowIso,
      nowIso
    );

    // Balanced entries in sourceCurrency:
    // User account: -sourceAmountMinor
    // FX Clearing:  +netSourceMinor
    // Fee Revenue:  +feeMinor
    const sourceEntries: Array<{
      accountId: string | null;
      systemAccountCode: string | null;
      currency: CurrencyCode;
      amountMinor: number;
    }> = [
      {
        accountId: fromAccount.id,
        systemAccountCode: null,
        currency: fromCurrency,
        amountMinor: -sourceAmountMinor,
      },
      {
        accountId: null,
        systemAccountCode: "SYS_FX_CLEARING",
        currency: fromCurrency,
        amountMinor: netSourceMinor,
      },
    ];
    if (feeMinor > 0) {
      sourceEntries.push({
        accountId: null,
        systemAccountCode: "SYS_FEE_REVENUE",
        currency: fromCurrency,
        amountMinor: feeMinor,
      });
    }
    postBalancedLedgerEntries(tx, debitTxId, sourceEntries, nowIso);

    // 2) Credit transaction on destination account
    tx.prepare(`
      INSERT INTO transactions (
        id, reference, user_id, account_id, currency, direction, type, status,
        amount_minor, fee_minor, category, title, counterparty_name, description,
        card_id, fx_quote_id, fx_rate_applied, is_simulated, metadata_json,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 'credit', 'fx_conversion', 'completed', ?, 0, 'Câmbio', ?, ?, ?, NULL, ?, ?, 1, ?, ?, ?)
    `).run(
      creditTxId,
      `${reference}-C`,
      params.userId,
      toAccount.id,
      toCurrency,
      receiveMinor,
      `Conversão recebida (${fromCurrency} → ${toCurrency})`,
      `WALK FX (${fromCurrency})`,
      `Taxa aplicada: ${offeredRateDisplay}`,
      params.quoteId,
      offeredRateDisplay,
      metadata,
      nowIso,
      nowIso
    );

    postBalancedLedgerEntries(
      tx,
      creditTxId,
      [
        {
          accountId: toAccount.id,
          systemAccountCode: null,
          currency: toCurrency,
          amountMinor: receiveMinor,
        },
        {
          accountId: null,
          systemAccountCode: "SYS_FX_CLEARING",
          currency: toCurrency,
          amountMinor: -receiveMinor,
        },
      ],
      nowIso
    );

    if (isNotificationChannelEnabled(tx, params.userId, "transactions")) {
      tx.prepare(`
        INSERT INTO notifications (id, user_id, category, title, body, read_at, action_href, created_at)
        VALUES (?, ?, 'transaction', ?, ?, NULL, '/app/movimentos', ?)
      `).run(
        generateId("ntf"),
        params.userId,
        `Câmbio ${fromCurrency} → ${toCurrency} concluído (Demo)`,
        `Taxa aplicada: ${offeredRateDisplay}. Operação registada com referência ${reference}.`,
        nowIso
      );
    }

    const outcome: FxExecutionResult = {
      quoteId: params.quoteId,
      reference,
      fromCurrency,
      toCurrency,
      debitedMinor: sourceAmountMinor,
      feeMinor,
      creditedMinor: receiveMinor,
      offeredRateDisplay,
      debitTransactionId: debitTxId,
      creditTransactionId: creditTxId,
      isSimulated: true,
      replayedFromIdempotency: false,
      executedAt: nowIso,
    };

    if (params.idempotencyKey) {
      tx.prepare(`
        INSERT INTO idempotency_keys (id, user_id, scope, idempotency_key, status_code, response_json, created_at)
        VALUES (?, ?, 'fx_execute', ?, 200, ?, ?)
      `).run(
        generateId("idp"),
        params.userId,
        params.idempotencyKey,
        JSON.stringify(outcome),
        nowIso
      );
    }

    return outcome;
  });

  logAuditEvent({
    userId: params.userId,
    action: "fx.execute",
    entityType: "exchange_quote",
    entityId: params.quoteId,
    status: "success",
    details: `Conversão simulada ${fromCurrency}→${toCurrency}, ref ${reference}.`,
  });

  return result;
}
