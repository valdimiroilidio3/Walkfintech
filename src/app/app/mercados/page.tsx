"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CandlestickChart,
  Layers,
  Search,
  Star,
  TrendingDown,
  TrendingUp,
} from "lucide-react";

type MarketMode = "free" | "pro";
type AssetFilter = "all" | "crypto" | "tokenized" | "favorites";
type Timeframe = "1H" | "24H" | "7D" | "1M";
type OrderSide = "buy" | "sell";
type OrderType = "market" | "limit";

interface MarketAsset {
  symbol: string;
  name: string;
  category: "crypto" | "tokenized";
  priceUsd: number;
  change24hPct: number;
  candles: { o: number; h: number; l: number; c: number; v: number }[];
}

interface DemoPosition {
  symbol: string;
  quantity: number;
  avgCostUsd: number;
  currentPriceUsd: number;
  marketValueUsd: number;
  unrealizedPnlUsd: number;
}

interface DemoOrderRecord {
  id: string;
  symbol: string;
  side: OrderSide;
  orderType: OrderType;
  quantity: number;
  priceUsd: number;
  feeUsd: number;
  totalUsd: number;
  status: "filled";
  createdAt: string;
}

const ASSETS: MarketAsset[] = [
  {
    symbol: "BTC",
    name: "Bitcoin",
    category: "crypto",
    priceUsd: 64345.82,
    change24hPct: 2.14,
    candles: [
      { o: 62800, h: 63400, l: 62500, c: 63200, v: 42 },
      { o: 63200, h: 63700, l: 62950, c: 63510, v: 58 },
      { o: 63510, h: 63650, l: 63000, c: 63180, v: 36 },
      { o: 63180, h: 63950, l: 63120, c: 63840, v: 64 },
      { o: 63840, h: 64480, l: 63710, c: 64345.82, v: 78 },
    ],
  },
  {
    symbol: "ETH",
    name: "Ethereum",
    category: "crypto",
    priceUsd: 3420.5,
    change24hPct: 1.68,
    candles: [
      { o: 3340, h: 3380, l: 3320, c: 3365, v: 50 },
      { o: 3365, h: 3410, l: 3350, c: 3390, v: 61 },
      { o: 3390, h: 3405, l: 3360, c: 3375, v: 40 },
      { o: 3375, h: 3435, l: 3370, c: 3412, v: 69 },
      { o: 3412, h: 3440, l: 3400, c: 3420.5, v: 72 },
    ],
  },
  {
    symbol: "SOL",
    name: "Solana",
    category: "crypto",
    priceUsd: 168.4,
    change24hPct: 4.25,
    candles: [
      { o: 159, h: 162, l: 158, c: 161.2, v: 45 },
      { o: 161.2, h: 164.5, l: 160.8, c: 163.9, v: 63 },
      { o: 163.9, h: 165.2, l: 162.5, c: 164.8, v: 52 },
      { o: 164.8, h: 167.9, l: 164.1, c: 167.1, v: 74 },
      { o: 167.1, h: 169.2, l: 166.5, c: 168.4, v: 80 },
    ],
  },
  {
    symbol: "ADA",
    name: "Cardano",
    category: "crypto",
    priceUsd: 0.48,
    change24hPct: -1.12,
    candles: [
      { o: 0.495, h: 0.5, l: 0.488, c: 0.49, v: 38 },
      { o: 0.49, h: 0.493, l: 0.484, c: 0.486, v: 44 },
      { o: 0.486, h: 0.489, l: 0.48, c: 0.482, v: 51 },
      { o: 0.482, h: 0.485, l: 0.478, c: 0.481, v: 39 },
      { o: 0.481, h: 0.484, l: 0.477, c: 0.48, v: 47 },
    ],
  },
  {
    symbol: "AAPLX",
    name: "Apple (Tokenized)",
    category: "tokenized",
    priceUsd: 228.15,
    change24hPct: 0.85,
    candles: [
      { o: 225.4, h: 226.8, l: 225.0, c: 226.2, v: 35 },
      { o: 226.2, h: 227.4, l: 225.9, c: 227.0, v: 42 },
      { o: 227.0, h: 227.9, l: 226.6, c: 227.5, v: 48 },
      { o: 227.5, h: 228.5, l: 227.1, c: 228.0, v: 55 },
      { o: 228.0, h: 228.6, l: 227.7, c: 228.15, v: 60 },
    ],
  },
  {
    symbol: "NVDAX",
    name: "NVIDIA (Tokenized)",
    category: "tokenized",
    priceUsd: 138.9,
    change24hPct: 3.1,
    candles: [
      { o: 133.5, h: 135.2, l: 133.1, c: 134.8, v: 54 },
      { o: 134.8, h: 136.4, l: 134.5, c: 136.0, v: 66 },
      { o: 136.0, h: 137.1, l: 135.6, c: 136.9, v: 59 },
      { o: 136.9, h: 138.4, l: 136.5, c: 138.1, v: 73 },
      { o: 138.1, h: 139.5, l: 137.8, c: 138.9, v: 82 },
    ],
  },
];

