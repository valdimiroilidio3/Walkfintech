import type { AccountSummary, CurrencyCode } from "../types";
import { queryPostgres } from "./postgres";

type Row = Record<string, unknown>;

function iso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  return value === null || value === undefined ? "" : String(value);
}

/**
 * Reads the user's accounts and their balances from PostgreSQL.
 *
 * Mirrors `ledger.service.getUserAccounts`: balances come from the ledger, never
 * from the mutable `accounts.balance_minor` column. The PostgreSQL ledger stores
 * unsigned amounts plus `entry_type`, so the sign is applied here.
 */
export async function pgGetUserAccounts(userId: string): Promise<AccountSummary[]> {
  const result = await queryPostgres<Row>(
    `SELECT
       a.id,
       a.user_id,
       a.currency,
       a.account_number,
       a.status,
       a.is_primary,
       a.created_at,
       COALESCE((
         SELECT SUM(CASE le.entry_type WHEN 'credit' THEN le.amount_minor ELSE -le.amount_minor END)
         FROM ledger_entries le
         WHERE le.account_id = a.id
       ), 0) AS balance_minor,
       COALESCE((
         SELECT SUM(t.amount_minor + t.fee_minor)
         FROM transactions t
         WHERE t.account_id = a.id AND t.direction = 'debit' AND t.status = 'pending'
       ), 0) AS pending_debit_minor
     FROM accounts a
     WHERE a.user_id = $1
     ORDER BY a.is_primary DESC,
       CASE a.currency
         WHEN 'EUR' THEN 1
         WHEN 'USD' THEN 2
         WHEN 'GBP' THEN 3
         WHEN 'MZN' THEN 4
         ELSE 5
       END`,
    [userId]
  );

  return result.rows.map((row) => {
    const balanceMinor = Number(row.balance_minor);
    const pendingDebitMinor = Number(row.pending_debit_minor);
    return {
      id: String(row.id),
      userId: String(row.user_id),
      currency: String(row.currency) as CurrencyCode,
      accountNumber: String(row.account_number ?? ""),
      status: String(row.status) === "frozen" ? "frozen" : "active",
      isPrimary: Boolean(row.is_primary),
      balanceMinor,
      pendingDebitMinor,
      availableMinor: Math.max(0, balanceMinor - pendingDebitMinor),
      createdAt: iso(row.created_at),
    };
  });
}
