"use client";

import { useMemo, useState } from "react";
import {
  ArrowDownUp,
  ArrowUpRight,
  BarChart3,
  CandlestickChart,
  Layers,
  Minus,
  Plus,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { formatLocalMoney } from "@/lib/formatters";

type MarketMode = "free" | "pro";
type AssetCategory = "crypto" | "stocks" | "xstocks";
type OrderSide = "buy" | "sell";
type OrderType = "market" | "limit";

interface MarketAsset {
  symbol: string;
  name: string;
  category: AssetCategory;
  priceMinor: number; // in EUR cents
  change24h: number;
  spark: number[];
}

interface DemoOrder {
  id: string;
  symbol: string;
  side: OrderSide;
  type: OrderType;
  amountEurMinor: number;
  units: number;
  createdAt: string;
}

const MARKET_ASSETS: readonly MarketAsset[] = [
  { symbol: "BTC", name: "Bitcoin", category: "crypto", priceMinor: 8942000, change24h: 2.41, spark: [82, 84, 83, 86, 88, 87, 89] },
  { symbol: "ETH", name: "Ethereum", category: "crypto", priceMinor: 248500, change24h: 1.12, spark: [23, 24, 23.5, 24.2, 24.8, 24.6, 24.9] },
  { symbol: "SOL", name: "Solana", category: "crypto", priceMinor: 17900, change24h: -2.78, spark: [19, 18.7, 18.4, 18.2, 18.1, 17.8, 17.9] },
  { symbol: "XRP", name: "XRP", category: "crypto", priceMinor: 228, change24h: 0.79, spark: [2.1, 2.15, 2.2, 2.18, 2.24, 2.26, 2.28] },
  { symbol: "ADA", name: "Cardano", category: "crypto", priceMinor: 74, change24h: 1.65, spark: [0.69, 0.7, 0.71, 0.72, 0.73, 0.73, 0.74] },
  { symbol: "DOGE", name: "Dogecoin", category: "crypto", priceMinor: 24, change24h: 0.51, spark: [0.22, 0.23, 0.22, 0.24, 0.23, 0.24, 0.24] },
  { symbol: "NVDA", name: "Nvidia", category: "stocks", priceMinor: 12840, change24h: 3.14, spark: [118, 120, 122, 124, 125, 127, 128] },
  { symbol: "AAPL", name: "Apple", category: "stocks", priceMinor: 21450, change24h: 0.84, spark: [208, 210, 211, 212, 213, 214, 214.5] },
  { symbol: "TSLA", name: "Tesla", category: "stocks", priceMinor: 31200, change24h: -1.42, spark: [324, 322, 320, 318, 315, 314, 312] },
  { symbol: "MSFT", name: "Microsoft", category: "stocks", priceMinor: 39800, change24h: 1.05, spark: [388, 390, 392, 394, 395, 397, 398] },
  { symbol: "NVDAx", name: "Nvidia Tokenizada", category: "xstocks", priceMinor: 12840, change24h: 3.14, spark: [118, 120, 122, 124, 125, 127, 128] },
  { symbol: "SPYx", name: "S&P 500 Tokenizado", category: "xstocks", priceMinor: 54800, change24h: 0.62, spark: [538, 540, 542, 544, 545, 547, 548] },
];

export default function MercadosPage() {
  const [mode, setMode] = useState<MarketMode>("free");
  const [category, setCategory] = useState<"all" | AssetCategory>("all");
  const [selectedSymbol, setSelectedSymbol] = useState<string>("BTC");
  const [orderSide, setOrderSide] = useState<OrderSide>("buy");
  const [orderType, setOrderType] = useState<OrderType>("market");
  const [amountEur, setAmountEur] = useState<string>("100");
  const [limitPriceEur, setLimitPriceEur] = useState<string>("89000");
  const [timeframe, setTimeframe] = useState<"1H" | "1D" | "1W" | "1M" | "1Y">("1M");
  const [demoCashMinor, setDemoCashMinor] = useState<number>(420813); // 4.208,13 € DEMO
  const [orders, setOrders] = useState<DemoOrder[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);

  const selectedAsset = useMemo(
    () => MARKET_ASSETS.find((a) => a.symbol === selectedSymbol) ?? MARKET_ASSETS[0],
    [selectedSymbol]
  );

  const filteredAssets = useMemo(
    () =>
      category === "all"
        ? MARKET_ASSETS
        : MARKET_ASSETS.filter((a) => a.category === category),
    [category]
  );

  const orderBookAsks = useMemo(() => {
    const base = selectedAsset.priceMinor / 100;
    return [0.008, 0.005, 0.003, 0.0015].map((step, i) => ({
      price: (base * (1 + step)).toFixed(2),
      qty: (0.14 + i * 0.21).toFixed(4),
    }));
  }, [selectedAsset]);

  const orderBookBids = useMemo(() => {
    const base = selectedAsset.priceMinor / 100;
    return [0.0015, 0.003, 0.005, 0.008].map((step, i) => ({
      price: (base * (1 - step)).toFixed(2),
      qty: (0.18 + i * 0.19).toFixed(4),
    }));
  }, [selectedAsset]);

  function handleExecuteDemoOrder() {
    const parsed = Number.parseFloat(amountEur.replace(",", "."));
    if (!Number.isFinite(parsed) || parsed < 10) {
      setFeedback("O valor mínimo por ordem demo é 10,00 €.");
      return;
    }
    const minor = Math.round(parsed * 100);
    if (orderSide === "buy" && minor > demoCashMinor) {
      setFeedback("Saldo demo insuficiente para esta ordem.");
      return;
    }

    const units = parsed / (selectedAsset.priceMinor / 100);
    setDemoCashMinor((prev) => (orderSide === "buy" ? prev - minor : prev + minor));
    setOrders((prev) => [
      {
        id: `ord_${Date.now()}`,
        symbol: selectedAsset.symbol,
        side: orderSide,
        type: orderType,
        amountEurMinor: minor,
        units,
        createdAt: new Date().toLocaleTimeString("pt-PT", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      },
      ...prev,
    ]);
    setFeedback(
      `Ordem DEMO (${orderSide === "buy" ? "Compra" : "Venda"} ${units.toFixed(4)} ${selectedAsset.symbol}) registada.`
    );
  }

  return (
    <div className="space-y-6 pb-10">
      {/* Header + Mode Switcher (WALK Free vs WALK Pro) */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-walk-border bg-walk-surface px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-walk-ink-muted">
            <Sparkles className="h-3.5 w-3.5 text-walk-green" aria-hidden="true" />
            Mercados · Ambiente DEMO
          </div>
          <h1 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-walk-ink">
            {mode === "free" ? "WALK Mercados" : "WALK Pro Terminal"}
          </h1>
          <p className="mt-1 text-sm text-walk-ink-muted">
            {mode === "free"
              ? "Compra e vende criptomoedas, ações e ações tokenizadas a partir de 10 €."
              : "Negociação avançada com livro de ordens, gráfico de velas e ordens limite."}
          </p>
        </div>

        <div
          className="inline-flex rounded-2xl border border-walk-border bg-walk-surface p-1 self-start"
          role="tablist"
          aria-label="Modo de mercado"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "free"}
            onClick={() => setMode("free")}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
              mode === "free"
                ? "bg-walk-green text-white"
                : "text-walk-ink-muted hover:text-walk-ink"
            }`}
          >
            WALK (Free)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "pro"}
            onClick={() => setMode("pro")}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5 ${
              mode === "pro"
                ? "bg-[#0B0D0B] text-[#B9FF00] border border-[#B9FF00]/30"
                : "text-walk-ink-muted hover:text-walk-ink"
            }`}
          >
            <CandlestickChart className="h-3.5 w-3.5" aria-hidden="true" />
            WALK Pro
          </button>
        </div>
      </div>

      {mode === "free" ? (
        /* ─── WALK FREE VIEW ─────────────────────────────────────────────────── */
        <div className="space-y-6">
          <div className="rounded-2xl border border-walk-border bg-walk-surface p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-walk-ink-muted">
                  Portefólio de Negociação (DEMO)
                </p>
                <p className="mt-1 text-3xl sm:text-4xl font-bold tabular-nums text-walk-ink">
                  {formatLocalMoney(demoCashMinor, "EUR", "pt-PT")}
                </p>
                <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-emerald-500">
                  <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                  +14,82% nos últimos 6 meses (simulado)
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {(["1H", "1D", "1W", "1M", "1Y"] as const).map((tf) => (
                  <button
                    key={tf}
                    type="button"
                    onClick={() => setTimeframe(tf)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      timeframe === tf
                        ? "bg-walk-green text-white"
                        : "bg-walk-surface-alt text-walk-ink-muted hover:text-walk-ink"
                    }`}
                  >
                    {tf}
                  </button>
                ))}
              </div>
            </div>

            {/* Quick Actions */}
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setOrderSide("buy")}
                className="inline-flex items-center gap-2 rounded-full bg-walk-green px-4 py-2 text-xs font-semibold text-white hover:bg-walk-green-hover transition-colors"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Comprar
              </button>
              <button
                type="button"
                onClick={() => setOrderSide("sell")}
                className="inline-flex items-center gap-2 rounded-full border border-walk-border bg-walk-surface-alt px-4 py-2 text-xs font-semibold text-walk-ink hover:border-walk-border-strong transition-colors"
              >
                <Minus className="h-4 w-4" aria-hidden="true" />
                Vender
              </button>
              <button
                type="button"
                onClick={() => setMode("pro")}
                className="inline-flex items-center gap-2 rounded-full border border-walk-border bg-walk-surface-alt px-4 py-2 text-xs font-semibold text-walk-ink hover:border-walk-border-strong transition-colors"
              >
                <ArrowDownUp className="h-4 w-4" aria-hidden="true" />
                Abrir WALK Pro
              </button>
            </div>
          </div>

          {/* Category Filter */}
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: "all" as const, label: "Todos os ativos" },
              { id: "crypto" as const, label: "Criptomoedas" },
              { id: "stocks" as const, label: "Ações" },
              { id: "xstocks" as const, label: "Ações Tokenizadas" },
            ].map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  category === cat.id
                    ? "bg-walk-ink text-walk-surface"
                    : "border border-walk-border bg-walk-surface text-walk-ink-muted hover:text-walk-ink"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Watchlist Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredAssets.map((asset) => {
              const positive = asset.change24h >= 0;
              const isSelected = asset.symbol === selectedSymbol;
              return (
                <button
                  key={asset.symbol}
                  type="button"
                  onClick={() => setSelectedSymbol(asset.symbol)}
                  className={`text-left rounded-2xl border p-4 transition-all ${
                    isSelected
                      ? "border-walk-green bg-walk-green-soft/40"
                      : "border-walk-border bg-walk-surface hover:border-walk-border-strong"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-bold text-walk-ink">{asset.name}</p>
                      <p className="text-xs text-walk-ink-muted">{asset.symbol}</p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        positive
                          ? "bg-emerald-500/15 text-emerald-500"
                          : "bg-red-500/15 text-red-500"
                      }`}
                    >
                      {positive ? (
                        <TrendingUp className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <TrendingDown className="h-3 w-3" aria-hidden="true" />
                      )}
                      {positive ? "+" : ""}
                      {asset.change24h.toFixed(2)}%
                    </span>
                  </div>
                  <p className="mt-4 text-lg font-bold tabular-nums text-walk-ink">
                    {formatLocalMoney(asset.priceMinor, "EUR", "pt-PT")}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        /* ─── WALK PRO TERMINAL ──────────────────────────────────────────────── */
        <div className="rounded-2xl border border-white/10 bg-[#070908] p-4 sm:p-5 text-white space-y-4">
          {/* Pro Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div className="flex items-center gap-3">
              <span className="rounded-lg bg-[#B9FF00]/15 px-2.5 py-1 text-xs font-bold text-[#B9FF00]">
                {selectedAsset.symbol}/EUR
              </span>
              <span className="text-sm font-semibold text-white">
                {formatLocalMoney(selectedAsset.priceMinor, "EUR", "pt-PT")}
              </span>
              <span
                className={`text-xs font-semibold ${
                  selectedAsset.change24h >= 0 ? "text-[#56F1A3]" : "text-red-400"
                }`}
              >
                {selectedAsset.change24h >= 0 ? "+" : ""}
                {selectedAsset.change24h.toFixed(2)}%
              </span>
            </div>
            <div className="text-xs text-white/60 tabular-nums">
              Saldo Demo:{" "}
              <span className="font-semibold text-white">
                {formatLocalMoney(demoCashMinor, "EUR", "pt-PT")}
              </span>
            </div>
          </div>

          {/* Pro 3-Column Workspace */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Order Form */}
            <div className="lg:col-span-4 rounded-xl border border-white/10 bg-[#0D110E] p-4 space-y-3">
              <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-black/40 p-1">
                <button
                  type="button"
                  onClick={() => setOrderSide("buy")}
                  className={`py-1.5 rounded-md text-xs font-semibold transition-colors ${
                    orderSide === "buy"
                      ? "bg-[#56F1A3] text-[#050505]"
                      : "text-white/60 hover:text-white"
                  }`}
                >
                  Comprar
                </button>
                <button
                  type="button"
                  onClick={() => setOrderSide("sell")}
                  className={`py-1.5 rounded-md text-xs font-semibold transition-colors ${
                    orderSide === "sell"
                      ? "bg-red-500 text-white"
                      : "text-white/60 hover:text-white"
                  }`}
                >
                  Vender
                </button>
              </div>

              <div className="flex gap-2">
                {(["market", "limit"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setOrderType(t)}
                    className={`flex-1 py-1.5 rounded-lg border text-xs font-medium ${
                      orderType === t
                        ? "border-[#B9FF00]/50 bg-[#B9FF00]/10 text-[#B9FF00]"
                        : "border-white/10 text-white/60"
                    }`}
                  >
                    {t === "market" ? "Mercado" : "Limite"}
                  </button>
                ))}
              </div>

              {orderType === "limit" && (
                <div>
                  <label className="block text-[11px] text-white/60 mb-1">
                    Preço Limite (EUR)
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={limitPriceEur}
                    onChange={(e) => setLimitPriceEur(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm text-white tabular-nums"
                  />
                </div>
              )}

              <div>
                <label className="block text-[11px] text-white/60 mb-1">
                  Montante (EUR)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={amountEur}
                  onChange={(e) => setAmountEur(e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm text-white tabular-nums"
                />
              </div>

              <button
                type="button"
                onClick={handleExecuteDemoOrder}
                className="w-full rounded-xl bg-[#B9FF00] py-2.5 text-xs font-bold text-[#071006] hover:bg-[#c8ff33] transition-colors"
              >
                {orderSide === "buy" ? "Comprar" : "Vender"} {selectedAsset.symbol} (DEMO)
              </button>

              {feedback && (
                <p className="text-[11px] text-[#56F1A3] leading-snug">{feedback}</p>
              )}
            </div>

            {/* Order Book */}
            <div className="lg:col-span-3 rounded-xl border border-white/10 bg-[#0D110E] p-4 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-white/80">
                <span className="inline-flex items-center gap-1.5">
                  <Layers className="h-3.5 w-3.5 text-[#56F1A3]" aria-hidden="true" />
                  Livro de Ordens
                </span>
                <span className="text-[11px] text-white/50">EUR</span>
              </div>
              <div className="space-y-1 text-xs tabular-nums">
                {orderBookAsks.map((ask, idx) => (
                  <div key={idx} className="flex justify-between text-red-400">
                    <span>{ask.price}</span>
                    <span className="text-white/70">{ask.qty}</span>
                  </div>
                ))}
                <div className="my-1.5 border-y border-white/10 py-1 text-center text-[11px] text-white/50">
                  Spread 0,02%
                </div>
                {orderBookBids.map((bid, idx) => (
                  <div key={idx} className="flex justify-between text-[#56F1A3]">
                    <span>{bid.price}</span>
                    <span className="text-white/70">{bid.qty}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Market Chart & Recent Demo Orders */}
            <div className="lg:col-span-5 rounded-xl border border-white/10 bg-[#0D110E] p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/80">
                  <BarChart3 className="h-3.5 w-3.5 text-[#B9FF00]" aria-hidden="true" />
                  Gráfico de Mercado ({timeframe})
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] text-[#56F1A3]">
                  <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                  Tempo real (DEMO)
                </span>
              </div>

              <svg
                viewBox="0 0 320 110"
                className="my-4 h-32 w-full"
                aria-label={`Gráfico de ${selectedAsset.name}`}
              >
                <polyline
                  fill="none"
                  stroke="#56F1A3"
                  strokeWidth="2.5"
                  points={selectedAsset.spark
                    .map((v, i) => {
                      const min = Math.min(...selectedAsset.spark);
                      const max = Math.max(...selectedAsset.spark);
                      const x = (i / (selectedAsset.spark.length - 1)) * 300 + 10;
                      const y = 95 - ((v - min) / Math.max(0.0001, max - min)) * 75;
                      return `${x},${y}`;
                    })
                    .join(" ")}
                />
              </svg>

              <div className="border-t border-white/10 pt-3">
                <p className="text-[11px] font-semibold text-white/60 mb-1.5">
                  Ordens recentes (sessão)
                </p>
                {orders.length === 0 ? (
                  <p className="text-xs text-white/40">
                    Nenhuma ordem executada nesta sessão.
                  </p>
                ) : (
                  <div className="space-y-1 max-h-24 overflow-y-auto text-xs tabular-nums">
                    {orders.slice(0, 4).map((o) => (
                      <div key={o.id} className="flex justify-between text-white/80">
                        <span>
                          {o.side === "buy" ? "Compra" : "Venda"} {o.symbol} ({o.units.toFixed(4)})
                        </span>
                        <span>{formatLocalMoney(o.amountEurMinor, "EUR", "pt-PT")}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
