"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  CreditCard,
  Globe2,
  Info,
  Lock,
  Package,
  Plus,
  RotateCw,
  ShieldCheck,
  Sliders,
  Snowflake,
  Unlock,
} from "lucide-react";
import { useAppContext } from "@/components/app/AppContext";
import { WalkCardVisual } from "@/components/cards/WalkCardVisual";
import {
  AlertBanner,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  Skeleton,
  StatusBadge,
} from "@/components/ui/primitives";
import { formatMinorMoney } from "@/lib/money";
import { formatDatePt } from "@/lib/utils";
import type {
  AccountSummary,
  CardAccent,
  CardKind,
  CardMaterial,
  CardOrderStatus,
  CardRecord,
  CardTier,
  TransactionRecord,
} from "@/lib/types";

const TIERS: Array<{ value: CardTier; label: string }> = [
  { value: "walk_plus", label: "WALK Plus" },
  { value: "walk_premium", label: "WALK Premium" },
  { value: "walk_dark", label: "WALK Dark" },
  { value: "walk_black", label: "WALK Black" },
];

const MATERIALS: Array<{ value: CardMaterial; label: string }> = [
  { value: "polymer", label: "Polímero" },
  { value: "brushed_metal", label: "Metal escovado" },
  { value: "matte_titanium", label: "Titânio mate" },
  { value: "carbon", label: "Carbono" },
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

export default function CartoesAppPage() {
  const { hideBalances } = useAppContext();
  const [cards, setCards] = useState<CardRecord[]>([]);
  const [accounts, setAccounts] = useState<AccountSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [cardTxs, setCardTxs] = useState<TransactionRecord[]>([]);
  const [flipped, setFlipped] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Create card modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newLabel, setNewLabel] = useState("WALK Viagens");
  const [newKind, setNewKind] = useState<CardKind>("virtual");
  const [newTier, setNewTier] = useState<CardTier>("walk_dark");
  const [newMaterial, setNewMaterial] = useState<CardMaterial>("matte_titanium");
  const [newAccent, setNewAccent] = useState<CardAccent>("emerald");
  const [newAccountId, setNewAccountId] = useState("");
  const [newCity, setNewCity] = useState("Lisboa");

  const loadCards = useCallback(async () => {
    setLoading(true);
    try {
      const [cRes, aRes] = await Promise.all([
        fetch("/api/cards"),
        fetch("/api/accounts"),
      ]);
      if (cRes.ok) {
        const d = await cRes.json();
        const list: CardRecord[] = d.cards || [];
        setCards(list);
        setSelectedId((prev) =>
          prev && list.some((c) => c.id === prev) ? prev : list[0]?.id ?? null
        );
      }
      if (aRes.ok) {
        const a = await aRes.json();
        const accs: AccountSummary[] = a.accounts || [];
        setAccounts(accs);
        setNewAccountId((prev) => prev || accs[0]?.id || "");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCards();
  }, [loadCards]);

  const activeCard = cards.find((c) => c.id === selectedId) ?? cards[0] ?? null;

  useEffect(() => {
    if (!activeCard) {
      setCardTxs([]);
      return;
    }
    fetch(`/api/transactions?cardId=${activeCard.id}&pageSize=8`)
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d) => setCardTxs(d.items || []));
  }, [activeCard]);

  async function patchCard(updates: Record<string, unknown>, msg?: string) {
    if (!activeCard) return;
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/cards/${activeCard.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao atualizar cartão.");
      setCards((prev) =>
        prev.map((c) => (c.id === activeCard.id ? data.card : c))
      );
      if (msg) setFeedback(msg);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao guardar alterações.");
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateCard(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountId: newAccountId,
          label: newLabel,
          tier: newTier,
          kind: newKind,
          material: newMaterial,
          accent: newAccent,
          monthlyLimitMinor: 250000,
          dailyLimitMinor: 75000,
          shippingCity: newKind === "physical" ? newCity : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao criar cartão.");
      setCreateOpen(false);
      await loadCards();
      setSelectedId(data.card.id);
      setFeedback(`Cartão ${data.card.label} criado em modo de demonstração.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao criar cartão.");
    } finally {
      setSaving(false);
    }
  }

  const orderIndex = activeCard?.orderStatus
    ? ORDER_STEPS.findIndex((s) => s.status === activeCard.orderStatus)
    : -1;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-walk-ink">
            WALK Card
          </h1>
          <p className="text-sm text-walk-ink-secondary mt-0.5">
            Configurador 3D, cartões virtuais e físicos, bloqueio instantâneo e
            controlos granulares.
          </p>
        </div>

        <Button size="sm" onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" /> Novo cartão virtual / físico
        </Button>
      </div>

      {error && <AlertBanner tone="danger" title="Erro" description={error} />}
      {feedback && (
        <AlertBanner tone="success" title="Atualizado" description={feedback} />
      )}

      {loading ? (
        <Skeleton className="h-96 w-full" />
      ) : cards.length === 0 ? (
        <EmptyState
          icon={<CreditCard className="h-5 w-5" />}
          title="Sem cartões configurados"
          description="Cria o teu primeiro cartão virtual ou explora o configurador conceptual de cartões físicos WALK."
          action={
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" /> Criar cartão conceptual
            </Button>
          }
        />
      ) : (
        <>
          {/* Card Switcher Pills */}
          <div className="flex flex-wrap gap-2">
            {cards.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setSelectedId(c.id);
                  setFlipped(false);
                }}
                className={`rounded-xl border px-4 py-2 text-xs font-semibold transition-all flex items-center gap-2 ${
                  activeCard?.id === c.id
                    ? "border-walk-green bg-walk-forest text-white shadow-walk-xs"
                    : "border-walk-border bg-white text-walk-ink hover:border-walk-border-strong"
                }`}
              >
                <CreditCard className="h-3.5 w-3.5" />
                {c.label} · •••• {c.last4}
              </button>
            ))}
          </div>

          {activeCard && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left: 3D Preview + Appearance Configurator */}
              <div className="lg:col-span-6 space-y-6">
                <Card className="p-6 bg-[#0B1210] text-white border-white/10 space-y-5">
                  <div className="flex items-center justify-between">
                    <StatusBadge
                      tone={
                        activeCard.status === "active"
                          ? "success"
                          : activeCard.status === "frozen"
                            ? "warning"
                            : "danger"
                      }
                    >
                      {activeCard.status === "active"
                        ? "Ativo"
                        : activeCard.status === "frozen"
                          ? "Bloqueado"
                          : "Cancelado"}
                    </StatusBadge>
                    <button
                      type="button"
                      onClick={() => setFlipped((v) => !v)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white/90 hover:bg-white/10"
                    >
                      <RotateCw className="h-3.5 w-3.5" />
                      {flipped ? "Ver frente" : "Ver verso"}
                    </button>
                  </div>

                  <div className="flex justify-center py-2">
                    <WalkCardVisual
                      tier={activeCard.tier}
                      material={activeCard.material}
                      accent={activeCard.accent}
                      holderName={activeCard.holderName}
                      last4={activeCard.last4}
                      expiryDisplay={activeCard.expiryDisplay}
                      label={activeCard.label}
                      status={activeCard.status}
                      kind={activeCard.kind}
                      flipped={flipped}
                    />
                  </div>

                  <div className="flex flex-wrap justify-center gap-2 pt-2">
                    {activeCard.status !== "cancelled" && (
                      <Button
                        size="sm"
                        variant={activeCard.status === "frozen" ? "primary" : "outline"}
                        loading={saving}
                        onClick={() =>
                          void patchCard(
                            {
                              status:
                                activeCard.status === "frozen" ? "active" : "frozen",
                            },
                            activeCard.status === "frozen"
                              ? "Cartão desbloqueado."
                              : "Cartão bloqueado temporariamente."
                          )
                        }
                      >
                        {activeCard.status === "frozen" ? (
                          <>
                            <Unlock className="h-3.5 w-3.5" /> Desbloquear cartão
                          </>
                        ) : (
                          <>
                            <Snowflake className="h-3.5 w-3.5" /> Bloquear cartão
                          </>
                        )}
                      </Button>
                    )}
                  </div>
                </Card>

                {/* Appearance Configurator */}
                <Card className="p-6 space-y-4">
                  <div>
                    <h2 className="text-base font-bold text-walk-ink">
                      Configurador de aparência (Conceptual)
                    </h2>
                    <p className="text-xs text-walk-ink-muted">
                      Explora categorias, materiais e acabamentos em tempo real.
                    </p>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-walk-ink-muted mb-1.5">
                        Categoria conceptual
                      </span>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {TIERS.map((t) => (
                          <button
                            key={t.value}
                            type="button"
                            onClick={() =>
                              void patchCard({ tier: t.value }, `Categoria alterada para ${t.label}.`)
                            }
                            className={`rounded-xl border py-2 px-2 text-xs font-semibold ${
                              activeCard.tier === t.value
                                ? "border-walk-green bg-walk-green-soft text-walk-forest"
                                : "border-walk-border bg-white text-walk-ink-secondary"
                            }`}
                          >
                            {t.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-walk-ink-muted mb-1.5">
                        Material
                      </span>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {MATERIALS.map((m) => (
                          <button
                            key={m.value}
                            type="button"
                            onClick={() =>
                              void patchCard(
                                { material: m.value },
                                `Acabamento alterado para ${m.label}.`
                              )
                            }
                            className={`rounded-xl border py-2 px-2 text-xs font-semibold ${
                              activeCard.material === m.value
                                ? "border-walk-green bg-walk-green-soft text-walk-forest"
                                : "border-walk-border bg-white text-walk-ink-secondary"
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
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {ACCENTS.map((a) => (
                          <button
                            key={a.value}
                            type="button"
                            onClick={() =>
                              void patchCard(
                                { accent: a.value },
                                `Detalhe atualizado para ${a.label}.`
                              )
                            }
                            className={`rounded-xl border py-2 px-2 text-xs font-semibold ${
                              activeCard.accent === a.value
                                ? "border-walk-green bg-walk-green-soft text-walk-forest"
                                : "border-walk-border bg-white text-walk-ink-secondary"
                            }`}
                          >
                            {a.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </Card>
              </div>

              {/* Right: Limits, Security Controls, Delivery Status & Card History */}
              <div className="lg:col-span-6 space-y-6">
                {/* Monthly Usage & Limits */}
                <Card className="p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-walk-ink flex items-center gap-2">
                      <Sliders className="h-4 w-4 text-walk-green" /> Limites e
                      utilização
                    </h2>
                    <span className="text-xs font-mono text-walk-ink-muted">
                      Gasto mês:{" "}
                      <strong className="text-walk-ink">
                        {formatMinorMoney(activeCard.spentThisMonthMinor, "EUR", {
                          masked: hideBalances,
                        })}
                      </strong>
                    </span>
                  </div>

                  <div className="h-2.5 w-full rounded-full bg-walk-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-walk-green"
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
                        <span className="text-walk-ink-secondary">Limite mensal</span>
                        <span className="font-mono font-bold tabular-nums text-walk-ink">
                          {formatMinorMoney(activeCard.monthlyLimitMinor, "EUR")}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={50000}
                        max={1000000}
                        step={25000}
                        value={activeCard.monthlyLimitMinor}
                        onChange={(e) =>
                          void patchCard({ monthlyLimitMinor: Number(e.target.value) })
                        }
                        className="w-full accent-walk-green"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-walk-ink-secondary">Limite diário</span>
                        <span className="font-mono font-bold tabular-nums text-walk-ink">
                          {formatMinorMoney(activeCard.dailyLimitMinor, "EUR")}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={10000}
                        max={activeCard.monthlyLimitMinor}
                        step={10000}
                        value={activeCard.dailyLimitMinor}
                        onChange={(e) =>
                          void patchCard({ dailyLimitMinor: Number(e.target.value) })
                        }
                        className="w-full accent-walk-green"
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
                        icon: CreditCard,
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
                          className="py-3 flex items-center justify-between gap-4 cursor-pointer"
                        >
                          <div className="flex items-start gap-2.5">
                            <toggle.icon className="h-4 w-4 text-walk-forest mt-0.5 shrink-0" />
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
                            checked={checked}
                            onChange={(e) =>
                              void patchCard({ [toggle.key]: e.target.checked })
                            }
                            className="h-4 w-4 accent-walk-green"
                          />
                        </label>
                      );
                    })}
                  </div>
                </Card>

                {/* Physical Card Order Tracking */}
                {activeCard.kind === "physical" && activeCard.orderStatus && (
                  <Card className="p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-walk-ink flex items-center gap-2">
                        <Package className="h-4 w-4 text-walk-green" /> Estado do
                        cartão físico ({activeCard.shippingCity || "Demo"})
                      </h3>
                      {orderIndex < ORDER_STEPS.length - 1 && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            void patchCard(
                              { advanceOrderDemo: true },
                              "Estado logístico demo avançado."
                            )
                          }
                        >
                          Simular próximo passo
                        </Button>
                      )}
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {ORDER_STEPS.map((st, idx) => (
                        <div key={st.status} className="space-y-1">
                          <div
                            className={`h-1.5 rounded-full ${
                              idx <= orderIndex ? "bg-walk-green" : "bg-walk-muted"
                            }`}
                          />
                          <p
                            className={`text-[10px] font-medium ${
                              idx <= orderIndex
                                ? "text-walk-forest font-bold"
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

                {/* Honest Security & Digital Wallet Notice */}
                <div className="rounded-2xl border border-walk-border bg-walk-info-bg/60 p-4 flex items-start gap-3 text-xs text-walk-info leading-relaxed">
                  <Info className="h-4 w-4 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">
                      Privacidade de credenciais & Carteiras digitais
                    </p>
                    <p className="mt-0.5">
                      Por segurança, números completos de cartão e CVV não são
                      gerados nem exibidos. A adição real ao Apple Pay / Google Pay e
                      a emissão física dependem de um programa emissor certificado.
                    </p>
                  </div>
                </div>

                {/* Card Transaction History */}
                <Card className="p-5 space-y-3">
                  <h3 className="text-sm font-bold text-walk-ink">
                    Operações com este cartão
                  </h3>
                  {cardTxs.length === 0 ? (
                    <p className="text-xs text-walk-ink-muted">
                      Sem movimentos associados a este cartão.
                    </p>
                  ) : (
                    <ul className="divide-y divide-walk-border text-xs">
                      {cardTxs.map((tx) => (
                        <li
                          key={tx.id}
                          className="py-2.5 flex items-center justify-between gap-2"
                        >
                          <div>
                            <p className="font-semibold text-walk-ink">{tx.title}</p>
                            <p className="text-walk-ink-muted">
                              {tx.counterpartyName} · {formatDatePt(tx.createdAt)}
                            </p>
                          </div>
                          <span className="font-mono font-bold tabular-nums text-walk-ink">
                            {formatMinorMoney(-tx.amountMinor, tx.currency, {
                              masked: hideBalances,
                            })}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              </div>
            </div>
          )}
        </>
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
            <WalkCardVisual
              tier={newTier}
              material={newMaterial}
              accent={newAccent}
              holderName="TITULAR WALK"
              last4="0000"
              expiryDisplay="11/30"
              label={newLabel}
              kind={newKind}
              compact
              interactive={false}
            />
          </div>

          <div className="grid grid-cols-2 gap-2 rounded-xl bg-walk-surface-alt p-1 border border-walk-border">
            <button
              type="button"
              onClick={() => setNewKind("virtual")}
              className={`rounded-lg py-2 text-xs font-semibold ${
                newKind === "virtual"
                  ? "bg-walk-forest text-white"
                  : "text-walk-ink-secondary"
              }`}
            >
              Cartão virtual
            </button>
            <button
              type="button"
              onClick={() => setNewKind("physical")}
              className={`rounded-lg py-2 text-xs font-semibold ${
                newKind === "physical"
                  ? "bg-walk-forest text-white"
                  : "text-walk-ink-secondary"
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
              <label className="block text-xs font-semibold uppercase tracking-wider text-walk-ink-secondary">
                Conta associada
              </label>
              <select
                value={newAccountId}
                onChange={(e) => setNewAccountId(e.target.value)}
                className="w-full h-11 rounded-xl border border-walk-border-strong bg-white px-3 text-sm"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.currency}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-walk-ink-secondary">
                Categoria
              </label>
              <select
                value={newTier}
                onChange={(e) => setNewTier(e.target.value as CardTier)}
                className="w-full h-11 rounded-xl border border-walk-border-strong bg-white px-3 text-sm"
              >
                {TIERS.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-walk-ink-secondary">
                Material
              </label>
              <select
                value={newMaterial}
                onChange={(e) => setNewMaterial(e.target.value as CardMaterial)}
                className="w-full h-11 rounded-xl border border-walk-border-strong bg-white px-3 text-sm"
              >
                {MATERIALS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-walk-ink-secondary">
                Detalhe
              </label>
              <select
                value={newAccent}
                onChange={(e) => setNewAccent(e.target.value as CardAccent)}
                className="w-full h-11 rounded-xl border border-walk-border-strong bg-white px-3 text-sm"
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
    </div>
  );
}
