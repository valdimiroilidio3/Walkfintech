"use client";

import { useCallback, useEffect, useState } from "react";
import { Info } from "lucide-react";
import { useAppContext } from "@/components/app/AppContext";
import {
  BalanceEvolutionChart,
  CashflowBarChart,
  ExpensesDonutChart,
} from "@/components/app/DashboardCharts";
import { Card, Skeleton } from "@/components/ui/primitives";
import { formatMinorMoney } from "@/lib/money";
import {
  SUPPORTED_CURRENCIES,
  type CurrencyCode,
  type DashboardAnalytics,
} from "@/lib/types";

export default function EstatisticasPage() {
  const { user, hideBalances } = useAppContext();
  const [currency, setCurrency] = useState<CurrencyCode>(user.displayCurrency);

  useEffect(() => {
    setCurrency(user.displayCurrency);
  }, [user.displayCurrency]);
  const [days, setDays] = useState(30);
  const [analytics, setAnalytics] = useState<DashboardAnalytics | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/dashboard?currency=${currency}&days=${days}`);
      if (res.ok) {
        const d = await res.json();
        setAnalytics(d.analytics);
      }
    } finally {
      setLoading(false);
    }
  }, [currency, days]);

  useEffect(() => {
    void load();
  }, [load]);

  const savingsRate =
    analytics && analytics.inflowsThisMonthDisplayMinor > 0
      ? Math.round(
          ((analytics.inflowsThisMonthDisplayMinor -
            analytics.outflowsThisMonthDisplayMinor) /
            analytics.inflowsThisMonthDisplayMinor) *
            1000
        ) / 10
      : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-walk-ink">
            Estatísticas financeiras
          </h1>
          <p className="text-sm text-walk-ink-secondary mt-0.5">
            Análise comparativa entre períodos derivada integralmente do ledger.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-walk-border bg-white p-1">
            {[7, 30, 90].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                  days === d
                    ? "bg-walk-forest text-white"
                    : "text-walk-ink-secondary"
                }`}
              >
                {d} dias
              </button>
            ))}
          </div>
          <select
            aria-label="Moeda de relatório"
            value={currency}
            onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
            className="h-9 rounded-xl border border-walk-border bg-white px-3 text-xs font-bold"
          >
            {SUPPORTED_CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading || !analytics ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="p-5">
              <p className="text-xs text-walk-ink-muted">Entradas ({days}d)</p>
              <p className="mt-1 font-mono text-xl font-extrabold tabular-nums text-walk-green">
                {formatMinorMoney(
                  analytics.inflowsThisMonthDisplayMinor,
                  currency,
                  { signed: true, masked: hideBalances }
                )}
              </p>
            </Card>
            <Card className="p-5">
              <p className="text-xs text-walk-ink-muted">Saídas ({days}d)</p>
              <p className="mt-1 font-mono text-xl font-extrabold tabular-nums text-walk-ink">
                {formatMinorMoney(
                  analytics.outflowsThisMonthDisplayMinor,
                  currency,
                  { masked: hideBalances }
                )}
              </p>
            </Card>
            <Card className="p-5">
              <p className="text-xs text-walk-ink-muted">Fluxo líquido ({days}d)</p>
              <p
                className={`mt-1 font-mono text-xl font-extrabold tabular-nums ${
                  analytics.netCashflowDisplayMinor >= 0
                    ? "text-walk-green"
                    : "text-walk-danger"
                }`}
              >
                {formatMinorMoney(analytics.netCashflowDisplayMinor, currency, {
                  signed: true,
                  masked: hideBalances,
                })}
              </p>
            </Card>
            <Card className="p-5">
              <p className="text-xs text-walk-ink-muted">Taxa de poupança</p>
              <p className="mt-1 font-mono text-xl font-extrabold tabular-nums text-walk-forest">
                {savingsRate !== null ? `${savingsRate}%` : "N/A"}
              </p>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <BalanceEvolutionChart
              data={analytics.balanceSeries}
              currency={currency}
              hideBalances={hideBalances}
            />
            <CashflowBarChart
              data={analytics.cashflowSeries}
              currency={currency}
              hideBalances={hideBalances}
            />
          </div>

          <ExpensesDonutChart
            data={analytics.expensesByCategory}
            currency={currency}
            hideBalances={hideBalances}
          />

          <div className="rounded-2xl border border-walk-border bg-white p-4 flex items-start gap-3 text-xs text-walk-ink-secondary">
            <Info className="h-4 w-4 text-walk-forest shrink-0 mt-0.5" />
            <p>{analytics.methodologyNote}</p>
          </div>
        </>
      )}
    </div>
  );
}
