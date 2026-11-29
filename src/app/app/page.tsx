"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  CreditCard,
  Eye,
  EyeOff,
  Plus,
  Receipt,
  RefreshCw,
  Send,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { useAppContext } from "@/components/app/AppContext";
import {
  BalanceEvolutionChart,
  CashflowBarChart,
  ExpensesDonutChart,
} from "@/components/app/DashboardCharts";
import { TransactionDetailModal } from "@/components/app/TransactionDetailModal";
import { CurrencyBadge } from "@/components/brand/CurrencyBadge";
import {
  AlertBanner,
  Button,
  Card,
  EmptyState,
  Skeleton,
  StatusBadge,
} from "@/components/ui/primitives";
import { formatMinorMoney } from "@/lib/money";
import { formatDatePt, getGreetingPt } from "@/lib/utils";
import {
  CURRENCY_META,
  SUPPORTED_CURRENCIES,
  type CurrencyCode,
  type DashboardAnalytics,
} from "@/lib/types";

export default function DashboardPage() {
  const router = useRouter();
  const { user, hideBalances, toggleHideBalances } = useAppContext();

  const [displayCurrency, setDisplayCurrency] = useState<CurrencyCode>(
    user.displayCurrency
  );

  useEffect(() => {
    setDisplayCurrency(user.displayCurrency);
  }, [user.displayCurrency]);
  const [rangeDays, setRangeDays] = useState<number>(30);
  const [analytics, setAnalytics] = useState<DashboardAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedTxId, setSelectedTxId] = useState<string | null>(null);
  const [toppingUp, setToppingUp] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/dashboard?currency=${displayCurrency}&days=${rangeDays}`
      );
      if (res.status === 401) {
        router.push("/entrar?expired=1");
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Falha ao carregar dashboard.");
      setAnalytics(data.analytics);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível obter os dados financeiros."
      );
    } finally {
      setLoading(false);
    }
  }, [displayCurrency, rangeDays, router]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  async function handleQuickDemoTopup() {
    setToppingUp(true);
    try {
      const amountMinor = displayCurrency === "MZN" ? 5000000 : 100000;
      const res = await fetch("/api/accounts/demo-topup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currency: displayCurrency,
          amountMinor,
          note: "Dotação rápida sintética a partir do dashboard.",
        }),
      });
      if (res.ok) {
        await loadDashboard();
      }
    } finally {
      setToppingUp(false);
    }
  }

  const firstName = user.fullName.split(" ")[0] || user.fullName;

  return (
    <div className="space-y-6">
      {/* Contextual Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-walk-ink">
            {getGreetingPt()}, {firstName}
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-walk-ink-secondary">
            <span>Visão financeira consolidada</span>
            <span>·</span>
            <StatusBadge tone="info">
              {user.verificationStatus === "demo_only"
                ? "Conta Demo · KYC não verificado"
                : "Pendente de verificação"}
            </StatusBadge>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-walk-border bg-white p-1">
            {[7, 30, 90].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setRangeDays(d)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                  rangeDays === d
                    ? "bg-walk-forest text-white"
                    : "text-walk-ink-secondary hover:text-walk-ink"
                }`}
              >
                {d}d
              </button>
            ))}
          </div>

          <select
            aria-label="Moeda de apresentação do dashboard"
            value={displayCurrency}
            onChange={(e) => setDisplayCurrency(e.target.value as CurrencyCode)}
            className="h-9 rounded-xl border border-walk-border bg-white px-3 text-xs font-bold text-walk-ink"
          >
            {SUPPORTED_CURRENCIES.map((c) => (
              <option key={c} value={c}>
                Mostrar em {c}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => void loadDashboard()}
            aria-label="Atualizar dados"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-walk-border bg-white text-walk-ink-secondary hover:text-walk-ink"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Error State with Recovery */}
      {error && (
        <AlertBanner
          tone="danger"
          title="Falha ao carregar o resumo financeiro"
          description={error}
          action={
            <Button size="sm" variant="outline" onClick={() => void loadDashboard()}>
              Tentar novamente
            </Button>
          }
        />
      )}

      {/* Loading Skeleton */}
      {loading && !analytics && (
        <div className="space-y-6">
          <Skeleton className="h-56 w-full rounded-3xl" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Skeleton className="h-72" />
            <Skeleton className="h-72" />
          </div>
        </div>
      )}

      {analytics && (
        <>
          {/* HERO BALANCE CARD — Deep WALK Forest (inspired by image-2.png) */}
          <section className="rounded-3xl walk-forest-grid text-white p-6 sm:p-8 shadow-walk-lg space-y-6">
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs font-medium text-white/75">
                  <span>Saldo total agregado ({analytics.displayCurrency})</span>
                  <button
                    type="button"
                    onClick={toggleHideBalances}
                    aria-label={hideBalances ? "Revelar saldo" : "Ocultar saldo"}
                    className="rounded-lg p-1 hover:bg-white/10"
                  >
                    {hideBalances ? (
                      <Eye className="h-4 w-4" />
                    ) : (
                      <EyeOff className="h-4 w-4" />
                    )}
                  </button>
                </div>

                <p className="font-mono text-3xl sm:text-5xl font-extrabold tracking-tight tabular-nums">
                  {formatMinorMoney(
                    analytics.totalBalanceDisplayMinor,
                    analytics.displayCurrency,
                    { masked: hideBalances }
                  )}
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                  {analytics.periodDeltaPercent !== null ? (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold ${
                        analytics.periodDeltaPercent >= 0
                          ? "bg-walk-green/25 text-[#8CF0B8]"
                          : "bg-red-500/20 text-red-200"
                      }`}
                    >
                      {analytics.periodDeltaPercent >= 0 ? (
                        <TrendingUp className="h-3.5 w-3.5" />
                      ) : (
                        <TrendingDown className="h-3.5 w-3.5" />
                      )}
                      {analytics.periodDeltaPercent >= 0 ? "+" : ""}
                      {analytics.periodDeltaPercent}% nos últimos {rangeDays} dias
                    </span>
                  ) : (
                    <span className="text-white/60">
                      Sem histórico anterior suficiente para variação percentual
                    </span>
                  )}
                </div>
              </div>

              {/* Inflows & Outflows Summary */}
              <div className="grid grid-cols-2 gap-3 sm:min-w-[280px]">
                <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
                  <p className="flex items-center gap-1.5 text-[11px] text-white/70">
                    <ArrowDownLeft className="h-3.5 w-3.5 text-[#7CE0AA]" />
                    Entradas ({rangeDays}d)
                  </p>
                  <p className="mt-1 font-mono text-sm sm:text-base font-bold tabular-nums text-[#8CF0B8]">
                    {formatMinorMoney(
                      analytics.inflowsThisMonthDisplayMinor,
                      analytics.displayCurrency,
                      { masked: hideBalances, signed: true }
                    )}
                  </p>
                </div>

                <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
                  <p className="flex items-center gap-1.5 text-[11px] text-white/70">
                    <ArrowUpRight className="h-3.5 w-3.5 text-white/80" />
                    Saídas ({rangeDays}d)
                  </p>
                  <p className="mt-1 font-mono text-sm sm:text-base font-bold tabular-nums text-white">
                    {formatMinorMoney(
                      analytics.outflowsThisMonthDisplayMinor,
                      analytics.displayCurrency,
                      { masked: hideBalances }
                    )}
                  </p>
                </div>
              </div>
            </div>

            {/* Quick Action Dock */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
              {[
                { href: "/app/transferencias", label: "Transferir", icon: Send },
                { href: "/app/cambio", label: "Câmbio", icon: ArrowLeftRight },
                { href: "/app/pagamentos", label: "Pagar", icon: Receipt },
                { href: "/app/cartoes", label: "Cartões", icon: CreditCard },
              ].map((act) => (
                <Link
                  key={act.href}
                  href={act.href}
                  className="flex items-center justify-center gap-2 rounded-2xl bg-white text-walk-forest h-12 px-4 text-sm font-bold shadow-walk-sm hover:bg-walk-green-soft transition-colors"
                >
                  <act.icon className="h-4 w-4 text-walk-green" />
                  {act.label}
                </Link>
              ))}
            </div>
          </section>

          {/* Zero-balance onboarding helper state */}
          {analytics.totalBalanceDisplayMinor === 0 && (
            <AlertBanner
              tone="info"
              title="A tua conta começa com saldo 0,00"
              description="Podes testar o comportamento de conta sem saldo ou creditar uma dotação sintética de demonstração para experimentar câmbio, transferências e pagamentos."
              action={
                <Button
                  size="sm"
                  variant="forest"
                  loading={toppingUp}
                  onClick={() => void handleQuickDemoTopup()}
                >
                  <Plus className="h-4 w-4" /> Carregar fundos Demo
                </Button>
              }
            />
          )}

          {/* MULTI-CURRENCY ACCOUNTS STRIP */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-walk-ink">Contas multimoeda</h2>
              <Link
                href="/app/contas"
                className="text-xs font-semibold text-walk-green hover:underline"
              >
                Ver todas →
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {analytics.accounts.map((acc) => (
                <Link
                  key={acc.id}
                  href={`/app/contas?currency=${acc.currency}`}
                  className="rounded-2xl border border-walk-border bg-white p-4 shadow-walk-xs hover:border-walk-green/40 hover:shadow-walk-sm transition-all flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <CurrencyBadge currency={acc.currency} size="sm" />
                      <div>
                        <p className="text-sm font-bold text-walk-ink">
                          {acc.currency}
                        </p>
                        <p className="text-[11px] text-walk-ink-muted">
                          {CURRENCY_META[acc.currency].name}
                        </p>
                      </div>
                    </div>
                    {acc.isPrimary && (
                      <span className="rounded-full bg-walk-green-soft px-2 py-0.5 text-[10px] font-bold text-walk-forest">
                        Principal
                      </span>
                    )}
                  </div>

                  <div className="mt-4">
                    <p className="font-mono text-lg font-extrabold tabular-nums text-walk-ink">
                      {formatMinorMoney(acc.balanceMinor, acc.currency, {
                        masked: hideBalances,
                      })}
                    </p>
                    {acc.currency !== analytics.displayCurrency && (
                      <p className="text-[11px] font-mono text-walk-ink-muted tabular-nums mt-0.5">
                        ≈{" "}
                        {formatMinorMoney(
                          acc.equivalentDisplayMinor,
                          analytics.displayCurrency,
                          { masked: hideBalances }
                        )}
                      </p>
                    )}
                    {acc.pendingDebitMinor > 0 && (
                      <p className="mt-1 text-[11px] font-semibold text-walk-warning">
                        Pendente:{" "}
                        {formatMinorMoney(acc.pendingDebitMinor, acc.currency, {
                          masked: hideBalances,
                        })}
                      </p>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          </section>

          {/* CHARTS ROW 1 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <BalanceEvolutionChart
              data={analytics.balanceSeries}
              currency={analytics.displayCurrency}
              hideBalances={hideBalances}
            />
            <ExpensesDonutChart
              data={analytics.expensesByCategory}
              currency={analytics.displayCurrency}
              hideBalances={hideBalances}
            />
          </div>

          {/* CHARTS ROW 2: Cashflow + Currency Distribution */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7">
              <CashflowBarChart
                data={analytics.cashflowSeries}
                currency={analytics.displayCurrency}
                hideBalances={hideBalances}
              />
            </div>

            <Card className="lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between">
              <div>
                <h3 className="text-base font-bold text-walk-ink">
                  Distribuição por moeda
                </h3>
                <p className="text-xs text-walk-ink-muted mb-5">
                  Peso relativo em {analytics.displayCurrency}
                </p>

                {analytics.currencyDistribution.length === 0 ? (
                  <EmptyState
                    icon={<Wallet className="h-5 w-5" />}
                    title="Sem saldos positivos"
                    description="Os saldos por moeda serão apresentados proporcionalmente assim que houver fundos."
                  />
                ) : (
                  <div className="space-y-4">
                    {analytics.currencyDistribution.map((item) => (
                      <div key={item.currency} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="flex items-center gap-2 font-bold text-walk-ink">
                            <CurrencyBadge currency={item.currency} size="sm" />
                            {item.currency}
                          </span>
                          <span className="font-mono text-walk-ink-secondary tabular-nums">
                            {item.percentage}% ·{" "}
                            {formatMinorMoney(item.balanceMinor, item.currency, {
                              masked: hideBalances,
                            })}
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-walk-muted overflow-hidden">
                          <div
                            className="h-full rounded-full bg-walk-green transition-all duration-300"
                            style={{ width: `${Math.min(100, item.percentage)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <p className="mt-6 pt-4 border-t border-walk-border text-[11px] text-walk-ink-muted leading-relaxed">
                {analytics.methodologyNote}
              </p>
            </Card>
          </div>

          {/* RECENT TRANSACTIONS */}
          <Card className="p-5 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-walk-ink">
                  Últimos movimentos
                </h2>
                <p className="text-xs text-walk-ink-muted">
                  Clica num movimento para ver lançamentos contabilísticos e comprovativo
                </p>
              </div>
              <Link
                href="/app/movimentos"
                className="text-xs font-semibold text-walk-green hover:underline"
              >
                Ver histórico completo →
              </Link>
            </div>

            {analytics.recentTransactions.length === 0 ? (
              <EmptyState
                icon={<Wallet className="h-5 w-5" />}
                title="Sem movimentos registados"
                description="Quando efetuares uma transferência, pagamento ou câmbio, o movimento aparecerá aqui em tempo real."
                action={
                  <Link
                    href="/app/contas"
                    className="inline-flex h-10 items-center rounded-xl bg-walk-green px-4 text-xs font-semibold text-white hover:bg-walk-green-hover"
                  >
                    Ir para Contas
                  </Link>
                }
              />
            ) : (
              <ul className="divide-y divide-walk-border">
                {analytics.recentTransactions.map((tx) => (
                  <li key={tx.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedTxId(tx.id)}
                      className="w-full py-3.5 px-2 -mx-2 rounded-xl hover:bg-walk-surface-alt transition-colors flex items-center justify-between gap-4 text-left"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <span
                          className={`h-10 w-10 shrink-0 rounded-xl flex items-center justify-center ${
                            tx.direction === "credit"
                              ? "bg-walk-green-soft text-walk-green"
                              : "bg-walk-surface-alt border border-walk-border text-walk-forest"
                          }`}
                        >
                          {tx.direction === "credit" ? (
                            <ArrowDownLeft className="h-4 w-4" />
                          ) : (
                            <ArrowUpRight className="h-4 w-4" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-walk-ink">
                            {tx.title}
                          </p>
                          <p className="truncate text-xs text-walk-ink-muted">
                            {tx.counterpartyName} · {tx.category} ·{" "}
                            {formatDatePt(tx.createdAt)}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <p
                          className={`font-mono text-sm font-bold tabular-nums ${
                            tx.direction === "credit"
                              ? "text-walk-green"
                              : "text-walk-ink"
                          }`}
                        >
                          {formatMinorMoney(
                            tx.direction === "debit" ? -tx.amountMinor : tx.amountMinor,
                            tx.currency,
                            { signed: true, masked: hideBalances }
                          )}
                        </p>
                        {tx.status !== "completed" && (
                          <span className="text-[10px] font-semibold uppercase text-walk-warning">
                            {tx.status}
                          </span>
                        )}
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}

      <TransactionDetailModal
        transactionId={selectedTxId}
        onClose={() => setSelectedTxId(null)}
        onUpdated={() => void loadDashboard()}
      />
    </div>
  );
}
