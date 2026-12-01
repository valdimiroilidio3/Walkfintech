"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  CreditCard,
  Globe2,
  Info,
  Lock,
  Package,
  Palette,
  Plus,
  ShieldCheck,
  Sliders,
} from "lucide-react";
import { useAppContext } from "@/components/app/AppContext";
import { CardWalletDeck } from "@/components/app/CardWalletDeck";
import {
  CreateCardModal,
  type CreateCardSubmitPayload,
} from "@/components/app/cards/CreateCardModal";
import { TransactionDetailModal } from "@/components/app/TransactionDetailModal";
import { TransactionListItem } from "@/components/app/TransactionListItem";
import { WalkIcon } from "@/components/brand/WalkIcon";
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
import {
  CARD_COLOR_PRESETS,
  CARD_FORMAT_SPECS,
  CARD_FUNCTION_SPECS,
  CARD_NETWORK_SPECS,
} from "@/lib/card-catalog";
import {
  buildAppliedStudioDesignFromCard,
  buildStudioDesignSummary,
  resolveStudioStatusDisplay,
} from "@/lib/card-studio";
import { formatMinorMoney } from "@/lib/money";
import {
  fetchJsonWithTimeout,
  resolveCardCurrency,
  resolveCardEffectiveStatus,
} from "@/lib/wallet-helpers";
import type {
  AccountSummary,
  CardOrderStatus,
  CardPaymentReceipt,
  CardRecord,
  TransactionRecord,
} from "@/lib/types";

const ORDER_STEPS: Array<{ status: CardOrderStatus; label: string }> = [
  { status: "requested_demo", label: "Pedido registado" },
  { status: "in_production_demo", label: "Em produção (Demo)" },
  { status: "shipped_demo", label: "Expedido (Demo)" },
  { status: "delivered_demo", label: "Entregue (Demo)" },
];

