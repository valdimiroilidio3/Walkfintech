"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  Ban,
  CreditCard,
  Eye,
  Info,
  Lock,
  Plus,
  RefreshCw,
  RotateCw,
  Send,
  ShieldCheck,
  Smartphone,
  Snowflake,
  Unlock,
} from "lucide-react";
import { WalkCardVisual } from "@/components/cards/WalkCardVisual";
import { CurrencyBadge } from "@/components/brand/CurrencyBadge";
import {
  AlertBanner,
  Button,
  Card,
  EmptyState,
  Modal,
  Skeleton,
  StatusBadge,
} from "@/components/ui/primitives";
import { formatMinorMoney } from "@/lib/money";
import {
  CARD_STATUS_DISPLAY,
  resolveCardCurrency,
  resolveCardEffectiveStatus,
} from "@/lib/wallet-helpers";
import type { AccountSummary, CardRecord, CurrencyCode } from "@/lib/types";

const TIER_LABEL: Record<CardRecord["tier"], string> = {
  walk_plus: "WALK Plus",
  walk_premium: "WALK Premium",
  walk_dark: "WALK Dark",
  walk_black: "WALK Black",
};

const MINI_SWATCH: Record<CardRecord["tier"], string> = {
  walk_plus: "from-[#F7FAF8] to-[#D9EAE0] text-[#003328] border-[#C5D8CD]",
  walk_premium: "from-[#004435] to-[#00221B] text-white border-white/15",
  walk_dark: "from-[#1A2320] to-[#0B0F0D] text-white border-white/10",
  walk_black: "from-[#141414] to-[#050505] text-white border-[#24382C]",
};

export interface CardWalletDeckProps {
  cards: CardRecord[];
  accounts: AccountSummary[];
  selectedId: string | null;
  onSelect: (cardId: string) => void;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  saving?: boolean;
  hideBalances?: boolean;
  onRequestCreate?: () => void;
  onChangeStatus?: (
    card: CardRecord,
    nextStatus: "active" | "frozen" | "cancelled"
  ) => Promise<void> | void;
  now?: Date;
}

