import { getDb, runInTransaction } from "../db";
import { convertForValuation } from "../fx-engine";
import { calculateBpsFeeMinor } from "../money";
import { generateId } from "../security/crypto";
import { generateReference } from "../utils";
import { getUserProfileById, logAuditEvent } from "./auth.service";
import { listExchangeRates } from "./fx.service";
import {
  getUserAccountById,
  postBalancedLedgerEntries,
} from "./ledger.service";
import { isNotificationChannelEnabled } from "./user.service";
import type {
  CurrencyCode,
  ScheduledPaymentRecord,
  TransactionCategory,
  TransactionStatus,
} from "../types";
import { postgresStoreIsActive } from "../db/postgres-store";
import {
  pgCreateTransfer,
  pgLookupTransferByIdempotencyKey,
  pgResolvePendingTransfer,
} from "../db/transfer.repository";

export interface TransferResult {
  transactionId: string;
  reference: string;
  status: TransactionStatus;
  uncertainTimeout?: boolean;
  message: string;
  amountMinor: number;
  feeMinor: number;
  currency: CurrencyCode;
  counterpartyName: string;
  isSimulated: boolean;
  replayedFromIdempotency: boolean;
  createdAt: string;
}

function getTodayDebitTotalDisplayEurMinor(userId: string): number {
  const db = getDb();
  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);
  const rows = db
    .prepare(`
      SELECT currency, SUM(amount_minor) AS total_minor
      FROM transactions
      WHERE user_id = ?
        AND direction = 'debit'
        AND type IN ('transfer_out', 'service_payment')
        AND status IN ('completed', 'pending')
        AND created_at >= ?
      GROUP BY currency
    `)
    .all(userId, startOfDay.toISOString());

  const rates = listExchangeRates();
  let sumEurMinor = 0;
  for (const r of rows) {
    sumEurMinor += convertForValuation(
      Number(r.total_minor),
      String(r.currency) as CurrencyCode,
      "EUR",
      rates
    );
  }
  return sumEurMinor;
}

export function previewTransferFeeMinor(params: {
  kind: "beneficiary" | "own_account";
  currency: CurrencyCode;
  amountMinor: number;
  beneficiaryCountry?: string;
}): { feeMinor: number; explanation: string } {
  if (params.kind === "own_account") {
    return {
      feeMinor: 0,
      explanation: "Transferências entre contas próprias na mesma moeda são gratuitas.",
    };
  }
  // Standard SEPA/local EUR/MZN/GBP/USD demo fee rule:
  // 0,00 for same-currency domestic/SEPA in EUR; small transparent international rail fee otherwise
  if (params.currency === "EUR" && (!params.beneficiaryCountry || params.beneficiaryCountry === "Portugal")) {
    return {
      feeMinor: 0,
      explanation: "Transferência SEPA padrão sem comissão (modo demo).",
    };
  }
  const feeMinor = calculateBpsFeeMinor(params.amountMinor, 15, 50, "HALF_UP");
  return {
    feeMinor,
    explanation: "Comissão transparente de 0,15% (mín. 0,50) para rede internacional simulada.",
  };
}

