import crypto from "node:crypto";
import { queryPostgres } from "@/lib/db/postgres";
import type { BudgetRecord } from "@/lib/types";

let schemaReady = false;

async function ensureFinanceSchemaPg(): Promise<void> {
  if (schemaReady) return;
  await queryPostgres(`
    CREATE TABLE IF NOT EXISTS budgets (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      category TEXT NOT NULL,
      monthly_limit_minor BIGINT NOT NULL,
      currency TEXT NOT NULL DEFAULT 'EUR',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (user_id, category, currency)
    );
  `);
  schemaReady = true;
}

export async function listUserBudgetsPg(userId: string): Promise<BudgetRecord[]> {
  await ensureFinanceSchemaPg();

  const budgetsRes = await queryPostgres<{
    id: string;
    category: string;
    monthly_limit_minor: string | number;
    currency: string;
  }>(
    `SELECT id, category, monthly_limit_minor, currency
     FROM budgets
     WHERE user_id = $1
     ORDER BY category ASC`,
    [userId],
  );

  if (budgetsRes.rows.length === 0) return [];

  const spentRes = await queryPostgres<{
    category: string;
    currency: string;
    spent_minor: string | number;
    tx_count: string | number;
  }>(
    `SELECT COALESCE(category, 'Outros') AS category,
            currency,
            COALESCE(SUM(ABS(amount_minor)), 0) AS spent_minor,
            COUNT(*)::int AS tx_count
     FROM transactions
     WHERE user_id = $1
       AND amount_minor < 0
       AND status IN ('completed', 'pending')
       AND date_trunc('month', created_at) = date_trunc('month', NOW())
     GROUP BY COALESCE(category, 'Outros'), currency`,
    [userId],
  );

  const spentMap = new Map<string, { spentMinor: number; transactionCount: number }>();
  for (const row of spentRes.rows) {
    spentMap.set(`${row.category}:${row.currency}`, {
      spentMinor: Number(row.spent_minor),
      transactionCount: Number(row.tx_count),
    });
  }

  return budgetsRes.rows.map((row) => {
    const monthlyLimitMinor = Number(row.monthly_limit_minor);
    const stats = spentMap.get(`${row.category}:${row.currency}`);
    return {
      id: row.id,
      userId,
      category: row.category as BudgetRecord["category"],
      monthlyLimitMinor,
      currency: row.currency as BudgetRecord["currency"],
      spentMinor: stats?.spentMinor ?? 0,
      transactionCount: stats?.transactionCount ?? 0,
    };
  });
}

export async function upsertUserBudgetPg(params: {
  userId: string;
  category: string;
  monthlyLimitMinor: number;
  currency?: string;
}): Promise<BudgetRecord> {
  await ensureFinanceSchemaPg();
  const currency = params.currency ?? "EUR";
  const id = `bdg_${crypto.randomUUID()}`;

  await queryPostgres(
    `INSERT INTO budgets (id, user_id, category, monthly_limit_minor, currency, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
     ON CONFLICT (user_id, category, currency)
     DO UPDATE SET monthly_limit_minor = EXCLUDED.monthly_limit_minor, updated_at = NOW()`,
    [id, params.userId, params.category, params.monthlyLimitMinor, currency],
  );

  const all = await listUserBudgetsPg(params.userId);
  const found = all.find(
    (b) => b.category === params.category && b.currency === currency,
  );
  return (
    found ?? {
      id,
      userId: params.userId,
      category: params.category as BudgetRecord["category"],
      monthlyLimitMinor: params.monthlyLimitMinor,
      currency: currency as BudgetRecord["currency"],
      spentMinor: 0,
      transactionCount: 0,
    }
  );
}

export async function deleteUserBudgetPg(
  userId: string,
  budgetId: string,
): Promise<boolean> {
  await ensureFinanceSchemaPg();
  const res = await queryPostgres(
    `DELETE FROM budgets WHERE id = $1 AND user_id = $2`,
    [budgetId, userId],
  );
  return (res.rowCount ?? 0) > 0;
}
