import { beforeEach, describe, expect, it } from "vitest";
import { resetDbConnectionForTests } from "@/lib/db";
import { DEMO_USER_EMAIL, ensureDemoSeeded } from "@/lib/db/seed";
import { getDb } from "@/lib/db";
import {
  creditSyntheticDemoFunds,
  getUserAccounts,
  verifyGlobalLedgerInvariant,
} from "@/lib/services/ledger.service";
import { createPersistedFxQuote, executeFxQuote } from "@/lib/services/fx.service";
import {
  createTransfer,
  resolvePendingTransfer,
} from "@/lib/services/transfer.service";
import { getDashboardAnalytics } from "@/lib/services/finance.service";
import { listBeneficiaries } from "@/lib/services/user.service";

function getDemoUserId(): string {
  const db = getDb();
  const row = db
    .prepare("SELECT id FROM users WHERE email = ?")
    .get(DEMO_USER_EMAIL) as { id: string };
  return row.id;
}

describe("Double-Entry Ledger, FX Settlement, Transfers & Idempotency", () => {
  beforeEach(() => {
    process.env.WALK_DB_PATH = ":memory:";
    resetDbConnectionForTests();
    ensureDemoSeeded();
  });

  it("seeds balanced double-entry demo accounts matching exact showcase balances", () => {
    const userId = getDemoUserId();
    const accounts = getUserAccounts(userId);
    const byCurrency = Object.fromEntries(
      accounts.map((a) => [a.currency, a.balanceMinor])
    );

    expect(byCurrency.EUR).toBe(325000); // 3.250,00 EUR
    expect(byCurrency.USD).toBe(110000); // 1.100,00 USD
    expect(byCurrency.GBP).toBe(75000); // 750,00 GBP
    expect(byCurrency.MZN).toBe(4200000); // 42.000,00 MZN

    const invariant = verifyGlobalLedgerInvariant();
    expect(invariant.balanced).toBe(true);
    expect(invariant.imbalancedGroups).toHaveLength(0);
  });

  it("executes FX conversion atomically with idempotency and rejects expired quotes", () => {
    const userId = getDemoUserId();
    const before = Object.fromEntries(
      getUserAccounts(userId).map((a) => [a.currency, a.balanceMinor])
    );

    const t0 = new Date("2026-11-29T10:00:00.000Z");
    const quote = createPersistedFxQuote({
      userId,
      fromCurrency: "EUR",
      toCurrency: "MZN",
      sourceAmountMinor: 10000, // 100.00 EUR
      now: t0,
    });

    // Expired quote must fail
    expect(() =>
      executeFxQuote({
        userId,
        quoteId: quote.id,
        now: new Date("2026-11-29T10:02:00.000Z"),
      })
    ).toThrow(/expirou/i);

    // Fresh quote executes cleanly and respects idempotency key on retry
    const freshQuote = createPersistedFxQuote({
      userId,
      fromCurrency: "EUR",
      toCurrency: "MZN",
      sourceAmountMinor: 10000,
      now: t0,
    });

    const first = executeFxQuote({
      userId,
      quoteId: freshQuote.id,
      idempotencyKey: "fx-idem-001",
      now: new Date("2026-11-29T10:00:15.000Z"),
    });
    expect(first.replayedFromIdempotency).toBe(false);

    // Retry with same idempotency key returns original result WITHOUT double-debiting
    const retry = executeFxQuote({
      userId,
      quoteId: freshQuote.id,
      idempotencyKey: "fx-idem-001",
      now: new Date("2026-11-29T10:00:20.000Z"),
    });
    expect(retry.replayedFromIdempotency).toBe(true);
    expect(retry.reference).toBe(first.reference);

    const after = Object.fromEntries(
      getUserAccounts(userId).map((a) => [a.currency, a.balanceMinor])
    );
    expect(after.EUR).toBe(before.EUR - 10000);
    expect(after.MZN).toBe(before.MZN + freshQuote.estimatedReceiveMinor);

    expect(verifyGlobalLedgerInvariant().balanced).toBe(true);
  });

  it("enforces transfer idempotency, pending holds, reconciliation, timeout safety, and failure rollback", () => {
    const userId = getDemoUserId();
    const eurAcc = getUserAccounts(userId).find((a) => a.currency === "EUR")!;
    const bens = listBeneficiaries(userId);
    const sofiaPt = bens.find((b) => b.country === "Portugal")!;

    // 1. Success + idempotency replay
    const t1 = createTransfer({
      userId,
      kind: "beneficiary",
      fromAccountId: eurAcc.id,
      beneficiaryId: sofiaPt.id,
      amountMinor: 25000, // 250.00 EUR, SEPA PT fee = 0
      demoScenario: "success",
      idempotencyKey: "trf-idem-1",
    });
    expect(t1.status).toBe("completed");
    expect(t1.feeMinor).toBe(0);

    const t1Replay = createTransfer({
      userId,
      kind: "beneficiary",
      fromAccountId: eurAcc.id,
      beneficiaryId: sofiaPt.id,
      amountMinor: 25000,
      demoScenario: "success",
      idempotencyKey: "trf-idem-1",
    });
    expect(t1Replay.replayedFromIdempotency).toBe(true);
    expect(t1Replay.transactionId).toBe(t1.transactionId);

    let updatedEur = getUserAccounts(userId).find((a) => a.currency === "EUR")!;
    expect(updatedEur.balanceMinor).toBe(300000); // debited ONCE

    // 2. Timeout scenario -> stays PENDING (never assumed failed) and holds availableMinor
    const tTimeout = createTransfer({
      userId,
      kind: "beneficiary",
      fromAccountId: eurAcc.id,
      beneficiaryId: sofiaPt.id,
      amountMinor: 10000,
      demoScenario: "timeout_reconcile",
      idempotencyKey: "trf-idem-timeout",
    });
    expect(tTimeout.status).toBe("pending");
    expect(tTimeout.uncertainTimeout).toBe(true);

    updatedEur = getUserAccounts(userId).find((a) => a.currency === "EUR")!;
    expect(updatedEur.balanceMinor).toBe(300000); // ledger not yet debited
    expect(updatedEur.pendingDebitMinor).toBe(10000);
    expect(updatedEur.availableMinor).toBe(290000);

    // Cancel pending releases the hold
    const cancelled = resolvePendingTransfer({
      userId,
      transactionId: tTimeout.transactionId,
      action: "cancel",
    });
    expect(cancelled.status).toBe("cancelled");
    updatedEur = getUserAccounts(userId).find((a) => a.currency === "EUR")!;
    expect(updatedEur.availableMinor).toBe(300000);

    // 3. Pending -> Reconcile Settle posts balanced ledger entries
    const tPending = createTransfer({
      userId,
      kind: "beneficiary",
      fromAccountId: eurAcc.id,
      beneficiaryId: sofiaPt.id,
      amountMinor: 5000,
      demoScenario: "pending",
      idempotencyKey: "trf-idem-pending",
    });
    const settled = resolvePendingTransfer({
      userId,
      transactionId: tPending.transactionId,
      action: "settle",
    });
    expect(settled.status).toBe("completed");
    updatedEur = getUserAccounts(userId).find((a) => a.currency === "EUR")!;
    expect(updatedEur.balanceMinor).toBe(295000);

    // 4. Failed transfer leaves balance untouched
    const tFail = createTransfer({
      userId,
      kind: "beneficiary",
      fromAccountId: eurAcc.id,
      beneficiaryId: sofiaPt.id,
      amountMinor: 10000,
      demoScenario: "fail",
      idempotencyKey: "trf-idem-fail",
    });
    expect(tFail.status).toBe("failed");
    updatedEur = getUserAccounts(userId).find((a) => a.currency === "EUR")!;
    expect(updatedEur.balanceMinor).toBe(295000);

    expect(verifyGlobalLedgerInvariant().balanced).toBe(true);
  });

  it("derives dashboard analytics strictly from ledger balances and updates live", () => {
    const userId = getDemoUserId();
    const before = getDashboardAnalytics(userId, "EUR", 30);
    const sumAccounts = before.accounts.reduce(
      (s, a) => s + a.equivalentDisplayMinor,
      0
    );
    expect(before.totalBalanceDisplayMinor).toBe(sumAccounts);

    creditSyntheticDemoFunds({
      userId,
      currency: "EUR",
      amountMinor: 50000,
    });

    const after = getDashboardAnalytics(userId, "EUR", 30);
    expect(after.totalBalanceDisplayMinor).toBe(before.totalBalanceDisplayMinor + 50000);
    expect(verifyGlobalLedgerInvariant().balanced).toBe(true);
  });
});
