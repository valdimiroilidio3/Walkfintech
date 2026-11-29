"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowDownUp,
  CheckCircle2,
  Clock,
  Info,
  RefreshCw,
} from "lucide-react";
import { useAppContext } from "@/components/app/AppContext";
import { CurrencyBadge } from "@/components/brand/CurrencyBadge";
import { AlertBanner, Button, Card, Skeleton } from "@/components/ui/primitives";
import {
  formatMinorMoney,
  formatScaledRate,
  minorToPlainDecimal,
  parseMoneyInputToMinor,
} from "@/lib/money";
import { formatDatePt } from "@/lib/utils";
import {
  SUPPORTED_CURRENCIES,
  type AccountSummary,
  type CurrencyCode,
  type ExchangeQuoteRecord,
  type ExchangeRateRecord,
} from "@/lib/types";

function CambioInner() {
  const searchParams = useSearchParams();
  const initialFrom = (searchParams.get("from") as CurrencyCode) || "EUR";
  const { hideBalances, markSessionExpired, notifyFinancialMutation } =
    useAppContext();
  const executingRef = useRef(false);

  const [accounts, setAccounts] = useState<AccountSummary[]>([]);
  const [rates, setRates] = useState<ExchangeRateRecord[]>([]);
  const [fromCurrency, setFromCurrency] = useState<CurrencyCode>(initialFrom);
  const [toCurrency, setToCurrency] = useState<CurrencyCode>(
    initialFrom === "MZN" ? "EUR" : "MZN"
  );
  const [amountInput, setAmountInput] = useState("250,00");
  const [simulateUnavailable, setSimulateUnavailable] = useState(false);

  const [quote, setQuote] = useState<ExchangeQuoteRecord | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [quoting, setQuoting] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<{
    reference: string;
    debitedMinor: number;
    creditedMinor: number;
    fromCurrency: CurrencyCode;
    toCurrency: CurrencyCode;
    offeredRateDisplay: string;
    replayedFromIdempotency: boolean;
  } | null>(null);

  const [idempotencyKey, setIdempotencyKey] = useState<string>("");

  const loadAccountsAndRates = useCallback(async () => {
    const [accRes, rateRes] = await Promise.all([
      fetch("/api/accounts"),
      fetch("/api/fx/rates"),
    ]);
    if (accRes.ok) {
      const a = await accRes.json();
      setAccounts(a.accounts || []);
    }
    if (rateRes.ok) {
      const r = await rateRes.json();
      setRates(r.rates || []);
    }
  }, []);

  useEffect(() => {
    void loadAccountsAndRates();
  }, [loadAccountsAndRates]);

  const requestQuote = useCallback(async () => {
    if (fromCurrency === toCurrency) return;
    let minor: number;
    try {
      minor = parseMoneyInputToMinor(amountInput, fromCurrency);
      if (minor <= 0) {
        setError("Introduz um montante superior a zero.");
        setQuote(null);
        return;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Montante inválido.");
      setQuote(null);
      return;
    }

    setQuoting(true);
    setError(null);
    setConfirmed(null);
    try {
      const res = await fetch("/api/fx/quotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fromCurrency,
          toCurrency,
          sourceAmountMinor: minor,
          simulateUnavailable,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setQuote(null);
        setError(data.error || "Não foi possível obter cotação.");
        return;
      }
      setQuote(data.quote);
      setIdempotencyKey(crypto.randomUUID());
    } catch {
      setError("Erro de rede ao consultar o motor de câmbio.");
    } finally {
      setQuoting(false);
    }
  }, [amountInput, fromCurrency, toCurrency, simulateUnavailable]);

  // Countdown timer for active quote TTL
  useEffect(() => {
    if (!quote) {
      setSecondsLeft(0);
      return;
    }
    const tick = () => {
      const diff = Math.max(
        0,
        Math.ceil((Date.parse(quote.expiresAt) - Date.now()) / 1000)
      );
      setSecondsLeft(diff);
    };
    tick();
    const iv = setInterval(tick, 1000);
    return () => clearInterval(iv);
  }, [quote]);

  async function handleExecute() {
    if (!quote || executingRef.current || executing) return;
    executingRef.current = true;
    setExecuting(true);
    setError(null);
    try {
      const res = await fetch("/api/fx/execute", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey || crypto.randomUUID(),
        },
        body: JSON.stringify({ quoteId: quote.id }),
      });
      if (res.status === 401) {
        markSessionExpired();
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Não foi possível confirmar a conversão.");
        return;
      }
      setConfirmed(data.result);
      setQuote(null);
      notifyFinancialMutation();
      await loadAccountsAndRates();
    } catch {
      setError("Falha de rede ao executar conversão.");
    } finally {
      executingRef.current = false;
      setExecuting(false);
    }
  }

  const sourceAccount = accounts.find((a) => a.currency === fromCurrency);
  const destAccount = accounts.find((a) => a.currency === toCurrency);
  const quoteExpired = Boolean(quote && secondsLeft <= 0);
  const insufficientBalance =
    Boolean(quote && sourceAccount && sourceAccount.availableMinor < quote.sourceAmountMinor);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-walk-ink">
            Câmbio multimoeda
          </h1>
          <p className="text-sm text-walk-ink-secondary mt-0.5">
            Motor de conversão em precisão inteira com cotações de 60 segundos e
            comissões discriminadas.
          </p>
        </div>

        <label className="inline-flex items-center gap-2 rounded-xl border border-walk-border bg-white px-3.5 py-2 text-xs font-medium text-walk-ink-secondary cursor-pointer">
          <input
            type="checkbox"
            checked={simulateUnavailable}
            onChange={(e) => setSimulateUnavailable(e.target.checked)}
            className="h-4 w-4 accent-walk-green"
          />
          Simular indisponibilidade de taxas
        </label>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Converter Panel */}
        <Card className="lg:col-span-7 p-6 space-y-5">
          {error && (
            <AlertBanner
              tone="danger"
              title="Atenção na cotação"
              description={error}
            />
          )}

          {confirmed && (
            <AlertBanner
              tone="success"
              title={`Conversão confirmada · Ref. ${confirmed.reference}`}
              description={`Debitado ${formatMinorMoney(confirmed.debitedMinor, confirmed.fromCurrency)} e creditado ${formatMinorMoney(confirmed.creditedMinor, confirmed.toCurrency)} (${confirmed.offeredRateDisplay}).`}
            />
          )}

          {/* Source Box */}
          <div className="rounded-2xl border border-walk-border-strong bg-walk-surface-alt/60 p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold uppercase tracking-wider text-walk-ink-muted">
                Converter de
              </span>
              {sourceAccount && (
                <span className="text-walk-ink-secondary">
                  Disponível:{" "}
                  <strong className="font-mono tabular-nums text-walk-ink">
                    {formatMinorMoney(
                      sourceAccount.availableMinor,
                      sourceAccount.currency,
                      { masked: hideBalances }
                    )}
                  </strong>
                </span>
              )}
            </div>

            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <CurrencyBadge currency={fromCurrency} size="md" />
                <select
                  aria-label="Moeda de origem"
                  value={fromCurrency}
                  onChange={(e) => {
                    const next = e.target.value as CurrencyCode;
                    if (next === toCurrency) setToCurrency(fromCurrency);
                    setFromCurrency(next);
                    setQuote(null);
                  }}
                  className="bg-transparent text-lg font-extrabold text-walk-ink cursor-pointer"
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
                onChange={(e) => {
                  setAmountInput(e.target.value);
                  setQuote(null);
                }}
                className="w-40 sm:w-48 bg-transparent text-right font-mono text-2xl font-extrabold tabular-nums text-walk-ink focus:outline-none"
              />
            </div>

            {sourceAccount && sourceAccount.availableMinor > 0 && (
              <div className="flex items-center gap-2 pt-1">
                {[0.25, 0.5, 1].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => {
                      const val = Math.floor(sourceAccount.availableMinor * pct);
                      setAmountInput(minorToPlainDecimal(val).replace(".", ","));
                      setQuote(null);
                    }}
                    className="rounded-lg border border-walk-border bg-white px-2.5 py-1 text-[11px] font-semibold text-walk-ink-secondary hover:border-walk-green hover:text-walk-green"
                  >
                    {pct * 100}%
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Swap */}
          <div className="flex justify-center -my-2 relative z-10">
            <button
              type="button"
              aria-label="Inverter moedas"
              onClick={() => {
                setFromCurrency(toCurrency);
                setToCurrency(fromCurrency);
                setQuote(null);
              }}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-walk-border-strong bg-white text-walk-forest shadow-walk-sm hover:bg-walk-green-soft hover:text-walk-green transition-colors"
            >
              <ArrowDownUp className="h-4 w-4" />
            </button>
          </div>

          {/* Destination Box */}
          <div className="rounded-2xl border border-walk-border bg-white p-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold uppercase tracking-wider text-walk-ink-muted">
                Valor estimado a receber
              </span>
              {destAccount && (
                <span className="text-walk-ink-secondary">
                  Saldo atual:{" "}
                  <strong className="font-mono tabular-nums text-walk-ink">
                    {formatMinorMoney(destAccount.balanceMinor, destAccount.currency, {
                      masked: hideBalances,
                    })}
                  </strong>
                </span>
              )}
            </div>

            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <CurrencyBadge currency={toCurrency} size="md" />
                <select
                  aria-label="Moeda de destino"
                  value={toCurrency}
                  onChange={(e) => {
                    const next = e.target.value as CurrencyCode;
                    if (next === fromCurrency) setFromCurrency(toCurrency);
                    setToCurrency(next);
                    setQuote(null);
                  }}
                  className="bg-transparent text-lg font-extrabold text-walk-ink cursor-pointer"
                >
                  {SUPPORTED_CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <p className="font-mono text-2xl font-extrabold tabular-nums text-walk-green">
                {quote
                  ? formatMinorMoney(quote.estimatedReceiveMinor, quote.toCurrency, {
                      showCode: false,
                    })
                  : "—"}
              </p>
            </div>
          </div>

          {/* Quote Details Box */}
          {quote && (
            <div className="rounded-2xl border border-walk-border bg-walk-surface-alt p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between pb-2 border-b border-walk-border">
                <span className="font-bold text-walk-ink">
                  Cotação bloqueada ({quote.id.slice(0, 12)})
                </span>
                <span
                  className={`inline-flex items-center gap-1 font-mono font-bold ${
                    quoteExpired ? "text-walk-danger" : "text-walk-green"
                  }`}
                >
                  <Clock className="h-3.5 w-3.5" />
                  {quoteExpired ? "Expirada" : `Expira em ${secondsLeft}s`}
                </span>
              </div>

              <div className="flex justify-between">
                <span className="text-walk-ink-secondary">
                  Taxa de mercado (referência)
                </span>
                <span className="font-mono tabular-nums text-walk-ink">
                  1 {quote.fromCurrency} = {formatScaledRate(quote.marketRateScaled, 4)}{" "}
                  {quote.toCurrency}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-walk-ink-secondary">
                  Taxa efetiva oferecida WALK
                </span>
                <span className="font-mono font-bold tabular-nums text-walk-forest">
                  1 {quote.fromCurrency} = {formatScaledRate(quote.offeredRateScaled, 4)}{" "}
                  {quote.toCurrency}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-walk-ink-secondary">Comissão transparente</span>
                <span className="font-mono tabular-nums text-walk-ink">
                  {formatMinorMoney(quote.feeMinor, quote.fromCurrency)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-walk-ink-secondary">Montante líquido convertido</span>
                <span className="font-mono tabular-nums text-walk-ink">
                  {formatMinorMoney(quote.netSourceAmountMinor, quote.fromCurrency)}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-walk-border text-sm font-bold">
                <span className="text-walk-ink">Total estimado a receber</span>
                <span className="font-mono tabular-nums text-walk-green">
                  {formatMinorMoney(quote.estimatedReceiveMinor, quote.toCurrency)}
                </span>
              </div>

              <p className="pt-1 text-[11px] text-walk-ink-muted">
                Origem: {quote.providerName}
              </p>
            </div>
          )}

          {insufficientBalance && (
            <div className="rounded-xl bg-walk-warning-bg border border-amber-500/30 p-3 flex items-center gap-2 text-xs text-amber-950">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              Saldo disponível insuficiente na conta {fromCurrency} para confirmar esta
              conversão.
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <Button
              type="button"
              variant={quote && !quoteExpired ? "outline" : "forest"}
              loading={quoting}
              onClick={() => void requestQuote()}
              className="flex-1"
            >
              <RefreshCw className="h-4 w-4" />
              {quote ? "Atualizar cotação" : "Obter cotação (60s)"}
            </Button>

            {quote && (
              <Button
                type="button"
                variant="primary"
                loading={executing}
                disabled={quoteExpired || insufficientBalance}
                onClick={() => void handleExecute()}
                className="flex-1"
              >
                <CheckCircle2 className="h-4 w-4" />
                Confirmar conversão
              </Button>
            )}
          </div>
        </Card>

        {/* Reference Rates Matrix */}
        <Card className="lg:col-span-5 p-6 space-y-4">
          <div>
            <h2 className="text-base font-bold text-walk-ink">
              Taxas de referência (Feed Demo)
            </h2>
            <p className="text-xs text-walk-ink-muted mt-0.5">
              Atualizado em{" "}
              {rates[0] ? formatDatePt(rates[0].updatedAt, true) : "—"}
            </p>
          </div>

          <div className="rounded-xl bg-walk-info-bg/70 p-3 flex items-start gap-2 text-[11px] text-walk-info leading-relaxed">
            <Info className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              Taxas sintéticas de referência isoladas. Spread explícito de 0,25% e
              comissão de 0,05% (mín. 0,50 EUR/USD/GBP ou 35,00 MZN).
            </span>
          </div>

          <div className="divide-y divide-walk-border text-xs">
            {rates
              .filter((r) => r.baseCurrency === fromCurrency)
              .map((r) => (
                <div
                  key={`${r.baseCurrency}-${r.quoteCurrency}`}
                  className="py-3 flex items-center justify-between"
                >
                  <span className="flex items-center gap-2 font-bold text-walk-ink">
                    <CurrencyBadge currency={r.quoteCurrency} size="sm" />1{" "}
                    {r.baseCurrency} → {r.quoteCurrency}
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-walk-forest">
                    {formatScaledRate(r.marketRateScaled, 4)} {r.quoteCurrency}
                  </span>
                </div>
              ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

export default function CambioPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <CambioInner />
    </Suspense>
  );
}
