import crypto from "node:crypto";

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

// Per-user DEMO portfolio store (starts with $10,000.00 DEMO cash)
const userCashUsdStore = new Map<string, number>();
const userPositionsStore = new Map<string, Map<string, DemoPosition>>();
const userOrdersStore = new Map<string, DemoOrderRecord[]>();
const idempotencyStore = new Map<string, DemoOrderRecord>();

export function getUserDemoPortfolio(userId: string) {
  if (!userCashUsdStore.has(userId)) {
    userCashUsdStore.set(userId, 10000);
  }
  const cashUsd = userCashUsdStore.get(userId)!;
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
    assetsValueUsd,
    totalPortfolioUsd,
    positions,
    orders: orders.slice(0, 50),
    demoMode: true as const,
    livePaymentsBlocked: LIVE_PAYMENTS_BLOCKED,
  };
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

  if (!userCashUsdStore.has(userId)) {
    userCashUsdStore.set(userId, 10000);
  }
  const cashUsd = userCashUsdStore.get(userId)!;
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
    const totalCost = grossUsd + feeUsd;
    if (cashUsd < totalCost) {
      throw new Error("Saldo DEMO insuficiente para esta compra.");
    }
    const newQty = existing.quantity + input.quantity;
    const newAvgCost =
      (existing.quantity * existing.avgCostUsd + grossUsd) / newQty;
    userCashUsdStore.set(userId, Number((cashUsd - totalCost).toFixed(2)));
    posMap.set(asset.symbol, {
      symbol: asset.symbol,
      quantity: Number(newQty.toFixed(8)),
      avgCostUsd: Number(newAvgCost.toFixed(4)),
    });
  } else {
    if (existing.quantity < input.quantity) {
      throw new Error("Quantidade insuficiente para venda DEMO.");
    }
    const netProceeds = Math.max(0, grossUsd - feeUsd);
    const newQty = Number((existing.quantity - input.quantity).toFixed(8));
    userCashUsdStore.set(userId, Number((cashUsd + netProceeds).toFixed(2)));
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
