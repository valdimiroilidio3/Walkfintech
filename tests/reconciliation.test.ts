import { describe, expect, it, beforeEach } from "vitest";
import { getDb } from "../src/lib/db";
import { runLedgerReconciliation } from "../src/lib/services/reconciliation.service";

describe("Phase 3: Ledger Reconciliation Service", () => {
  beforeEach(() => {
    process.env.WALK_DB_PATH = ":memory:";
  });

  it("passes reconciliation on a clean ledger with balanced entries", () => {
    const db = getDb();
    const now = new Date().toISOString();
    db.prepare(
      `INSERT OR IGNORE INTO users (id, email, password_hash, full_name, created_at, updated_at)
       VALUES ('u-rec-1', 'rec1@walk.test', 'hash', 'Rec One', ?, ?)`
    ).run(now, now);
    db.prepare(
      `INSERT OR IGNORE INTO accounts (id, user_id, currency, account_number, status, is_primary, created_at)
       VALUES ('acc-rec-1', 'u-rec-1', 'EUR', 'PT500000000000000000001', 'active', 1, ?)`
    ).run(now);

    const report = runLedgerReconciliation("u-rec-1");
    expect(report.ok).toBe(true);
    expect(report.summary.discrepancyCount).toBe(0);
    expect(report.summary.accountsChecked).toBe(1);
  });

  it("detects completed transactions without ledger entries", () => {
    const db = getDb();
    const now = new Date().toISOString();
    db.prepare(
      `INSERT OR IGNORE INTO users (id, email, password_hash, full_name, created_at, updated_at)
       VALUES ('u-rec-2', 'rec2@walk.test', 'hash', 'Rec Two', ?, ?)`
    ).run(now, now);
    db.prepare(
      `INSERT OR IGNORE INTO accounts (id, user_id, currency, account_number, status, is_primary, created_at)
       VALUES ('acc-rec-2', 'u-rec-2', 'EUR', 'PT500000000000000000002', 'active', 1, ?)`
    ).run(now);

    db.prepare(
      `INSERT INTO transactions (
        id, reference, user_id, account_id, currency, direction, type, status,
        amount_minor, fee_minor, category, title, counterparty_name, is_simulated, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 'debit', 'transfer_out', 'completed', 500, 0, 'transfer', 'Ghost', 'Ghost', 1, ?, ?)`
    ).run("tx-ghost-1", "REF-GHOST-1", "u-rec-2", "acc-rec-2", "EUR", now, now);

    const report = runLedgerReconciliation("u-rec-2");
    expect(report.ok).toBe(false);
    expect(
      report.discrepancies.some(
        (d) => d.code === "COMPLETED_WITHOUT_LEDGER" && d.entityId === "tx-ghost-1"
      )
    ).toBe(true);
  });
});