function fmtUsd(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: value < 10 ? 4 : 2,
    maximumFractionDigits: value < 10 ? 4 : 2,
  }).format(value);
}

export default function MercadosPage() {
  const [mode, setMode] = useState<MarketMode>("pro");
  const [filter, setFilter] = useState<AssetFilter>("all");
  const [search, setSearch] = useState("");
  const [favorites, setFavorites] = useState<string[]>(["BTC", "ETH"]);
  const [selectedSymbol, setSelectedSymbol] = useState("BTC");
  const [timeframe, setTimeframe] = useState<Timeframe>("1H");
  const [liveOffsetPct, setLiveOffsetPct] = useState(0);

  // Portfolio & Orders from server
  const [cashUsd, setCashUsd] = useState(0);
  const [bankUsdBalance, setBankUsdBalance] = useState(0);
  const [assetsValueUsd, setAssetsValueUsd] = useState(0);
  const [totalPortfolioUsd, setTotalPortfolioUsd] = useState(0);
  const [positions, setPositions] = useState<DemoPosition[]>([]);
  const [orders, setOrders] = useState<DemoOrderRecord[]>([]);
  const [loadingPortfolio, setLoadingPortfolio] = useState(true);

  // Crypto Wallet Transfer modal
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [walletDirection, setWalletDirection] = useState<"deposit" | "withdraw">("deposit");
  const [walletAmountInput, setWalletAmountInput] = useState("500");
  const [walletLoading, setWalletLoading] = useState(false);
  const [walletError, setWalletError] = useState<string | null>(null);

  // Order form
  const [side, setSide] = useState<OrderSide>("buy");
  const [orderType, setOrderType] = useState<OrderType>("market");
  const [quantityInput, setQuantityInput] = useState("0.05");
  const [limitPriceInput, setLimitPriceInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [orderSuccess, setOrderSuccess] = useState<string | null>(null);

  const loadPortfolio = useCallback(async () => {
    try {
      const res = await fetch("/api/mercados/orders", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setCashUsd(data.cashUsd ?? 0);
      setBankUsdBalance(data.bankUsdBalance ?? 0);
      setAssetsValueUsd(data.assetsValueUsd ?? 0);
      setTotalPortfolioUsd(data.totalPortfolioUsd ?? 0);
      setPositions(data.positions ?? []);
      setOrders(data.orders ?? []);
    } finally {
      setLoadingPortfolio(false);
    }
  }, []);

  useEffect(() => {
    void loadPortfolio();
  }, [loadPortfolio]);

  useEffect(() => {
    const timer = setInterval(() => {
      setLiveOffsetPct((prev) => {
        const delta = (Math.random() - 0.49) * 0.0025;
        return Math.max(-0.015, Math.min(0.015, prev + delta));
      });
    }, 2500);
    return () => clearInterval(timer);
  }, []);

  const selectedAsset = useMemo(() => {
    const base = ASSETS.find((a) => a.symbol === selectedSymbol) ?? ASSETS[0];
    const livePrice = Number(
      (base.priceUsd * (1 + liveOffsetPct)).toFixed(base.priceUsd < 10 ? 4 : 2),
    );
    const candles = base.candles.map((c, idx) =>
      idx === base.candles.length - 1
        ? { ...c, c: livePrice, h: Math.max(c.h, livePrice), l: Math.min(c.l, livePrice) }
        : c,
    );
    return { ...base, priceUsd: livePrice, candles };
  }, [selectedSymbol, liveOffsetPct]);

  const filteredAssets = useMemo(() => {
    return ASSETS.filter((a) => {
      if (filter === "crypto" && a.category !== "crypto") return false;
      if (filter === "tokenized" && a.category !== "tokenized") return false;
      if (filter === "favorites" && !favorites.includes(a.symbol)) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          a.symbol.toLowerCase().includes(q) ||
          a.name.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [filter, favorites, search]);

  function toggleFavorite(symbol: string) {
    setFavorites((prev) =>
      prev.includes(symbol) ? prev.filter((s) => s !== symbol) : [...prev, symbol],
    );
  }

  const execPrice =
    orderType === "limit" && Number(limitPriceInput) > 0
      ? Number(limitPriceInput)
      : selectedAsset.priceUsd;
  const qtyNum = Number(quantityInput) || 0;
  const grossUsd = qtyNum * execPrice;
  const feeUsd = grossUsd * 0.001;
  const totalEstimatedUsd = side === "buy" ? grossUsd + feeUsd : Math.max(0, grossUsd - feeUsd);

  async function handleWalletTransfer() {
    setWalletError(null);
    const amountUsd = Number(walletAmountInput);
    if (!Number.isFinite(amountUsd) || amountUsd <= 0) {
      setWalletError("Introduz um montante válido.");
      return;
    }
    setWalletLoading(true);
    try {
      const res = await fetch("/api/mercados/wallet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ direction: walletDirection, amountUsd }),
      });
      const data = await res.json();
      if (!res.ok) {
        setWalletError(data.error ?? "Erro ao transferir fundos.");
        return;
      }
      if (data.portfolio) {
        setCashUsd(data.portfolio.cashUsd);
        setBankUsdBalance(data.portfolio.bankUsdBalance ?? 0);
        setAssetsValueUsd(data.portfolio.assetsValueUsd);
        setTotalPortfolioUsd(data.portfolio.totalPortfolioUsd);
      }
      setWalletModalOpen(false);
    } catch {
      setWalletError("Erro de rede ao transferir fundos.");
    } finally {
      setWalletLoading(false);
    }
  }

  async function handleSubmitOrder() {
    setOrderError(null);
    setOrderSuccess(null);
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      setOrderError("Introduz uma quantidade válida.");
      return;
    }
    setSubmitting(true);
    try {
      const idempotencyKey = `mkt_${crypto.randomUUID()}`;
      const res = await fetch("/api/mercados/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          symbol: selectedAsset.symbol,
          side,
          orderType,
          quantity: qtyNum,
          limitPriceUsd:
            orderType === "limit" && Number(limitPriceInput) > 0
              ? Number(limitPriceInput)
              : undefined,
          idempotencyKey,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Erro ao executar ordem DEMO.");
      }
      if (data.portfolio) {
        setCashUsd(data.portfolio.cashUsd);
        setBankUsdBalance(data.portfolio.bankUsdBalance ?? 0);
        setAssetsValueUsd(data.portfolio.assetsValueUsd);
        setTotalPortfolioUsd(data.portfolio.totalPortfolioUsd);
        setPositions(data.portfolio.positions ?? []);
        setOrders(data.portfolio.orders ?? []);
      }
      setOrderSuccess(
        `Ordem DEMO executada: ${side === "buy" ? "Compra" : "Venda"} de ${qtyNum} ${selectedAsset.symbol} a ${fmtUsd(execPrice)}.`,
      );
    } catch (err) {
      setOrderError(
        err instanceof Error ? err.message : "Falha ao executar ordem DEMO.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  // Simulated order book derived from selectedAsset.priceUsd
  const orderBook = useMemo(() => {
    const p = selectedAsset.priceUsd;
    const step = p * 0.0008;
    const asks = Array.from({ length: 6 }, (_, i) => ({
      price: p + step * (6 - i),
      size: Number((0.45 + i * 0.22).toFixed(3)),
    }));
    const bids = Array.from({ length: 6 }, (_, i) => ({
      price: p - step * (i + 1),
      size: Number((0.52 + i * 0.19).toFixed(3)),
    }));
    return { asks, bids, spread: step * 2 };
  }, [selectedAsset.priceUsd]);

  return (
    <div className="w-full max-w-none space-y-5">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-5 py-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="walk-page-title text-[var(--text-primary)]">
              {mode === "pro" ? "WALK Pro Terminal" : "WALK Mercados"}
            </h1>
            <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-500">
              DEMO · Preços simulados
            </span>
          </div>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Negociação simulada em ambiente DEMO. Sem ligação a exchange real (`LIVE_PAYMENTS_BLOCKED`).
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-full border border-[var(--border-default)] bg-[var(--bg-secondary)] p-1">
          <button
            type="button"
            onClick={() => setMode("free")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              mode === "free"
                ? "bg-walk-forest text-white"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            WALK Mercados
          </button>
          <button
            type="button"
            onClick={() => setMode("pro")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              mode === "pro"
                ? "bg-[#B9FF00] text-[#050505]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <CandlestickChart className="h-3.5 w-3.5" />
            WALK Pro
          </button>
        </div>
      </div>

      {/* Portfolio Summary Strip */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 py-3 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Carteira Cripto (USD)
            </p>
            <p className="mt-1 tabular-nums text-lg font-bold text-[var(--text-primary)]">
              {loadingPortfolio ? "…" : fmtUsd(cashUsd)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setWalletDirection("deposit");
              setWalletError(null);
              setWalletModalOpen(true);
            }}
            className="rounded-xl bg-[#B9FF00] px-3 py-1.5 text-xs font-bold text-[#050505] hover:opacity-90 transition-opacity shrink-0"
          >
            + Transferir
          </button>
        </div>
        <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Valor dos Ativos
          </p>
          <p className="mt-1 tabular-nums text-lg font-bold text-[var(--text-primary)]">
            {loadingPortfolio ? "…" : fmtUsd(assetsValueUsd)}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Portefólio Total (DEMO)
          </p>
          <p className="mt-1 tabular-nums text-lg font-bold text-emerald-400">
            {loadingPortfolio ? "…" : fmtUsd(totalPortfolioUsd)}
          </p>
        </div>
      </div>

      {/* WALK MERCADOS (FREE) */}
      {mode === "free" && (
        <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
          <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ["all", "Todos"],
                    ["crypto", "Criptomoedas"],
                    ["tokenized", "Tokenizados"],
                    ["favorites", "Favoritos ★"],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFilter(key)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                      filter === key
                        ? "bg-walk-forest text-white"
                        : "bg-[var(--bg-secondary)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Pesquisar ativo..."
                  className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-secondary)] py-1.5 pl-8 pr-3 text-xs text-[var(--text-primary)]"
                />
              </div>
            </div>

            <div className="divide-y divide-[var(--border-subtle)]">
              {filteredAssets.map((asset) => {
                const isFav = favorites.includes(asset.symbol);
                const isUp = asset.change24hPct >= 0;
                return (
                  <div
                    key={asset.symbol}
                    onClick={() => setSelectedSymbol(asset.symbol)}
                    className={`flex cursor-pointer items-center justify-between gap-3 px-2 py-3 transition-colors hover:bg-[var(--bg-secondary)] ${
                      selectedSymbol === asset.symbol ? "bg-[var(--bg-secondary)]" : ""
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleFavorite(asset.symbol);
                        }}
                        aria-label={`Favorito ${asset.symbol}`}
                        className="text-[var(--text-muted)] hover:text-amber-400"
                      >
                        <Star
                          className={`h-4 w-4 ${isFav ? "fill-amber-400 text-amber-400" : ""}`}
                        />
                      </button>
                      <div>
                        <p className="text-sm font-bold text-[var(--text-primary)]">
                          {asset.symbol}{" "}
                          <span className="text-xs font-normal text-[var(--text-muted)]">
                            {asset.name}
                          </span>
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {asset.category === "tokenized"
                            ? "Ativo tokenizado (DEMO)"
                            : "Criptomoeda (DEMO)"}
                        </p>
                      </div>
                    </div>
                    <div className="text-right tabular-nums">
                      <p className="text-sm font-bold text-[var(--text-primary)]">
                        {fmtUsd(asset.priceUsd)}
                      </p>
                      <p
                        className={`inline-flex items-center gap-0.5 text-xs font-semibold ${
                          isUp ? "text-emerald-400" : "text-red-400"
                        }`}
                      >
                        {isUp ? (
                          <TrendingUp className="h-3 w-3" />
                        ) : (
                          <TrendingDown className="h-3 w-3" />
                        )}
                        {isUp ? "+" : ""}
                        {asset.change24hPct.toFixed(2)}%
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-4">
            <div>
              <p className="text-xs font-semibold text-[var(--text-muted)]">
                Ativo selecionado
              </p>
              <h2 className="text-xl font-bold text-[var(--text-primary)]">
                {selectedAsset.name} ({selectedAsset.symbol})
              </h2>
              <p className="mt-1 tabular-nums text-2xl font-bold text-[var(--text-primary)]">
                {fmtUsd(selectedAsset.priceUsd)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMode("pro")}
              className="w-full rounded-xl bg-[#B9FF00] px-4 py-2.5 text-sm font-bold text-[#050505] transition-opacity hover:opacity-90"
            >
              Negociar {selectedAsset.symbol} no WALK Pro
            </button>
          </div>
        </div>
      )}

      {/* WALK PRO TERMINAL */}
      {mode === "pro" && (
        <div className="space-y-4">
          {/* 3-Column Pro Grid */}
          <div className="grid gap-4 lg:grid-cols-[290px_1fr_270px]">
            {/* Left: Order Form */}
            <div className="rounded-2xl border border-[var(--border-default)] bg-[#0B0E11] p-4 text-[#F5F7F6] space-y-4">
              <div className="flex items-center justify-between">
                <select
                  value={selectedSymbol}
                  onChange={(e) => setSelectedSymbol(e.target.value)}
                  className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-sm font-bold text-white"
                >
                  {ASSETS.map((a) => (
                    <option key={a.symbol} value={a.symbol} className="bg-[#0B0E11]">
                      {a.symbol}/USD
                    </option>
                  ))}
                </select>
                <span className="tabular-nums text-sm font-bold text-emerald-400">
                  {fmtUsd(selectedAsset.priceUsd)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-white/5 p-1">
                <button
                  type="button"
                  onClick={() => setSide("buy")}
                  className={`rounded-lg py-1.5 text-xs font-bold ${
                    side === "buy" ? "bg-emerald-500 text-black" : "text-white/70"
                  }`}
                >
                  Comprar
                </button>
                <button
                  type="button"
                  onClick={() => setSide("sell")}
                  className={`rounded-lg py-1.5 text-xs font-bold ${
                    side === "sell" ? "bg-red-500 text-white" : "text-white/70"
                  }`}
                >
                  Vender
                </button>
              </div>

              <div className="flex gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setOrderType("market")}
                  className={`rounded-lg px-2.5 py-1 font-semibold ${
                    orderType === "market" ? "bg-white/15 text-white" : "text-white/50"
                  }`}
                >
                  Market
                </button>
                <button
                  type="button"
                  onClick={() => setOrderType("limit")}
                  className={`rounded-lg px-2.5 py-1 font-semibold ${
                    orderType === "limit" ? "bg-white/15 text-white" : "text-white/50"
                  }`}
                >
                  Limit
                </button>
              </div>

              {orderType === "limit" && (
                <div>
                  <label className="mb-1 block text-[11px] text-white/60">
                    Preço Limite (USD)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={limitPriceInput}
                    onChange={(e) => setLimitPriceInput(e.target.value)}
                    placeholder={selectedAsset.priceUsd.toFixed(2)}
                    className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm tabular-nums text-white"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-[11px] text-white/60">
                  Quantidade ({selectedAsset.symbol})
                </label>
                <input
                  type="number"
                  step="0.001"
                  min="0"
                  value={quantityInput}
                  onChange={(e) => setQuantityInput(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm tabular-nums text-white"
                />
              </div>

              <div className="space-y-1 rounded-xl bg-white/5 p-3 text-xs tabular-nums">
                <div className="flex justify-between text-white/60">
                  <span>Preço indicativo</span>
                  <span>{fmtUsd(execPrice)}</span>
                </div>
                <div className="flex justify-between text-white/60">
                  <span>Comissão DEMO (0.1%)</span>
                  <span>{fmtUsd(feeUsd)}</span>
                </div>
                <div className="flex justify-between border-t border-white/10 pt-1.5 font-bold text-white">
                  <span>Total estimado</span>
                  <span>{fmtUsd(totalEstimatedUsd)}</span>
                </div>
              </div>

              {orderError && (
                <p className="rounded-lg bg-red-500/15 px-3 py-2 text-xs text-red-300">
                  {orderError}
                </p>
              )}
              {orderSuccess && (
                <p className="rounded-lg bg-emerald-500/15 px-3 py-2 text-xs text-emerald-300">
                  {orderSuccess}
                </p>
              )}

              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  if (side === "buy" && (cashUsd <= 0 || totalEstimatedUsd > cashUsd)) {
                    setWalletDirection("deposit");
                    setWalletError(null);
                    setWalletModalOpen(true);
                    return;
                  }
                  void handleSubmitOrder();
                }}
                className={`w-full rounded-xl py-2.5 text-sm font-bold transition-all disabled:opacity-50 ${
                  side === "buy" && (cashUsd <= 0 || totalEstimatedUsd > cashUsd)
                    ? "walk-plasma-error-btn"
                    : side === "buy"
                      ? "bg-[#B9FF00] text-[#050505]"
                      : "bg-red-500 text-white"
                }`}
              >
                {submitting
                  ? "A executar..."
                  : side === "buy" && cashUsd <= 0
                    ? "Adicionar fundos da Conta Principal"
                    : side === "buy" && totalEstimatedUsd > cashUsd
                      ? "Saldo insuficiente · Transferir fundos"
                      : `${side === "buy" ? "Comprar" : "Vender"} ${selectedAsset.symbol} (DEMO)`}
              </button>
            </div>

            {/* Center: Candlestick Chart */}
            <div className="rounded-2xl border border-[var(--border-default)] bg-[#0B0E11] p-4 text-[#F5F7F6] flex flex-col justify-between">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                <div>
                  <p className="text-sm font-bold">
                    {selectedAsset.symbol}/USD · {selectedAsset.name}
                  </p>
                  <p className="text-[11px] text-white/50">
                    Série OHLCV simulada (DEMO)
                  </p>
                </div>
                <div className="flex gap-1">
                  {(["1H", "24H", "7D", "1M"] as const).map((tf) => (
                    <button
                      key={tf}
                      type="button"
                      onClick={() => setTimeframe(tf)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                        timeframe === tf
                          ? "bg-white/15 text-white"
                          : "text-white/50 hover:text-white"
                      }`}
                    >
                      {tf}
                    </button>
                  ))}
                </div>
              </div>

              {/* SVG Candlestick + Volume */}
              <div className="my-4 h-64 w-full">
                <svg viewBox="0 0 500 220" className="h-full w-full">
                  {selectedAsset.candles.map((c, idx) => {
                    const x = 55 + idx * 95;
                    const minL = Math.min(...selectedAsset.candles.map((k) => k.l));
                    const maxH = Math.max(...selectedAsset.candles.map((k) => k.h));
                    const range = maxH - minL || 1;
                    const yHigh = 20 + ((maxH - c.h) / range) * 140;
                    const yLow = 20 + ((maxH - c.l) / range) * 140;
                    const yOpen = 20 + ((maxH - c.o) / range) * 140;
                    const yClose = 20 + ((maxH - c.c) / range) * 140;
                    const isBull = c.c >= c.o;
                    const color = isBull ? "#22c55e" : "#ef4444";
                    const top = Math.min(yOpen, yClose);
                    const height = Math.max(4, Math.abs(yClose - yOpen));
                    return (
                      <g key={idx}>
                        <line
                          x1={x}
                          y1={yHigh}
                          x2={x}
                          y2={yLow}
                          stroke={color}
                          strokeWidth="2"
                        />
                        <rect
                          x={x - 14}
                          y={top}
                          width="28"
                          height={height}
                          rx="3"
                          fill={color}
                        />
                        <rect
                          x={x - 10}
                          y={210 - (c.v / 100) * 35}
                          width="20"
                          height={(c.v / 100) * 35}
                          rx="2"
                          fill={color}
                          opacity="0.35"
                        />
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>

            {/* Right: Simulated Order Book */}
            <div className="rounded-2xl border border-[var(--border-default)] bg-[#0B0E11] p-4 text-[#F5F7F6] space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-white/70">
                  Order Book (Simulado)
                </h2>
                <span className="text-[11px] tabular-nums text-white/50">
                  Spread {fmtUsd(orderBook.spread)}
                </span>
              </div>
              <div className="space-y-1 text-xs tabular-nums">
                {orderBook.asks.map((a, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => {
                      setOrderType("limit");
                      setLimitPriceInput(a.price.toFixed(2));
                    }}
                    className="flex w-full justify-between rounded px-1 py-0.5 text-red-400 hover:bg-white/5"
                  >
                    <span>{fmtUsd(a.price)}</span>
                    <span className="text-white/70">{a.size}</span>
                  </button>
                ))}
                <div className="my-1.5 border-y border-white/10 py-1 text-center font-bold text-white">
                  {fmtUsd(selectedAsset.priceUsd)}
                </div>
                {orderBook.bids.map((b, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => {
                      setOrderType("limit");
                      setLimitPriceInput(b.price.toFixed(2));
                    }}
                    className="flex w-full justify-between rounded px-1 py-0.5 text-emerald-400 hover:bg-white/5"
                  >
                    <span>{fmtUsd(b.price)}</span>
                    <span className="text-white/70">{b.size}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Positions & Order History */}
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
              <h3 className="mb-3 text-sm font-bold text-[var(--text-primary)]">
                Posições Detidas (DEMO)
              </h3>
              {positions.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">
                  Ainda não tens posições abertas. Executa uma compra DEMO acima.
                </p>
              ) : (
                <div className="space-y-2 text-xs tabular-nums">
                  {positions.map((pos) => (
                    <div
                      key={pos.symbol}
                      className="flex items-center justify-between rounded-xl bg-[var(--bg-secondary)] px-3 py-2"
                    >
                      <div>
                        <p className="font-bold text-[var(--text-primary)]">
                          {pos.symbol} · {pos.quantity}
                        </p>
                        <p className="text-[var(--text-muted)]">
                          Custo médio: {fmtUsd(pos.avgCostUsd)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-[var(--text-primary)]">
                          {fmtUsd(pos.marketValueUsd)}
                        </p>
                        <p
                          className={
                            pos.unrealizedPnlUsd >= 0
                              ? "text-emerald-400"
                              : "text-red-400"
                          }
                        >
                          {pos.unrealizedPnlUsd >= 0 ? "+" : ""}
                          {fmtUsd(pos.unrealizedPnlUsd)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
              <h3 className="mb-3 text-sm font-bold text-[var(--text-primary)]">
                Histórico de Ordens (DEMO)
              </h3>
              {orders.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">
                  Nenhuma ordem executada nesta sessão.
                </p>
              ) : (
                <div className="space-y-2 text-xs tabular-nums">
                  {orders.slice(0, 8).map((ord) => (
                    <div
                      key={ord.id}
                      className="flex items-center justify-between rounded-xl bg-[var(--bg-secondary)] px-3 py-2"
                    >
                      <div>
                        <p className="font-bold text-[var(--text-primary)]">
                          <span
                            className={
                              ord.side === "buy"
                                ? "text-emerald-400"
                                : "text-red-400"
                            }
                          >
                            {ord.side === "buy" ? "COMPRA" : "VENDA"}
                          </span>{" "}
                          {ord.quantity} {ord.symbol}
                        </p>
                        <p className="text-[var(--text-muted)]">
                          {ord.orderType.toUpperCase()} · {fmtUsd(ord.priceUsd)}
                        </p>
                      </div>
                      <p className="font-bold text-[var(--text-primary)]">
                        {fmtUsd(ord.totalUsd)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Crypto Wallet Transfer Modal */}
      {walletModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Transferir Fundos · Carteira Cripto
              </h2>
              <button
                type="button"
                onClick={() => setWalletModalOpen(false)}
                className="text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                Fechar
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-xl bg-[var(--bg-secondary)] p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setWalletDirection("deposit");
                  setWalletError(null);
                }}
                className={`rounded-lg py-2 transition-colors ${
                  walletDirection === "deposit"
                    ? "bg-[#B9FF00] text-[#050505]"
                    : "text-[var(--text-muted)]"
                }`}
              >
                Conta Principal → Cripto
              </button>
              <button
                type="button"
                onClick={() => {
                  setWalletDirection("withdraw");
                  setWalletError(null);
                }}
                className={`rounded-lg py-2 transition-colors ${
                  walletDirection === "withdraw"
                    ? "bg-[#B9FF00] text-[#050505]"
                    : "text-[var(--text-muted)]"
                }`}
              >
                Cripto → Conta Principal
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-[var(--bg-secondary)] p-3">
                <p className="text-[var(--text-muted)]">Conta Principal (USD)</p>
                <p className="mt-1 tabular-nums font-bold text-[var(--text-primary)]">
                  {fmtUsd(bankUsdBalance)}
                </p>
              </div>
              <div className="rounded-xl bg-[var(--bg-secondary)] p-3">
                <p className="text-[var(--text-muted)]">Carteira Cripto (USD)</p>
                <p className="mt-1 tabular-nums font-bold text-emerald-400">
                  {fmtUsd(cashUsd)}
                </p>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-[var(--text-muted)]">
                Montante (USD)
              </label>
              <input
                type="number"
                min="1"
                step="any"
                value={walletAmountInput}
                onChange={(e) => setWalletAmountInput(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-secondary)] px-3 py-2 text-sm tabular-nums text-[var(--text-primary)] outline-none focus:border-[#B9FF00]"
              />
            </div>

            {walletError && (
              <p className="rounded-xl bg-red-500/10 px-3 py-2 text-xs font-medium text-red-400">
                {walletError}
              </p>
            )}

            <button
              type="button"
              disabled={walletLoading}
              onClick={() => void handleWalletTransfer()}
              className="w-full rounded-xl bg-[#B9FF00] py-2.5 text-sm font-bold text-[#050505] hover:opacity-90 disabled:opacity-50"
            >
              {walletLoading
                ? "A transferir..."
                : walletDirection === "deposit"
                  ? "Transferir para Carteira Cripto"
                  : "Retirar para Conta Principal"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
