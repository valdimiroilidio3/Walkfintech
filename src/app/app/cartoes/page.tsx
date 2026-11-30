"use client";

import { Suspense, useCallback, useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import {
  Globe2,
  Info,
  Lock,
  Package,
  Plus,
  ShieldCheck,
  Sliders,
} from "lucide-react";
import { useAppContext } from "@/components/app/AppContext";
import { CardWalletDeck } from "@/components/app/CardWalletDeck";
import { TransactionDetailModal } from "@/components/app/TransactionDetailModal";
import { TransactionListItem } from "@/components/app/TransactionListItem";
import { WalkIcon } from "@/components/brand/WalkIcon";
import { WalkCard } from "@/components/cards/WalkCard";
import { WalkVariantSelector } from "@/components/cards/WalkCardSelector";
import {
  AlertBanner,
  Button,
  Card,
  Input,
  Modal,
  Skeleton,
} from "@/components/ui/primitives";
import {
  CARD_MATERIAL_META,
  getCardVariantSpec,
  resolveCardVariant,
  WALK_CARD_VARIANT_LIST,
} from "@/lib/design-tokens";
import { formatMinorMoney } from "@/lib/money";
import {
  fetchJsonWithTimeout,
  resolveCardCurrency,
  resolveCardEffectiveStatus,
} from "@/lib/wallet-helpers";
import type {
  AccountSummary,
  CardAccent,
  CardDesignVariant,
  CardKind,
  CardMaterial,
  CardOrderStatus,
  CardRecord,
  TransactionRecord,
} from "@/lib/types";

const MATERIALS: Array<{ value: CardMaterial; label: string }> = [
  { value: "matte_titanium", label: CARD_MATERIAL_META.matte_titanium.label },
  { value: "brushed_metal", label: CARD_MATERIAL_META.brushed_metal.label },
  { value: "polymer", label: CARD_MATERIAL_META.polymer.label },
  { value: "carbon", label: CARD_MATERIAL_META.carbon.label },
];

const ACCENTS: Array<{ value: CardAccent; label: string }> = [
  { value: "emerald", label: "Verde WALK" },
  { value: "forest", label: "Floresta" },
  { value: "silver", label: "Prata" },
  { value: "obsidian", label: "Obsidiana" },
];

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

  // Create card modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newLabel, setNewLabel] = useState("WALK Viagens");
  const [newKind, setNewKind] = useState<CardKind>("virtual");
  const [newVariant, setNewVariant] = useState<CardDesignVariant>("walk_emerald");
  const [newMaterial, setNewMaterial] = useState<CardMaterial>("polymer");
  const [newAccent, setNewAccent] = useState<CardAccent>("emerald");
  const [newAccountId, setNewAccountId] = useState("");
  const [newCity, setNewCity] = useState("Lisboa");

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
      const accs = Array.isArray(aRes.data.accounts) ? aRes.data.accounts : [];
      setAccounts(accs);
      setNewAccountId((prev) => prev || accs[0]?.id || "");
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

    const res = await fetchJsonWithTimeout<{ card: CardRecord }>(
      `/api/cards/${encodeURIComponent(targetCardId)}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      }
    );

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
    if (msg) setFeedback(msg);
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

  function handleSelectNewVariant(variant: CardDesignVariant) {
    const spec = getCardVariantSpec(variant);
    setNewVariant(variant);
    setNewMaterial(spec.defaultMaterial);
    setNewAccent(spec.defaultAccent);
  }

  async function handleCreateCard(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setActionError(null);
    setFeedback(null);

    const res = await fetchJsonWithTimeout<{ card: CardRecord }>("/api/cards", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        accountId: newAccountId,
        label: newLabel.trim(),
        tier: newVariant,
        kind: newKind,
        material: newMaterial,
        accent: newAccent,
        monthlyLimitMinor: 250000,
        dailyLimitMinor: 75000,
        shippingCity: newKind === "physical" ? newCity.trim() : undefined,
      }),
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

    setCreateOpen(false);
    setSelectedId(res.data.card.id);
    setFeedback(
      `Cartão ${res.data.card.label} (•••• ${res.data.card.last4}) criado em modo de demonstração.`
    );
    notifyFinancialMutation();
    await loadCards();
  }

  const activeCurrency = activeCard
    ? resolveCardCurrency(activeCard, accounts, user.displayCurrency)
    : user.displayCurrency;
  const activeEffectiveStatus = activeCard
    ? resolveCardEffectiveStatus(activeCard)
    : null;
  const activeResolvedVariant = activeCard
    ? resolveCardVariant(activeCard.tier)
    : "walk_forest";
  const controlsLocked =
    activeEffectiveStatus === "cancelled" || activeEffectiveStatus === "expired";

  const orderIndex = activeCard?.orderStatus
    ? ORDER_STEPS.findIndex((s) => s.status === activeCard.orderStatus)
    : -1;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-[1.75rem] font-bold tracking-tight text-walk-ink">
            Cartões WALK
          </h1>
          <p className="text-xs sm:text-sm text-walk-ink-secondary">
            Explora os cartões 3D, alterna entre frente e verso, protege os dados
            visíveis e gere bloqueios e limites reais.
          </p>
        </div>

        <Button
          size="sm"
          onClick={() => {
            setActionError(null);
            setCreateOpen(true);
          }}
        >
          <Plus className="h-4 w-4" /> Novo cartão virtual / físico
        </Button>
      </div>

      {actionError && (
        <AlertBanner tone="danger" title="Erro na operação" description={actionError} />
      )}
      {feedback && (
        <AlertBanner tone="success" title="Carteira atualizada" description={feedback} />
      )}

      {/* Digital Wallet Deck (Handles Loading, Error, Empty, Active, Frozen, Expired, Cancelled) */}
      <CardWalletDeck
        cards={cards}
        accounts={accounts}
        selectedId={selectedId}
        onSelect={(id) => setSelectedId(id)}
        loading={loading}
        error={loadError}
        onRetry={() => void loadCards()}
        saving={saving}
        hideBalances={hideBalances}
        onRequestCreate={() => setCreateOpen(true)}
        onChangeStatus={handleStatusChange}
      />

      {/* Detailed Controls & Card Activity when a card is active/selected */}
      {!loading && !loadError && activeCard && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: 5-Edition Visual Configurator & Physical Order Status */}
          <div className="lg:col-span-5 space-y-5">
            <Card padding="md" className="space-y-4">
              <div>
                <h2 className="text-sm font-bold text-walk-ink">
                  Edição visual e acabamento
                </h2>
                <p className="text-xs text-walk-ink-muted">
                  Personaliza o conceito visual do cartão em tempo real. As edições
                  são puramente visuais e não alteram condições comerciais.
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-walk-ink-muted mb-2">
                    Edição visual WALK
                  </span>
                  <WalkVariantSelector
                    selectedVariant={activeResolvedVariant}
                    disabled={controlsLocked || saving}
                    onSelect={(variant) => {
                      const spec = getCardVariantSpec(variant);
                      void patchCard(
                        activeCard.id,
                        {
                          tier: variant,
                          material: spec.defaultMaterial,
                          accent: spec.defaultAccent,
                        },
                        `Edição visual alterada para ${spec.name} (${spec.edition}).`
                      );
                    }}
                  />
                </div>

                <div>
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-walk-ink-muted mb-1.5">
                    Material de superfície
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {MATERIALS.map((m) => (
                      <button
                        key={m.value}
                        type="button"
                        disabled={controlsLocked || saving}
                        onClick={() =>
                          void patchCard(
                            activeCard.id,
                            { material: m.value },
                            `Acabamento alterado para ${m.label}.`
                          )
                        }
                        className={`rounded-xl border py-2 px-2.5 text-xs font-semibold transition-colors disabled:opacity-45 ${
                          activeCard.material === m.value
                            ? "border-walk-green bg-walk-green-soft text-walk-green-text"
                            : "border-walk-border bg-walk-surface-alt text-walk-ink-secondary hover:text-walk-ink"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-walk-ink-muted mb-1.5">
                    Detalhe de cor
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {ACCENTS.map((a) => (
                      <button
                        key={a.value}
                        type="button"
                        disabled={controlsLocked || saving}
                        onClick={() =>
                          void patchCard(
                            activeCard.id,
                            { accent: a.value },
                            `Detalhe atualizado para ${a.label}.`
                          )
                        }
                        className={`rounded-xl border py-2 px-2.5 text-xs font-semibold transition-colors disabled:opacity-45 ${
                          activeCard.accent === a.value
                            ? "border-walk-green bg-walk-green-soft text-walk-green-text"
                            : "border-walk-border bg-walk-surface-alt text-walk-ink-secondary hover:text-walk-ink"
                        }`}
                      >
                        {a.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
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
          <div className="lg:col-span-7 space-y-5">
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

              <div className="space-y-3 pt-1">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <label
                      htmlFor="card-monthly-limit"
                      className="text-walk-ink-secondary"
                    >
                      Limite mensal
                    </label>
                    <span className="font-mono font-bold tabular-nums text-walk-ink">
                      {formatMinorMoney(
                        activeCard.monthlyLimitMinor,
                        activeCurrency
                      )}
                    </span>
                  </div>
                  <input
                    id="card-monthly-limit"
                    type="range"
                    disabled={controlsLocked || saving}
                    min={50000}
                    max={1000000}
                    step={25000}
                    value={activeCard.monthlyLimitMinor}
                    onChange={(e) =>
                      void patchCard(activeCard.id, {
                        monthlyLimitMinor: Number(e.target.value),
                      })
                    }
                    className="w-full accent-walk-green disabled:opacity-45"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <label
                      htmlFor="card-daily-limit"
                      className="text-walk-ink-secondary"
                    >
                      Limite diário
                    </label>
                    <span className="font-mono font-bold tabular-nums text-walk-ink">
                      {formatMinorMoney(
                        activeCard.dailyLimitMinor,
                        activeCurrency
                      )}
                    </span>
                  </div>
                  <input
                    id="card-daily-limit"
                    type="range"
                    disabled={controlsLocked || saving}
                    min={10000}
                    max={activeCard.monthlyLimitMinor}
                    step={10000}
                    value={activeCard.dailyLimitMinor}
                    onChange={(e) =>
                      void patchCard(activeCard.id, {
                        dailyLimitMinor: Number(e.target.value),
                      })
                    }
                    className="w-full accent-walk-green disabled:opacity-45"
                  />
                </div>
              </div>

              {/* Channel Toggles */}
              <div className="pt-3 border-t border-walk-border divide-y divide-walk-border">
                {[
                  {
                    key: "onlinePaymentsEnabled" as const,
                    label: "Pagamentos online",
                    desc: "Compras em lojas eletrónicas e subscrições",
                    icon: ShieldCheck,
                  },
                  {
                    key: "internationalEnabled" as const,
                    label: "Pagamentos internacionais",
                    desc: "Utilização fora do país de residência",
                    icon: Globe2,
                  },
                  {
                    key: "contactlessEnabled" as const,
                    label: "Contactless (NFC)",
                    desc: "Aproximação em terminais físicos",
                    walkIcon: "cards" as const,
                  },
                  {
                    key: "atmEnabled" as const,
                    label: "Levantamentos ATM",
                    desc: "Permitir levantamentos em caixas automáticas",
                    icon: Lock,
                  },
                ].map((toggle) => {
                  const checked = activeCard[toggle.key];
                  return (
                    <label
                      key={toggle.key}
                      className={`py-3 flex items-center justify-between gap-4 ${
                        controlsLocked ? "opacity-50" : "cursor-pointer"
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        {"walkIcon" in toggle && toggle.walkIcon ? (
                          <WalkIcon
                            name={toggle.walkIcon}
                            size={16}
                            className="text-walk-green-text mt-0.5 shrink-0"
                          />
                        ) : (
                          toggle.icon && (
                            <toggle.icon className="h-4 w-4 text-walk-green-text mt-0.5 shrink-0" />
                          )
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
                    Clica num movimento para inspecionar o comprovativo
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
                externas, tokenização Apple Pay / Google Pay e emissão física
                bancária requerem integração futura com emissor regulado.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Create Card Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Criar cartão conceptual WALK"
        description="Configura um novo cartão virtual ou solicita um pedido físico de demonstração."
      >
        <form onSubmit={handleCreateCard} className="space-y-4">
          <div className="flex justify-center pb-2">
            <WalkCard
              tier={newVariant}
              material={newMaterial}
              accent={newAccent}
              holderName={user.fullName.toUpperCase()}
              last4="0000"
              expiryDisplay="11/30"
              label={newLabel}
              currency={
                accounts.find((a) => a.id === newAccountId)?.currency ?? "EUR"
              }
              kind={newKind}
              compact
              interactive={false}
            />
          </div>

          <div className="grid grid-cols-2 gap-2 rounded-xl bg-walk-surface-alt p-1 border border-walk-border">
            <button
              type="button"
              onClick={() => setNewKind("virtual")}
              className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                newKind === "virtual"
                  ? "bg-walk-green text-white"
                  : "text-walk-ink-secondary hover:text-walk-ink"
              }`}
            >
              Cartão virtual
            </button>
            <button
              type="button"
              onClick={() => setNewKind("physical")}
              className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                newKind === "physical"
                  ? "bg-walk-green text-white"
                  : "text-walk-ink-secondary hover:text-walk-ink"
              }`}
            >
              Pedido físico (Demo)
            </button>
          </div>

          <Input
            label="Nome do cartão"
            required
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            placeholder="Ex. Subscrições Online"
          />

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="new-card-account"
                className="block text-xs font-semibold tracking-wide text-walk-ink-secondary"
              >
                Conta associada
              </label>
              <select
                id="new-card-account"
                value={newAccountId}
                onChange={(e) => setNewAccountId(e.target.value)}
                className="w-full h-11 rounded-xl border border-walk-border-strong bg-walk-surface-elevated px-3 text-sm text-walk-ink"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.currency}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="new-card-tier"
                className="block text-xs font-semibold tracking-wide text-walk-ink-secondary"
              >
                Edição visual
              </label>
              <select
                id="new-card-tier"
                value={newVariant}
                onChange={(e) =>
                  handleSelectNewVariant(e.target.value as CardDesignVariant)
                }
                className="w-full h-11 rounded-xl border border-walk-border-strong bg-walk-surface-elevated px-3 text-sm text-walk-ink"
              >
                {WALK_CARD_VARIANT_LIST.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} — {v.edition}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="new-card-material"
                className="block text-xs font-semibold tracking-wide text-walk-ink-secondary"
              >
                Material
              </label>
              <select
                id="new-card-material"
                value={newMaterial}
                onChange={(e) => setNewMaterial(e.target.value as CardMaterial)}
                className="w-full h-11 rounded-xl border border-walk-border-strong bg-walk-surface-elevated px-3 text-sm text-walk-ink"
              >
                {MATERIALS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="new-card-accent"
                className="block text-xs font-semibold tracking-wide text-walk-ink-secondary"
              >
                Detalhe
              </label>
              <select
                id="new-card-accent"
                value={newAccent}
                onChange={(e) => setNewAccent(e.target.value as CardAccent)}
                className="w-full h-11 rounded-xl border border-walk-border-strong bg-walk-surface-elevated px-3 text-sm text-walk-ink"
              >
                {ACCENTS.map((a) => (
                  <option key={a.value} value={a.value}>
                    {a.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {newKind === "physical" && (
            <Input
              label="Cidade de expedição (Demo)"
              value={newCity}
              onChange={(e) => setNewCity(e.target.value)}
            />
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCreateOpen(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" loading={saving}>
              Criar cartão
            </Button>
          </div>
        </form>
      </Modal>

      <TransactionDetailModal
        transactionId={selectedTxId}
        onClose={() => setSelectedTxId(null)}
        onUpdated={() => {
          notifyFinancialMutation();
          void loadCards();
        }}
      />
    </div>
  );
}

export default function CartoesAppPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <CartoesAppInner />
    </Suspense>
  );
}
