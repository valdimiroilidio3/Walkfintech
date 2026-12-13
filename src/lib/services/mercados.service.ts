import crypto from "node:crypto";
import { getDb } from "@/lib/db";
import {
  queryPostgres,
  resolvePostgresConnectionString,
  withPostgresTransaction,
} from "@/lib/db/postgres";
import {
  getUserAccountByCurrency,
  postBalancedLedgerEntries,
} from "@/lib/services/ledger.service";

export const LIVE_PAYMENTS_BLOCKED = true as const;
export const DEMO_FEE_RATE = 0.001; // 0.1% simulated DEMO fee

export interface MarketAssetInfo {
  symbol: string;
  name: string;
  category: "crypto" | "stock" | "tokenized";
  priceUsd: number;
  change24hPct: number;
}

export const DEMO_MARKET_ASSETS: MarketAssetInfo[] = [
  { symbol: "BTC", name: "Bitcoin", category: "crypto", priceUsd: 64345.82, change24hPct: 2.14 },
  { symbol: "ETH", name: "Ethereum", category: "crypto", priceUsd: 3420.5, change24hPct: 1.68 },
  { symbol: "SOL", name: "Solana", category: "crypto", priceUsd: 168.4, change24hPct: 4.25 },
  { symbol: "ADA", name: "Cardano", category: "crypto", priceUsd: 0.48, change24hPct: -1.12 },
  { symbol: "AAPLX", name: "Apple (Tokenized)", category: "tokenized", priceUsd: 228.15, change24hPct: 0.85 },
  { symbol: "NVDAX", name: "NVIDIA (Tokenized)", category: "tokenized", priceUsd: 138.9, change24hPct: 3.1 },
];

export interface DemoPosition {
  symbol: string;
  quantity: number;
  avgCostUsd: number;
}

export interface DemoOrderRecord {
  id: string;
  userId: string;
  symbol: string;
  side: "buy" | "sell";
  orderType: "market" | "limit";
  quantity: number;
  priceUsd: number;
  feeUsd: number;
  totalUsd: number;
  status: "filled";
  createdAt: string;
}

