"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowDownUp, ArrowRight, Info, RefreshCw } from "lucide-react";
import { CurrencyBadge } from "@/components/brand/CurrencyBadge";
import {
  formatMinorMoney,
  formatScaledRate,
  parseMoneyInputToMinor,
} from "@/lib/money";
import {
  CURRENCY_META,
  SUPPORTED_CURRENCIES,
  type CurrencyCode,
} from "@/lib/types";

interface PreviewQuote {
  fromCurrency: CurrencyCode;
  toCurrency: CurrencyCode;
  sourceAmountMinor: number;
  marketRateScaled: number;
  offeredRateScaled: number;
  spreadBps: number;
  feeMinor: number;
  netSourceAmountMinor: number;
  estimatedReceiveMinor: number;
  providerName: string;
  isSynthetic: boolean;
  rateUpdatedAt: string;
}

export function PublicFxSimulator() {
  const [fromCurrency, setFromCurrency] = useState<CurrencyCode>("EUR");
  const [toCurrency, setToCurrency] = useState<CurrencyCode>("MZN");
  const [amountInput, setAmountInput] = useState("1000,00");
  const [quote, setQuote] = useState<PreviewQuote | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function fetchQuote(
    src: CurrencyCode,
    dst: CurrencyCode,
    rawAmount: string
  ) {
    if (src === dst) return;
    let minor: number;
    try {
      minor = parseMoneyInputToMinor(rawAmount, src);
      if (minor <= 0) {
        setError("Introduz um montante superior a zero.");
        return;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Montante inválido.");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/fx/quotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fromCurrency: src,
          toCurrency: dst,
          sourceAmountMinor: minor,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Não foi possível simular a conversão.");
        setQuote(null);
      } else {
        setQuote(data.preview || data.quote);
      }
    } catch {
      setError("Erro de rede ao calcular taxa de referência.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchQuote(fromCurrency, toCurrency, amountInput);
    }, 220);
    return () => clearTimeout(timer);
  }, [fromCurrency, toCurrency, amountInput]);

  function handleSwap() {
    setFromCurrency(toCurrency);
    setToCurrency(fromCurrency);
  }

  return (
    <div className="rounded-3xl bg-white p-6 sm:p-7 shadow-walk-lg border border-walk-border text-walk-ink">
      <div className="flex items-center justify-between pb-4 border-b border-walk-border">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-walk-green">
            Simulador de Câmbio
          </p>
          <h3 className="text-base font-bold text-walk-ink mt-0.5">
            Precisão decimal, custos visíveis
          </h3>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-walk-surface-alt border border-walk-border px-2.5 py-1 text-[11px] font-semibold text-walk-ink-secondary">
          <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
          Demo Feed
        </span>
      </div>

      <div className="mt-5 space-y-3">
        {/* Source Currency */}
        <div className="rounded-2xl border border-walk-border-strong bg-walk-surface-alt/60 p-4">
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-walk-ink-muted mb-2">
            Envias / Convertemos
          </label>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <CurrencyBadge currency={fromCurrency} size="sm" />
              <select
                aria-label="Moeda de origem"
                value={fromCurrency}
                onChange={(e) => {
                  const next = e.target.value as CurrencyCode;
                  if (next === toCurrency) setToCurrency(fromCurrency);
                  setFromCurrency(next);
                }}
                className="bg-transparent text-base font-bold text-walk-ink focus:outline-none cursor-pointer"
              >
                {SUPPORTED_CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <input
              aria-label="Montante a converter"
              type="text"
              inputMode="decimal"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              className="w-36 sm:w-44 bg-transparent text-right font-mono text-xl font-bold tabular-nums text-walk-ink focus:outline-none"
            />
          </div>
        </div>

        {/* Swap button */}
        <div className="flex justify-center -my-1.5 relative z-10">
          <button
            type="button"
            onClick={handleSwap}
            aria-label="Inverter moedas"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-walk-border-strong bg-white text-walk-forest shadow-walk-sm hover:bg-walk-green-soft hover:text-walk-green transition-colors"
          >
            <ArrowDownUp className="h-4 w-4" />
          </button>
        </div>

        {/* Destination Currency */}
        <div className="rounded-2xl border border-walk-border bg-white p-4">
          <span className="block text-[11px] font-semibold uppercase tracking-wider text-walk-ink-muted mb-2">
            Valor estimado a receber
          </span>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <CurrencyBadge currency={toCurrency} size="sm" />
              <select
                aria-label="Moeda de destino"
                value={toCurrency}
                onChange={(e) => {
                  const next = e.target.value as CurrencyCode;
                  if (next === fromCurrency) setFromCurrency(toCurrency);
                  setToCurrency(next);
                }}
                className="bg-transparent text-base font-bold text-walk-ink focus:outline-none cursor-pointer"
              >
                {SUPPORTED_CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <p className="font-mono text-xl font-bold tabular-nums text-walk-green">
              {quote
                ? formatMinorMoney(quote.estimatedReceiveMinor, quote.toCurrency, {
                    showCode: false,
                  })
                : "—"}
            </p>
          </div>
          <p className="mt-1 text-[11px] text-walk-ink-muted">
            {CURRENCY_META[toCurrency].name}
          </p>
        </div>
      </div>

      {error && (
        <p className="mt-3 rounded-xl bg-walk-danger-bg px-3.5 py-2.5 text-xs font-medium text-walk-danger">
          {error}
        </p>
      )}

      {quote && !error && (
        <div className="mt-4 rounded-2xl bg-walk-surface-alt p-4 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-walk-ink-secondary">Taxa de referência</span>
            <span className="font-mono font-medium tabular-nums text-walk-ink">
              1 {quote.fromCurrency} = {formatScaledRate(quote.marketRateScaled, 4)}{" "}
              {quote.toCurrency}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-walk-ink-secondary">
              Taxa efetiva WALK (-{(quote.spreadBps / 100).toFixed(2)}%)
            </span>
            <span className="font-mono font-semibold tabular-nums text-walk-forest">
              1 {quote.fromCurrency} = {formatScaledRate(quote.offeredRateScaled, 4)}{" "}
              {quote.toCurrency}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-walk-ink-secondary">Comissão transparente</span>
            <span className="font-mono font-medium tabular-nums text-walk-ink">
              {formatMinorMoney(quote.feeMinor, quote.fromCurrency)}
            </span>
          </div>
        </div>
      )}

      <div className="mt-4 flex items-start gap-2 text-[11px] text-walk-ink-muted leading-relaxed">
        <Info className="h-3.5 w-3.5 shrink-0 mt-0.5 text-walk-forest" />
        <span>
          Valores estimados com taxa sintética de demonstração. Cria conta ou
          acede ao modo demo para testar execuções com validade de cotação de 60s.
        </span>
      </div>

      <Link
        href="/entrar"
        className="mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-walk-green text-sm font-semibold text-white hover:bg-walk-green-hover transition-colors"
      >
        Testar conversão na aplicação
        <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
}
