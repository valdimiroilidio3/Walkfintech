import crypto from "node:crypto";
import { getDb } from "@/lib/db";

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

// Per-user DEMO crypto wallet balance in cents (starts at $0.00 — user must fund from main USD account)
const userCryptoWalletCentsStore = new Map<string, number>();
const userPositionsStore = new Map<string, Map<string, DemoPosition>>();
const userOrdersStore = new Map<string, DemoOrderRecord[]>();
const idempotencyStore = new Map<string, DemoOrderRecord>();

function getUserUsdAccount(userId: string): { id: string; balanceMinor: number } | null {
  const db = getDb();
  const row = db
    .prepare("SELECT id, balance_minor FROM accounts WHERE user_id = ? AND currency = 'USD' LIMIT 1")
    .get(userId) as { id: string; balance_minor: number } | undefined;
  return row ? { id: row.id, balanceMinor: row.balance_minor } : null;
}

export function getUserDemoPortfolio(userId: string) {
  const usdAccount = getUserUsdAccount(userId);
  const bankUsdBalance = usdAccount ? Number((usdAccount.balanceMinor / 100).toFixed(2)) : 0;
  const walletCents = userCryptoWalletCentsStore.get(userId) ?? 0;
  const cashUsd = Number((walletCents / 100).toFixed(2));
  const posMap = userPositionsStore.get(userId) ?? new Map<string, DemoPosition>();
  const orders = userOrdersStore.get(userId) ?? [];

  const positions = Array.from(posMap.values())
    .filter((p) => p.quantity > 0)
    .map((p) => {
      const asset = DEMO_MARKET_ASSETS.find((a) => a.symbol === p.symbol);
      const currentPrice = asset?.priceUsd ?? p.avgCostUsd;
      const marketValueUsd = p.quantity * currentPrice;
      const costBasisUsd = p.quantity * p.avgCostUsd;
      const unrealizedPnlUsd = marketValueUsd - costBasisUsd;
      return {
        ...p,
        currentPriceUsd: currentPrice,
        marketValueUsd,
        unrealizedPnlUsd,
      };
    });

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

export function transferBetweenBankAndCryptoWallet(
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

  const db = getDb();
  const currentWalletCents = userCryptoWalletCentsStore.get(userId) ?? 0;

  if (input.direction === "deposit") {
    if (usdAccount.balanceMinor < amountCents) {
      throw new Error("Saldo insuficiente na conta principal USD.");
    }
    const result = db
      .prepare("UPDATE accounts SET balance_minor = balance_minor - ? WHERE id = ? AND balance_minor >= ?")
      .run(amountCents, usdAccount.id, amountCents);
    if (result.changes === 0) {
      throw new Error("Saldo insuficiente na conta principal USD.");
    }
    userCryptoWalletCentsStore.set(userId, currentWalletCents + amountCents);
  } else {
    if (currentWalletCents < amountCents) {
      throw new Error("Saldo insuficiente na carteira de criptomoedas.");
    }
    db.prepare("UPDATE accounts SET balance_minor = balance_minor + ? WHERE id = ?").run(
      amountCents,
      usdAccount.id,
    );
    userCryptoWalletCentsStore.set(userId, currentWalletCents - amountCents);
  }

  return getUserDemoPortfolio(userId);
}

export function executeDemoMarketOrder(
  userId: string,
  input: {
    symbol: string;
    side: "buy" | "sell";
    orderType: "market" | "limit";
    quantity: number;
    limitPriceUsd?: number;
    idempotencyKey?: string;
  },
): DemoOrderRecord {
  if (!LIVE_PAYMENTS_BLOCKED) {
    throw new Error("Configuração de segurança inválida.");
  }

  if (input.idempotencyKey && idempotencyStore.has(input.idempotencyKey)) {
    return idempotencyStore.get(input.idempotencyKey)!;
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

  const walletCents = userCryptoWalletCentsStore.get(userId) ?? 0;
  let posMap = userPositionsStore.get(userId);
  if (!posMap) {
    posMap = new Map();
    userPositionsStore.set(userId, posMap);
  }

  const existing = posMap.get(asset.symbol) ?? {
    symbol: asset.symbol,
    quantity: 0,
    avgCostUsd: 0,
  };

  if (input.side === "buy") {
    const totalCostCents = Math.round((grossUsd + feeUsd) * 100);
    if (walletCents < totalCostCents) {
      throw new Error(
        "Saldo insuficiente na carteira cripto. Transfira fundos da conta principal primeiro.",
      );
    }
    userCryptoWalletCentsStore.set(userId, walletCents - totalCostCents);

    const newQty = existing.quantity + input.quantity;
    const newAvgCost =
      (existing.quantity * existing.avgCostUsd + grossUsd) / newQty;
    posMap.set(asset.symbol, {
      symbol: asset.symbol,
      quantity: Number(newQty.toFixed(8)),
      avgCostUsd: Number(newAvgCost.toFixed(4)),
    });
  } else {
    if (existing.quantity < input.quantity) {
      throw new Error("Quantidade insuficiente para venda DEMO.");
    }
    const netProceedsCents = Math.max(0, Math.round((grossUsd - feeUsd) * 100));
    userCryptoWalletCentsStore.set(userId, walletCents + netProceedsCents);

    const newQty = Number((existing.quantity - input.quantity).toFixed(8));
    posMap.set(asset.symbol, {
      symbol: asset.symbol,
      quantity: newQty,
      avgCostUsd: newQty > 0 ? existing.avgCostUsd : 0,
    });
  }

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
    createdAt: new Date().toISOString(),
  };

  const orders = userOrdersStore.get(userId) ?? [];
  orders.unshift(order);
  userOrdersStore.set(userId, orders);

  if (input.idempotencyKey) {
    idempotencyStore.set(input.idempotencyKey, order);
  }

  return order;
}
