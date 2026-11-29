import { getDb, runInTransaction, type SqlDatabase } from "../db";
import { generateId } from "../security/crypto";
import { generateReference } from "../utils";
import { logAuditEvent } from "./auth.service";
import type {
  AccountSummary,
  CurrencyCode,
  LedgerEntryRecord,
  TransactionCategory,
  TransactionDirection,
  TransactionRecord,
  TransactionStatus,
  TransactionType,
} from "../types";

function mapTransactionRow(row: Record<string, unknown>): TransactionRecord {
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
    reference: String(row.reference),
    userId: String(row.user_id),
    accountId: String(row.account_id),
    currency: String(row.currency) as CurrencyCode,
    direction: String(row.direction) as TransactionDirection,
    type: String(row.type) as TransactionType,
    status: String(row.status) as TransactionStatus,
    amountMinor: Number(row.amount_minor),
    feeMinor: Number(row.fee_minor),
    category: String(row.category) as TransactionCategory,
    title: String(row.title),
    counterpartyName: String(row.counterparty_name),
    description: row.description ? String(row.description) : null,
    cardId: row.card_id ? String(row.card_id) : null,
    fxQuoteId: row.fx_quote_id ? String(row.fx_quote_id) : null,
    fxRateApplied: row.fx_rate_applied ? String(row.fx_rate_applied) : null,
    isSimulated: Boolean(row.is_simulated),
    metadata,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

/**
 * Derives all user accounts and their exact balances from `ledger_entries`.
 * Never trusts mutable balance columns.
 */
export function getUserAccounts(userId: string): AccountSummary[] {
  const db = getDb();
  const rows = db
    .prepare(`
      SELECT
        a.id,
        a.user_id,
        a.currency,
        a.account_number,
        a.status,
        a.is_primary,
        a.created_at,
        COALESCE((
          SELECT SUM(le.amount_minor)
          FROM ledger_entries le
          WHERE le.account_id = a.id
        ), 0) AS balance_minor,
        COALESCE((
          SELECT SUM(t.amount_minor + t.fee_minor)
          FROM transactions t
          WHERE t.account_id = a.id AND t.direction = 'debit' AND t.status = 'pending'
        ), 0) AS pending_debit_minor
      FROM accounts a
      WHERE a.user_id = ?
      ORDER BY a.is_primary DESC,
        CASE a.currency
          WHEN 'EUR' THEN 1
          WHEN 'USD' THEN 2
          WHEN 'GBP' THEN 3
          WHEN 'MZN' THEN 4
          ELSE 5
        END
    `)
    .all(userId);

  return rows.map((r) => {
    const balanceMinor = Number(r.balance_minor);
    const pendingDebitMinor = Number(r.pending_debit_minor);
    return {
      id: String(r.id),
      userId: String(r.user_id),
      currency: String(r.currency) as CurrencyCode,
      accountNumber: String(r.account_number),
      status: String(r.status) as "active" | "frozen",
      isPrimary: Boolean(r.is_primary),
      balanceMinor,
      pendingDebitMinor,
      availableMinor: Math.max(0, balanceMinor - pendingDebitMinor),
      createdAt: String(r.created_at),
    };
  });
}

export function getUserAccountById(
  userId: string,
  accountId: string
): AccountSummary | null {
  const accounts = getUserAccounts(userId);
  return accounts.find((a) => a.id === accountId) ?? null;
}

export function getUserAccountByCurrency(
  userId: string,
  currency: CurrencyCode
): AccountSummary | null {
  const accounts = getUserAccounts(userId);
  return accounts.find((a) => a.currency === currency) ?? null;
}

/**
 * Low-level balanced double-entry posting inside an open transaction.
 * Verifies that for each currency in `entries`, SUM(amountMinor) === 0 before writing!
 */
export function postBalancedLedgerEntries(
  db: SqlDatabase,
  transactionId: string,
  entries: Array<{
    accountId: string | null;
    systemAccountCode: string | null;
    currency: CurrencyCode;
    amountMinor: number;
  }>,
  createdAt: string
): void {
  const totalsByCurrency = new Map<CurrencyCode, number>();
  for (const e of entries) {
    if (!Number.isSafeInteger(e.amountMinor)) {
      throw new Error("Ledger entry amount must be a safe integer in minor units.");
    }
    if ((e.accountId === null) === (e.systemAccountCode === null)) {
      throw new Error("Ledger entry must reference either accountId OR systemAccountCode.");
    }
    totalsByCurrency.set(
      e.currency,
      (totalsByCurrency.get(e.currency) ?? 0) + e.amountMinor
    );
  }

  for (const [currency, sum] of totalsByCurrency.entries()) {
    if (sum !== 0) {
      throw new Error(
        `Double-entry invariant violated for ${currency}: net sum = ${sum} (expected 0).`
      );
    }
  }

  const stmt = db.prepare(`
    INSERT INTO ledger_entries (
      id, transaction_id, account_id, system_account_code, currency, amount_minor, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  for (const e of entries) {
    stmt.run(
      generateId("ldg"),
      transactionId,
      e.accountId,
      e.systemAccountCode,
      e.currency,
      e.amountMinor,
      createdAt
    );
  }
}

/**
 * Verifies the global ledger invariant across all transactions:
 * every (transaction_id, currency) group must sum to 0.
 */
export function verifyGlobalLedgerInvariant(): {
  balanced: boolean;
  imbalancedGroups: Array<{ transactionId: string; currency: string; netSum: number }>;
} {
  const db = getDb();
  const rows = db
    .prepare(`
      SELECT transaction_id, currency, SUM(amount_minor) AS net_sum
      FROM ledger_entries
      GROUP BY transaction_id, currency
      HAVING SUM(amount_minor) != 0
    `)
    .all();

  const imbalancedGroups = rows.map((r) => ({
    transactionId: String(r.transaction_id),
    currency: String(r.currency),
    netSum: Number(r.net_sum),
  }));

  return {
    balanced: imbalancedGroups.length === 0,
    imbalancedGroups,
  };
}

/**
 * Credits synthetic demonstration funds into a user's account so new users can test
 * FX, transfers, and cards without pretending real money was deposited.
 */
export function creditSyntheticDemoFunds(params: {
  userId: string;
  currency: CurrencyCode;
  amountMinor: number;
  note?: string;
}): TransactionRecord {
  if (!Number.isSafeInteger(params.amountMinor) || params.amountMinor <= 0) {
    throw new Error("O montante sintético deve ser superior a zero.");
  }
  if (params.amountMinor > 10_000_000) {
    throw new Error("Limite máximo por carregamento de demonstração excedido.");
  }

  const account = getUserAccountByCurrency(params.userId, params.currency);
  if (!account) {
    throw new Error("Conta na moeda selecionada não encontrada.");
  }

  const txId = generateId("tx");
  const now = new Date().toISOString();
  const reference = generateReference("WLK-DEMO");

  const record = runInTransaction((db) => {
    db.prepare(`
      INSERT INTO transactions (
        id, reference, user_id, account_id, currency, direction, type, status,
        amount_minor, fee_minor, category, title, counterparty_name, description,
        card_id, fx_quote_id, fx_rate_applied, is_simulated, metadata_json,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 'credit', 'demo_topup', 'completed', ?, 0, 'Transferências', ?, ?, ?, NULL, NULL, NULL, 1, ?, ?, ?)
    `).run(
      txId,
      reference,
      params.userId,
      account.id,
      params.currency,
      params.amountMinor,
      `Dotação de Demonstração (${params.currency})`,
      "WALK Demo Treasury (Sintético)",
      params.note || "Fundos fictícios isolados para testar fluxos na plataforma WALK.",
      JSON.stringify({ synthetic: true, reason: "user_demo_topup" }),
      now,
      now
    );

    postBalancedLedgerEntries(
      db,
      txId,
      [
        {
          accountId: account.id,
          systemAccountCode: null,
          currency: params.currency,
          amountMinor: params.amountMinor,
        },
        {
          accountId: null,
          systemAccountCode: "SYS_DEMO_POOL",
          currency: params.currency,
          amountMinor: -params.amountMinor,
        },
      ],
      now
    );

    const row = db.prepare("SELECT * FROM transactions WHERE id = ?").get(txId)!;
    return mapTransactionRow(row);
  });

  logAuditEvent({
    userId: params.userId,
    action: "demo.topup",
    entityType: "transaction",
    entityId: record.id,
    status: "success",
    details: `Dotação sintética de ${params.amountMinor} minor units em ${params.currency}.`,
  });

  return record;
}

export interface TransactionFilterOptions {
  accountId?: string;
  currency?: CurrencyCode;
  direction?: TransactionDirection;
  category?: TransactionCategory;
  status?: TransactionStatus;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  minAmountMinor?: number;
  maxAmountMinor?: number;
  cardId?: string;
  page?: number;
  pageSize?: number;
}

export function listUserTransactions(
  userId: string,
  filters: TransactionFilterOptions = {}
): {
  items: TransactionRecord[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
} {
  const db = getDb();
  const where: string[] = ["user_id = ?"];
  const params: unknown[] = [userId];

  if (filters.accountId) {
    where.push("account_id = ?");
    params.push(filters.accountId);
  }
  if (filters.currency) {
    where.push("currency = ?");
    params.push(filters.currency);
  }
  if (filters.direction) {
    where.push("direction = ?");
    params.push(filters.direction);
  }
  if (filters.category) {
    where.push("category = ?");
    params.push(filters.category);
  }
  if (filters.status) {
    where.push("status = ?");
    params.push(filters.status);
  }
  if (filters.cardId) {
    where.push("card_id = ?");
    params.push(filters.cardId);
  }
  if (filters.dateFrom) {
    where.push("created_at >= ?");
    params.push(filters.dateFrom);
  }
  if (filters.dateTo) {
    where.push("created_at <= ?");
    params.push(filters.dateTo);
  }
  if (typeof filters.minAmountMinor === "number") {
    where.push("amount_minor >= ?");
    params.push(filters.minAmountMinor);
  }
  if (typeof filters.maxAmountMinor === "number") {
    where.push("amount_minor <= ?");
    params.push(filters.maxAmountMinor);
  }
  if (filters.search?.trim()) {
    where.push("(title LIKE ? OR counterparty_name LIKE ? OR reference LIKE ? OR description LIKE ?)");
    const q = `%${filters.search.trim()}%`;
    params.push(q, q, q, q);
  }

  const whereSql = where.join(" AND ");
  const countRow = db
    .prepare(`SELECT COUNT(*) AS count FROM transactions WHERE ${whereSql}`)
    .get(...params) as { count: number };
  const total = Number(countRow?.count ?? 0);

  const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 25));
  const page = Math.max(1, filters.page ?? 1);
  const offset = (page - 1) * pageSize;

  const rows = db
    .prepare(
      `SELECT * FROM transactions WHERE ${whereSql} ORDER BY created_at DESC LIMIT ? OFFSET ?`
    )
    .all(...params, pageSize, offset);

  return {
    items: rows.map(mapTransactionRow),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export function getTransactionDetailWithLedger(
  userId: string,
  transactionId: string
): {
  transaction: TransactionRecord;
  ledgerEntries: LedgerEntryRecord[];
} | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM transactions WHERE id = ? AND user_id = ?")
    .get(transactionId, userId);

  if (!row) return null;

  const entryRows = db
    .prepare("SELECT * FROM ledger_entries WHERE transaction_id = ? ORDER BY amount_minor DESC")
    .all(transactionId);

  return {
    transaction: mapTransactionRow(row),
    ledgerEntries: entryRows.map((e) => ({
      id: String(e.id),
      transactionId: String(e.transaction_id),
      accountId: e.account_id ? String(e.account_id) : null,
      systemAccountCode: e.system_account_code ? String(e.system_account_code) : null,
      currency: String(e.currency) as CurrencyCode,
      amountMinor: Number(e.amount_minor),
      createdAt: String(e.created_at),
    })),
  };
}

export function exportTransactionsCsv(items: TransactionRecord[]): string {
  const header = [
    "Referencia",
    "Data",
    "Titulo",
    "Contraparte",
    "Categoria",
    "Tipo",
    "Estado",
    "Direcao",
    "Montante_Minor",
    "Comissao_Minor",
    "Moeda",
    "Modo",
  ].join(",");

  const escapeCsv = (val: string) => {
    if (/[",\n]/.test(val)) {
      return `"${val.replace(/"/g, '""')}"`;
    }
    return val;
  };

  const lines = items.map((t) =>
    [
      t.reference,
      t.createdAt,
      t.title,
      t.counterpartyName,
      t.category,
      t.type,
      t.status,
      t.direction,
      String(t.amountMinor),
      String(t.feeMinor),
      t.currency,
      t.isSimulated ? "DEMO_SIMULADO" : "REAL",
    ]
      .map(escapeCsv)
      .join(",")
  );

  return [header, ...lines].join("\n");
}