export function createTransfer(params: {
  userId: string;
  kind: "beneficiary" | "own_account";
  fromAccountId: string;
  toAccountId?: string;
  beneficiaryId?: string;
  amountMinor: number;
  description?: string;
  demoScenario?: "success" | "pending" | "timeout_reconcile" | "fail";
  idempotencyKey?: string | null;
}): TransferResult {
  const db = getDb();

  // 1. Idempotency replay protection
  if (params.idempotencyKey) {
    const cached = db
      .prepare(
        "SELECT response_json FROM idempotency_keys WHERE user_id = ? AND scope = 'transfer_create' AND idempotency_key = ?"
      )
      .get(params.userId, params.idempotencyKey);

    if (cached) {
      const parsed = JSON.parse(String(cached.response_json)) as TransferResult;
      return { ...parsed, replayedFromIdempotency: true };
    }
  }

  const user = getUserProfileById(params.userId);
  if (!user) throw new Error("Sessão de utilizador inválida.");

  const fromAccount = getUserAccountById(params.userId, params.fromAccountId);
  if (!fromAccount) throw new Error("Conta de origem não encontrada.");
  if (fromAccount.status !== "active") {
    throw new Error("A conta de origem está bloqueada.");
  }

  let counterpartyName = "";
  let toAccount = null as ReturnType<typeof getUserAccountById>;
  let beneficiaryCountry: string | undefined;

  if (params.kind === "own_account") {
    if (!params.toAccountId || params.toAccountId === params.fromAccountId) {
      throw new Error("Seleciona uma conta de destino diferente da conta de origem.");
    }
    toAccount = getUserAccountById(params.userId, params.toAccountId);
    if (!toAccount) throw new Error("Conta de destino não encontrada.");
    if (toAccount.currency !== fromAccount.currency) {
      throw new Error(
        "As contas têm moedas diferentes. Utiliza o Câmbio Multimoeda para converter entre moedas próprias."
      );
    }
    counterpartyName = `Conta própria WALK (${toAccount.currency})`;
  } else {
    if (!params.beneficiaryId) {
      throw new Error("Seleciona um beneficiário para a transferência.");
    }
    const benRow = db
      .prepare("SELECT * FROM beneficiaries WHERE id = ? AND user_id = ?")
      .get(params.beneficiaryId, params.userId);
    if (!benRow) {
      throw new Error("Beneficiário não encontrado na tua conta.");
    }
    counterpartyName = String(benRow.name);
    beneficiaryCountry = String(benRow.country);
  }

  const { feeMinor } = previewTransferFeeMinor({
    kind: params.kind,
    currency: fromAccount.currency,
    amountMinor: params.amountMinor,
    beneficiaryCountry,
  });

  const totalDebitMinor = params.amountMinor + feeMinor;

  // Validate available balance
  if (fromAccount.availableMinor < totalDebitMinor) {
    throw new Error("Saldo disponível insuficiente para cobrir o montante e a comissão.");
  }

  // Validate daily transfer limit (in EUR equivalent)
  if (params.kind === "beneficiary") {
    const rates = listExchangeRates();
    const thisTransferEurMinor = convertForValuation(
      params.amountMinor,
      fromAccount.currency,
      "EUR",
      rates
    );
    const usedTodayEurMinor = getTodayDebitTotalDisplayEurMinor(params.userId);
    if (usedTodayEurMinor + thisTransferEurMinor > user.dailyTransferLimitMinor) {
      throw new Error(
        "Esta operação ultrapassa o teu limite diário de transferências configurado em Segurança."
      );
    }
  }

  const scenario = params.demoScenario ?? "success";
  const nowIso = new Date().toISOString();
  const txId = generateId("tx");
  const reference = generateReference("WLK-TRF");
  const title =
    params.kind === "own_account"
      ? `Transferência interna (${fromAccount.currency})`
      : `Transferência para ${counterpartyName}`;

  const outcome = runInTransaction((tx) => {
    let status: TransactionStatus = "completed";
    let uncertainTimeout = false;
    let message = "Transferência confirmada e registada no ledger (Modo Demo).";

    if (scenario === "pending") {
      status = "pending";
      message =
        "Transferência submetida ao prestador simulado — aguarda liquidação. Podes reconciliar ou cancelar enquanto pendente.";
    } else if (scenario === "timeout_reconcile") {
      status = "pending";
      uncertainTimeout = true;
      message =
        "Timeout de comunicação simulado. A operação NÃO foi marcada como falhada porque o estado pode estar em processamento — reconcilia antes de reenviar.";
    } else if (scenario === "fail") {
      status = "failed";
      message =
        "Operação recusada pelo prestador simulado. Nenhum valor foi debitado da tua conta.";
    }

    const metadata = JSON.stringify({
      kind: params.kind,
      beneficiaryId: params.beneficiaryId ?? null,
      toAccountId: params.toAccountId ?? null,
      demoScenario: scenario,
      uncertainTimeout,
      synthetic: true,
    });

    tx.prepare(`
      INSERT INTO transactions (
        id, reference, user_id, account_id, currency, direction, type, status,
        amount_minor, fee_minor, category, title, counterparty_name, description,
        card_id, fx_quote_id, fx_rate_applied, is_simulated, metadata_json,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 'debit', ?, ?, ?, ?, 'Transferências', ?, ?, ?, NULL, NULL, NULL, 1, ?, ?, ?)
    `).run(
      txId,
      reference,
      params.userId,
      fromAccount.id,
      fromAccount.currency,
      params.kind === "own_account" ? "internal_transfer" : "transfer_out",
      status,
      params.amountMinor,
      feeMinor,
      title,
      counterpartyName,
      params.description || null,
      metadata,
      nowIso,
      nowIso
    );

    if (status === "completed") {
      if (params.kind === "own_account" && toAccount) {
        postBalancedLedgerEntries(
          tx,
          txId,
          [
            {
              accountId: fromAccount.id,
              systemAccountCode: null,
              currency: fromAccount.currency,
              amountMinor: -params.amountMinor,
            },
            {
              accountId: toAccount.id,
              systemAccountCode: null,
              currency: toAccount.currency,
              amountMinor: params.amountMinor,
            },
          ],
          nowIso
        );
      } else {
        const entries: Array<{
          accountId: string | null;
          systemAccountCode: string | null;
          currency: CurrencyCode;
          amountMinor: number;
        }> = [
          {
            accountId: fromAccount.id,
            systemAccountCode: null,
            currency: fromAccount.currency,
            amountMinor: -totalDebitMinor,
          },
          {
            accountId: null,
            systemAccountCode: "SYS_EXTERNAL_SETTLEMENT",
            currency: fromAccount.currency,
            amountMinor: params.amountMinor,
          },
        ];
        if (feeMinor > 0) {
          entries.push({
            accountId: null,
            systemAccountCode: "SYS_FEE_REVENUE",
            currency: fromAccount.currency,
            amountMinor: feeMinor,
          });
        }
        postBalancedLedgerEntries(tx, txId, entries, nowIso);
      }
    }

    if (isNotificationChannelEnabled(tx, params.userId, "transactions")) {
      tx.prepare(`
        INSERT INTO notifications (id, user_id, category, title, body, read_at, action_href, created_at)
        VALUES (?, ?, 'transaction', ?, ?, NULL, '/app/movimentos', ?)
      `).run(
        generateId("ntf"),
        params.userId,
        status === "completed"
          ? `Transferência enviada para ${counterpartyName}`
          : status === "pending"
            ? `Transferência pendente (${reference})`
            : `Transferência falhada (${reference})`,
        message,
        nowIso
      );
    }

    const res: TransferResult = {
      transactionId: txId,
      reference,
      status,
      uncertainTimeout,
      message,
      amountMinor: params.amountMinor,
      feeMinor,
      currency: fromAccount.currency,
      counterpartyName,
      isSimulated: true,
      replayedFromIdempotency: false,
      createdAt: nowIso,
    };

    if (params.idempotencyKey) {
      tx.prepare(`
        INSERT INTO idempotency_keys (id, user_id, scope, idempotency_key, status_code, response_json, created_at)
        VALUES (?, ?, 'transfer_create', ?, ?, ?, ?)
      `).run(
        generateId("idp"),
        params.userId,
        params.idempotencyKey,
        uncertainTimeout ? 202 : 200,
        JSON.stringify(res),
        nowIso
      );
    }

    return res;
  });

  logAuditEvent({
    userId: params.userId,
    action: "transfer.create",
    entityType: "transaction",
    entityId: outcome.transactionId,
    status: outcome.status === "completed" ? "success" : outcome.status === "pending" ? "pending" : "failure",
    details: `${title} · ref ${reference} · estado=${outcome.status} · cenario=${scenario}.`,
  });

  return outcome;
}