function CartoesAppInner() {
  const searchParams = useSearchParams();
  const initialCardId = searchParams.get("cardId");

  const {
    user,
    hideBalances,
    dataVersion,
    setIsSyncing,
    markSynced,
    markSessionExpired,
    notifyFinancialMutation,
  } = useAppContext();

  const [cards, setCards] = useState<CardRecord[]>([]);
  const [accounts, setAccounts] = useState<AccountSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(initialCardId);
  const [cardTxs, setCardTxs] = useState<TransactionRecord[]>([]);
  const [selectedTxId, setSelectedTxId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const loadCards = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    setIsSyncing(true);

    const [cRes, aRes] = await Promise.all([
      fetchJsonWithTimeout<{ cards?: CardRecord[] }>("/api/cards"),
      fetchJsonWithTimeout<{ accounts?: AccountSummary[] }>("/api/accounts"),
    ]);

    if (
      (!cRes.ok && cRes.sessionExpired) ||
      (!aRes.ok && aRes.sessionExpired)
    ) {
      markSessionExpired();
      setLoading(false);
      setIsSyncing(false);
      return;
    }

    if (!cRes.ok) {
      setLoadError(cRes.error);
      setLoading(false);
      setIsSyncing(false);
      return;
    }

    const list = Array.isArray(cRes.data.cards) ? cRes.data.cards : [];
    setCards(list);
    setSelectedId((prev) => {
      if (prev && list.some((c) => c.id === prev)) return prev;
      if (initialCardId && list.some((c) => c.id === initialCardId)) {
        return initialCardId;
      }
      return list[0]?.id ?? null;
    });

    if (aRes.ok) {
      setAccounts(Array.isArray(aRes.data.accounts) ? aRes.data.accounts : []);
    }

    setLoading(false);
    markSynced();
  }, [initialCardId, markSessionExpired, markSynced, setIsSyncing]);

  useEffect(() => {
    void loadCards();
  }, [loadCards, dataVersion]);

  const activeCard = cards.find((c) => c.id === selectedId) ?? cards[0] ?? null;

  useEffect(() => {
    if (!activeCard) {
      setCardTxs([]);
      return;
    }
    let cancelled = false;
    void fetchJsonWithTimeout<{ items?: TransactionRecord[] }>(
      `/api/transactions?cardId=${encodeURIComponent(activeCard.id)}&pageSize=8`
    ).then((res) => {
      if (cancelled) return;
      if (!res.ok) {
        if (res.sessionExpired) markSessionExpired();
        return;
      }
      setCardTxs(Array.isArray(res.data.items) ? res.data.items : []);
    });
    return () => {
      cancelled = true;
    };
  }, [activeCard, dataVersion, markSessionExpired]);

  async function patchCard(
    targetCardId: string,
    updates: Record<string, unknown>,
    msg?: string
  ) {
    setSaving(true);
    setActionError(null);
    setFeedback(null);

    const res = await fetchJsonWithTimeout<{
      card: CardRecord;
      receipt?: CardPaymentReceipt | null;
    }>(`/api/cards/${encodeURIComponent(targetCardId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
    });

    setSaving(false);

    if (!res.ok) {
      if (res.sessionExpired) {
        markSessionExpired();
        return;
      }
      setActionError(res.error);
      return;
    }

    setCards((prev) =>
      prev.map((c) => (c.id === targetCardId ? res.data.card : c))
    );

    if (res.data.receipt) {
      const paid = formatMinorMoney(
        res.data.receipt.chargedMinor,
        res.data.receipt.currency
      );
      setFeedback(
        `${msg || "Personalização aplicada!"} Pagamento confirmado (${paid} · Ref. ${res.data.receipt.reference}).`
      );
    } else if (msg) {
      setFeedback(msg);
    }
    notifyFinancialMutation();
  }

  async function handleStatusChange(
    card: CardRecord,
    nextStatus: "active" | "frozen" | "cancelled"
  ) {
    const message =
      nextStatus === "frozen"
        ? `Cartão ${card.label} (•••• ${card.last4}) bloqueado temporariamente.`
        : nextStatus === "active"
          ? `Cartão ${card.label} (•••• ${card.last4}) desbloqueado.`
          : `Cartão ${card.label} (•••• ${card.last4}) cancelado permanentemente.`;
    await patchCard(card.id, { status: nextStatus }, message);
  }

  async function handleRegenerateDisposable(
    card: CardRecord,
    reason: "manual" | "simulated_purchase"
  ) {
    setSaving(true);
    setActionError(null);
    setFeedback(null);

    const res = await fetchJsonWithTimeout<{
      card: CardRecord;
      previousLast4: string;
    }>(`/api/cards/${encodeURIComponent(card.id)}/regenerate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason }),
    });

    setSaving(false);

    if (!res.ok) {
      if (res.sessionExpired) {
        markSessionExpired();
        return;
      }
      setActionError(res.error);
      return;
    }

    setCards((prev) =>
      prev.map((c) => (c.id === card.id ? res.data.card : c))
    );
    setFeedback(
      reason === "simulated_purchase"
        ? `Compra online simulada! Cartão descartável regenerado automaticamente: •••• ${res.data.previousLast4} → •••• ${res.data.card.last4} (validade ${res.data.card.expiryDisplay}).`
        : `Novos dados gerados para o cartão descartável: •••• ${res.data.card.last4} (validade ${res.data.card.expiryDisplay}).`
    );
    notifyFinancialMutation();
  }

  async function handleCreateCard(payload: CreateCardSubmitPayload) {
    setSaving(true);
    setCreateError(null);
    setActionError(null);
    setFeedback(null);

    const res = await fetchJsonWithTimeout<{
      card: CardRecord;
      receipt?: CardPaymentReceipt | null;
    }>("/api/cards", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    setSaving(false);

    if (!res.ok) {
      if (res.sessionExpired) {
        markSessionExpired();
        return;
      }
      setCreateError(res.error);
      return;
    }

    setCards((prev) => [...prev, res.data.card]);
    setSelectedId(res.data.card.id);
    setCreateOpen(false);
    setCreateError(null);

    const receipt = res.data.receipt;
    if (receipt) {
      const paid = formatMinorMoney(receipt.chargedMinor, receipt.currency);
      setFeedback(
        `Cartão "${res.data.card.label}" (${CARD_NETWORK_SPECS[res.data.card.network ?? "visa"].name} ${CARD_FUNCTION_SPECS[res.data.card.cardFunction ?? "debit"].label}) criado! Pagamento debitado: ${paid} (Ref. ${receipt.reference}).`
      );
    } else {
      setFeedback(
        `Cartão "${res.data.card.label}" (${CARD_FORMAT_SPECS[res.data.card.kind].name}) emitido gratuitamente!`
      );
    }
    notifyFinancialMutation();
  }

  const activeCurrency = activeCard
    ? resolveCardCurrency(activeCard, accounts, user.displayCurrency)
    : user.displayCurrency;
  const linkedAccount = activeCard
    ? accounts.find((a) => a.id === activeCard.accountId) ?? null
    : null;
  const effectiveStatus = activeCard
    ? resolveCardEffectiveStatus(activeCard)
    : null;
  const controlsLocked =
    !activeCard ||
    effectiveStatus === "cancelled" ||
    effectiveStatus === "expired";

  const monthlyRemainingMinor = activeCard
    ? Math.max(0, activeCard.monthlyLimitMinor - activeCard.spentThisMonthMinor)
    : 0;
  const availableToSpendMinor = activeCard
    ? linkedAccount
      ? Math.max(0, Math.min(linkedAccount.availableMinor, monthlyRemainingMinor))
      : monthlyRemainingMinor
    : 0;

  const orderIndex = activeCard?.orderStatus
    ? ORDER_STEPS.findIndex((s) => s.status === activeCard.orderStatus)
    : -1;

  const activeCardsCount = cards.filter(
    (c) => resolveCardEffectiveStatus(c) === "active"
  ).length;

  const secondaryWorkspace =
    !loading && !loadError && activeCard
      ? (() => {
          const appliedStudio = buildAppliedStudioDesignFromCard(activeCard);
          const designSummary = buildStudioDesignSummary(appliedStudio);
          const hasDraft = Boolean(activeCard.studioDraft);
          const studioStatus = resolveStudioStatusDisplay({
            designStatus: activeCard.designStatus,
            hasDraft,
            isDirty: false,
          });
          const colorSpec =
            CARD_COLOR_PRESETS[activeCard.colorPreset ?? "classic_forest"];

          return (
            <>
              {/* Swissquote Right Top: Editorial Card Overview & Studio Summary */}
              <Card
                padding="md"
                data-testid="cartoes-overview-card"
                className="rounded-3xl space-y-5"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-[0.08em] text-walk-ink-muted">
                      Resumo do cartão
                    </p>
                    <p className="font-mono text-[clamp(1.75rem,4.5vw,2.5rem)] font-extrabold tracking-tight text-walk-ink tabular-nums leading-[1.08] whitespace-nowrap">
                      {formatMinorMoney(availableToSpendMinor, activeCurrency, {
                        masked: hideBalances,
                      })}
                    </p>
                    <p className="text-xs text-walk-ink-secondary">
                      Montante disponível para gastar em {activeCurrency}
                    </p>
                  </div>

                  {activeCard.status !== "cancelled" && (
                    <Link
                      href={`/app/cartoes/personalizar/${encodeURIComponent(activeCard.id)}`}
                      data-testid="cartoes-personalizar-cta"
                      className="shrink-0 self-start"
                    >
                      <Button size="sm" variant="outline">
                        <Palette className="h-4 w-4 text-walk-green-text" />
                        {hasDraft ? "Continuar rascunho" : "Personalizar cartão"}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                  )}
                </div>

                {/* Open 3-Metric Strip (zero nested cards) */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-5 border-t border-walk-border/65">
                  <div className="min-w-0 space-y-1">
                    <p className="text-[11px] font-medium text-walk-ink-muted truncate">
                      Saldo na conta ({activeCurrency})
                    </p>
                    <p className="font-mono text-sm sm:text-base font-bold text-walk-ink tabular-nums truncate">
                      {linkedAccount
                        ? formatMinorMoney(
                            linkedAccount.availableMinor,
                            linkedAccount.currency,
                            { masked: hideBalances }
                          )
                        : "—"}
                    </p>
                  </div>

                  <div className="min-w-0 space-y-1">
                    <p className="text-[11px] font-medium text-walk-ink-muted truncate">
                      Restante no limite mensal
                    </p>
                    <p className="font-mono text-sm sm:text-base font-bold text-walk-green-text tabular-nums truncate">
                      {formatMinorMoney(monthlyRemainingMinor, activeCurrency, {
                        masked: hideBalances,
                      })}
                    </p>
                  </div>

                  <div className="min-w-0 space-y-1">
                    <p className="text-[11px] font-medium text-walk-ink-muted truncate">
                      Limite diário
                    </p>
                    <p className="font-mono text-sm sm:text-base font-bold text-walk-ink tabular-nums truncate">
                      {formatMinorMoney(
                        activeCard.dailyLimitMinor,
                        activeCurrency,
                        { masked: hideBalances }
                      )}
                    </p>
                  </div>
                </div>

                {/* Compact Visual Personalization Strip */}
                <div
                  data-testid="cartoes-studio-launch-card"
                  className="pt-4 border-t border-walk-border/65 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="h-9 w-9 rounded-xl border border-walk-border shrink-0 shadow-inner"
                      style={{ background: colorSpec.surfaceGradient }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-walk-ink">
                          Personalização visual
                        </span>
                        <StatusBadge tone={studioStatus.tone}>
                          {studioStatus.label}
                        </StatusBadge>
                      </div>
                      <p className="text-[11px] text-walk-ink-muted truncate mt-0.5">
                        {designSummary
                          .slice(0, 3)
                          .map((item) => `${item.label}: ${item.value}`)
                          .join(" · ")}
                      </p>
                    </div>
                  </div>

                  {hasDraft && (
                    <span className="text-[11px] font-semibold text-walk-info shrink-0">
                      Rascunho pronto no Estúdio
                    </span>
                  )}
                </div>
              </Card>

              {/* Physical Card Order Tracking (shown only for physical cards with active order) */}
              {activeCard.kind === "physical" && activeCard.orderStatus && (
                <Card padding="md" className="rounded-3xl space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-walk-ink flex items-center gap-2">
                      <Package
                        className="h-4 w-4 text-walk-green-text"
                        aria-hidden="true"
                      />
                      Estado do cartão físico ({activeCard.shippingCity || "Demo"})
                    </h3>
                    {orderIndex < ORDER_STEPS.length - 1 && !controlsLocked && (
                      <Button
                        size="sm"
                        variant="outline"
                        loading={saving}
                        onClick={() =>
                          void patchCard(
                            activeCard.id,
                            { advanceOrderDemo: true },
                            "Estado logístico demo avançado."
                          )
                        }
                      >
                        Avançar passo (Demo)
                      </Button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {ORDER_STEPS.map((st, idx) => (
                      <div key={st.status} className="space-y-1.5">
                        <div
                          className={`h-1.5 rounded-full transition-colors ${
                            idx <= orderIndex ? "bg-walk-green" : "bg-walk-muted"
                          }`}
                        />
                        <p
                          className={`text-[11px] leading-snug ${
                            idx <= orderIndex
                              ? "text-walk-green-text font-semibold"
                              : "text-walk-ink-muted"
                          }`}
                        >
                          {st.label}
                        </p>
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              {/* Swissquote Right Primary List: Card Payments History */}
              <Card
                padding="none"
                data-testid="cartoes-payments-history"
                className="rounded-3xl overflow-hidden"
              >
                <SectionHeader
                  bordered
                  title="Movimentos deste cartão"
                  description="Pagamentos, taxas de emissão e operações associadas"
                  action={
                    <div className="flex items-center gap-2">
                      <span className="rounded-full border border-walk-border bg-walk-surface-alt px-2.5 py-0.5 font-mono text-[11px] font-semibold text-walk-ink-secondary tabular-nums">
                        •••• {hideBalances ? "••••" : activeCard.last4}
                      </span>
                      <Link
                        href="/app/movimentos"
                        className="inline-flex min-h-[36px] items-center rounded-lg px-2 text-xs font-semibold text-walk-green-text hover:bg-walk-green-soft/70 transition-colors"
                      >
                        Ver todos
                      </Link>
                    </div>
                  }
                />
                {cardTxs.length === 0 ? (
                  <div className="p-6">
                    <EmptyState
                      icon={<CreditCard className="h-5 w-5" />}
                      title="Sem movimentos neste cartão"
                      description="Compras, subscrições e taxas ligadas a este cartão serão apresentadas aqui automaticamente."
                    />
                  </div>
                ) : (
                  <div className="divide-y divide-walk-border/55">
                    {cardTxs.map((tx) => (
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

              {/* Limits & Channel Controls Card */}
              <div id="cartoes-limits" className="scroll-mt-20" />
              <Card
                padding="md"
                data-testid="cartoes-limits-controls"
                className="rounded-3xl space-y-5"
              >
                <SectionHeader
                  title="Limites e controlos por canal"
                  description="Define tetos de gastos e ativa ou desativa canais em tempo real"
                  action={
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-walk-green-soft text-walk-green-text">
                      <Sliders className="h-4 w-4" aria-hidden="true" />
                    </span>
                  }
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-1">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-walk-ink-secondary">
                        Limite mensal
                      </span>
                      <span className="font-mono font-bold text-walk-ink tabular-nums">
                        {formatMinorMoney(
                          activeCard.monthlyLimitMinor,
                          activeCurrency,
                          { masked: hideBalances }
                        )}
                      </span>
                    </div>
                    <input
                      type="range"
                      aria-label="Limite mensal do cartão"
                      min={5000}
                      max={1000000}
                      step={5000}
                      disabled={controlsLocked || saving}
                      value={activeCard.monthlyLimitMinor}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setCards((prev) =>
                          prev.map((c) =>
                            c.id === activeCard.id
                              ? { ...c, monthlyLimitMinor: val }
                              : c
                          )
                        );
                      }}
                      onMouseUp={(e) =>
                        void patchCard(
                          activeCard.id,
                          {
                            monthlyLimitMinor: Number(
                              (e.target as HTMLInputElement).value
                            ),
                          },
                          "Limite mensal atualizado."
                        )
                      }
                      onTouchEnd={(e) =>
                        void patchCard(
                          activeCard.id,
                          {
                            monthlyLimitMinor: Number(
                              (e.target as HTMLInputElement).value
                            ),
                          },
                          "Limite mensal atualizado."
                        )
                      }
                      className="w-full accent-walk-green cursor-pointer disabled:cursor-not-allowed"
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-walk-ink-secondary">
                        Limite diário
                      </span>
                      <span className="font-mono font-bold text-walk-ink tabular-nums">
                        {formatMinorMoney(
                          activeCard.dailyLimitMinor,
                          activeCurrency,
                          { masked: hideBalances }
                        )}
                      </span>
                    </div>
                    <input
                      type="range"
                      aria-label="Limite diário do cartão"
                      min={2000}
                      max={300000}
                      step={2000}
                      disabled={controlsLocked || saving}
                      value={activeCard.dailyLimitMinor}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setCards((prev) =>
                          prev.map((c) =>
                            c.id === activeCard.id
                              ? { ...c, dailyLimitMinor: val }
                              : c
                          )
                        );
                      }}
                      onMouseUp={(e) =>
                        void patchCard(
                          activeCard.id,
                          {
                            dailyLimitMinor: Number(
                              (e.target as HTMLInputElement).value
                            ),
                          },
                          "Limite diário atualizado."
                        )
                      }
                      onTouchEnd={(e) =>
                        void patchCard(
                          activeCard.id,
                          {
                            dailyLimitMinor: Number(
                              (e.target as HTMLInputElement).value
                            ),
                          },
                          "Limite diário atualizado."
                        )
                      }
                      className="w-full accent-walk-green cursor-pointer disabled:cursor-not-allowed"
                    />
                  </div>
                </div>

                <div className="divide-y divide-walk-border/65 border-t border-walk-border/65 pt-1">
                  {(
                    [
                      {
                        key: "onlinePaymentsEnabled" as const,
                        label: "Pagamentos online",
                        desc: "Compras em lojas e subscrições na internet",
                        icon: Globe2,
                      },
                      {
                        key: "internationalEnabled" as const,
                        label: "Pagamentos internacionais",
                        desc: "Utilização em moeda estrangeira fora do país de origem",
                        icon: ShieldCheck,
                      },
                      {
                        key: "contactlessEnabled" as const,
                        label: "Contactless / NFC & Carteiras",
                        desc: "Pagamentos por aproximação e preparação Apple Pay / Google Pay",
                        walkIcon: "cards" as const,
                      },
                      {
                        key: "atmEnabled" as const,
                        label: "Levantamentos ATM",
                        desc: "Levantamento de numerário em caixas multibanco",
                        icon: Lock,
                      },
                    ] as const
                  ).map((toggle) => {
                    const checked = activeCard[toggle.key];
                    return (
                      <label
                        key={toggle.key}
                        className={`py-3.5 min-h-[56px] flex items-center justify-between gap-4 ${
                          controlsLocked ? "opacity-50" : "cursor-pointer"
                        }`}
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-walk-surface-alt border border-walk-border/75 text-walk-green-text">
                            {"walkIcon" in toggle ? (
                              <WalkIcon name={toggle.walkIcon} size={15} />
                            ) : (
                              <toggle.icon className="h-4 w-4" aria-hidden="true" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <p className="text-[13px] font-semibold text-walk-ink">
                              {toggle.label}
                            </p>
                            <p className="text-[11px] text-walk-ink-muted leading-snug">
                              {toggle.desc}
                            </p>
                          </div>
                        </div>

                        <span className="relative inline-flex shrink-0 items-center">
                          <input
                            type="checkbox"
                            disabled={controlsLocked || saving}
                            checked={checked}
                            onChange={(e) =>
                              void patchCard(activeCard.id, {
                                [toggle.key]: e.target.checked,
                              })
                            }
                            className="sr-only peer"
                          />
                          <span
                            aria-hidden="true"
                            className="h-6 w-11 rounded-full bg-walk-border-strong/70 transition-colors duration-200 peer-checked:bg-walk-green peer-focus-visible:ring-2 peer-focus-visible:ring-walk-green peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-walk-surface after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:h-5 after:w-5 after:rounded-full after:bg-[#FAFBF9] after:shadow-xs after:transition-transform after:duration-200 peer-checked:after:translate-x-5"
                          />
                        </span>
                      </label>
                    );
                  })}
                </div>
              </Card>

              {/* Calm Low-Chrome Disclosure Footnote */}
              <div className="flex items-start gap-2.5 px-1 pt-1 text-xs text-walk-ink-muted">
                <Info
                  className="h-3.5 w-3.5 shrink-0 mt-0.5 text-walk-green-text"
                  aria-hidden="true"
                />
                <p className="leading-relaxed">
                  <strong className="font-semibold text-walk-ink-secondary">
                    Privacidade e âmbito de demonstração:
                  </strong>{" "}
                  cartões WALK são configurados no ledger de demonstração. Redes
                  Visa/Mastercard, modalidades débito/crédito, tokenização Apple
                  Pay / Google Pay e emissão física bancária real requerem
                  integração futura com emissor regulado.
                </p>
              </div>
            </>
          );
        })()
      : undefined;

  return (
    <div className="space-y-6 w-full max-w-full min-w-0">
      <PageHeader
        title="Cartões WALK"
        description={
          cards.length > 0
            ? `${cards.length} ${cards.length === 1 ? "cartão" : "cartões"} na carteira · ${activeCardsCount} ${activeCardsCount === 1 ? "ativo" : "ativos"} · Limites, segurança e personalização`
            : "Emite cartões físicos, virtuais ou descartáveis com limites e controlos em tempo real"
        }
        actions={
          <Button
            className="min-h-[44px]"
            onClick={() => {
              setCreateError(null);
              setCreateOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> Criar / Encomendar Cartão
          </Button>
        }
      />

      {feedback && (
        <AlertBanner
          tone="success"
          title={feedback}
          action={
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-xs font-semibold underline"
            >
              Fechar
            </button>
          }
        />
      )}
      {actionError && <AlertBanner tone="danger" title={actionError} />}

      {/* Swissquote Asymmetric 2-Column Card Management Workspace */}
      <CardWalletDeck
        cards={cards}
        accounts={accounts}
        selectedId={selectedId}
        onSelect={(id) => {
          setSelectedId(id);
          setFeedback(null);
          setActionError(null);
        }}
        loading={loading}
        error={loadError}
        onRetry={() => void loadCards()}
        saving={saving}
        hideBalances={hideBalances}
        onRequestCreate={() => {
          setCreateError(null);
          setCreateOpen(true);
        }}
        onChangeStatus={handleStatusChange}
        onRegenerateDisposable={handleRegenerateDisposable}
        secondaryColumn={secondaryWorkspace}
      />

      {/* Revolut-Inspired Create & Customize Card Modal */}
      <CreateCardModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        accounts={accounts}
        defaultHolderName={user.fullName}
        saving={saving}
        error={createError}
        onSubmit={handleCreateCard}
      />

      <TransactionDetailModal
        transactionId={selectedTxId}
        onClose={() => setSelectedTxId(null)}
      />
    </div>
  );
}

export default function CartoesAppPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-96 w-full rounded-2xl" />
        </div>
      }
    >
      <CartoesAppInner />
    </Suspense>
  );
}