export function CardWalletDeck({
  cards,
  accounts,
  selectedId,
  onSelect,
  loading = false,
  error = null,
  onRetry,
  saving = false,
  hideBalances = false,
  onRequestCreate,
  onChangeStatus,
  now,
}: CardWalletDeckProps) {
  const [flipped, setFlipped] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<{
    card: CardRecord;
    nextStatus: "active" | "frozen" | "cancelled";
  } | null>(null);

  if (loading) {
    return (
      <Card padding="lg" className="space-y-5">
        <div className="flex gap-2.5 overflow-hidden">
          <Skeleton className="h-16 w-44 shrink-0 rounded-2xl" />
          <Skeleton className="h-16 w-44 shrink-0 rounded-2xl" />
        </div>
        <Skeleton className="aspect-[1.586/1] w-full max-w-[380px] rounded-2xl mx-auto" />
        <Skeleton className="h-12 w-full rounded-xl" />
      </Card>
    );
  }

  if (error) {
    return (
      <Card padding="lg">
        <AlertBanner
          tone="danger"
          title="Erro ao carregar cartões"
          description={error}
          action={
            onRetry ? (
              <Button size="sm" variant="outline" onClick={onRetry}>
                <RefreshCw className="h-3.5 w-3.5" /> Tentar novamente
              </Button>
            ) : undefined
          }
        />
      </Card>
    );
  }

  if (cards.length === 0) {
    return (
      <EmptyState
        icon={<CreditCard className="h-5 w-5" />}
        title="Nenhum cartão disponível"
        description="Ainda não existem cartões configurados nesta conta. Cria um cartão virtual ou regista um pedido físico conceptual para começar."
        action={
          onRequestCreate ? (
            <Button onClick={onRequestCreate}>
              <Plus className="h-4 w-4" /> Criar cartão conceptual
            </Button>
          ) : undefined
        }
      />
    );
  }

  const activeCard =
    cards.find((c) => c.id === selectedId) ?? cards[0];
  const effectiveStatus = resolveCardEffectiveStatus(activeCard, now);
  const statusMeta = CARD_STATUS_DISPLAY[effectiveStatus];
  const linkedAccount = accounts.find((a) => a.id === activeCard.accountId);
  const cardCurrency: CurrencyCode = resolveCardCurrency(
    activeCard,
    accounts,
    "EUR"
  );
  const canToggleFreeze =
    effectiveStatus === "active" || effectiveStatus === "frozen";
  const canCancel = effectiveStatus !== "cancelled";

  async function executeConfirmedStatusChange() {
    if (!confirmAction || !onChangeStatus) return;
    const { card, nextStatus } = confirmAction;
    setConfirmAction(null);
    await onChangeStatus(card, nextStatus);
  }

  return (
    <div className="space-y-4">
      {/* Apple Wallet–inspired Horizontal Card Selector Rail */}
      <div
        className="flex items-stretch gap-2.5 overflow-x-auto pb-1.5 -mx-1 px-1"
        role="tablist"
        aria-label="Cartões na carteira digital WALK"
      >
        {cards.map((card) => {
          const isSelected = card.id === activeCard.id;
          const eff = resolveCardEffectiveStatus(card, now);
          const meta = CARD_STATUS_DISPLAY[eff];
          const cur = resolveCardCurrency(card, accounts, "EUR");
          return (
            <button
              key={card.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => {
                onSelect(card.id);
                setFlipped(false);
              }}
              className={`group flex shrink-0 items-center gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition-all duration-150 ${
                isSelected
                  ? "border-walk-green bg-walk-surface shadow-walk-sm ring-1 ring-walk-green/25"
                  : "border-walk-border bg-walk-surface/70 hover:border-walk-border-strong hover:bg-walk-surface"
              }`}
            >
              <span
                className={`flex h-9 w-14 shrink-0 flex-col justify-between rounded-lg border bg-gradient-to-br p-1.5 shadow-walk-xs ${MINI_SWATCH[card.tier]} ${
                  eff !== "active" ? "opacity-70 saturate-50" : ""
                }`}
                aria-hidden="true"
              >
                <span className="flex items-center justify-between">
                  <span className="h-1.5 w-3 rounded-sm bg-current opacity-60" />
                  <span className="text-[7px] font-bold opacity-80">{cur}</span>
                </span>
                <span className="font-mono text-[8px] leading-none tracking-tight opacity-95">
                  ••{card.last4}
                </span>
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="truncate max-w-[130px] text-xs font-bold text-walk-ink">
                    {card.label}
                  </p>
                </div>
                <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-walk-ink-muted">
                  {card.kind === "virtual" ? (
                    <Smartphone className="h-3 w-3 shrink-0" aria-hidden="true" />
                  ) : (
                    <CreditCard className="h-3 w-3 shrink-0" aria-hidden="true" />
                  )}
                  <span className="font-mono">•••• {card.last4}</span>
                  <span>·</span>
                  <span
                    className={
                      eff === "active"
                        ? "text-walk-green-text font-semibold"
                        : eff === "frozen"
                          ? "text-walk-warning font-semibold"
                          : eff === "cancelled"
                            ? "text-walk-danger font-semibold"
                            : "text-walk-ink-muted font-semibold"
                    }
                  >
                    {meta.label}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Featured 3D Stage & Primary Wallet Controls */}
      <Card
        padding="none"
        className="overflow-hidden border-walk-border bg-walk-surface"
      >
        {/* Deep Forest Premium Showcase Stage */}
        <div className="walk-balance-hero relative px-5 sm:px-7 py-6 sm:py-7 text-white space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <StatusBadge tone={statusMeta.tone}>{statusMeta.label}</StatusBadge>
              <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-white/90">
                {activeCard.kind === "virtual" ? "Cartão virtual" : "Cartão físico"} ·{" "}
                {cardCurrency}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setFlipped((v) => !v)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 text-xs font-semibold text-white hover:bg-white/15 transition-colors"
            >
              <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
              {flipped ? "Ver frente" : "Ver verso"}
            </button>
          </div>

          <div className="flex justify-center py-1">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={activeCard.id}
                initial={{ opacity: 0.4, scale: 0.97, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0.4, scale: 0.97, y: -6 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className="w-full flex justify-center"
              >
                <WalkCardVisual
                  tier={activeCard.tier}
                  material={activeCard.material}
                  accent={activeCard.accent}
                  holderName={activeCard.holderName}
                  last4={activeCard.last4}
                  expiryDisplay={activeCard.expiryDisplay}
                  label={activeCard.label}
                  status={activeCard.status}
                  isExpired={effectiveStatus === "expired"}
                  currency={cardCurrency}
                  kind={activeCard.kind}
                  flipped={flipped}
                />
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Status Context Message */}
          <p className="text-center text-xs text-white/75 max-w-md mx-auto">
            {statusMeta.shortDesc}
          </p>

          {/* Primary Action Bar */}
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setDetailsOpen((v) => !v)}
              aria-expanded={detailsOpen}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 text-xs font-semibold text-white hover:bg-white/18 transition-colors"
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              {detailsOpen ? "Ocultar detalhes" : "Detalhes autorizados"}
            </button>

            {canToggleFreeze && (
              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  setConfirmAction({
                    card: activeCard,
                    nextStatus:
                      effectiveStatus === "frozen" ? "active" : "frozen",
                  })
                }
                className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                  effectiveStatus === "frozen"
                    ? "bg-walk-green text-white hover:bg-walk-green-hover"
                    : "border border-white/15 bg-white/10 text-white hover:bg-white/18"
                }`}
              >
                {effectiveStatus === "frozen" ? (
                  <>
                    <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                    Desbloquear
                  </>
                ) : (
                  <>
                    <Snowflake className="h-3.5 w-3.5" aria-hidden="true" />
                    Bloquear
                  </>
                )}
              </button>
            )}

            <Link
              href={`/app/transferencias?accountId=${encodeURIComponent(activeCard.accountId)}`}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 text-xs font-semibold text-white hover:bg-white/18 transition-colors"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              Enviar ({cardCurrency})
            </Link>

            {canCancel && (
              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  setConfirmAction({
                    card: activeCard,
                    nextStatus: "cancelled",
                  })
                }
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-red-400/30 bg-red-500/15 px-3.5 text-xs font-semibold text-red-100 hover:bg-red-500/25 transition-colors disabled:opacity-50"
              >
                <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                Cancelar cartão
              </button>
            )}
          </div>
        </div>

        {/* Authorized Details Expandable Drawer (Never exposes PAN/CVV) */}
        <AnimatePresence initial={false}>
          {detailsOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
              className="overflow-hidden border-t border-walk-border bg-walk-surface-alt/70"
            >
              <div className="p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-walk-ink-muted flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-walk-green-text" />
                    Dados autorizados do cartão
                  </p>
                  <span className="text-[11px] text-walk-ink-muted font-mono">
                    ID · {activeCard.id.slice(0, 12)}
                  </span>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl border border-walk-border bg-walk-surface p-3">
                    <dt className="text-walk-ink-muted">Titular autorizado</dt>
                    <dd className="mt-0.5 font-bold text-walk-ink">
                      {activeCard.holderName}
                    </dd>
                  </div>
                  <div className="rounded-xl border border-walk-border bg-walk-surface p-3">
                    <dt className="text-walk-ink-muted">Identificação mascarada</dt>
                    <dd className="mt-0.5 font-mono font-bold text-walk-ink tabular-nums">
                      •••• •••• •••• {activeCard.last4}
                    </dd>
                  </div>
                  <div className="rounded-xl border border-walk-border bg-walk-surface p-3">
                    <dt className="text-walk-ink-muted">Validade & Categoria</dt>
                    <dd className="mt-0.5 font-semibold text-walk-ink">
                      <span className="font-mono">{activeCard.expiryDisplay}</span> ·{" "}
                      {TIER_LABEL[activeCard.tier]}
                    </dd>
                  </div>
                  <div className="rounded-xl border border-walk-border bg-walk-surface p-3">
                    <dt className="text-walk-ink-muted">Conta associada</dt>
                    <dd className="mt-0.5 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-bold text-walk-ink">
                        <CurrencyBadge currency={cardCurrency} size="sm" />
                        {cardCurrency}
                      </span>
                      {linkedAccount && (
                        <span className="font-mono font-semibold text-walk-ink-secondary tabular-nums">
                          {formatMinorMoney(
                            linkedAccount.availableMinor,
                            linkedAccount.currency,
                            { masked: hideBalances }
                          )}
                        </span>
                      )}
                    </dd>
                  </div>
                </dl>

                <div className="rounded-xl border border-walk-border bg-walk-info-bg/50 px-3.5 py-2.5 flex items-start gap-2.5 text-[11px] text-walk-ink-secondary leading-relaxed">
                  <Lock className="h-3.5 w-3.5 shrink-0 mt-0.5 text-walk-info" />
                  <p>
                    <strong className="text-walk-ink">
                      Credenciais completas protegidas:
                    </strong>{" "}
                    número completo (PAN), código CVV e rede de pagamento externa não
                    são expostos nem simulados. A adição ao Apple Pay / Google Pay e a
                    emissão bancária real dependem de integração futura com emissor
                    certificado.
                  </p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Expired Card Explicit Guidance Banner */}
        {effectiveStatus === "expired" && (
          <div className="border-t border-walk-border bg-walk-warning-bg/70 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-start gap-2.5 text-walk-ink">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-walk-warning" />
              <p>
                Este cartão expirou em{" "}
                <strong className="font-mono">{activeCard.expiryDisplay}</strong>.
                Cria um novo cartão virtual ou físico para continuar a efetuar
                operações.
              </p>
            </div>
            {onRequestCreate && (
              <Button size="sm" onClick={onRequestCreate}>
                <Plus className="h-3.5 w-3.5" /> Novo cartão
              </Button>
            )}
          </div>
        )}

        {/* Cancelled Card Guidance */}
        {effectiveStatus === "cancelled" && (
          <div className="border-t border-walk-border bg-walk-danger-bg/60 px-5 py-3.5 flex items-start gap-2.5 text-xs text-walk-ink">
            <Info className="h-4 w-4 shrink-0 mt-0.5 text-walk-danger" />
            <p>
              Cartão cancelado permanentemente. O histórico de operações continua
              disponível para consulta e auditoria.
            </p>
          </div>
        )}
      </Card>

      {/* Explicit Confirmation Modal for Sensitive Card Actions */}
      <Modal
        open={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        size="sm"
        title={
          confirmAction?.nextStatus === "frozen"
            ? "Confirmar bloqueio do cartão"
            : confirmAction?.nextStatus === "active"
              ? "Confirmar desbloqueio do cartão"
              : "Cancelar cartão permanentemente"
        }
        description={
          confirmAction
            ? `${confirmAction.card.label} · •••• ${confirmAction.card.last4}`
            : undefined
        }
      >
        {confirmAction && (
          <div className="space-y-4">
            <div
              className={`rounded-2xl border p-4 text-xs leading-relaxed ${
                confirmAction.nextStatus === "cancelled"
                  ? "border-walk-danger/30 bg-walk-danger-bg text-walk-ink"
                  : "border-walk-border bg-walk-surface-alt text-walk-ink-secondary"
              }`}
            >
              {confirmAction.nextStatus === "frozen" && (
                <p>
                  Ao bloquear temporariamente este cartão, todos os pagamentos
                  associados ficam suspensos até decidires desbloqueá-lo. Esta ação é
                  registada no histórico de auditoria.
                </p>
              )}
              {confirmAction.nextStatus === "active" && (
                <p>
                  O cartão volta a ficar ativo respeitando os limites diários, mensais
                  e canais de utilização configurados.
                </p>
              )}
              {confirmAction.nextStatus === "cancelled" && (
                <p>
                  <strong className="text-walk-danger">Ação irreversível:</strong>{" "}
                  um cartão cancelado não pode ser reativado. A conta associada e os
                  movimentos anteriores permanecem intactos.
                </p>
              )}
            </div>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmAction(null)}
              >
                Voltar
              </Button>
              <Button
                type="button"
                variant={
                  confirmAction.nextStatus === "cancelled"
                    ? "danger"
                    : "primary"
                }
                loading={saving}
                onClick={() => void executeConfirmedStatusChange()}
              >
                {confirmAction.nextStatus === "frozen"
                  ? "Bloquear agora"
                  : confirmAction.nextStatus === "active"
                    ? "Desbloquear cartão"
                    : "Confirmar cancelamento"}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
