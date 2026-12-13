import type {
  CardKind,
  TransactionBeneficiaryContext,
  TransactionFxContext,
  CurrencyCode,
  TransactionDetailPayload,
  TransactionRecord,
} from "../types";
import { generateId } from "../security/crypto";
import { generateReference } from "../utils";
import { pgLogAuditEvent } from "./identity.repository";
import { pgGetUserAccounts } from "./accounts.repository";
import { queryPostgres, withPostgresTransaction } from "./postgres";

type Row = Record<string, unknown>;

function iso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  return value === null || value === undefined ? "" : String(value);
}

function mapTransactionRow(row: Row): TransactionRecord {
  let metadata: Record<string, unknown> | null = null;
  if (row.metadata_json) {
    try {
      metadata = JSON.parse(String(row.metadata_json)) as Record<string, unknown>;
    } catch {
      metadata = null;
    }
  }
  return {
    id: String(row.id),
    reference: String(row.reference ?? ""),
    userId: String(row.user_id),
    accountId: String(row.account_id),
    currency: String(row.currency) as CurrencyCode,
    direction: String(row.direction) as TransactionRecord["direction"],
    type: String(row.type) as TransactionRecord["type"],
    status: String(row.status) as TransactionRecord["status"],
    amountMinor: Number(row.amount_minor),
    feeMinor: Number(row.fee_minor ?? 0),
    category: String(row.category ?? "Outros") as TransactionRecord["category"],
    title: String(row.title ?? ""),
    counterpartyName: String(row.counterparty_name ?? ""),
    description: row.description ? String(row.description) : null,
    cardId: row.card_id ? String(row.card_id) : null,
    fxQuoteId: row.fx_quote_id ? String(row.fx_quote_id) : null,
    fxRateApplied: row.fx_rate_applied ? String(row.fx_rate_applied) : null,
    isSimulated: Boolean(row.is_simulated),
    metadata,
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at ?? row.created_at),
  };
}

export async function pgCreditSyntheticDemoFunds(params: {
  userId: string;
  currency: CurrencyCode;
  amountMinor: number;
  note?: string;
  idempotencyKey?: string | null;
}): Promise<TransactionRecord> {
  if (!Number.isSafeInteger(params.amountMinor) || params.amountMinor <= 0) {
    throw new Error("O montante sintético deve ser superior a zero.");
  }
  if (params.amountMinor > 10_000_000) {
    throw new Error("Limite máximo por carregamento de demonstração excedido.");
  }

  const idempotencyKey = params.idempotencyKey?.trim() || null;
  const result = await withPostgresTransaction(async (client) => {
    if (idempotencyKey) {
      const cached = await client.query(
        `SELECT response_json FROM idempotency_keys
         WHERE user_id = $1 AND scope = 'demo_topup' AND idempotency_key = $2`,
        [params.userId, idempotencyKey]
      );
      if (cached.rows[0]?.response_json) {
        const cachedRecord = JSON.parse(String(cached.rows[0].response_json)) as Partial<TransactionRecord>;
        if (cachedRecord.id && cachedRecord.userId) return cachedRecord as TransactionRecord;
      }
    }

    const accountResult = await client.query<Row>(
      `SELECT id, currency, status FROM accounts
       WHERE user_id = $1 AND currency = $2 LIMIT 1`,
      [params.userId, params.currency]
    );
    const account = accountResult.rows[0];
    if (!account) throw new Error("Conta na moeda selecionada não encontrada.");
    if (String(account.status) !== "active") throw new Error("Conta bloqueada.");

    const txId = generateId("tx");
    const now = new Date().toISOString();
    const reference = generateReference("WLK-DEMO");
    const metadata = JSON.stringify({ synthetic: true, reason: "user_demo_topup" });

    await client.query(
      `INSERT INTO transactions (
         id, reference, user_id, account_id, currency, direction, type, status,
         amount_minor, fee_minor, category, title, counterparty_name, description,
         card_id, fx_quote_id, fx_rate_applied, is_simulated, metadata_json,
         created_at, updated_at
       ) VALUES (
         $1,$2,$3,$4,$5,'credit','demo_topup','completed',
         $6,0,'Transferências',$7,$8,$9,NULL,NULL,NULL,true,$10,$11,$11
       )`,
      [
        txId,
        reference,
        params.userId,
        String(account.id),
        params.currency,
        params.amountMinor,
        `Dotação de Demonstração (${params.currency})`,
        "WALK Demo Treasury (Sintético)",
        params.note || "Fundos fictícios isolados para testar fluxos na plataforma WALK.",
        metadata,
        now,
      ]
    );

    await client.query(
      `INSERT INTO ledger_entries (
         id, transaction_id, account_id, user_id, system_account_code,
         entry_type, amount_minor, currency, balance_after_minor, created_at
       ) VALUES
         ($1,$2,$3,$4,NULL,'credit',$5,$6,0,$7),
         ($8,$2,NULL,$4,'SYS_DEMO_POOL','debit',$5,$6,0,$7)`,
      [
        generateId("ldg"),
        txId,
        String(account.id),
        params.userId,
        params.amountMinor,
        params.currency,
        now,
        generateId("ldg"),
      ]
    );

    const row = await client.query<Row>("SELECT * FROM transactions WHERE id = $1", [txId]);
    const record = mapTransactionRow(row.rows[0]);

    if (idempotencyKey) {
      await client.query(
        `INSERT INTO idempotency_keys (
           id, user_id, scope, idempotency_key, status_code, response_json, created_at
         ) VALUES ($1,$2,'demo_topup',$3,201,$4,$5)
         ON CONFLICT (user_id, scope, idempotency_key) DO NOTHING`,
        [generateId("idem"), params.userId, idempotencyKey, JSON.stringify(record), now]
      );
    }

    return record;
  });

  await pgLogAuditEvent({
    userId: params.userId,
    action: "demo.topup",
    entityType: "transaction",
    entityId: result.id,
    status: "success",
    details: `Dotação sintética de ${params.amountMinor} minor units em ${params.currency}.`,
  });
  return result;
}

