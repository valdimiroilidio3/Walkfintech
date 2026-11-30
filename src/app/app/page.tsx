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

  const groupedRecent = useMemo(() => {
    const txs = analytics?.recentTransactions ?? [];
    return txs.reduce<Record<string, TransactionRecord[]>>((acc, tx) => {
      const label = formatRelativeGroupPt(tx.createdAt);
      acc[label] = acc[label] || [];
      acc[label].push(tx);
      return acc;
    }, {});
  }, [analytics]);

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
    <div className="w-full max-w-full min-w-0 space-y-5 sm:space-y-6">
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {liveStatusMessage}
      </div>

      {/* Contextual Top Header — clean without redundant global bell/settings buttons */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 min-w-0">
        <div className="space-y-1 min-w-0">
          <h1 className="text-2xl sm:text-[1.75rem] font-bold tracking-tight text-walk-ink truncate">
            Olá, {firstName}
          </h1>
          <p className="text-xs sm:text-sm text-walk-ink-secondary flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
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
          </p>
        </div>

        {/* Ergonomic responsive toolbar: period + display currency + manual refresh */}
        <div className="flex flex-wrap items-center justify-between md:justify-end gap-2.5 w-full md:w-auto min-w-0">
          <div
            className="grid grid-cols-3 flex-1 min-[440px]:flex-initial min-h-[44px] rounded-xl border border-walk-border bg-walk-surface p-1 shadow-walk-xs"
            role="group"
            aria-label="Período de análise"
          >
            {[7, 30, 90].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                aria-pressed={days === d}
                className={`min-h-[34px] min-w-[44px] rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green ${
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
              className="h-11 min-w-[82px] shrink-0 rounded-xl border border-walk-border bg-walk-surface px-3 text-xs font-bold text-walk-ink shadow-walk-xs focus:border-walk-green focus:outline-none focus:ring-2 focus:ring-walk-green/20"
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
        </div>
      </div>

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

      {/* Hero Consolidated Balance Card + Quick Actions */}
      <section
        aria-label="Saldo principal e ações rápidas"
        data-testid="dashboard-balance-hero"
        className="walk-balance-hero relative w-full max-w-full min-w-0 overflow-hidden rounded-3xl border border-white/10 p-5 sm:p-7 lg:p-8 text-[#EEF1EF] shadow-walk-md"
      >
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6 lg:gap-8 min-w-0">
          {/* Left: Consolidated Balance, Reference Context, Pending Disclosure & Period Cashflow */}
          <div className="space-y-4 sm:space-y-5 min-w-0 flex-1">
            <div className="space-y-2.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-[#EEF1EF]/70">
                <span>
                  {analytics?.hasMultiCurrencyAccounts
                    ? `Saldo consolidado (${activeCurrenciesCount} contas convertidas em ${effectiveCurrency})`
                    : `Saldo total em ${effectiveCurrency}`}
                </span>
                <span aria-hidden="true">·</span>
                <span>{periodRangeLabel}</span>
              </div>

              {loading && !analytics ? (
                <div className="h-11 w-56 max-w-full rounded-xl bg-white/10 animate-pulse" />
              ) : isInitialError ? (
                <p className="font-mono text-xl sm:text-2xl font-bold text-white/80">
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
                    className="font-mono text-[clamp(1.65rem,7vw,2.75rem)] font-extrabold tracking-tight tabular-nums leading-[1.08] whitespace-nowrap"
                  >
                    {formatMinorMoney(
                      analytics.totalBalanceDisplayMinor,
                      analytics.displayCurrency,
                      { masked: hideBalances }
                    )}
                  </motion.p>
                </AnimatePresence>
              ) : null}

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={toggleHideBalances}
                  aria-pressed={hideBalances}
                  aria-label={hideBalances ? "Mostrar saldos" : "Ocultar saldos"}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white/10 px-2.5 text-[11px] font-semibold text-[#EEF1EF]/85 hover:bg-white/20 hover:text-[#EEF1EF] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#65D499]"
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

                {analytics && analytics.periodDeltaPercent !== null && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                      analytics.periodDeltaPercent >= 0
                        ? "bg-[#008542]/30 text-[#9BF0C0] border border-[#65D499]/25"
                        : "bg-red-500/20 text-red-200 border border-red-400/25"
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
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/25 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-medium text-amber-100 tabular-nums">
                    Disponível:{" "}
                    {formatMinorMoney(totalAvailableMinor, effectiveCurrency, {
                      masked: hideBalances,
                    })}{" "}
                    · Pendente:{" "}
                    {formatMinorMoney(totalPendingMinor, effectiveCurrency, {
                      masked: hideBalances,
                    })}
                  </span>
                )}
              </div>
            </div>

            {/* Real Inflows & Outflows summary strip (explicitly showing real period metrics or clean empty indication) */}
            <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2.5 sm:gap-3 max-w-md">
              <div className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-white/[0.06] px-3.5 py-2.5 min-w-0">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10 text-[#6EE7A8]">
                  <ArrowDownLeft className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] text-white/65 truncate">
                    Entradas ({days}d)
                  </p>
                  <p className="font-mono text-xs sm:text-sm font-semibold text-white tabular-nums truncate">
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
                </div>
              </div>

              <div className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-white/[0.06] px-3.5 py-2.5 min-w-0">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10 text-white/80">
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] text-white/65 truncate">
                    Saídas ({days}d)
                  </p>
                  <p className="font-mono text-xs sm:text-sm font-semibold text-white tabular-nums truncate">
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
                </div>
              </div>
            </div>

            {analytics && !hasRealFlowData && (
              <p className="text-[11px] text-white/60">
                Sem entradas nem saídas elegíveis nos últimos {days} dias (conversões FX e transferências internas excluídas).
              </p>
            )}
          </div>

          {/* Right: 6 Core Real Quick Actions — balanced 3-col mobile / 6-col desktop grid */}
          <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-3 xl:grid-cols-6 gap-2.5 sm:gap-3 w-full lg:w-auto shrink-0 pt-2 lg:pt-0 border-t border-white/10 lg:border-t-0">
            {quickActions.map((action) => {
              const Icon = action.icon;
              const circleClass = action.primary
                ? "bg-walk-green text-white group-hover:bg-walk-green-hover shadow-[0_6px_18px_rgba(0,133,66,0.38)]"
                : "bg-white/12 text-white border border-white/12 group-hover:bg-white/20";

              const content = (
                <>
                  <span
                    className={`flex h-12 w-12 items-center justify-center rounded-full transition-all duration-150 group-active:scale-95 ${circleClass}`}
                  >
                    <Icon
                      className="h-4 w-4 sm:h-[18px] sm:w-[18px]"
                      aria-hidden="true"
                    />
                  </span>
                  <span className="text-[11px] sm:text-xs font-semibold text-white/95 truncate max-w-full">
                    {action.label}
                  </span>
                </>
              );

              if (action.href) {
                return (
                  <Link
                    key={action.key}
                    href={action.href}
                    className="group flex flex-col items-center justify-center gap-1.5 min-h-[76px] rounded-2xl px-1.5 py-1.5 hover:bg-white/[0.06] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green"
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
                  className="group flex flex-col items-center justify-center gap-1.5 min-h-[76px] rounded-2xl px-1.5 py-1.5 hover:bg-white/[0.06] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green"
                >
                  {content}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Main Grid: WALK Digital Wallet + Multi-Currency Accounts */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start w-full max-w-full min-w-0">
        <div className="min-w-0 w-full max-w-full lg:col-span-5">
          <DashboardCardsStrip
            cards={cards}
            accounts={analytics?.accounts ?? []}
            fallbackCurrency={displayCurrency}
            loading={cardsLoading}
            error={cardsError}
            onRetry={() => void loadCards()}
            hideBalances={hideBalances}
          />
        </div>

        {/* Multi-Currency Accounts — single unified panel with crisp dividers */}
        <div className="min-w-0 w-full max-w-full lg:col-span-7">
          <Card padding="none" className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-4 border-b border-walk-border">
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-bold text-walk-ink">
                  Contas Multimoeda
                </h2>
                <p className="text-xs text-walk-ink-muted">
                  Saldos nativos por moeda e equivalente convertido em{" "}
                  {effectiveCurrency}
                </p>
              </div>
              <Link
                href="/app/contas"
                className="text-xs font-semibold text-walk-ink-secondary hover:text-walk-ink underline underline-offset-4 shrink-0"
              >
                Gerir contas
              </Link>
            </div>

            {loading && !analytics ? (
              <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-24 w-full rounded-xl" />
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
              <div className="p-4 sm:p-5">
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
              <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:gap-px bg-walk-border min-w-0">
                {analytics.accounts.map((acc) => {
                  const isSameAsDisplay = acc.currency === analytics.displayCurrency;
                  return (
                    <Link
                      key={acc.id}
                      href={`/app/contas?currency=${acc.currency}`}
                      className="group block min-w-0 bg-walk-surface p-4 sm:p-5 space-y-3 hover:bg-walk-surface-alt transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-walk-green"
                    >
                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <CurrencyBadge currency={acc.currency} size="sm" />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-walk-ink flex items-center gap-1.5">
                              <span>{acc.currency}</span>
                              {acc.isPrimary && (
                                <span className="rounded bg-walk-green-soft px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-walk-green-text">
                                  Principal
                                </span>
                              )}
                            </p>
                            <p className="truncate text-[11px] text-walk-ink-muted">
                              {CURRENCY_META[acc.currency].name}
                            </p>
                          </div>
                        </div>
                        <StatusBadge
                          tone={acc.status === "active" ? "neutral" : "warning"}
                        >
                          {acc.status === "active" ? "Ativa" : "Restrita"}
                        </StatusBadge>
                      </div>

                      <div className="min-w-0">
                        <p className="font-mono text-lg sm:text-xl font-bold text-walk-ink tabular-nums truncate">
                          {formatMinorMoney(acc.balanceMinor, acc.currency, {
                            masked: hideBalances,
                          })}
                        </p>
                        <p className="mt-0.5 text-[11px] text-walk-ink-muted tabular-nums truncate">
                          {isSameAsDisplay
                            ? "Moeda de referência do resumo"
                            : `≈ ${formatMinorMoney(
                                acc.equivalentDisplayMinor,
                                analytics.displayCurrency,
                                { masked: hideBalances }
                              )}`}
                        </p>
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
        </div>
      </section>

      {/* Chronologically Grouped Recent Transactions */}
      <section
        aria-label="Movimentos recentes"
        className="w-full max-w-full min-w-0"
      >
        <Card padding="none" className="overflow-hidden">
          <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-4 border-b border-walk-border">
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-walk-ink">
                Movimentos recentes
              </h2>
              <p className="text-xs text-walk-ink-muted">
                Seleciona um movimento para ver detalhe completo, contraparte e
                lançamentos no ledger
              </p>
            </div>
            <Link
              href="/app/movimentos"
              className="text-xs font-semibold text-walk-ink-secondary hover:text-walk-ink underline underline-offset-4 shrink-0"
            >
              Ver todos
            </Link>
          </div>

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
            <div className="p-5">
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
          ) : (
            <div>
              {Object.entries(groupedRecent).map(([groupLabel, groupTxs]) => (
                <div key={groupLabel}>
                  <div className="bg-walk-surface-alt/80 px-4 sm:px-5 py-2 border-y border-walk-border first:border-t-0">
                    <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-walk-ink-muted">
                      {groupLabel}
                    </p>
                  </div>
                  <div className="divide-y divide-walk-border">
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

      {/* Activity & Financial Analysis Charts */}
      <section
        aria-label="Atividade e análise financeira"
        className="grid grid-cols-1 lg:grid-cols-12 gap-5 w-full max-w-full min-w-0"
      >
        <Card
          padding="md"
          className="min-w-0 w-full max-w-full lg:col-span-7 space-y-4"
        >
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-walk-ink">
                Evolução de saldo ({days} dias)
              </h2>
              <p className="text-xs text-walk-ink-muted">
                Reconstrução cronológica real a partir do ledger · {periodRangeLabel}
              </p>
            </div>
            <Link
              href="/app/estatisticas"
              className="text-xs font-semibold text-walk-ink-secondary hover:text-walk-ink underline underline-offset-4 shrink-0"
            >
              Análise completa
            </Link>
          </div>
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

        <Card
          padding="md"
          className="min-w-0 w-full max-w-full lg:col-span-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-walk-ink">
                Despesas por categoria
              </h2>
              <p className="text-xs text-walk-ink-muted">
                Últimos {days} dias · Sem dupla contagem FX
              </p>
            </div>
          </div>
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
      </section>

      {/* Transparent Methodology Footnote */}
      {analytics && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-walk-border bg-walk-surface px-4 py-3 text-xs text-walk-ink-muted">
          <Info
            className="h-4 w-4 shrink-0 text-walk-green-text mt-0.5"
            aria-hidden="true"
          />
          <p className="leading-relaxed">
            <strong className="text-walk-ink">Metodologia:</strong>{" "}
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
