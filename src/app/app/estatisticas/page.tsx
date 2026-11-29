"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Info,
  PieChart,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { useAppContext } from "@/components/app/AppContext";
import {
  BalanceEvolutionChart,
  CashflowBarChart,
  ExpensesDonutChart,
  MonthlyInsightsBarChart,
} from "@/components/app/DashboardCharts";
import { TransactionDetailModal } from "@/components/app/TransactionDetailModal";
import { TransactionListItem } from "@/components/app/TransactionListItem";
import { CurrencyBadge } from "@/components/brand/CurrencyBadge";
import {
  AlertBanner,
  Button,
  Card,
  EmptyState,
  Skeleton,
} from "@/components/ui/primitives";
import { formatMinorMoney } from "@/lib/money";
import {
  SUPPORTED_CURRENCIES,
  type CurrencyCode,
  type DashboardAnalytics,
} from "@/lib/types";

export default function EstatisticasPage() {
  const { user, hideBalances } = useAppContext();
  const [currency, setCurrency] = useState<CurrencyCode>(user.displayCurrency);
  const [days, setDays] = useState(30);
  const [focusMetric, setFocusMetric] = useState<"outflows" | "inflows">(
    "outflows"
  );
  const [analytics, setAnalytics] = useState<DashboardAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedTxId, setSelectedTxId] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/dashboard?currency=${currency}&days=${days}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Falha ao carregar estatísticas.");
      }
      setAnalytics(data.analytics);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao carregar estatísticas."
      );
    } finally {
      setLoading(false);
    }
  }, [currency, days]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const savingsRate =
    analytics && analytics.inflowsThisMonthDisplayMinor > 0
      ? Math.round(
          ((analytics.inflowsThisMonthDisplayMinor -
            analytics.outflowsThisMonthDisplayMinor) /
            analytics.inflowsThisMonthDisplayMinor) *
            100
        )
      : null;

  const filteredRecent =
    analytics?.recentTransactions.filter((tx) =>
      focusMetric === "outflows"
        ? tx.direction === "debit"
        : tx.direction === "credit"
    ) ?? [];

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-walk-ink-muted">
            Atividade e análise
          </p>
          <h1 className="text-2xl sm:text-[1.75rem] font-bold tracking-tight text-walk-ink">
            Estatísticas financeiras
          </h1>
          <p className="text-xs sm:text-sm text-walk-ink-secondary">
            Receitas, despesas e tendências calculadas exclusivamente a partir do
            teu ledger real.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex rounded-xl border border-walk-border bg-walk-surface p-1 shadow-walk-xs"
            role="group"
            aria-label="Período"
          >
            {[7, 30, 90].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                aria-pressed={days === d}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  days === d
                    ? "bg-walk-green text-white shadow-walk-xs"
                    : "text-walk-ink-secondary hover:text-walk-ink"
                }`}
              >
                {d}d
              </button>
            ))}
          </div>

          <select
            aria-label="Moeda das estatísticas"
            value={currency}
            onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
            className="h-9 rounded-xl border border-walk-border bg-walk-surface px-3 text-xs font-bold text-walk-ink shadow-walk-xs focus:border-walk-green focus:outline-none"
          >
            {SUPPORTED_CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <AlertBanner
          tone="danger"
          title="Erro ao carregar estatísticas"
          description={error}
          action={
            <Button size="sm" variant="outline" onClick={loadAnalytics}>
              Tentar novamente
            </Button>
          }
        />
      )}

      {/* Primary Pill-Bar Monthly Insights Card (Reference 3 inspired) */}
      <Card padding="md" className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-1 border-b border-walk-border">
          <div>
            <h2 className="text-base font-bold text-walk-ink">
              Evolução mensal ({currency})
            </h2>
            <p className="text-xs text-walk-ink-muted">
              Últimos 6 meses · Clica num mês para inspecionar o total real
            </p>
          </div>

          {/* Segmented Despesas / Receitas control */}
          <div
            className="inline-flex self-start sm:self-auto rounded-xl border border-walk-border bg-walk-surface-alt p-1"
            role="tablist"
            aria-label="Tipo de fluxo no gráfico"
          >
            <button
              type="button"
              role="tab"
              aria-selected={focusMetric === "outflows"}
              onClick={() => setFocusMetric("outflows")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                focusMetric === "outflows"
                  ? "bg-walk-surface text-walk-ink shadow-walk-xs"
                  : "text-walk-ink-muted hover:text-walk-ink"
              }`}
            >
              <ArrowUpRight className="h-3.5 w-3.5" /> Despesas
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={focusMetric === "inflows"}
              onClick={() => setFocusMetric("inflows")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                focusMetric === "inflows"
                  ? "bg-walk-surface text-walk-green-text shadow-walk-xs"
                  : "text-walk-ink-muted hover:text-walk-ink"
              }`}
            >
              <ArrowDownLeft className="h-3.5 w-3.5" /> Receitas
            </button>
          </div>
        </div>

        {loading || !analytics ? (
          <Skeleton className="h-64 w-full" />
        ) : (
          <MonthlyInsightsBarChart
            data={analytics.cashflowSeries}
            currency={analytics.displayCurrency}
            hideBalances={hideBalances}
            metric={focusMetric}
          />
        )}
      </Card>

      {/* Summary KPI Row */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Card padding="sm" className="space-y-1.5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-walk-ink-muted">
              Entradas ({days}d)
            </p>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-walk-green-soft text-walk-green-text">
              <ArrowDownLeft className="h-3.5 w-3.5" />
            </span>
          </div>
          {loading || !analytics ? (
            <Skeleton className="h-7 w-28" />
          ) : (
            <p className="font-mono text-xl font-bold text-walk-green-text tabular-nums">
              {formatMinorMoney(
                analytics.inflowsThisMonthDisplayMinor,
                analytics.displayCurrency,
                { masked: hideBalances }
              )}
            </p>
          )}
        </Card>

        <Card padding="sm" className="space-y-1.5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-walk-ink-muted">
              Saídas ({days}d)
            </p>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-walk-muted text-walk-ink-secondary">
              <ArrowUpRight className="h-3.5 w-3.5" />
            </span>
          </div>
          {loading || !analytics ? (
            <Skeleton className="h-7 w-28" />
          ) : (
            <p className="font-mono text-xl font-bold text-walk-ink tabular-nums">
              {formatMinorMoney(
                analytics.outflowsThisMonthDisplayMinor,
                analytics.displayCurrency,
                { masked: hideBalances }
              )}
            </p>
          )}
        </Card>

        <Card padding="sm" className="space-y-1.5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-walk-ink-muted">
              Fluxo líquido
            </p>
            {analytics && analytics.netCashflowDisplayMinor >= 0 ? (
              <TrendingUp className="h-4 w-4 text-walk-green-text" />
            ) : (
              <TrendingDown className="h-4 w-4 text-walk-danger" />
            )}
          </div>
          {loading || !analytics ? (
            <Skeleton className="h-7 w-28" />
          ) : (
            <p
              className={`font-mono text-xl font-bold tabular-nums ${
                analytics.netCashflowDisplayMinor >= 0
                  ? "text-walk-green-text"
                  : "text-walk-danger"
              }`}
            >
              {formatMinorMoney(
                analytics.netCashflowDisplayMinor,
                analytics.displayCurrency,
                { signed: true, masked: hideBalances }
              )}
            </p>
          )}
        </Card>

        <Card padding="sm" className="space-y-1.5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-walk-ink-muted">
              Poupança líquida
            </p>
            <PieChart className="h-4 w-4 text-walk-ink-muted" />
          </div>
          {loading || !analytics ? (
            <Skeleton className="h-7 w-20" />
          ) : (
            <p className="font-mono text-xl font-bold text-walk-ink tabular-nums">
              {savingsRate !== null ? `${savingsRate}%` : "—"}
            </p>
          )}
          <p className="text-[11px] text-walk-ink-muted">
            {savingsRate !== null
              ? "Percentagem retida no período"
              : "Sem entradas no período"}
          </p>
        </Card>
      </div>

      {/* Filtered Activity List Directly Below Insights (Reference 3 pattern) */}
      <Card padding="none" className="overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-4 border-b border-walk-border">
          <div>
            <h2 className="text-sm font-bold text-walk-ink">
              {focusMetric === "outflows"
                ? "Despesas recentes"
                : "Receitas recentes"}
            </h2>
            <p className="text-xs text-walk-ink-muted">
              Movimentos mais recentes associados à vista selecionada
            </p>
          </div>
          <Link
            href="/app/movimentos"
            className="inline-flex items-center gap-1 text-xs font-semibold text-walk-green-text hover:underline shrink-0"
          >
            Extrato completo <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {loading || !analytics ? (
          <div className="p-4 space-y-3">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        ) : filteredRecent.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={<PieChart className="h-5 w-5" />}
              title={
                focusMetric === "outflows"
                  ? "Sem despesas recentes"
                  : "Sem receitas recentes"
              }
              description="Altera o separador acima ou consulta o extrato completo para explorar períodos anteriores."
              action={
                <Link href="/app/movimentos">
                  <Button size="sm" variant="outline">
                    Ver todos os movimentos
                  </Button>
                </Link>
              }
            />
          </div>
        ) : (
          <div className="divide-y divide-walk-border">
            {filteredRecent.map((tx) => (
              <TransactionListItem
                key={tx.id}
                tx={tx}
                hideBalances={hideBalances}
                onSelect={(id) => setSelectedTxId(id)}
              />
            ))}
          </div>
        )}
      </Card>

      {/* Deep-Dive Charts Grid */}
      <div className="grid lg:grid-cols-2 gap-5">
        <Card padding="md" className="space-y-4">
          <div>
            <h2 className="text-sm font-bold text-walk-ink">
              Despesas por categoria ({days}d)
            </h2>
            <p className="text-xs text-walk-ink-muted">
              Transferências internas e conversões FX excluídas para evitar dupla
              contagem
            </p>
          </div>
          {loading || !analytics ? (
            <Skeleton className="h-56 w-full" />
          ) : (
            <ExpensesDonutChart
              data={analytics.expensesByCategory}
              currency={analytics.displayCurrency}
              hideBalances={hideBalances}
            />
          )}
        </Card>

        <Card padding="md" className="space-y-4">
          <div>
            <h2 className="text-sm font-bold text-walk-ink">
              Entradas vs Saídas (6 meses)
            </h2>
            <p className="text-xs text-walk-ink-muted">
              Comparação direta mensal em {currency}
            </p>
          </div>
          {loading || !analytics ? (
            <Skeleton className="h-56 w-full" />
          ) : (
            <CashflowBarChart
              data={analytics.cashflowSeries}
              currency={analytics.displayCurrency}
              hideBalances={hideBalances}
            />
          )}
        </Card>
      </div>

      {/* Balance Curve & Multi-Currency Allocation */}
      <div className="grid lg:grid-cols-12 gap-5">
        <Card padding="md" className="lg:col-span-7 space-y-4">
          <div>
            <h2 className="text-sm font-bold text-walk-ink">
              Evolução patrimonial ({days}d)
            </h2>
            <p className="text-xs text-walk-ink-muted">
              Soma cronológica das tuas contas valorizada em {currency}
            </p>
          </div>
          {loading || !analytics ? (
            <Skeleton className="h-60 w-full" />
          ) : (
            <BalanceEvolutionChart
              data={analytics.balanceSeries}
              currency={analytics.displayCurrency}
              hideBalances={hideBalances}
            />
          )}
        </Card>

        <Card padding="md" className="lg:col-span-5 space-y-4">
          <div>
            <h2 className="text-sm font-bold text-walk-ink">
              Distribuição por moeda
            </h2>
            <p className="text-xs text-walk-ink-muted">
              Peso real de cada moeda no teu património
            </p>
          </div>

          {loading || !analytics ? (
            <div className="space-y-3">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : analytics.currencyDistribution.length === 0 ? (
            <EmptyState
              title="Sem saldos positivos"
              description="Adiciona fundos a uma das tuas contas para visualizar a alocação por moeda."
            />
          ) : (
            <div className="space-y-4">
              {analytics.currencyDistribution.map((item) => (
                <div key={item.currency} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <CurrencyBadge
                        currency={item.currency}
                        size="sm"
                        className="h-6 w-6"
                      />
                      <span className="font-bold text-walk-ink">
                        {item.currency}
                      </span>
                      <span className="font-mono text-walk-ink-muted tabular-nums">
                        {formatMinorMoney(item.balanceMinor, item.currency, {
                          masked: hideBalances,
                        })}
                      </span>
                    </div>
                    <span className="font-mono font-bold text-walk-ink tabular-nums">
                      {item.percentage}%
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-walk-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-walk-green transition-all duration-300"
                      style={{ width: `${item.percentage}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Methodology Note */}
      {analytics && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-walk-border bg-walk-surface px-4 py-3 text-xs text-walk-ink-muted">
          <Info className="h-4 w-4 shrink-0 text-walk-green-text mt-0.5" />
          <p className="leading-relaxed">
            <strong className="text-walk-ink">Base de cálculo:</strong>{" "}
            {analytics.methodologyNote}
          </p>
        </div>
      )}

      <TransactionDetailModal
        transactionId={selectedTxId}
        onClose={() => setSelectedTxId(null)}
        onUpdated={() => void loadAnalytics()}
      />
    </div>
  );
}