export interface PgTransactionFilters {
  accountId?: string;
  currency?: CurrencyCode;
  direction?: TransactionRecord["direction"];
  category?: TransactionRecord["category"];
  status?: TransactionRecord["status"];
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  minAmountMinor?: number;
  maxAmountMinor?: number;
  cardId?: string;
  page?: number;
  pageSize?: number;
}

export async function pgListUserTransactions(
  userId: string,
  filters: PgTransactionFilters = {}
): Promise<{ items: TransactionRecord[]; total: number; page: number; pageSize: number; totalPages: number }> {
  const where = ["user_id = $1"];
  const params: unknown[] = [userId];
  let i = 2;
  const add = (clause: string, value: unknown) => {
    where.push(clause.replace("?", `$${i++}`));
    params.push(value);
  };

  if (filters.accountId) add("account_id = ?", filters.accountId);
  if (filters.currency) add("currency = ?", filters.currency);
  if (filters.direction) add("direction = ?", filters.direction);
  if (filters.category) add("category = ?", filters.category);
  if (filters.status) add("status = ?", filters.status);
  if (filters.cardId) add("card_id = ?", filters.cardId);
  if (filters.dateFrom) add("created_at >= ?", filters.dateFrom);
  if (filters.dateTo) add("created_at <= ?", filters.dateTo);
  if (typeof filters.minAmountMinor === "number") add("amount_minor >= ?", filters.minAmountMinor);
  if (typeof filters.maxAmountMinor === "number") add("amount_minor <= ?", filters.maxAmountMinor);
  if (filters.search?.trim()) {
    const clause = `(title ILIKE ? OR counterparty_name ILIKE ? OR reference ILIKE ? OR description ILIKE ?)`;
    const replaced = clause.replace(/\?/g, () => `$${i++}`);
    where.push(replaced);
    const q = `%${filters.search.trim()}%`;
    params.push(q, q, q, q);
  }

  const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 25));
  const page = Math.max(1, filters.page ?? 1);
  const offset = (page - 1) * pageSize;
  const whereSql = where.join(" AND ");

  const count = await queryPostgres<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM transactions WHERE ${whereSql}`,
    params
  );
  const total = Number(count.rows[0]?.count ?? 0);
  const rows = await queryPostgres<Row>(
    `SELECT * FROM transactions WHERE ${whereSql}
     ORDER BY created_at DESC LIMIT $${i++} OFFSET $${i++}`,
    [...params, pageSize, offset]
  );

  return {
    items: rows.rows.map(mapTransactionRow),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function pgGetTransactionDetail(
  userId: string,
  transactionId: string
): Promise<TransactionDetailPayload | null> {
  const txResult = await queryPostgres<Row>(
    "SELECT * FROM transactions WHERE id = $1 AND user_id = $2",
    [transactionId, userId]
  );
  const txRow = txResult.rows[0];
  if (!txRow) return null;
  const transaction = mapTransactionRow(txRow);

  const ledger = await queryPostgres<Row>(
    `SELECT * FROM ledger_entries WHERE transaction_id = $1
     ORDER BY amount_minor DESC`,
    [transaction.id]
  );

  const account = await queryPostgres<Row>(
    `SELECT currency, account_number, is_primary
     FROM accounts WHERE id = $1 AND user_id = $2`,
    [transaction.accountId, userId]
  );

  const accountContext = account.rows[0]
    ? {
        currency: String(account.rows[0].currency) as CurrencyCode,
        accountLabel: account.rows[0].is_primary
          ? `Conta ${String(account.rows[0].currency)} · Principal`
          : `Conta ${String(account.rows[0].currency)}`,
        maskedNumber: String(account.rows[0].account_number ?? ""),
        isPrimary: Boolean(account.rows[0].is_primary),
      }
    : null;

  let card = null;
  if (transaction.cardId) {
    const cardResult = await queryPostgres<Row>(
      "SELECT label, last4, kind FROM cards WHERE id = $1 AND user_id = $2",
      [transaction.cardId, userId]
    );
    if (cardResult.rows[0]) {
      card = {
        label: String(cardResult.rows[0].label),
        last4: String(cardResult.rows[0].last4),
        kind: String(cardResult.rows[0].kind) as CardKind,
      };
    }
  }

  let beneficiary: TransactionBeneficiaryContext | null = null;
  const beneficiaryId =
    typeof transaction.metadata?.beneficiaryId === "string"
      ? transaction.metadata.beneficiaryId
      : null;
  const beneficiaryResult = beneficiaryId
    ? await queryPostgres<Row>(
        "SELECT * FROM beneficiaries WHERE id=$1 AND user_id=$2",
        [beneficiaryId, userId]
      )
    : transaction.type === "transfer_out"
      ? await queryPostgres<Row>(
          `SELECT * FROM beneficiaries
           WHERE LOWER(name)=LOWER($1) AND user_id=$2 LIMIT 1`,
          [transaction.counterpartyName, userId]
        )
      : { rows: [] };
  if (beneficiaryResult.rows[0]) {
    const row = beneficiaryResult.rows[0];
    beneficiary = {
      id: String(row.id),
      name: String(row.name),
      bankName: String(row.bank_name ?? ""),
      country: String(row.country ?? ""),
      currency: String(row.currency) as CurrencyCode,
      maskedAccount: String(row.account_identifier ?? ""),
    };
  }

  let fxConversion: TransactionFxContext | null = null;
  if (transaction.fxQuoteId) {
    const quote = await queryPostgres<Row>(
      "SELECT * FROM exchange_quotes WHERE id=$1 AND user_id=$2",
      [transaction.fxQuoteId, userId]
    );
    if (quote.rows[0]) {
      const row = quote.rows[0];
      fxConversion = {
        fromCurrency: String(row.from_currency) as CurrencyCode,
        toCurrency: String(row.to_currency) as CurrencyCode,
        sourceAmountMinor: Number(row.source_amount_minor),
        feeMinor: Number(row.fee_minor),
        netSourceAmountMinor: Number(row.net_source_amount_minor),
        receiveAmountMinor: Number(row.estimated_receive_minor),
        offeredRateDisplay: transaction.fxRateApplied ?? "Taxa de referência sintética",
        providerName: String(row.provider_name),
        isSynthetic: Boolean(row.is_synthetic),
      };
    }
  }

  const canSettle =
    transaction.status === "pending" &&
    (transaction.type === "transfer_out" || transaction.type === "internal_transfer");

  return {
    transaction,
    ledgerEntries: ledger.rows.map((e) => ({
      id: String(e.id),
      transactionId: String(e.transaction_id),
      accountId: e.account_id ? String(e.account_id) : null,
      systemAccountCode: e.system_account_code ? String(e.system_account_code) : null,
      currency: String(e.currency) as CurrencyCode,
      amountMinor:
        e.entry_type === "credit"
          ? Number(e.amount_minor)
          : -Number(e.amount_minor),
      createdAt: iso(e.created_at),
    })),
    account: accountContext,
    card: card as TransactionDetailPayload["card"],
    beneficiary,
    fxConversion,
    failureReason: transaction.status === "failed"
      ? "A operação não foi concluída pelo prestador. Nenhum saldo foi debitado."
      : null,
    completedAt: transaction.status === "completed" ? transaction.updatedAt : null,
    capabilities: {
      canSettle,
      canCancel: canSettle,
      canFail: canSettle,
      canDownloadReceipt: true,
      canShare: true,
      canCopyReference: Boolean(transaction.reference),
      canReportProblem: true,
      canViewBeneficiary: Boolean(beneficiary),
      canRetry: false,
      retryHref: null,
    },
  };
}