export class TransferResolutionError extends Error {
  constructor(
    public readonly code: "NOT_FOUND" | "INVALID_STATE" | "UNSUPPORTED_TYPE",
    message: string,
    public readonly statusCode: number
  ) {
    super(message);
    this.name = "TransferResolutionError";
  }
}

/**
 * Reconciles a pending transfer (settles into ledger or marks failed)
 * or cancels it while still pending.
 * Enforces atomic status-transition check inside SQLite IMMEDIATE transaction
 * so duplicate or concurrent requests can never post duplicate ledger entries.
 */
export function resolvePendingTransfer(params: {
  userId: string;
  transactionId: string;
  action: "settle" | "cancel" | "fail";
}): { transactionId: string; status: TransactionStatus; message: string } {
  const nowIso = new Date().toISOString();

  const outcome = runInTransaction((tx) => {
    const row = tx
      .prepare("SELECT * FROM transactions WHERE id = ? AND user_id = ?")
      .get(params.transactionId, params.userId);

    if (!row) {
      throw new TransferResolutionError(
        "NOT_FOUND",
        "Operação não encontrada.",
        404
      );
    }

    const txType = String(row.type);
    if (txType !== "transfer_out" && txType !== "internal_transfer") {
      throw new TransferResolutionError(
        "UNSUPPORTED_TYPE",
        "Este tipo de movimento não suporta reconciliação manual.",
        400
      );
    }

    if (String(row.status) !== "pending") {
      throw new TransferResolutionError(
        "INVALID_STATE",
        "Apenas operações pendentes podem ser reconciliadas ou canceladas.",
        409
      );
    }

    const amountMinor = Number(row.amount_minor);
    const feeMinor = Number(row.fee_minor);
    const currency = String(row.currency) as CurrencyCode;
    const accountId = String(row.account_id);

    if (params.action === "settle") {
      const updated = tx
        .prepare(
          "UPDATE transactions SET status = 'completed', updated_at = ? WHERE id = ? AND user_id = ? AND status = 'pending'"
        )
        .run(nowIso, params.transactionId, params.userId);

      if (Number(updated.changes) !== 1) {
        throw new TransferResolutionError(
          "INVALID_STATE",
          "A operação já foi atualizada anteriormente.",
          409
        );
      }

      const entries: Array<{
        accountId: string | null;
        systemAccountCode: string | null;
        currency: CurrencyCode;
        amountMinor: number;
      }> = [
        {
          accountId,
          systemAccountCode: null,
          currency,
          amountMinor: -(amountMinor + feeMinor),
        },
        {
          accountId: null,
          systemAccountCode: "SYS_EXTERNAL_SETTLEMENT",
          currency,
          amountMinor: amountMinor,
        },
      ];
      if (feeMinor > 0) {
        entries.push({
          accountId: null,
          systemAccountCode: "SYS_FEE_REVENUE",
          currency,
          amountMinor: feeMinor,
        });
      }
      postBalancedLedgerEntries(tx, params.transactionId, entries, nowIso);

      return {
        transactionId: params.transactionId,
        status: "completed" as TransactionStatus,
        message:
          "Reconciliação concluída: transferência confirmada e lançada no ledger.",
        auditAction: "transfer.reconciled_settled",
        auditDetails:
          "Operação pendente reconciliada como liquidada no ledger.",
      };
    }

    const targetStatus: TransactionStatus =
      params.action === "cancel" ? "cancelled" : "failed";

    const updated = tx
      .prepare(
        "UPDATE transactions SET status = ?, updated_at = ? WHERE id = ? AND user_id = ? AND status = 'pending'"
      )
      .run(targetStatus, nowIso, params.transactionId, params.userId);

    if (Number(updated.changes) !== 1) {
      throw new TransferResolutionError(
        "INVALID_STATE",
        "A operação já foi atualizada anteriormente.",
        409
      );
    }

    return {
      transactionId: params.transactionId,
      status: targetStatus,
      message:
        targetStatus === "cancelled"
          ? "Transferência pendente cancelada. O montante voltou a ficar disponível."
          : "Reconciliação concluída: operação falhada no prestador. Sem débito no saldo.",
      auditAction: `transfer.${targetStatus}`,
      auditDetails: `Operação pendente marcada como ${targetStatus}; reserva de saldo libertada.`,
    };
  });

  logAuditEvent({
    userId: params.userId,
    action: outcome.auditAction,
    entityType: "transaction",
    entityId: params.transactionId,
    status: "success",
    details: outcome.auditDetails,
  });

  return {
    transactionId: outcome.transactionId,
    status: outcome.status,
    message: outcome.message,
  };
}

