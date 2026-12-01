import { getDb } from "../db";

export interface ReconciliationDiscrepancy {
  code:
    | "COMPLETED_WITHOUT_LEDGER"
    | "PENDING_WITH_LEDGER"
    | "ORPHANED_LEDGER_ENTRY"
    | "NEGATIVE_ACCOUNT_BALANCE";
  entityId: string;
  details: string;
}

export interface ReconciliationReport {
  ok: boolean;
  checkedAt: string;
  summary: {
    accountsChecked: number;
    transactionsChecked: number;
    ledgerEntriesChecked: number;
    discrepancyCount: number;
  };
  discrepancies: ReconciliationDiscrepancy[];
}

export function runLedgerReconciliation(userId?: string): ReconciliationReport {
  const db = getDb();
  const discrepancies: ReconciliationDiscrepancy[] = [];

  const userFilter = userId ? "WHERE user_id = ?" : "";
  const userParams = userId ? [userId] : [];

  const accounts = db
    .prepare(`SELECT id, currency FROM accounts ${userFilter}`)
    .all(...userParams) as Array<{ id: string; currency: string }>;

  const transactions = db
    .prepare(`SELECT id, status, direction, amount_minor, currency FROM transactions ${userFilter}`)
    .all(...userParams) as Array<{
      id: string;
      status: string;
      direction: string;
      amount_minor: number;
      currency: string;
    }>;

  const ledgerCountRow = db
    .prepare(
      userId
        ? `SELECT COUNT(*) AS cnt FROM ledger_entries le JOIN accounts a ON a.id = le.account_id WHERE a.user_id = ?`
        : `SELECT COUNT(*) AS cnt FROM ledger_entries`
    )
    .get(...userParams) as { cnt: number };

  // 1. Completed transactions must have at least one ledger entry
  const completedWithoutLedger = db
    .prepare(
      `SELECT t.id
       FROM transactions t
       LEFT JOIN ledger_entries le ON le.transaction_id = t.id
       WHERE t.status = 'completed'
         ${userId ? "AND t.user_id = ?" : ""}
       GROUP BY t.id
       HAVING COUNT(le.id) = 0`
    )
    .all(...userParams) as Array<{ id: string }>;

  for (const row of completedWithoutLedger) {
    discrepancies.push({
      code: "COMPLETED_WITHOUT_LEDGER",
      entityId: row.id,
      details: `Completed transaction ${row.id} has no ledger entries.`,
    });
  }

  // 2. Orphaned ledger entries (missing transaction)
  const orphanedLedger = db
    .prepare(
      `SELECT le.id
       FROM ledger_entries le
       LEFT JOIN transactions t ON t.id = le.transaction_id
       WHERE t.id IS NULL`
    )
    .all() as Array<{ id: string }>;

  for (const row of orphanedLedger) {
    discrepancies.push({
      code: "ORPHANED_LEDGER_ENTRY",
      entityId: row.id,
      details: `Ledger entry ${row.id} references a missing transaction.`,
    });
  }

  // 3. Negative account balance check
  for (const acc of accounts) {
    const balRow = db
      .prepare(
        `SELECT COALESCE(SUM(amount_minor), 0) AS bal FROM ledger_entries WHERE account_id = ?`
      )
      .get(acc.id) as { bal: number };
    if (Number(balRow.bal) < 0) {
      discrepancies.push({
        code: "NEGATIVE_ACCOUNT_BALANCE",
        entityId: acc.id,
        details: `Account ${acc.id} (${acc.currency}) has negative ledger balance: ${balRow.bal}.`,
      });
    }
  }

  return {
    ok: discrepancies.length === 0,
    checkedAt: new Date().toISOString(),
    summary: {
      accountsChecked: accounts.length,
      transactionsChecked: transactions.length,
      ledgerEntriesChecked: Number(ledgerCountRow.cnt),
      discrepancyCount: discrepancies.length,
    },
    discrepancies,
  };
}
