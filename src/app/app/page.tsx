"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  CreditCard,
  Eye,
  EyeOff,
  Info,
  Landmark,
  ListOrdered,
  Plus,
  RefreshCw,
  Send,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { useAppContext } from "@/components/app/AppContext";
import { DashboardCardsStrip } from "@/components/app/DashboardCardsStrip";
import {
  BalanceEvolutionChart,
  ExpensesDonutChart,
} from "@/components/app/DashboardCharts";
import { ReceiveFundsModal } from "@/components/app/ReceiveFundsModal";
import { TransactionDetailModal } from "@/components/app/TransactionDetailModal";
import { TransactionListItem } from "@/components/app/TransactionListItem";
import { CurrencyBadge } from "@/components/brand/CurrencyBadge";
import {
  AlertBanner,
  Button,
  Card,
  EmptyState,
  PageHeader,
  SectionHeader,
  Skeleton,
  StatusBadge,
} from "@/components/ui/primitives";
import { formatMinorMoney } from "@/lib/money";
import { formatRelativeGroupPt } from "@/lib/utils";
import { fetchJsonWithTimeout } from "@/lib/wallet-helpers";
import {
  CURRENCY_META,
  SUPPORTED_CURRENCIES,
  type CardRecord,
  type CurrencyCode,
  type DashboardAnalytics,
  type TransactionRecord,
} from "@/lib/types";