export function createServicePayment(params: {
  userId: string;
  accountId: string;
  merchantName: string;
  serviceRef: string;
  category: TransactionCategory;
  amountMinor: number;
  scheduleMode: "now" | "scheduled";
  frequency: "once" | "monthly";
  nextRunAt?: string;
  idempotencyKey?: string | null;
}): {
  mode: "now" | "scheduled";
  id: string;
  reference: string;
  status: string;
} {
  const db = getDb();
  if (params.idempotencyKey) {
    const cached = db
      .prepare(
        "SELECT response_json FROM idempotency_keys WHERE user_id = ? AND scope = 'service_payment' AND idempotency_key = ?"
      )
      .get(params.userId, params.idempotencyKey);
    if (cached) {
      return JSON.parse(String(cached.response_json));
    }
  }

  const account = getUserAccountById(params.userId, params.accountId);
  if (!account) throw new Error("Conta não encontrada.");
  if (account.status !== "active") throw new Error("A conta selecionada está bloqueada.");

  const nowIso = new Date().toISOString();

  if (params.scheduleMode === "scheduled") {
    const spayId = generateId("spay");
    const runDate =
      params.nextRunAt && !Number.isNaN(Date.parse(params.nextRunAt))
        ? new Date(params.nextRunAt).toISOString()
        : new Date(Date.now() + 7 * 86400 * 1000).toISOString();

    db.prepare(`
      INSERT INTO scheduled_payments (
        id, user_id, account_id, merchant_name, service_ref, category,
        currency, amount_minor, frequency, next_run_at, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'scheduled', ?)
    `).run(
      spayId,
      params.userId,
      account.id,
      params.merchantName,
      params.serviceRef,
      params.category,
      account.currency,
      params.amountMinor,
      params.frequency,
      runDate,
      nowIso
    );

    const out = { mode: "scheduled" as const, id: spayId, reference: params.serviceRef, status: "scheduled" };
    if (params.idempotencyKey) {
      db.prepare(`
        INSERT INTO idempotency_keys (id, user_id, scope, idempotency_key, status_code, response_json, created_at)
        VALUES (?, ?, 'service_payment', ?, 200, ?, ?)
      `).run(generateId("idp"), params.userId, params.idempotencyKey, JSON.stringify(out), nowIso);
    }
    return out;
  }

  if (account.availableMinor < params.amountMinor) {
    throw new Error("Saldo disponível insuficiente para efetuar o pagamento.");
  }

  const txId = generateId("tx");
  const reference = generateReference("WLK-PAY");

  const out = runInTransaction((tx) => {
    tx.prepare(`
      INSERT INTO transactions (
        id, reference, user_id, account_id, currency, direction, type, status,
        amount_minor, fee_minor, category, title, counterparty_name, description,
        card_id, fx_quote_id, fx_rate_applied, is_simulated, metadata_json,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 'debit', 'service_payment', 'completed', ?, 0, ?, ?, ?, ?, NULL, NULL, NULL, 1, ?, ?, ?)
    `).run(
      txId,
      reference,
      params.userId,
      account.id,
      account.currency,
      params.amountMinor,
      params.category,
      `Pagamento · ${params.merchantName}`,
      params.merchantName,
      `Referência: ${params.serviceRef}`,
      JSON.stringify({ serviceRef: params.serviceRef, synthetic: true }),
      nowIso,
      nowIso
    );

    postBalancedLedgerEntries(
      tx,
      txId,
      [
        {
          accountId: account.id,
          systemAccountCode: null,
          currency: account.currency,
          amountMinor: -params.amountMinor,
        },
        {
          accountId: null,
          systemAccountCode: "SYS_EXTERNAL_SETTLEMENT",
          currency: account.currency,
          amountMinor: params.amountMinor,
        },
      ],
      nowIso
    );

    const res = { mode: "now" as const, id: txId, reference, status: "completed" };
    if (params.idempotencyKey) {
      tx.prepare(`
        INSERT INTO idempotency_keys (id, user_id, scope, idempotency_key, status_code, response_json, created_at)
        VALUES (?, ?, 'service_payment', ?, 200, ?, ?)
      `).run(generateId("idp"), params.userId, params.idempotencyKey, JSON.stringify(res), nowIso);
    }
    return res;
  });

  return out;
}

