import crypto from "node:crypto";
import { queryPostgres, withPostgresTransaction } from "@/lib/db/postgres";

export type CurrencyCode = "EUR" | "USD" | "GBP" | "MZN";

export interface PgAccountSummary {
  id: string;
  userId: string;
  currency: CurrencyCode;
  accountNumber: string;
  status: "active" | "frozen";
  isPrimary: boolean;
  balanceMinor: number;
  pendingDebitMinor: number;
  availableMinor: number;
  createdAt: string;
}

export async function getUserAccountsPg(userId: string): Promise<PgAccountSummary[]> {
  const res = await queryPostgres<{
    id: string;
    user_id: string;
    currency: CurrencyCode;
    account_number: string;
    status: string;
    is_primary: number;
    created_at: string;
    balance_minor: string | number;
  }>(
    `SELECT a.id, a.user_id, a.currency, a.account_number, a.status, a.is_primary, a.created_at,
            COALESCE(SUM(le.amount_minor), 0) AS balance_minor
     FROM accounts a
     LEFT JOIN ledger_entries le ON le.account_id = a.id
     WHERE a.user_id = $1
     GROUP BY a.id, a.user_id, a.currency, a.account_number, a.status, a.is_primary, a.created_at
     ORDER BY a.is_primary DESC, a.currency ASC`,
    [userId],
  );

  return res.rows.map((r) => {
    const balanceMinor = Number(r.balance_minor);
    return {
      id: r.id,
      userId: r.user_id,
      currency: r.currency,
      accountNumber: r.account_number,
      status: (r.status === "frozen" ? "frozen" : "active") as "active" | "frozen",
      isPrimary: r.is_primary === 1,
      balanceMinor,
      pendingDebitMinor: 0,
      availableMinor: Math.max(0, balanceMinor),
      createdAt: new Date(r.created_at).toISOString(),
    };
  });
}

export async function creditSyntheticDemoFundsPg(params: {
  userId: string;
  currency: CurrencyCode;
  amountMinor: number;
  note?: string;
  idempotencyKey?: string;
}) {
  if (!Number.isSafeInteger(params.amountMinor) || params.amountMinor <= 0) {
    throw new Error("Montante inválido.");
  }

  return withPostgresTransaction(async (client) => {
    if (params.idempotencyKey) {
      const existing = await client.query<{
        id: string;
        reference: string;
        amount_minor: string | number;
        currency: CurrencyCode;
        status: string;
        created_at: string;
      }>(
        "SELECT id, reference, amount_minor, currency, status, created_at FROM transactions WHERE idempotency_key = $1 LIMIT 1",
        [params.idempotencyKey],
      );
      if (existing.rows[0]) {
        const r = existing.rows[0];
        return {
          id: r.id,
          reference: r.reference,
          amountMinor: Number(r.amount_minor),
          currency: r.currency,
          status: r.status,
          createdAt: r.created_at,
        };
      }
    }

    const accRes = await client.query<{ id: string }>(
      "SELECT id FROM accounts WHERE user_id = $1 AND currency = $2 LIMIT 1",
      [params.userId, params.currency],
    );
    const account = accRes.rows[0];
    if (!account) {
      throw new Error(`Conta em ${params.currency} não encontrada.`);
    }

    const txId = `tx_${crypto.randomUUID()}`;
    const reference = `DEMO-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
    const now = new Date().toISOString();
    const description = params.note?.trim() || "Depósito DEMO persistente";

    await client.query(
      `INSERT INTO transactions (id, user_id, account_id, reference, type, direction, category, status, amount_minor, currency, title, description, counterparty_name, idempotency_key, created_at, updated_at)
       VALUES ($1, $2, $3, $4, 'deposit', 'credit', 'deposit', 'completed', $5, $6, 'Depósito DEMO', $7, 'WALK Demo Treasury', $8, $9, $10)`,
      [
        txId,
        params.userId,
        account.id,
        reference,
        params.amountMinor,
        params.currency,
        description,
        params.idempotencyKey ?? null,
        now,
        now,
      ],
    );

    await client.query(
      `INSERT INTO ledger_entries (id, transaction_id, account_id, system_account_code, currency, amount_minor, created_at)
       VALUES ($1, $2, $3, NULL, $4, $5, $6), ($7, $2, NULL, 'DEMO_TREASURY', $4, $8, $6)`,
      [
        `ldg_${crypto.randomUUID()}`,
        txId,
        account.id,
        params.currency,
        params.amountMinor,
        now,
        `ldg_${crypto.randomUUID()}`,
        -params.amountMinor,
      ],
    );

    return {
      id: txId,
      reference,
      amountMinor: params.amountMinor,
      currency: params.currency,
      status: "completed",
      createdAt: now,
    };
  });
}

export interface PgTransactionItem {
  id: string;
  userId: string;
  accountId: string;
  reference: string;
  type: string;
  direction: "credit" | "debit";
  category: string;
  status: string;
  amountMinor: number;
  currency: CurrencyCode;
  title: string;
  description: string;
  counterpartyName: string | null;
  createdAt: string;
}

export async function listUserTransactionsPg(
  userId: string,
  page = 1,
  pageSize = 20,
): Promise<{
  items: PgTransactionItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}> {
  const safePage = Math.max(1, Math.floor(page));
  const safeSize = Math.min(100, Math.max(1, Math.floor(pageSize)));
  const offset = (safePage - 1) * safeSize;

  const countRes = await queryPostgres<{ total: string | number }>(
    "SELECT COUNT(*)::int AS total FROM transactions WHERE user_id = $1",
    [userId],
  );
  const total = Number(countRes.rows[0]?.total ?? 0);

  const res = await queryPostgres<{
    id: string;
    user_id: string;
    account_id: string;
    reference: string;
    type: string;
    direction: "credit" | "debit";
    category: string;
    status: string;
    amount_minor: string | number;
    currency: CurrencyCode;
    title: string;
    description: string;
    counterparty_name: string | null;
    created_at: string;
  }>(
    `SELECT id, user_id, account_id, reference, type, direction, category, status,
            amount_minor, currency, title, description, counterparty_name, created_at
     FROM transactions
     WHERE user_id = $1
     ORDER BY created_at DESC
     LIMIT $2 OFFSET $3`,
    [userId, safeSize, offset],
  );

  return {
    items: res.rows.map((r) => ({
      id: r.id,
      userId: r.user_id,
      accountId: r.account_id,
      reference: r.reference,
      type: r.type,
      direction: r.direction,
      category: r.category,
      status: r.status,
      amountMinor: Number(r.amount_minor),
      currency: r.currency,
      title: r.title,
      description: r.description,
      counterpartyName: r.counterparty_name,
      createdAt: new Date(r.created_at).toISOString(),
    })),
    total,
    page: safePage,
    pageSize: safeSize,
    totalPages: Math.max(1, Math.ceil(total / safeSize)),
  };
}
