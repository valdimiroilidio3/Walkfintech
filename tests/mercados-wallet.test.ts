import { describe, expect, it } from "vitest";
import crypto from "node:crypto";
import { getDb } from "@/lib/db";
import { creditSyntheticDemoFunds } from "@/lib/services/ledger.service";
import {
  executeDemoMarketOrder,
  getUserDemoPortfolio,
  transferBetweenBankAndCryptoWallet,
} from "@/lib/services/mercados.service";

function createTestUserWithUsdAccount(balanceUsd: number) {
  const db = getDb();
  const userId = `usr_test_${crypto.randomUUID()}`;
  const accountId = `acc_test_${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  db.prepare(
    "INSERT INTO users (id, email, password_hash, full_name, email_verified, created_at, updated_at) VALUES (?, ?, ?, ?, 1, ?, ?)",
  ).run(userId, `${userId}@test.local`, "hash", "Test User", now, now);

  db.prepare(
    "INSERT INTO accounts (id, user_id, currency, account_number, status, is_primary, created_at) VALUES (?, ?, 'USD', ?, 'active', 0, ?)",
  ).run(accountId, userId, `WALK-USD-${crypto.randomUUID().slice(0, 8)}`, now);

  creditSyntheticDemoFunds({
    userId,
    currency: "USD",
    amountMinor: Math.round(balanceUsd * 100),
    note: "Initial test USD balance",
  });

  return { userId, accountId };
}

describe("Mercados Crypto Wallet & SQLite Persistence", () => {
  it("starts crypto wallet at $0.00 and blocks buying before funding from main USD account", async () => {
    const { userId } = createTestUserWithUsdAccount(1000);
    const initial = await getUserDemoPortfolio(userId);
    expect(initial.cashUsd).toBe(0);
    expect(initial.bankUsdBalance).toBe(1000);

    await expect(
      executeDemoMarketOrder(userId, {
        symbol: "BTC",
        side: "buy",
        orderType: "market",
        quantity: 0.001,
      }),
    ).rejects.toThrow(/Saldo insuficiente na carteira cripto/i);
  });

  it("transfers funds between main USD account and crypto wallet, executes order, and withdraws back", async () => {
    const { userId } = createTestUserWithUsdAccount(1000);

    const funded = await transferBetweenBankAndCryptoWallet(userId, {
      direction: "deposit",
      amountUsd: 500,
    });
    expect(funded.cashUsd).toBe(500);
    expect(funded.bankUsdBalance).toBe(500);

    const order = await executeDemoMarketOrder(userId, {
      symbol: "SOL",
      side: "buy",
      orderType: "market",
      quantity: 1,
      idempotencyKey: `idem_${crypto.randomUUID()}`,
    });
    expect(order.symbol).toBe("SOL");
    expect(order.status).toBe("filled");

    const afterOrder = await getUserDemoPortfolio(userId);
    expect(afterOrder.positions.length).toBe(1);
    expect(afterOrder.positions[0].symbol).toBe("SOL");
    expect(afterOrder.orders.length).toBe(1);

    const withdrawn = await transferBetweenBankAndCryptoWallet(userId, {
      direction: "withdraw",
      amountUsd: 100,
    });
    expect(withdrawn.bankUsdBalance).toBe(600);
  });
});