export function listScheduledPayments(userId: string): ScheduledPaymentRecord[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM scheduled_payments WHERE user_id = ? ORDER BY next_run_at ASC")
    .all(userId);
  return rows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    accountId: String(r.account_id),
    merchantName: String(r.merchant_name),
    serviceRef: String(r.service_ref),
    category: String(r.category) as TransactionCategory,
    currency: String(r.currency) as CurrencyCode,
    amountMinor: Number(r.amount_minor),
    frequency: String(r.frequency) as "once" | "monthly",
    nextRunAt: String(r.next_run_at),
    status: String(r.status) as "scheduled" | "executed" | "cancelled",
    createdAt: String(r.created_at),
  }));
}

export function cancelScheduledPayment(userId: string, id: string): boolean {
  const db = getDb();
  const res = db
    .prepare(
      "UPDATE scheduled_payments SET status = 'cancelled' WHERE id = ? AND user_id = ? AND status = 'scheduled'"
    )
    .run(id, userId);
  return Number(res.changes) > 0;
}

/**
 * Read-only idempotency status inquiry for transfers.
 * Allows clients recovering from uncertain network/timeout outcomes to check
 * whether a previously submitted Idempotency-Key was recorded, without
 * mutating balances or triggering a duplicate debit.
 */
export function lookupTransferByIdempotencyKey(
  userId: string,
  idempotencyKey: string
): TransferResult | null {
  const key = idempotencyKey.trim();
  if (!key || key.length > 128) return null;

  const db = getDb();
  const cached = db
    .prepare(
      "SELECT response_json FROM idempotency_keys WHERE user_id = ? AND scope = 'transfer_create' AND idempotency_key = ?"
    )
    .get(userId, key);

  if (!cached) return null;

  const parsed = JSON.parse(String(cached.response_json)) as TransferResult;

  // Cross-check live transaction status in case a pending transfer was reconciled/cancelled
  const txRow = db
    .prepare("SELECT status FROM transactions WHERE id = ? AND user_id = ?")
    .get(parsed.transactionId, userId);

  const liveStatus = txRow
    ? (String(txRow.status) as TransactionStatus)
    : parsed.status;

  return {
    ...parsed,
    status: liveStatus,
    uncertainTimeout:
      liveStatus === "pending" ? parsed.uncertainTimeout : false,
    replayedFromIdempotency: true,
  };
}

