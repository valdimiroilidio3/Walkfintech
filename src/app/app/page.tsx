"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  Bell,
  ChevronRight,
  CreditCard,
  Eye,
  EyeOff,
  Landmark,
  Plus,
  RefreshCw,
  Search,
  Send,
} from "lucide-react";
import { requestCommandPalette } from "@/components/app/CommandPalette";
import { useAppContext } from "@/components/app/AppContext";
import { DashboardCardsStrip } from "@/components/app/DashboardCardsStrip";
import { ReceiveFundsModal } from "@/components/app/ReceiveFundsModal";
import { TransactionDetailModal } from "@/components/app/TransactionDetailModal";
import { TransactionListItem } from "@/components/app/TransactionListItem";
import { UserAvatar } from "@/components/app/UserAvatar";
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

export default function DashboardPage() {
  const prefersReducedMotion = useReducedMotion();
  const {
    user,
    hideBalances,
    toggleHideBalances,
    dataVersion,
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

  useEffect(() => {
    if (user.displayCurrency !== prevUserCurrencyRef.current) {
      prevUserCurrencyRef.current = user.displayCurrency;
      setDisplayCurrency(user.displayCurrency);
    }
  }, [user.displayCurrency]);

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

  const dashboardSeqRef = useRef(0);
  const cardsSeqRef = useRef(0);

  const loadDashboard = useCallback(
    async (opts?: { announce?: boolean }) => {
      const seq = ++dashboardSeqRef.current;
      setLoading(true);
      setError(null);
      setIsSyncing(true);

      const res = await fetchJsonWithTimeout<{ analytics: DashboardAnalytics }>(
        `/api/dashboard?currency=${encodeURIComponent(displayCurrency)}&days=30`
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
            setLiveStatusMessage("Falha ao atualizar a página inicial.");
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
          `Saldos atualizados em ${res.data.analytics.displayCurrency}.`
        );
      }
    },
    [
      displayCurrency,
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

    const res = await fetchJsonWithTimeout<{ cards: CardRecord[] }>("/api/cards");
    if (seq !== cardsSeqRef.current) return;

    if (!res.ok) {
      if (res.sessionExpired) {
        markSessionExpired();
      } else {
        setCardsError(res.error);
      }
      setCardsLoading(false);
      return;
    }

    setCards(res.data.cards);
    setCardsLoading(false);
  }, [markSessionExpired]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard, dataVersion]);

  useEffect(() => {
    void loadCards();
  }, [loadCards, dataVersion]);

  const firstName = useMemo(() => {
    const trimmed = user.fullName.trim();
    if (!trimmed) return "Cliente";
    return trimmed.split(/\s+/)[0] || "Cliente";
  }, [user.fullName]);

  const recentTransactions = useMemo(
    () => (analytics?.recentTransactions ?? []).slice(0, 6),
    [analytics]
  );

  const groupedRecent = useMemo(() => {
    const groups: Array<{ label: string; items: TransactionRecord[] }> = [];
    const byLabel = new Map<string, TransactionRecord[]>();

    for (const tx of recentTransactions) {
      const label = formatRelativeGroupPt(tx.createdAt);
      const list = byLabel.get(label) ?? [];
      list.push(tx);
      byLabel.set(label, list);
    }

    for (const [label, items] of byLabel.entries()) {
      groups.push({ label, items });
    }
    return groups;
  }, [recentTransactions]);

  const isInitialError = Boolean(error && !analytics);

  const quickActions = [
    {
      id: "topup",
      label: "Adicionar dinheiro",
      icon: Plus,
      primary: true,
      href: "/app/adicionar",
    },
    {
      id: "transfer",
      label: "Transferir",
      icon: Send,
      primary: false,
      href: "/app/transferencias",
    },
    {
      id: "receive",
      label: "Pedir dinheiro",
      icon: ArrowDownLeft,
      primary: false,
      onClick: () => {
        setReceiveMode("receive");
        setReceiveOpen(true);
      },
    },
    {
      id: "fx",
      label: "Câmbio",
      icon: ArrowLeftRight,
      primary: false,
      href: "/app/cambio",
    },
  ];

  return (
    <div className="space-y-6 w-full max-w-full min-w-0">
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveStatusMessage}
      </div>

      {/* 1. Cabeçalho compacto e elegante */}
      <header className="flex items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/app/perfil"
            aria-label="Abrir perfil"
            className="shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green"
          >
            <UserAvatar fullName={user.fullName} size="md" />
          </Link>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-walk-ink-muted">
              Bem-vindo de volta
            </p>
            <h1 className="truncate text-base sm:text-lg font-semibold tracking-tight text-walk-ink">
              Olá, {firstName}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => requestCommandPalette()}
            aria-label="Pesquisar na WALK"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-walk-border/80 bg-walk-surface text-walk-ink-secondary hover:bg-walk-surface-alt hover:text-walk-ink transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
          </button>
          <Link
            href="/app/notificacoes"
            aria-label="Notificações"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-walk-border/80 bg-walk-surface text-walk-ink-secondary hover:bg-walk-surface-alt hover:text-walk-ink transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green"
          >
            <Bell className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            href="/app/cartoes"
            aria-label="Os meus cartões"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-walk-border/80 bg-walk-surface text-walk-ink-secondary hover:bg-walk-surface-alt hover:text-walk-ink transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green"
          >
            <CreditCard className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </header>

      {error && (
        <AlertBanner
          tone="danger"
          title="Não foi possível carregar os saldos"
          description={error}
          action={
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void loadDashboard({ announce: true })}
            >
              <RefreshCw className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
              Tentar novamente
            </Button>
          }
        />
      )}

      {/* 2. Área principal de saldo com gradiente suave WALK */}
      <motion.section
        aria-label="Saldo principal"
        initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: "easeOut" }}
        className="relative overflow-hidden rounded-3xl border border-walk-border/70 p-5 sm:p-6 shadow-[0_12px_36px_rgba(0,51,40,0.08)]"
        style={{
          background:
            "radial-gradient(circle at 88% 14%, rgba(163, 230, 53, 0.22) 0%, transparent 42%), linear-gradient(135deg, rgba(0, 133, 66, 0.16) 0%, rgba(0, 51, 40, 0.08) 52%, rgba(233, 239, 234, 0.94) 100%)",
        }}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold tracking-wide text-walk-ink-secondary">
              Saldo total
            </span>
            <button
              type="button"
              onClick={toggleHideBalances}
              aria-label={hideBalances ? "Mostrar saldos" : "Ocultar saldos"}
              aria-pressed={hideBalances}
              className="flex h-7 w-7 items-center justify-center rounded-full text-walk-ink-secondary hover:bg-white/70 hover:text-walk-ink transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green"
            >
              {hideBalances ? (
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="home-currency-select" className="sr-only">
              Moeda de referência
            </label>
            <select
              id="home-currency-select"
              value={displayCurrency}
              onChange={(e) => setDisplayCurrency(e.target.value as CurrencyCode)}
              className="h-8 rounded-full border border-walk-border/80 bg-white/85 px-2.5 text-xs font-semibold text-walk-ink focus:outline-none focus:ring-2 focus:ring-walk-green"
            >
              {SUPPORTED_CURRENCIES.map((cur) => (
                <option key={cur} value={cur}>
                  {cur}
                </option>
              ))}
            </select>
            <Link
              href="/app/contas"
              className="inline-flex h-8 items-center gap-1 rounded-full border border-walk-border/80 bg-white/85 px-3 text-xs font-semibold text-walk-ink hover:bg-white transition-colors"
            >
              <Landmark className="h-3.5 w-3.5 text-walk-green-text" aria-hidden="true" />
              <span>Contas</span>
            </Link>
          </div>
        </div>

        <div className="mt-4">
          {loading && !analytics ? (
            <Skeleton className="h-11 w-52 rounded-xl" />
          ) : isInitialError || !analytics ? (
            <p className="text-3xl font-bold tracking-tight text-walk-ink tabular-nums">
              —
            </p>
          ) : (
            <p
              data-testid="dashboard-balance-hero"
              className="font-mono text-[clamp(1.65rem,7vw,2.75rem)] font-bold leading-none tracking-tight text-walk-ink tabular-nums whitespace-nowrap"
            >
              {formatMinorMoney(
                analytics.totalBalanceDisplayMinor,
                analytics.displayCurrency,
                { masked: hideBalances }
              )}
            </p>
          )}
          <p className="mt-2 text-xs text-walk-ink-muted">
            {analytics
              ? `${analytics.accounts.length} ${
                  analytics.accounts.length === 1 ? "conta ativa" : "contas ativas"
                } · Referência em ${analytics.displayCurrency}`
              : "A carregar contas..."}
          </p>

          {analytics && (
            <dl className="mt-4 grid max-w-[26rem] grid-cols-3 gap-3 border-t border-walk-border/50 pt-3.5">
              <div>
                <dt className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-walk-ink-muted">
                  Entradas
                </dt>
                <dd className="mt-1 font-mono text-[12.5px] font-semibold tabular-nums text-walk-green-text">
                  {formatMinorMoney(
                    analytics.inflowsThisMonthDisplayMinor,
                    analytics.displayCurrency,
                    { masked: hideBalances }
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-walk-ink-muted">
                  Saídas
                </dt>
                <dd className="mt-1 font-mono text-[12.5px] font-semibold tabular-nums text-walk-ink">
                  {formatMinorMoney(
                    analytics.outflowsThisMonthDisplayMinor,
                    analytics.displayCurrency,
                    { masked: hideBalances }
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-walk-ink-muted">
                  Saldo do mês
                </dt>
                <dd
                  className={`mt-1 font-mono text-[12.5px] font-semibold tabular-nums ${
                    analytics.netCashflowDisplayMinor >= 0
                      ? "text-walk-green-text"
                      : "text-walk-danger"
                  }`}
                >
                  {formatMinorMoney(
                    analytics.netCashflowDisplayMinor,
                    analytics.displayCurrency,
                    { masked: hideBalances }
                  )}
                </dd>
              </div>
            </dl>
          )}
        </div>

        {/* 3. Ações rápidas simplificadas (4 botões circulares) */}
        <div className="mt-6 grid grid-cols-4 gap-2 pt-5 border-t border-walk-border/50">
          {quickActions.map((action) => {
            const Icon = action.icon;
            const circleClass = action.primary
              ? "bg-walk-green text-[#FAFBF9] group-hover:bg-walk-green-hover shadow-[0_6px_16px_rgba(0,133,66,0.28)]"
              : "bg-white/90 text-walk-ink border border-walk-border/80 group-hover:bg-white group-hover:border-walk-border-strong";

            const inner = (
              <>
                <span
                  className={`flex h-12 w-12 items-center justify-center rounded-full transition-all duration-150 group-hover:-translate-y-0.5 group-active:scale-95 ${circleClass}`}
                >
                  <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
                <span className="text-[11px] font-semibold leading-tight text-center text-walk-ink-secondary group-hover:text-walk-ink">
                  {action.label}
                </span>
              </>
            );

            if (action.href) {
              return (
                <Link
                  key={action.id}
                  href={action.href}
                  className="group flex flex-col items-center gap-1.5 min-w-0 min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green rounded-xl py-1"
                >
                  {inner}
                </Link>
              );
            }

            return (
              <button
                key={action.id}
                type="button"
                onClick={action.onClick}
                className="group flex flex-col items-center gap-1.5 min-w-0 min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green rounded-xl py-1"
              >
                {inner}
              </button>
            );
          })}
        </div>
      </motion.section>

      {/* 4. Secção "As minhas contas" */}
      <section aria-label="As minhas contas" className="space-y-3 min-w-0">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold tracking-tight text-walk-ink">
            As minhas contas
          </h2>
          <Link
            href="/app/contas"
            className="inline-flex items-center gap-0.5 text-xs font-semibold text-walk-green-text hover:underline"
          >
            <span>Ver todas</span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {loading && !analytics ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Skeleton className="h-28 rounded-2xl" />
            <Skeleton className="h-28 rounded-2xl" />
          </div>
        ) : !analytics || analytics.accounts.length === 0 ? (
          <Card padding="md">
            <EmptyState
              icon={<Landmark className="h-5 w-5" aria-hidden="true" />}
              title="Sem contas disponíveis"
              description="Abre a tua primeira conta em EUR, USD, GBP ou MZN."
              action={
                <Link href="/app/contas">
                  <Button size="sm">Abrir conta</Button>
                </Link>
              }
            />
          </Card>
        ) : (
          <div className="no-scrollbar flex gap-3 overflow-x-auto snap-x snap-mandatory pb-1 md:grid md:grid-cols-2 lg:grid-cols-4 md:overflow-visible">
            {analytics.accounts.map((acc) => (
              <Link
                key={acc.id}
                href={`/app/contas?currency=${acc.currency}`}
                className="snap-start shrink-0 w-[168px] md:w-auto rounded-2xl border border-walk-border/80 bg-walk-surface p-4 space-y-3 shadow-[0_2px_10px_rgba(15,15,15,0.03)] hover:border-walk-border-strong hover:bg-walk-surface-alt/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <CurrencyBadge currency={acc.currency} size="sm" />
                    <span className="text-xs font-bold text-walk-ink">
                      {acc.currency}
                    </span>
                  </div>
                  {acc.isPrimary && (
                    <StatusBadge tone="success">Principal</StatusBadge>
                  )}
                </div>

                <div>
                  <p className="font-mono text-base font-bold tracking-tight text-walk-ink tabular-nums">
                    {formatMinorMoney(acc.balanceMinor, acc.currency, {
                      masked: hideBalances,
                    })}
                  </p>
                  <p className="truncate text-[11px] text-walk-ink-muted mt-0.5">
                    {CURRENCY_META[acc.currency].name}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* 5. Grelha principal responsiva: Atividade recente + Cartões WALK */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start w-full max-w-full min-w-0">
        {/* Atividade recente */}
        <section
          aria-label="Atividade recente"
          className="min-w-0 w-full max-w-full lg:col-span-7 space-y-3"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold tracking-tight text-walk-ink">
              Atividade recente
            </h2>
            <Link
              href="/app/movimentos"
              className="inline-flex items-center gap-0.5 text-xs font-semibold text-walk-green-text hover:underline"
            >
              <span>Ver todos</span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <Card padding="none" className="overflow-hidden">
            {loading && !analytics ? (
              <div className="p-4 space-y-3">
                <Skeleton className="h-14 w-full rounded-xl" />
                <Skeleton className="h-14 w-full rounded-xl" />
                <Skeleton className="h-14 w-full rounded-xl" />
              </div>
            ) : isInitialError || !analytics ? (
              <div className="p-5">
                <EmptyState
                  icon={<RefreshCw className="h-5 w-5" aria-hidden="true" />}
                  title="Não foi possível carregar os movimentos"
                  description="Verifica a tua ligação e tenta novamente."
                  action={
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => void loadDashboard({ announce: true })}
                    >
                      Tentar novamente
                    </Button>
                  }
                />
              </div>
            ) : recentTransactions.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={<Send className="h-5 w-5" aria-hidden="true" />}
                  title="Ainda sem movimentos"
                  description="Quando enviares ou receberes fundos, os teus movimentos aparecerão aqui."
                  action={
                    <Button
                      size="sm"
                      onClick={() => {
                        setReceiveMode("topup");
                        setReceiveOpen(true);
                      }}
                    >
                      Adicionar dinheiro
                    </Button>
                  }
                />
              </div>
            ) : (
              <div className="divide-y divide-walk-border/60">
                {groupedRecent.map((group) => (
                  <div key={group.label}>
                    <div className="bg-walk-surface-alt/60 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-walk-ink-muted">
                      {group.label}
                    </div>
                    <div className="divide-y divide-walk-border/50">
                      {group.items.map((tx) => (
                        <TransactionListItem
                          key={tx.id}
                          tx={tx}
                          hideBalances={hideBalances}
                          onSelect={(txId) => setSelectedTxId(txId)}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </section>

        {/* Cartões WALK */}
        <aside className="min-w-0 w-full max-w-full lg:col-span-5">
          <DashboardCardsStrip
            cards={cards}
            loading={cardsLoading}
            error={cardsError}
            hideBalances={hideBalances}
            onRetry={() => void loadCards()}
          />
        </aside>
      </div>

      {/* Modais */}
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
          setLiveStatusMessage(
            "Fundos adicionados com sucesso; saldos atualizados."
          );
          void loadDashboard();
          void loadCards();
        }}
      />
    </div>
  );
}