function formatShortIsoDatePt(isoDate?: string): string | null {
  if (!isoDate) return null;
  const parsed = new Date(`${isoDate}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return null;
  try {
    return new Intl.DateTimeFormat("pt-PT", {
      day: "2-digit",
      month: "short",
      timeZone: "UTC",
    })
      .format(parsed)
      .replace(".", "");
  } catch {
    return isoDate;
  }
}

export default function DashboardPage() {
  const prefersReducedMotion = useReducedMotion();
  const {
    user,
    hideBalances,
    toggleHideBalances,
    dataVersion,
    lastSyncedAt,
    setIsSyncing,
    markSynced,
    markSyncError,
    markSessionExpired,
    notifyFinancialMutation,
  } = useAppContext();

  const [displayCurrency, setDisplayCurrency] = useState<CurrencyCode>(
    user.displayCurrency
  );
  const prevUserCurrencyRef = useRef<CurrencyCode>(user.displayCurrency);

  // Keep Dashboard currency synchronized whenever user changes preferred currency in /app/perfil or /app/contas
  useEffect(() => {
    if (user.displayCurrency !== prevUserCurrencyRef.current) {
      prevUserCurrencyRef.current = user.displayCurrency;
      setDisplayCurrency(user.displayCurrency);
    }
  }, [user.displayCurrency]);

  const [days, setDays] = useState<number>(30);
  const [recentFilter, setRecentFilter] = useState<
    "all" | "credits" | "debits" | "recurring"
  >("all");
  const [analytics, setAnalytics] = useState<DashboardAnalytics | null>(null);
  const [cards, setCards] = useState<CardRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [cardsLoading, setCardsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cardsError, setCardsError] = useState<string | null>(null);
  const [selectedTxId, setSelectedTxId] = useState<string | null>(null);
  const [receiveOpen, setReceiveOpen] = useState(false);
  const [receiveMode, setReceiveMode] = useState<"receive" | "topup">("receive");
  const [liveStatusMessage, setLiveStatusMessage] = useState("");

  // Request sequence guards prevent older slow responses from overwriting newer currency/period filters
  const dashboardSeqRef = useRef(0);
  const cardsSeqRef = useRef(0);

  const loadDashboard = useCallback(
    async (opts?: { announce?: boolean }) => {
      const seq = ++dashboardSeqRef.current;
      setLoading(true);
      setError(null);
      setIsSyncing(true);

      const res = await fetchJsonWithTimeout<{ analytics: DashboardAnalytics }>(
        `/api/dashboard?currency=${encodeURIComponent(displayCurrency)}&days=${days}`
      );

      if (seq !== dashboardSeqRef.current) {
        return;
      }

      if (!res.ok) {
        if (res.sessionExpired) {
          markSessionExpired();
        } else {
          setError(res.error);
          markSyncError(res.error);
          if (opts?.announce) {
            setLiveStatusMessage("Falha ao atualizar o dashboard.");
          }
        }
        setLoading(false);
        return;
      }

      setAnalytics(res.data.analytics);
      setLoading(false);
      markSynced();
      if (opts?.announce) {
        setLiveStatusMessage(
          `Dashboard atualizado em ${res.data.analytics.displayCurrency}.`
        );
      }
    },
    [
      displayCurrency,
      days,
      markSessionExpired,
      markSynced,
      markSyncError,
      setIsSyncing,
    ]
  );

  const loadCards = useCallback(async () => {
    const seq = ++cardsSeqRef.current;
    setCardsLoading(true);
    setCardsError(null);

    const res = await fetchJsonWithTimeout<{ cards?: CardRecord[] }>(
      "/api/cards"
    );

    if (seq !== cardsSeqRef.current) {
      return;
    }

    if (!res.ok) {
      if (res.sessionExpired) {
        markSessionExpired();
      } else {
        setCardsError(res.error);
      }
      setCardsLoading(false);
      return;
    }

    setCards(Array.isArray(res.data.cards) ? res.data.cards : []);
    setCardsLoading(false);
  }, [markSessionExpired]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard, dataVersion]);

  useEffect(() => {
    void loadCards();
  }, [loadCards, dataVersion]);

  const firstName = user.fullName.trim().split(" ")[0] || "Utilizador";

  const syncedTimeLabel = useMemo(() => {
    if (!lastSyncedAt) return null;
    try {
      return new Intl.DateTimeFormat("pt-PT", {
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(lastSyncedAt));
    } catch {
      return null;
    }
  }, [lastSyncedAt]);

  const periodRangeLabel = useMemo(() => {
    const start = formatShortIsoDatePt(analytics?.periodStartDate);
    const end = formatShortIsoDatePt(analytics?.periodEndDate);
    if (start && end) return `${start} – ${end}`;
    return `Últimos ${days} dias`;
  }, [analytics?.periodStartDate, analytics?.periodEndDate, days]);

  const filteredRecentTransactions = useMemo(() => {
    const txs = analytics?.recentTransactions ?? [];
    if (recentFilter === "credits") {
      return txs.filter((tx) => tx.direction === "credit");
    }
    if (recentFilter === "debits") {
      return txs.filter((tx) => tx.direction === "debit");
    }
    if (recentFilter === "recurring") {
      return txs.filter((tx) =>
        /subscri|netflix|spotify|icloud|mensal|plano/i.test(
          `${tx.category} ${tx.title}`
        )
      );
    }
    return txs;
  }, [analytics, recentFilter]);

  const groupedRecent = useMemo(() => {
    return filteredRecentTransactions.reduce<Record<string, TransactionRecord[]>>(
      (acc, tx) => {
        const label = formatRelativeGroupPt(tx.createdAt);
        acc[label] = acc[label] || [];
        acc[label].push(tx);
        return acc;
      },
      {}
    );
  }, [filteredRecentTransactions]);

  const activeCurrenciesCount = useMemo(() => {
    if (!analytics) return 0;
    const active = analytics.accounts.filter(
      (a) => a.balanceMinor !== 0 || a.pendingDebitMinor > 0
    );
    return active.length || analytics.accounts.length;
  }, [analytics]);

  const effectiveCurrency = analytics?.displayCurrency ?? displayCurrency;
  const totalPendingMinor = analytics?.totalPendingDebitDisplayMinor ?? 0;
  const totalAvailableMinor =
    analytics?.totalAvailableDisplayMinor ??
    analytics?.totalBalanceDisplayMinor ??
    0;
  const netFlowMinor = analytics
    ? analytics.inflowsThisMonthDisplayMinor -
      analytics.outflowsThisMonthDisplayMinor
    : 0;
  const hasRealFlowData = Boolean(
    analytics &&
      (analytics.inflowsThisMonthDisplayMinor > 0 ||
        analytics.outflowsThisMonthDisplayMinor > 0)
  );
  const isInitialError = !loading && Boolean(error) && !analytics;

  const quickActions = [
    {
      key: "transfer",
      label: "Transferir",
      icon: Send,
      href: "/app/transferencias",
      primary: true,
    },
    {
      key: "add_funds",
      label: "Adicionar",
      icon: Plus,
      onClick: () => {
        setReceiveMode(analytics?.rateMetadata.isSynthetic === false ? "receive" : "topup");
        setReceiveOpen(true);
      },
    },
    {
      key: "accounts",
      label: "Contas",
      icon: Landmark,
      href: "/app/contas",
    },
    {
      key: "cards",
      label: "Cartões",
      icon: CreditCard,
      href: "/app/cartoes",
    },
    {
      key: "activity",
      label: "Movimentos",
      icon: ListOrdered,
      href: "/app/movimentos",
    },
    {
      key: "fx",
      label: "Câmbio",
      icon: ArrowLeftRight,
      href: "/app/cambio",
    },
  ];

  return (
    <div className="w-full max-w-full min-w-0 space-y-6 lg:space-y-7">
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {liveStatusMessage}
      </div>

      {/* Unified Editorial Page Header */}
      <PageHeader
        title={`Olá, ${firstName}`}
        description={
          <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
            <span>
              Referência em{" "}
              <span className="font-semibold text-walk-ink">
                {displayCurrency}
              </span>
            </span>
            <span aria-hidden="true">·</span>
            <span>{periodRangeLabel}</span>
            {syncedTimeLabel && (
              <>
                <span aria-hidden="true" className="hidden sm:inline">·</span>
                <span className="hidden sm:inline tabular-nums">
                  Atualizado às {syncedTimeLabel}
                </span>
              </>
            )}
          </span>
        }
        actions={
          <>
            <div
              className="grid grid-cols-3 flex-1 min-[440px]:flex-initial min-h-[44px] rounded-xl border border-walk-border/80 bg-walk-surface p-1 shadow-walk-xs"
              role="group"
              aria-label="Período de análise"
            >
              {[7, 30, 90].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDays(d)}
                  aria-pressed={days === d}
                  className={`min-h-[34px] min-w-[44px] rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green ${
                    days === d
                      ? "bg-walk-ink text-walk-canvas shadow-walk-xs"
                      : "text-walk-ink-secondary hover:text-walk-ink"
                  }`}
                >
                  {d}d
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <select
                aria-label="Moeda de apresentação"
                value={displayCurrency}
                onChange={(e) => setDisplayCurrency(e.target.value as CurrencyCode)}
                className="h-11 min-w-[82px] shrink-0 rounded-xl border border-walk-border/80 bg-walk-surface px-3 text-xs font-semibold text-walk-ink shadow-walk-xs focus:border-walk-green focus:outline-none focus:ring-2 focus:ring-walk-green/20"
              >
                {SUPPORTED_CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  void loadDashboard({ announce: true });
                  void loadCards();
                }}
                aria-label="Atualizar dashboard"
                title="Atualizar dados"
                className="h-11 w-11 shrink-0 p-0"
              >
                <RefreshCw
                  className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
              </Button>
            </div>
          </>
        }
      />

      {error && (
        <AlertBanner
          tone="danger"
          title="Não foi possível carregar os dados financeiros"
          description={error}
          action={
            <Button
              size="sm"
              variant="outline"
              onClick={() => void loadDashboard({ announce: true })}
            >
              Tentar novamente
            </Button>
          }
        />
      )}

      {/* Master Asymmetric 2-Column Executive Workspace (Left: Financial Overview, Chart & Transactions | Right: WALK Wallet, Accounts & Category Donut) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start w-full max-w-full min-w-0">
        {/* LEFT PRIMARY WORKSPACE (7 cols on lg+) */}
        <div className="min-w-0 w-full max-w-full lg:col-span-7 space-y-6">
          {/* Editorial Financial Overview + Open 4-KPI Strip + Tactile Quick Actions */}
          <section
            aria-label="Saldo principal e ações rápidas"
            data-testid="dashboard-balance-hero"
            className="relative w-full max-w-full min-w-0 overflow-hidden rounded-3xl border border-walk-border/80 bg-walk-surface p-5 sm:p-7 shadow-walk-xs"
          >
            <div className="space-y-6 min-w-0">
              {/* Top Tier: Dominant Consolidated Balance + Context */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 min-w-0">
                <div className="space-y-2 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-walk-ink-muted">
                    <span>
                      {analytics?.hasMultiCurrencyAccounts
                        ? `Património consolidado · ${activeCurrenciesCount} contas em ${effectiveCurrency}`
                        : `Saldo total em ${effectiveCurrency}`}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{periodRangeLabel}</span>
                  </div>

                  {loading && !analytics ? (
                    <div className="h-12 w-56 max-w-full rounded-xl bg-walk-muted animate-pulse" />
                  ) : isInitialError ? (
                    <p className="font-mono text-xl sm:text-2xl font-bold text-walk-ink-secondary">
                      Saldo indisponível
                    </p>
                  ) : analytics ? (
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.p
                        key={`${effectiveCurrency}-${hideBalances}-${analytics.totalBalanceDisplayMinor}`}
                        initial={prefersReducedMotion ? false : { opacity: 0.45, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={prefersReducedMotion ? undefined : { opacity: 0.45, y: -4 }}
                        transition={{
                          duration: prefersReducedMotion ? 0 : 0.16,
                          ease: "easeOut",
                        }}
                        className="font-mono text-[clamp(1.65rem,7vw,2.75rem)] font-extrabold tracking-tight text-walk-ink tabular-nums leading-[1.08] whitespace-nowrap"
                      >
                        {formatMinorMoney(
                          analytics.totalBalanceDisplayMinor,
                          analytics.displayCurrency,
                          { masked: hideBalances }
                        )}
                      </motion.p>
                    </AnimatePresence>
                  ) : null}

                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    {analytics && analytics.periodDeltaPercent !== null && (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                          analytics.periodDeltaPercent >= 0
                            ? "bg-walk-green-soft text-walk-green-text"
                            : "bg-walk-danger-bg text-walk-danger"
                        }`}
                      >
                        {analytics.periodDeltaPercent >= 0 ? (
                          <TrendingUp className="h-3 w-3" aria-hidden="true" />
                        ) : (
                          <TrendingDown className="h-3 w-3" aria-hidden="true" />
                        )}
                        {analytics.periodDeltaPercent >= 0 ? "+" : ""}
                        {analytics.periodDeltaPercent}% ({days}d)
                      </span>
                    )}

                    {analytics && totalPendingMinor > 0 && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-walk-warning-bg px-2.5 py-0.5 text-[11px] font-medium text-walk-warning tabular-nums">
                        Pendente:{" "}
                        {formatMinorMoney(totalPendingMinor, effectiveCurrency, {
                          masked: hideBalances,
                        })}
                      </span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={toggleHideBalances}
                  aria-pressed={hideBalances}
                  aria-label={hideBalances ? "Mostrar saldos" : "Ocultar saldos"}
                  className="inline-flex h-9 self-start shrink-0 items-center gap-1.5 rounded-full border border-walk-border/80 bg-walk-surface-alt px-3 text-[11px] font-semibold text-walk-ink-secondary hover:border-walk-border-strong hover:text-walk-ink transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green"
                >
                  {hideBalances ? (
                    <>
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Revelar valores</span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Ocultar valores</span>
                    </>
                  )}
                </button>
              </div>

              {/* Open Editorial 4-KPI Strip (zero nested card clutter — crisp icon, bold figure, calm label) */}
              <div
                data-testid="dashboard-kpi-strip"
                className="grid grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5 pt-5 border-t border-walk-border/65 min-w-0"
              >
                <div className="space-y-1.5 min-w-0">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-walk-green-soft text-walk-green-text">
                    <ArrowDownLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <p className="font-mono text-sm sm:text-base font-bold tracking-tight text-walk-ink tabular-nums truncate">
                    {loading && !analytics
                      ? "—"
                      : analytics
                        ? formatMinorMoney(
                            analytics.inflowsThisMonthDisplayMinor,
                            analytics.displayCurrency,
                            { masked: hideBalances }
                          )
                        : "Indisponível"}
                  </p>
                  <p className="text-[11px] font-medium text-walk-ink-muted truncate">
                    Entradas ({days}d)
                  </p>
                </div>

                <div className="space-y-1.5 min-w-0">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-walk-muted text-walk-ink-secondary">
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <p className="font-mono text-sm sm:text-base font-bold tracking-tight text-walk-ink tabular-nums truncate">
                    {loading && !analytics
                      ? "—"
                      : analytics
                        ? formatMinorMoney(
                            analytics.outflowsThisMonthDisplayMinor,
                            analytics.displayCurrency,
                            { masked: hideBalances }
                          )
                        : "Indisponível"}
                  </p>
                  <p className="text-[11px] font-medium text-walk-ink-muted truncate">
                    Saídas ({days}d)
                  </p>
                </div>

                <div className="space-y-1.5 min-w-0">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#003328]/10 dark:bg-[#65D499]/15 text-walk-forest dark:text-[#7CF2B2]">
                    <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <p className="font-mono text-sm sm:text-base font-bold tracking-tight text-walk-ink tabular-nums truncate">
                    {loading && !analytics
                      ? "—"
                      : analytics
                        ? formatMinorMoney(
                            totalAvailableMinor,
                            effectiveCurrency,
                            { masked: hideBalances }
                          )
                        : "Indisponível"}
                  </p>
                  <p className="text-[11px] font-medium text-walk-ink-muted truncate">
                    Disponível
                  </p>
                </div>

                <div className="space-y-1.5 min-w-0">
                  <span
                    className={`inline-flex h-7 w-7 items-center justify-center rounded-full ${
                      netFlowMinor >= 0
                        ? "bg-walk-green-soft text-walk-green-text"
                        : "bg-walk-danger-bg text-walk-danger"
                    }`}
                  >
                    {netFlowMinor >= 0 ? (
                      <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </span>
                  <p
                    className={`font-mono text-sm sm:text-base font-bold tracking-tight tabular-nums truncate ${
                      netFlowMinor > 0
                        ? "text-walk-green-text"
                        : "text-walk-ink"
                    }`}
                  >
                    {loading && !analytics
                      ? "—"
                      : analytics
                        ? formatMinorMoney(netFlowMinor, effectiveCurrency, {
                            signed: true,
                            masked: hideBalances,
                          })
                        : "Indisponível"}
                  </p>
                  <p className="text-[11px] font-medium text-walk-ink-muted truncate">
                    Fluxo líquido ({days}d)
                  </p>
                </div>
              </div>

              {analytics && !hasRealFlowData && (
                <p className="text-[11px] text-walk-ink-muted">
                  Sem entradas nem saídas elegíveis nos últimos {days} dias (conversões FX e transferências internas excluídas).
                </p>
              )}

              {/* Tactile 6-Action Quick Dock — single WALK green focal CTA + calm mineral actions */}
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 w-full pt-5 border-t border-walk-border/65">
                {quickActions.map((action) => {
                  const Icon = action.icon;
                  const circleClass = action.primary
                    ? "bg-walk-green text-[#FAFBF9] group-hover:bg-walk-green-hover shadow-[0_6px_16px_rgba(0,133,66,0.3)]"
                    : "bg-walk-surface-alt text-walk-ink border border-walk-border/80 group-hover:border-walk-border-strong group-hover:bg-walk-surface-elevated";

                  const content = (
                    <>
                      <span
                        className={`flex h-12 w-12 items-center justify-center rounded-full transition-all duration-150 group-hover:-translate-y-0.5 group-active:scale-95 ${circleClass}`}
                      >
                        <Icon
                          className="h-4 w-4 sm:h-[18px] sm:w-[18px]"
                          aria-hidden="true"
                        />
                      </span>
                      <span className="text-[11px] font-semibold text-walk-ink-secondary group-hover:text-walk-ink truncate max-w-full">
                        {action.label}
                      </span>
                    </>
                  );

                  if (action.href) {
                    return (
                      <Link
                        key={action.key}
                        href={action.href}
                        className="group flex flex-col items-center justify-center gap-1.5 min-h-[76px] rounded-2xl px-1.5 py-1.5 hover:bg-walk-muted/35 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green"
                      >
                        {content}
                      </Link>
                    );
                  }

                  return (
                    <button
                      key={action.key}
                      type="button"
                      onClick={action.onClick}
                      className="group flex flex-col items-center justify-center gap-1.5 min-h-[76px] rounded-2xl px-1.5 py-1.5 hover:bg-walk-muted/35 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green"
                    >
                      {content}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Balance Statistics Chart — Elevated into Primary Flow right below Overview */}
          <Card padding="md" className="space-y-5">
            <SectionHeader
              title={`Evolução de saldo (${days} dias)`}
              description={`Reconstrução cronológica real a partir do ledger · ${periodRangeLabel}`}
              action={
                <Link
                  href="/app/estatisticas"
                  className="inline-flex min-h-[36px] items-center rounded-lg px-2.5 text-xs font-semibold text-walk-green-text hover:bg-walk-green-soft/70 transition-colors"
                >
                  Análise completa
                </Link>
              }
            />
            {loading && !analytics ? (
              <Skeleton className="h-60 w-full rounded-xl" />
            ) : isInitialError || !analytics ? (
              <div className="flex h-56 items-center justify-center rounded-xl border border-dashed border-walk-border bg-walk-surface-alt/50 px-5 text-center text-xs text-walk-ink-muted">
                Não foi possível carregar a curva de evolução de saldo.
              </div>
            ) : (
              <BalanceEvolutionChart
                data={analytics.balanceSeries}
                currency={analytics.displayCurrency}
                hideBalances={hideBalances}
                days={days}
              />
            )}
          </Card>

          {/* Chronologically Grouped Recent Transactions (Billi-inspired Precision Rows) */}
          <section
            aria-label="Movimentos recentes"
            className="w-full max-w-full min-w-0"
          >
            <Card padding="none" className="overflow-hidden">
              <SectionHeader
                bordered
                title="Movimentos recentes"
                description="Seleciona um movimento para ver detalhe completo, contraparte e lançamentos no ledger"
                action={
                  <Link
                    href="/app/movimentos"
                    className="inline-flex min-h-[36px] items-center rounded-lg px-2.5 text-xs font-semibold text-walk-green-text hover:bg-walk-green-soft/70 transition-colors"
                  >
                    Ver todos
                  </Link>
                }
              />

              {/* ZEN-Inspired Quick Filter Pills */}
              {analytics && analytics.recentTransactions.length > 0 && (
                <div
                  data-testid="dashboard-recent-filters"
                  role="group"
                  aria-label="Filtrar movimentos recentes"
                  className="flex flex-wrap items-center gap-1.5 px-4 sm:px-6 pt-3.5 pb-1"
                >
                  {(
                    [
                      { id: "all", label: "Todos" },
                      { id: "credits", label: "Entradas" },
                      { id: "debits", label: "Saídas" },
                      { id: "recurring", label: "Recorrentes" },
                    ] as const
                  ).map((pill) => {
                    const active = recentFilter === pill.id;
                    return (
                      <button
                        key={pill.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setRecentFilter(pill.id)}
                        className={`inline-flex min-h-[32px] items-center rounded-full px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green ${
                          active
                            ? "bg-walk-green-soft text-walk-green-text border border-walk-green/25"
                            : "bg-walk-surface-alt text-walk-ink-secondary border border-transparent hover:border-walk-border hover:text-walk-ink"
                        }`}
                      >
                        {pill.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {loading && !analytics ? (
                <div className="p-5 sm:p-6 space-y-3">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <Skeleton key={i} className="h-16 w-full rounded-xl" />
                  ))}
                </div>
              ) : isInitialError ? (
                <div className="p-5 sm:p-6">
                  <AlertBanner
                    tone="warning"
                    title="Movimentos indisponíveis de momento"
                    description="Verifica a tua ligação e tenta atualizar novamente."
                    action={
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void loadDashboard({ announce: true })}
                      >
                        Tentar novamente
                      </Button>
                    }
                  />
                </div>
              ) : !analytics || analytics.recentTransactions.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    icon={<Wallet className="h-5 w-5" />}
                    title="Sem movimentos registados"
                    description="As tuas transferências, pagamentos, câmbios e compras com cartão aparecerão automaticamente aqui."
                    action={
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        <Link href="/app/transferencias">
                          <Button size="sm">
                            <Send className="h-3.5 w-3.5" /> Fazer transferência
                          </Button>
                        </Link>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setReceiveMode("topup");
                            setReceiveOpen(true);
                          }}
                        >
                          <Plus className="h-3.5 w-3.5" /> Adicionar fundos
                        </Button>
                      </div>
                    }
                  />
                </div>
              ) : filteredRecentTransactions.length === 0 ? (
                <div className="p-6 text-center space-y-2">
                  <p className="text-sm font-semibold text-walk-ink">
                    Sem movimentos neste filtro
                  </p>
                  <p className="text-xs text-walk-ink-muted">
                    Nenhuma operação recente corresponde ao filtro selecionado.
                  </p>
                  <button
                    type="button"
                    onClick={() => setRecentFilter("all")}
                    className="inline-flex min-h-[36px] items-center rounded-lg px-3 text-xs font-semibold text-walk-green-text hover:bg-walk-green-soft/70 transition-colors"
                  >
                    Ver todos os movimentos recentes
                  </button>
                </div>
              ) : (
                <div className="pb-1">
                  {Object.entries(groupedRecent).map(([groupLabel, groupTxs], groupIdx) => (
                    <div key={groupLabel}>
                      <div
                        className={`px-4 sm:px-6 pb-1.5 ${
                          groupIdx === 0 ? "pt-4" : "pt-5 border-t border-walk-border/60"
                        }`}
                      >
                        <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-walk-ink-muted">
                          {groupLabel}
                        </p>
                      </div>
                      <div className="divide-y divide-walk-border/55">
                        {groupTxs.map((tx) => (
                          <TransactionListItem
                            key={tx.id}
                            tx={tx}
                            hideBalances={hideBalances}
                            onSelect={(id) => setSelectedTxId(id)}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </section>
        </div>

        {/* RIGHT WALLET & PORTFOLIO RAIL (5 cols on lg+) */}
        <aside
          aria-label="Carteira, contas multimoeda e distribuição de despesas"
          className="min-w-0 w-full max-w-full lg:col-span-5 space-y-6"
        >
          {/* WALK Digital Wallet Card at top-right */}
          <DashboardCardsStrip
            cards={cards}
            accounts={analytics?.accounts ?? []}
            fallbackCurrency={displayCurrency}
            loading={cardsLoading}
            error={cardsError}
            onRetry={() => void loadCards()}
            hideBalances={hideBalances}
          />

          {/* Multi-Currency Accounts — sleek full-width currency rows inside right rail (zero truncation) */}
          <Card padding="none" className="overflow-hidden">
            <SectionHeader
              bordered
              title="Contas Multimoeda"
              description={`Saldos nativos e equivalente em ${effectiveCurrency}`}
              action={
                <Link
                  href="/app/contas"
                  className="inline-flex min-h-[36px] items-center rounded-lg px-2.5 text-xs font-semibold text-walk-green-text hover:bg-walk-green-soft/70 transition-colors"
                >
                  Gerir
                </Link>
              }
            />

            {loading && !analytics ? (
              <div className="p-4 sm:p-5 space-y-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-16 w-full rounded-xl" />
                ))}
              </div>
            ) : isInitialError ? (
              <div className="p-4 sm:p-5">
                <AlertBanner
                  tone="warning"
                  title="Contas temporariamente indisponíveis"
                  description="Não foi possível sincronizar os saldos das tuas contas multimoeda."
                  action={
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void loadDashboard({ announce: true })}
                    >
                      Recarregar
                    </Button>
                  }
                />
              </div>
            ) : !analytics || analytics.accounts.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={<Wallet className="h-5 w-5" />}
                  title="Sem contas ativas"
                  description="Cria a tua primeira conta em EUR, USD, GBP ou MZN para começar a movimentar fundos."
                  action={
                    <Link href="/app/contas">
                      <Button size="sm">Abrir conta</Button>
                    </Link>
                  }
                />
              </div>
            ) : (
              <div className="divide-y divide-walk-border/60 min-w-0">
                {analytics.accounts.map((acc) => {
                  const isSameAsDisplay = acc.currency === analytics.displayCurrency;
                  const sharePct =
                    analytics.totalBalanceDisplayMinor > 0 && acc.equivalentDisplayMinor > 0
                      ? Math.min(
                          100,
                          Math.max(
                            2,
                            Math.round(
                              (acc.equivalentDisplayMinor /
                                analytics.totalBalanceDisplayMinor) *
                                100
                            )
                          )
                        )
                      : 0;

                  return (
                    <Link
                      key={acc.id}
                      href={`/app/contas?currency=${acc.currency}`}
                      className="group block min-w-0 px-5 py-3.5 space-y-2.5 hover:bg-walk-muted/35 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-walk-green"
                    >
                      <div className="flex items-center justify-between gap-3 min-w-0">
                        <div className="flex items-center gap-3 min-w-0">
                          <CurrencyBadge currency={acc.currency} size="sm" />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-walk-ink flex items-center gap-1.5">
                              <span>{acc.currency}</span>
                              {acc.isPrimary && (
                                <span className="rounded-md bg-walk-green-soft px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-walk-green-text">
                                  Principal
                                </span>
                              )}
                              {acc.status !== "active" && (
                                <StatusBadge tone="warning">Restrita</StatusBadge>
                              )}
                            </p>
                            <p className="truncate text-[11px] text-walk-ink-muted">
                              {CURRENCY_META[acc.currency].name}
                            </p>
                          </div>
                        </div>

                        <div className="text-right min-w-0 shrink-0">
                          <p className="font-mono text-sm sm:text-[15px] font-bold tracking-tight text-walk-ink tabular-nums">
                            {formatMinorMoney(acc.balanceMinor, acc.currency, {
                              masked: hideBalances,
                            })}
                          </p>
                          <p className="text-[11px] text-walk-ink-muted tabular-nums">
                            {isSameAsDisplay
                              ? "Referência"
                              : `≈ ${formatMinorMoney(
                                  acc.equivalentDisplayMinor,
                                  analytics.displayCurrency,
                                  { masked: hideBalances }
                                )}`}
                            {sharePct > 0 && !hideBalances ? ` · ${sharePct}%` : ""}
                          </p>
                        </div>
                      </div>

                      <div className="h-1 w-full overflow-hidden rounded-full bg-walk-muted/75">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            acc.isPrimary ? "bg-walk-green" : "bg-walk-ink-muted/45"
                          }`}
                          style={{ width: `${hideBalances ? 0 : sharePct}%` }}
                        />
                      </div>

                      {acc.pendingDebitMinor > 0 && (
                        <p className="text-[11px] font-medium text-walk-warning tabular-nums">
                          Pendente:{" "}
                          {formatMinorMoney(acc.pendingDebitMinor, acc.currency, {
                            masked: hideBalances,
                          })}
                        </p>
                      )}
                    </Link>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Expenses by Category Donut — harmonizes right rail height with left workspace */}
          <Card padding="md" className="space-y-5">
            <SectionHeader
              title="Despesas por categoria"
              description={`Últimos ${days} dias · Sem dupla contagem FX`}
            />
            {loading && !analytics ? (
              <Skeleton className="h-56 w-full rounded-xl" />
            ) : isInitialError || !analytics ? (
              <div className="flex h-56 items-center justify-center rounded-xl border border-dashed border-walk-border bg-walk-surface-alt/50 px-5 text-center text-xs text-walk-ink-muted">
                Não foi possível carregar a distribuição por categoria.
              </div>
            ) : (
              <ExpensesDonutChart
                data={analytics.expensesByCategory}
                currency={analytics.displayCurrency}
                hideBalances={hideBalances}
                days={days}
              />
            )}
          </Card>
        </aside>
      </div>

      {/* Transparent Methodology Footnote — calm, low-chrome editorial caption */}
      {analytics && (
        <div className="flex items-start gap-2.5 px-1 pt-1 text-xs text-walk-ink-muted">
          <Info
            className="h-3.5 w-3.5 shrink-0 text-walk-green-text mt-0.5"
            aria-hidden="true"
          />
          <p className="leading-relaxed">
            <strong className="font-semibold text-walk-ink-secondary">Metodologia:</strong>{" "}
            {analytics.methodologyNote} Taxas de referência:{" "}
            {analytics.rateMetadata.providerName}
            {analytics.rateMetadata.isSynthetic
              ? " (ambiente de demonstração)"
              : ""}
            .
          </p>
        </div>
      )}

      {/* Modals */}
      <TransactionDetailModal
        transactionId={selectedTxId}
        previewTransaction={
          analytics?.recentTransactions.find((item) => item.id === selectedTxId) ??
          null
        }
        onClose={() => setSelectedTxId(null)}
        onUpdated={() => {
          notifyFinancialMutation();
          void loadDashboard();
          void loadCards();
        }}
      />

      <ReceiveFundsModal
        open={receiveOpen}
        onClose={() => setReceiveOpen(false)}
        holderName={user.fullName}
        accounts={analytics?.accounts ?? []}
        hideBalances={hideBalances}
        isDemo={analytics?.rateMetadata.isSynthetic ?? true}
        defaultMode={receiveMode}
        onFundsAdded={() => {
          notifyFinancialMutation();
          setLiveStatusMessage("Fundos adicionados com sucesso; saldos atualizados.");
          void loadDashboard();
          void loadCards();
        }}
      />
    </div>
  );
}