function ensureMercadosTables() {
  const db = getDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS crypto_wallets (
      user_id TEXT PRIMARY KEY,
      balance_cents INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS crypto_positions (
      user_id TEXT NOT NULL,
      symbol TEXT NOT NULL,
      quantity REAL NOT NULL DEFAULT 0,
      avg_cost_usd REAL NOT NULL DEFAULT 0,
      PRIMARY KEY (user_id, symbol)
    );
    CREATE TABLE IF NOT EXISTS crypto_orders (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      symbol TEXT NOT NULL,
      side TEXT NOT NULL,
      order_type TEXT NOT NULL,
      quantity REAL NOT NULL,
      price_usd REAL NOT NULL,
      fee_usd REAL NOT NULL,
      total_usd REAL NOT NULL,
      status TEXT NOT NULL,
      idempotency_key TEXT UNIQUE,
      created_at TEXT NOT NULL
    );
  `);
}

function getCryptoWalletCents(userId: string): number {
  ensureMercadosTables();
  const db = getDb();
  const row = db
    .prepare("SELECT balance_cents FROM crypto_wallets WHERE user_id = ?")
    .get(userId) as { balance_cents: number } | undefined;
  return row ? row.balance_cents : 0;
}

function getUserUsdAccount(userId: string): { id: string; balanceMinor: number } | null {
  const acc = getUserAccountByCurrency(userId, "USD");
  return acc ? { id: acc.id, balanceMinor: acc.balanceMinor } : null;
}

export async function getUserDemoPortfolio(userId: string) {
  const usePg = Boolean(resolvePostgresConnectionString().url);
  const usdAccount = getUserUsdAccount(userId);
  const bankUsdBalance = usdAccount ? Number((usdAccount.balanceMinor / 100).toFixed(2)) : 0;

  let walletCents = 0;
  let posRows: Array<{ symbol: string; quantity: number; avg_cost_usd: number }> = [];
  let orderRows: Array<{
    id: string;
    user_id: string;
    symbol: string;
    side: "buy" | "sell";
    order_type: "market" | "limit";
    quantity: number;
    price_usd: number;
    fee_usd: number;
    total_usd: number;
    status: "filled";
    created_at: string;
  }> = [];

  if (usePg) {
    const wRes = await queryPostgres<{ balance_cents: string | number }>(
      "SELECT balance_cents FROM crypto_wallets WHERE user_id = $1",
      [userId],
    );
    walletCents = wRes.rows[0] ? Number(wRes.rows[0].balance_cents) : 0;

    const pRes = await queryPostgres<{ symbol: string; quantity: number; avg_cost_usd: number }>(
      "SELECT symbol, quantity, avg_cost_usd FROM crypto_positions WHERE user_id = $1 AND quantity > 0",
      [userId],
    );
    posRows = pRes.rows.map((r) => ({
      symbol: r.symbol,
      quantity: Number(r.quantity),
      avg_cost_usd: Number(r.avg_cost_usd),
    }));

    const oRes = await queryPostgres<{
      id: string;
      user_id: string;
      symbol: string;
      side: "buy" | "sell";
      order_type: "market" | "limit";
      quantity: number;
      price_usd: number;
      fee_usd: number;
      total_usd: number;
      status: "filled";
      created_at: string;
    }>(
      "SELECT id, user_id, symbol, side, order_type, quantity, price_usd, fee_usd, total_usd, status, created_at FROM crypto_orders WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50",
      [userId],
    );
    orderRows = oRes.rows.map((o) => ({
      ...o,
      quantity: Number(o.quantity),
      price_usd: Number(o.price_usd),
      fee_usd: Number(o.fee_usd),
      total_usd: Number(o.total_usd),
      created_at: new Date(o.created_at).toISOString(),
    }));
  } else {
    ensureMercadosTables();
    const db = getDb();
    walletCents = getCryptoWalletCents(userId);
    posRows = db
      .prepare("SELECT symbol, quantity, avg_cost_usd FROM crypto_positions WHERE user_id = ? AND quantity > 0")
      .all(userId) as Array<{ symbol: string; quantity: number; avg_cost_usd: number }>;
    orderRows = db
      .prepare(
        "SELECT id, user_id, symbol, side, order_type, quantity, price_usd, fee_usd, total_usd, status, created_at FROM crypto_orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 50",
      )
      .all(userId) as typeof orderRows;
  }

  const cashUsd = Number((walletCents / 100).toFixed(2));

  const positions = posRows.map((p) => {
    const asset = DEMO_MARKET_ASSETS.find((a) => a.symbol === p.symbol);
    const currentPrice = asset?.priceUsd ?? p.avg_cost_usd;
    const marketValueUsd = p.quantity * currentPrice;
    const costBasisUsd = p.quantity * p.avg_cost_usd;
    const unrealizedPnlUsd = marketValueUsd - costBasisUsd;
    return {
      symbol: p.symbol,
      quantity: p.quantity,
      avgCostUsd: p.avg_cost_usd,
      currentPriceUsd: currentPrice,
      marketValueUsd,
      unrealizedPnlUsd,
    };
  });

  const orders: DemoOrderRecord[] = orderRows.map((o) => ({
    id: o.id,
    userId: o.user_id,
    symbol: o.symbol,
    side: o.side,
    orderType: o.order_type,
    quantity: o.quantity,
    priceUsd: o.price_usd,
    feeUsd: o.fee_usd,
    totalUsd: o.total_usd,
    status: o.status,
    createdAt: o.created_at,
  }));

  const assetsValueUsd = positions.reduce((sum, p) => sum + p.marketValueUsd, 0);
  const totalPortfolioUsd = cashUsd + assetsValueUsd;

  return {
    cashUsd,
    bankUsdBalance,
    assetsValueUsd,
    totalPortfolioUsd,
    positions,
    orders: orders.slice(0, 50),
    demoMode: true as const,
    livePaymentsBlocked: LIVE_PAYMENTS_BLOCKED,
  };
}

export async function transferBetweenBankAndCryptoWallet(
  userId: string,
  input: { direction: "deposit" | "withdraw"; amountUsd: number },
) {
  if (!Number.isFinite(input.amountUsd) || input.amountUsd <= 0) {
    throw new Error("Montante inválido.");
  }
  const amountCents = Math.round(input.amountUsd * 100);
  if (amountCents <= 0) {
    throw new Error("Montante inválido.");
  }

  const usdAccount = getUserUsdAccount(userId);
  if (!usdAccount) {
    throw new Error("Conta bancária USD não encontrada.");
  }

  const usePg = Boolean(resolvePostgresConnectionString().url);
  const now = new Date().toISOString();

  if (usePg) {
    await withPostgresTransaction(async (client) => {
      const wRes = await client.query<{ balance_cents: string | number }>(
        "SELECT balance_cents FROM crypto_wallets WHERE user_id = $1 FOR UPDATE",
        [userId],
      );
      const currentWalletCents = wRes.rows[0] ? Number(wRes.rows[0].balance_cents) : 0;

      if (input.direction === "deposit") {
        if (usdAccount.balanceMinor < amountCents) {
          throw new Error("Saldo insuficiente na conta principal USD.");
        }
        await client.query(
          "INSERT INTO crypto_wallets (user_id, balance_cents, updated_at) VALUES ($1, $2, $3) ON CONFLICT(user_id) DO UPDATE SET balance_cents = crypto_wallets.balance_cents + EXCLUDED.balance_cents, updated_at = EXCLUDED.updated_at",
          [userId, amountCents, now],
        );
      } else {
        if (currentWalletCents < amountCents) {
          throw new Error("Saldo insuficiente na carteira de criptomoedas.");
        }
        await client.query(
          "UPDATE crypto_wallets SET balance_cents = balance_cents - $1, updated_at = $2 WHERE user_id = $3",
          [amountCents, now, userId],
        );
      }
    });
    return getUserDemoPortfolio(userId);
  }

  const db = getDb();
  ensureMercadosTables();

  db.exec("BEGIN IMMEDIATE");
  try {
    const currentWalletCents = getCryptoWalletCents(userId);
    if (input.direction === "deposit") {
      if (usdAccount.balanceMinor < amountCents) {
        throw new Error("Saldo insuficiente na conta principal USD.");
      }
      const txId = `tx_crypto_dep_${crypto.randomUUID()}`;
      db.prepare(
        "INSERT INTO transactions (id, user_id, account_id, reference, type, direction, category, status, amount_minor, currency, title, description, counterparty_name, created_at, updated_at) VALUES (?, ?, ?, ?, 'transfer', 'debit', 'transfer', 'completed', ?, 'USD', 'Carteira Cripto (DEMO)', 'Transferência da Conta Principal para Carteira Cripto', 'WALK Crypto Wallet (DEMO)', ?, ?)",
      ).run(txId, userId, usdAccount.id, txId, amountCents, now, now);
      postBalancedLedgerEntries(
        db,
        txId,
        [
          {
            accountId: usdAccount.id,
            systemAccountCode: null,
            currency: "USD",
            amountMinor: -amountCents,
          },
          {
            accountId: null,
            systemAccountCode: "DEMO_CRYPTO_VAULT_USD",
            currency: "USD",
            amountMinor: amountCents,
          },
        ],
        now,
      );
      db.prepare(
        "INSERT INTO crypto_wallets (user_id, balance_cents, updated_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET balance_cents = balance_cents + excluded.balance_cents, updated_at = excluded.updated_at",
      ).run(userId, amountCents, now);
    } else {
      if (currentWalletCents < amountCents) {
        throw new Error("Saldo insuficiente na carteira de criptomoedas.");
      }
      db.prepare("UPDATE crypto_wallets SET balance_cents = balance_cents - ?, updated_at = ? WHERE user_id = ?").run(
        amountCents,
        now,
        userId,
      );
      const txId = `tx_crypto_wd_${crypto.randomUUID()}`;
      db.prepare(
        "INSERT INTO transactions (id, user_id, account_id, reference, type, direction, category, status, amount_minor, currency, title, description, counterparty_name, created_at, updated_at) VALUES (?, ?, ?, ?, 'transfer', 'credit', 'transfer', 'completed', ?, 'USD', 'Carteira Cripto (DEMO)', 'Levantamento da Carteira Cripto para Conta Principal', 'WALK Crypto Wallet (DEMO)', ?, ?)",
      ).run(txId, userId, usdAccount.id, txId, amountCents, now, now);
      postBalancedLedgerEntries(
        db,
        txId,
        [
          {
            accountId: null,
            systemAccountCode: "DEMO_CRYPTO_VAULT_USD",
            currency: "USD",
            amountMinor: -amountCents,
          },
          {
            accountId: usdAccount.id,
            systemAccountCode: null,
            currency: "USD",
            amountMinor: amountCents,
          },
        ],
        now,
      );
    }
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  return getUserDemoPortfolio(userId);
}

export async function executeDemoMarketOrder(
  userId: string,
  input: {
    symbol: string;
    side: "buy" | "sell";
    orderType: "market" | "limit";
    quantity: number;
    limitPriceUsd?: number;
    idempotencyKey?: string;
  },
): Promise<DemoOrderRecord> {
  if (!LIVE_PAYMENTS_BLOCKED) {
    throw new Error("Configuração de segurança inválida.");
  }

  ensureMercadosTables();
  const db = getDb();

  if (input.idempotencyKey) {
    const existingOrder = db
      .prepare(
        "SELECT id, user_id, symbol, side, order_type, quantity, price_usd, fee_usd, total_usd, status, created_at FROM crypto_orders WHERE idempotency_key = ?",
      )
      .get(input.idempotencyKey) as
      | {
          id: string;
          user_id: string;
          symbol: string;
          side: "buy" | "sell";
          order_type: "market" | "limit";
          quantity: number;
          price_usd: number;
          fee_usd: number;
          total_usd: number;
          status: "filled";
          created_at: string;
        }
      | undefined;
    if (existingOrder) {
      return {
        id: existingOrder.id,
        userId: existingOrder.user_id,
        symbol: existingOrder.symbol,
        side: existingOrder.side,
        orderType: existingOrder.order_type,
        quantity: existingOrder.quantity,
        priceUsd: existingOrder.price_usd,
        feeUsd: existingOrder.fee_usd,
        totalUsd: existingOrder.total_usd,
        status: existingOrder.status,
        createdAt: existingOrder.created_at,
      };
    }
  }

  const asset = DEMO_MARKET_ASSETS.find((a) => a.symbol === input.symbol);
  if (!asset) {
    throw new Error("Ativo não suportado.");
  }
  if (!Number.isFinite(input.quantity) || input.quantity <= 0) {
    throw new Error("Quantidade inválida.");
  }

  const execPrice =
    input.orderType === "limit" && input.limitPriceUsd && input.limitPriceUsd > 0
      ? input.limitPriceUsd
      : asset.priceUsd;

  const grossUsd = input.quantity * execPrice;
  const feeUsd = Number((grossUsd * DEMO_FEE_RATE).toFixed(4));

  const now = new Date().toISOString();
  const order: DemoOrderRecord = {
    id: `ord_${crypto.randomUUID()}`,
    userId,
    symbol: asset.symbol,
    side: input.side,
    orderType: input.orderType,
    quantity: input.quantity,
    priceUsd: execPrice,
    feeUsd,
    totalUsd: Number((input.side === "buy" ? grossUsd + feeUsd : grossUsd - feeUsd).toFixed(2)),
    status: "filled",
    createdAt: now,
  };

  db.exec("BEGIN IMMEDIATE");
  try {
    const walletCents = getCryptoWalletCents(userId);
    const posRow = db
      .prepare("SELECT quantity, avg_cost_usd FROM crypto_positions WHERE user_id = ? AND symbol = ?")
      .get(userId, asset.symbol) as { quantity: number; avg_cost_usd: number } | undefined;
    const existing = posRow
      ? { symbol: asset.symbol, quantity: posRow.quantity, avgCostUsd: posRow.avg_cost_usd }
      : { symbol: asset.symbol, quantity: 0, avgCostUsd: 0 };

    if (input.side === "buy") {
      const totalCostCents = Math.round((grossUsd + feeUsd) * 100);
      if (walletCents < totalCostCents) {
        throw new Error(
          "Saldo insuficiente na carteira cripto. Transfira fundos da conta principal primeiro.",
        );
      }
      db.prepare("UPDATE crypto_wallets SET balance_cents = balance_cents - ?, updated_at = ? WHERE user_id = ?").run(
        totalCostCents,
        now,
        userId,
      );

      const newQty = Number((existing.quantity + input.quantity).toFixed(8));
      const newAvgCost = Number(((existing.quantity * existing.avgCostUsd + grossUsd) / newQty).toFixed(4));
      db.prepare(
        "INSERT INTO crypto_positions (user_id, symbol, quantity, avg_cost_usd) VALUES (?, ?, ?, ?) ON CONFLICT(user_id, symbol) DO UPDATE SET quantity = excluded.quantity, avg_cost_usd = excluded.avg_cost_usd",
      ).run(userId, asset.symbol, newQty, newAvgCost);
    } else {
      if (existing.quantity < input.quantity) {
        throw new Error("Quantidade insuficiente para venda DEMO.");
      }
      const netProceedsCents = Math.max(0, Math.round((grossUsd - feeUsd) * 100));
      db.prepare(
        "INSERT INTO crypto_wallets (user_id, balance_cents, updated_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET balance_cents = balance_cents + excluded.balance_cents, updated_at = excluded.updated_at",
      ).run(userId, netProceedsCents, now);

      const newQty = Number((existing.quantity - input.quantity).toFixed(8));
      const newAvgCost = newQty > 0 ? existing.avgCostUsd : 0;
      db.prepare(
        "INSERT INTO crypto_positions (user_id, symbol, quantity, avg_cost_usd) VALUES (?, ?, ?, ?) ON CONFLICT(user_id, symbol) DO UPDATE SET quantity = excluded.quantity, avg_cost_usd = excluded.avg_cost_usd",
      ).run(userId, asset.symbol, newQty, newAvgCost);
    }

    db.prepare(
      "INSERT INTO crypto_orders (id, user_id, symbol, side, order_type, quantity, price_usd, fee_usd, total_usd, status, idempotency_key, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ).run(
      order.id,
      order.userId,
      order.symbol,
      order.side,
      order.orderType,
      order.quantity,
      order.priceUsd,
      order.feeUsd,
      order.totalUsd,
      order.status,
      input.idempotencyKey ?? null,
      order.createdAt,
    );
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  return order;
}