/**
 * Read-only idempotency status inquiry for service payments (strictly scoped to userId).
 */
export function lookupServicePaymentByIdempotencyKey(
  userId: string,
  idempotencyKey: string
): {
  mode: "now" | "scheduled";
  id: string;
  reference: string;
  status: string;
  replayedFromIdempotency: true;
} | null {
  const key = idempotencyKey.trim();
  if (!key || key.length > 128) return null;

  const db = getDb();
  const cached = db
    .prepare(
      "SELECT response_json FROM idempotency_keys WHERE user_id = ? AND scope = 'service_payment' AND idempotency_key = ?"
    )
    .get(userId, key);

  if (!cached) return null;

  const parsed = JSON.parse(String(cached.response_json)) as {
    mode: "now" | "scheduled";
    id: string;
    reference: string;
    status: string;
  };

  if (parsed.mode === "now") {
    const txRow = db
      .prepare("SELECT status FROM transactions WHERE id = ? AND user_id = ?")
      .get(parsed.id, userId);
    if (txRow) {
      return {
        ...parsed,
        status: String(txRow.status),
        replayedFromIdempotency: true,
      };
    }
  } else {
    const spRow = db
      .prepare(
        "SELECT status FROM scheduled_payments WHERE id = ? AND user_id = ?"
      )
      .get(parsed.id, userId);
    if (spRow) {
      return {
        ...parsed,
        status: String(spRow.status),
        replayedFromIdempotency: true,
      };
    }
  }

  return { ...parsed, replayedFromIdempotency: true };
}

export async function createTransferForStore(
  params: Parameters<typeof createTransfer>[0]
): Promise<TransferResult> {
  if (postgresStoreIsActive()) return pgCreateTransfer(params);
  return createTransfer(params);
}

export async function resolvePendingTransferForStore(
  params: Parameters<typeof resolvePendingTransfer>[0]
) {
  if (postgresStoreIsActive()) return pgResolvePendingTransfer(params);
  return resolvePendingTransfer(params);
}

export async function lookupTransferByIdempotencyKeyForStore(
  userId: string,
  idempotencyKey: string
): Promise<TransferResult | null> {
  if (postgresStoreIsActive()) {
    return pgLookupTransferByIdempotencyKey(userId, idempotencyKey);
  }
  return lookupTransferByIdempotencyKey(userId, idempotencyKey);
}

