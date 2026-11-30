"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Globe2,
  Info,
  Lock,
  Package,
  Palette,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sliders,
  Smartphone,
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
  const effectiveStatus = activeCard
    ? resolveCardEffectiveStatus(activeCard)
    : null;
  const controlsLocked =
    !activeCard ||
    effectiveStatus === "cancelled" ||
    effectiveStatus === "expired";

  const orderIndex = activeCard?.orderStatus
    ? ORDER_STEPS.findIndex((s) => s.status === activeCard.orderStatus)
    : -1;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-walk-ink">
            Cartões WALK
          </h1>
          <p className="mt-1 text-sm text-walk-ink-secondary">
            Físicos, virtuais e virtuais descartáveis · Visa ou Mastercard ·
            Débito ou Crédito · Personalização completa com cor, nome, ícone e imagem.
          </p>
        </div>

        <Button
          onClick={() => {
            setCreateError(null);
            setCreateOpen(true);
          }}
        >
          <Plus className="h-4 w-4" /> Criar / Encomendar Cartão
        </Button>
      </div>

      {/* Format Summary Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="rounded-2xl border border-walk-border bg-walk-surface p-3.5 flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-walk-green-soft text-walk-green-text">
            <WalkIcon name="cards" size={18} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-walk-ink">Cartões Físicos</p>
            <p className="text-[11px] text-walk-ink-secondary mt-0.5 leading-snug">
              Polímero, Aço Inoxidável (Metal) ou Platina (Ultra) para lojas, ATM e online.
            </p>
          </div>
        </div>
        <div className="rounded-2xl border border-walk-border bg-walk-surface p-3.5 flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-walk-green-soft text-walk-green-text">
            <Smartphone className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-walk-ink">Cartões Virtuais</p>
            <p className="text-[11px] text-walk-ink-secondary mt-0.5 leading-snug">
              Emissão instantânea para compras online e carteiras digitais (Apple Pay / Google Pay).
            </p>
          </div>
        </div>
        <div className="rounded-2xl border border-walk-border bg-walk-surface p-3.5 flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-walk-green-soft text-walk-green-text">
            <RefreshCw className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-walk-ink">Virtuais Descartáveis</p>
            <p className="text-[11px] text-walk-ink-secondary mt-0.5 leading-snug">
              Dados regeneram-se automaticamente após cada compra para máxima segurança online.
            </p>
          </div>
        </div>
      </div>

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

      {/* Interactive Wallet Deck */}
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
      />

      {/* Detailed Card Management & Dedicated Studio Entry for Selected Card */}
      {!loading && !loadError && activeCard && (() => {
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
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Dedicated Card Studio Launch Card + Physical Order Tracker */}
          <div className="min-w-0 w-full max-w-full lg:col-span-6 space-y-5">
            <Card
              padding="md"
              data-testid="cartoes-studio-launch-card"
              className="space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className="h-10 w-10 rounded-2xl border border-walk-border shrink-0 shadow-inner"
                    style={{ background: colorSpec.surfaceGradient }}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-bold text-walk-ink">
                        Personalização visual
                      </h2>
                      <StatusBadge tone={studioStatus.tone}>
                        {studioStatus.label}
                      </StatusBadge>
                    </div>
                    <p className="text-xs text-walk-ink-secondary mt-0.5 leading-relaxed">
                      Personaliza cores, padrões, texto gravado, ícones e imagem num estúdio dedicado em ecrã amplo.
                    </p>
                  </div>
                </div>

                {activeCard.status !== "cancelled" && (
                  <Link
                    href={`/app/cartoes/personalizar/${encodeURIComponent(activeCard.id)}`}
                    data-testid="cartoes-personalizar-cta"
                    className="shrink-0"
                  >
                    <Button size="sm">
                      <Palette className="h-4 w-4" />
                      {hasDraft ? "Continuar rascunho" : "Personalizar cartão"}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                )}
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                {designSummary.slice(0, 4).map((item) => (
                  <div
                    key={item.label}
                    className="rounded-xl border border-walk-border bg-walk-surface-alt/60 px-3 py-2"
                  >
                    <dt className="text-[10.5px] font-medium text-walk-ink-muted">
                      {item.label}
                    </dt>
                    <dd className="text-xs font-semibold text-walk-ink truncate mt-0.5">
                      {item.value}
                    </dd>
                  </div>
                ))}
              </dl>

              {hasDraft && (
                <p className="text-[11px] font-medium text-walk-info">
                  Existe um rascunho guardado para este cartão pronto a retomar no Estúdio de cartões.
                </p>
              )}
            </Card>

            {/* Physical Card Order Tracking */}
            {activeCard.kind === "physical" && activeCard.orderStatus && (
              <Card padding="md" className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-walk-ink flex items-center gap-2">
                    <Package className="h-4 w-4 text-walk-green-text" /> Estado do
                    cartão físico ({activeCard.shippingCity || "Demo"})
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
                <div className="grid grid-cols-4 gap-2">
                  {ORDER_STEPS.map((st, idx) => (
                    <div key={st.status} className="space-y-1">
                      <div
                        className={`h-1.5 rounded-full transition-colors ${
                          idx <= orderIndex ? "bg-walk-green" : "bg-walk-muted"
                        }`}
                      />
                      <p
                        className={`text-[10px] leading-snug ${
                          idx <= orderIndex
                            ? "text-walk-green-text font-bold"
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
          </div>

          {/* Right: Limits, Channel Controls & Card Transactions */}
          <div className="min-w-0 w-full max-w-full lg:col-span-6 space-y-5">
            <Card padding="md" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-walk-ink flex items-center gap-2">
                  <Sliders className="h-4 w-4 text-walk-green-text" /> Limites e
                  controlos por canal
                </h2>
                <span className="text-xs font-mono text-walk-ink-muted tabular-nums">
                  Gasto mensal:{" "}
                  <strong className="text-walk-ink">
                    {formatMinorMoney(
                      activeCard.spentThisMonthMinor,
                      activeCurrency,
                      { masked: hideBalances }
                    )}
                  </strong>
                </span>
              </div>

              <div className="h-2.5 w-full rounded-full bg-walk-muted overflow-hidden">
                <div
                  className="h-full rounded-full bg-walk-green transition-all duration-300"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.round(
                        (activeCard.spentThisMonthMinor /
                          Math.max(1, activeCard.monthlyLimitMinor)) *
                          100
                      )
                    )}%`,
                  }}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-walk-ink-secondary">Limite mensal</span>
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
                    className="w-full accent-walk-green"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-walk-ink-secondary">Limite diário</span>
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
                    className="w-full accent-walk-green"
                  />
                </div>
              </div>

              <div className="divide-y divide-walk-border pt-2">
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
                      className={`py-3 flex items-center justify-between gap-4 ${
                        controlsLocked ? "opacity-50" : "cursor-pointer"
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        {"walkIcon" in toggle ? (
                          <WalkIcon
                            name={toggle.walkIcon}
                            size={16}
                            className="text-walk-green-text mt-0.5 shrink-0"
                          />
                        ) : (
                          <toggle.icon className="h-4 w-4 text-walk-green-text mt-0.5 shrink-0" />
                        )}
                        <div>
                          <p className="text-xs font-bold text-walk-ink">
                            {toggle.label}
                          </p>
                          <p className="text-[11px] text-walk-ink-muted">
                            {toggle.desc}
                          </p>
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        disabled={controlsLocked || saving}
                        checked={checked}
                        onChange={(e) =>
                          void patchCard(activeCard.id, {
                            [toggle.key]: e.target.checked,
                          })
                        }
                        className="h-4 w-4 accent-walk-green"
                      />
                    </label>
                  );
                })}
              </div>
            </Card>

            {/* Card Transaction History */}
            <Card padding="none" className="overflow-hidden">
              <div className="px-5 py-4 border-b border-walk-border flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-walk-ink">
                    Movimentos deste cartão
                  </h3>
                  <p className="text-xs text-walk-ink-muted">
                    Inclui taxas de emissão/personalização e pagamentos
                  </p>
                </div>
                <span className="font-mono text-xs text-walk-ink-muted">
                  •••• {hideBalances ? "••••" : activeCard.last4}
                </span>
              </div>
              {cardTxs.length === 0 ? (
                <div className="p-5 text-xs text-walk-ink-muted">
                  Sem movimentos associados a este cartão.
                </div>
              ) : (
                <div className="divide-y divide-walk-border">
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

            <div className="rounded-2xl border border-walk-border bg-walk-info-bg/50 p-4 flex items-start gap-3 text-xs text-walk-ink-secondary leading-relaxed">
              <Info className="h-4 w-4 shrink-0 mt-0.5 text-walk-info" />
              <p>
                <strong className="text-walk-ink">
                  Privacidade e âmbito de demonstração:
                </strong>{" "}
                cartões WALK são configurados no ledger de demonstração. Redes
                Visa/Mastercard, modalidades débito/crédito, tokenização Apple Pay /
                Google Pay e emissão física bancária real requerem integração
                futura com emissor regulado.
              </p>
            </div>
          </div>
        </div>
        );
      })()}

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
