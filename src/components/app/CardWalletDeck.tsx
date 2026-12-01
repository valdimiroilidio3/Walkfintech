"use client";

import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  EyeOff,
  Info,
  Lock,
  Plus,
  RefreshCw,
  RotateCw,
  ShieldCheck,
} from "lucide-react";
import { WalkIcon } from "@/components/brand/WalkIcon";
import { WalkCard } from "@/components/cards/WalkCard";
import { WalkCardActions } from "@/components/cards/WalkCardActions";
import { WalkWalletCardSelector } from "@/components/cards/WalkCardSelector";
import { useMobileCardTilt } from "@/hooks/useMobileCardTilt";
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
import {
  CARD_FORMAT_SPECS,
  CARD_FUNCTION_SPECS,
  CARD_NETWORK_SPECS,
  CARD_PLAN_CATALOG,
  getCardColorPreset,
} from "@/lib/card-catalog";
import { CARD_MATERIAL_META, getCardVariantSpec } from "@/lib/design-tokens";
import { formatMinorMoney } from "@/lib/money";
import {
  CARD_STATUS_DISPLAY,
  resolveCardCurrency,
  resolveCardEffectiveStatus,
} from "@/lib/wallet-helpers";
import type {
  AccountSummary,
  AuthorizedCardRevealData,
  CardRecord,
  CurrencyCode,
} from "@/lib/types";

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
  onRegenerateDisposable?: (
    card: CardRecord,
    reason: "manual" | "simulated_purchase"
  ) => Promise<void> | void;
  secondaryColumn?: ReactNode;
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
  onRegenerateDisposable,
  secondaryColumn,
  now,
}: CardWalletDeckProps) {
  const prefersReducedMotion = useReducedMotion();
  const [flipped, setFlipped] = useState(false);
  const mobileTilt = useMobileCardTilt();
  const [localMaskSensitive, setLocalMaskSensitive] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [revealedNumbers, setRevealedNumbers] =
    useState<AuthorizedCardRevealData | null>(null);
  const [revealLoading, setRevealLoading] = useState(false);
  const [revealError, setRevealError] = useState<string | null>(null);
  const [revealSecondsLeft, setRevealSecondsLeft] = useState(0);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [liveStatusMessage, setLiveStatusMessage] = useState<string>("");
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchStartXRef = useRef<number | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    card: CardRecord;
    nextStatus: "active" | "frozen" | "cancelled";
  } | null>(null);

  const maskSensitive = hideBalances || localMaskSensitive;

  const hideRevealedNumbers = useCallback((announce = false) => {
    setRevealedNumbers(null);
    setRevealError(null);
    setRevealSecondsLeft(0);
    setCopiedField(null);
    if (announce) {
      setLiveStatusMessage("Números do cartão ocultados.");
    }
  }, []);

  // Controlled exposure timeout: automatically hides authorized card numbers
  // once the server-issued TTL expires and clears memory on unmount.
  useEffect(() => {
    if (!revealedNumbers) return;
    const expiresMs = Date.parse(revealedNumbers.expiresAt);
    if (!Number.isFinite(expiresMs)) return;

    const tick = () => {
      const remaining = Math.max(0, Math.ceil((expiresMs - Date.now()) / 1000));
      setRevealSecondsLeft(remaining);
      if (remaining <= 0) {
        setRevealedNumbers(null);
        setCopiedField(null);
        setLiveStatusMessage("Visualização temporária terminada; dados ocultados.");
      }
    };

    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [revealedNumbers]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleCopyValue = useCallback(
    async (field: string, value: string, label: string) => {
      if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) {
        return;
      }
      try {
        await navigator.clipboard.writeText(value);
        setCopiedField(field);
        setLiveStatusMessage(`${label} copiado para a área de transferência.`);
        if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
        copyTimerRef.current = setTimeout(() => {
          setCopiedField(null);
        }, 2000);
      } catch {
        // Clipboard access denied by browser policy; keep UI calm without leaking data.
      }
    },
    []
  );

  if (loading) {
    return (
      <Card padding="lg" className="space-y-5">
        <div className="flex gap-2.5 overflow-hidden">
          <Skeleton className="h-16 w-44 shrink-0 rounded-2xl" />
          <Skeleton className="h-16 w-44 shrink-0 rounded-2xl" />
        </div>
        <Skeleton className="aspect-[1.586/1] w-full max-w-[392px] rounded-2xl mx-auto" />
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
        icon={<WalkIcon name="cards" size={20} />}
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

  const activeIndex = Math.max(
    0,
    cards.findIndex((c) => c.id === selectedId)
  );
  const activeCard = cards[activeIndex] ?? cards[0];
  const activeSpec = getCardVariantSpec(activeCard.tier);
  const effectiveStatus = resolveCardEffectiveStatus(activeCard, now);
  const statusMeta = CARD_STATUS_DISPLAY[effectiveStatus];
  const linkedAccount = accounts.find((a) => a.id === activeCard.accountId);
  const cardCurrency: CurrencyCode = resolveCardCurrency(
    activeCard,
    accounts,
    "EUR"
  );
  const monthlySpentPct = Math.min(
    100,
    Math.round(
      (activeCard.spentThisMonthMinor /
        Math.max(1, activeCard.monthlyLimitMinor)) *
        100
    )
  );
  const linkedAccountTail = linkedAccount?.accountNumber
    ? linkedAccount.accountNumber.replace(/\s+/g, "").slice(-4)
    : null;
  const activeRevealed =
    revealedNumbers &&
    revealedNumbers.cardId === activeCard.id &&
    !hideBalances
      ? revealedNumbers
      : null;

  function selectCardById(cardId: string) {
    onSelect(cardId);
    setFlipped(false);
    hideRevealedNumbers();
  }

  function stepCard(delta: -1 | 1) {
    if (cards.length <= 1) return;
    const nextIdx = (activeIndex + delta + cards.length) % cards.length;
    selectCardById(cards[nextIdx].id);
  }

  async function handleToggleNumbers() {
    if (activeRevealed) {
      hideRevealedNumbers(true);
      return;
    }

    setRevealLoading(true);
    setRevealError(null);
    try {
      const res = await fetch(
        `/api/cards/${encodeURIComponent(activeCard.id)}/reveal`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          cache: "no-store",
        }
      );
      const data = await res.json();
      if (!res.ok || !data.details) {
        setRevealError(
          data.error ||
            "Não foi possível autorizar a visualização dos números do cartão."
        );
        return;
      }
      setLocalMaskSensitive(false);
      setRevealedNumbers(data.details as AuthorizedCardRevealData);
      setRevealSecondsLeft(data.details.ttlSeconds ?? 60);
      setLiveStatusMessage(
        "Dados autorizados do cartão apresentados temporariamente."
      );
    } catch {
      setRevealError(
        "Falha de ligação ao validar a autorização para visualizar os dados."
      );
    } finally {
      setRevealLoading(false);
    }
  }

  async function executeConfirmedStatusChange() {
    if (!confirmAction || !onChangeStatus) return;
    const { card, nextStatus } = confirmAction;
    setConfirmAction(null);
    hideRevealedNumbers();
    await onChangeStatus(card, nextStatus);
  }

  const cardControlColumn = (
    <Card
      padding="none"
      data-testid="walk-card-control-column"
      className="overflow-hidden rounded-3xl border border-walk-border/85 bg-walk-surface shadow-walk-xs min-w-0 w-full max-w-full"
    >
      {/* Calm Architectural Studio Stage (card pops cleanly off crisp mineral surface) */}
      <div
        data-testid="walk-card-showcase-stage"
        tabIndex={cards.length > 1 ? 0 : undefined}
        aria-label={`Cartão selecionado: ${activeCard.label}`}
        onKeyDown={(e) => {
          if (cards.length <= 1) return;
          if (e.key === "ArrowRight") {
            e.preventDefault();
            stepCard(1);
          } else if (e.key === "ArrowLeft") {
            e.preventDefault();
            stepCard(-1);
          }
        }}
        className="relative border-b border-walk-border/70 bg-walk-surface-alt/75 dark:bg-[#0D1612] px-4 sm:px-6 pt-5 pb-6 space-y-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-walk-green"
      >
        {/* Mobile-First Compact Status & Available Balance Summary */}
        {linkedAccount && (
          <div
            data-testid="walk-card-mobile-summary"
            className="sm:hidden flex items-center justify-between gap-3 rounded-2xl border border-walk-border bg-walk-surface-elevated/85 px-3.5 py-2.5"
          >
            <div className="min-w-0">
              <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-walk-ink-muted">
                Saldo disponível ({linkedAccount.currency})
              </p>
              <p className="text-lg font-bold tabular-nums text-walk-ink leading-tight mt-0.5">
                {formatMinorMoney(
                  linkedAccount.availableMinor,
                  linkedAccount.currency,
                  { masked: maskSensitive }
                )}
              </p>
            </div>
            <div className="flex flex-col items-end gap-1 shrink-0">
              <StatusBadge
                tone={
                  effectiveStatus === "active"
                    ? "success"
                    : effectiveStatus === "frozen"
                      ? "warning"
                      : "danger"
                }
              >
                {effectiveStatus === "active"
                  ? "Ativo"
                  : effectiveStatus === "frozen"
                    ? "Congelado"
                    : effectiveStatus === "cancelled"
                      ? "Cancelado"
                      : "Expirado"}
              </StatusBadge>
              <a
                href="#cartoes-limits"
                className="text-[11px] font-semibold text-walk-green-text hover:underline"
              >
                Gerir limites
              </a>
            </div>
          </div>
        )}

        {/* Crisp Card Title + Status + Reveal Countdown + Interactive Flip Button */}
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <h2 className="text-sm sm:text-[15px] font-bold text-walk-ink tracking-tight truncate max-w-[210px] sm:max-w-[260px]">
                {activeCard.label}
              </h2>
              <StatusBadge tone={statusMeta.tone}>{statusMeta.label}</StatusBadge>
            </div>
            <p className="text-[11px] font-medium text-walk-ink-muted">
              {activeSpec.name} — {activeSpec.edition} ·{" "}
              {activeCard.kind === "disposable"
                ? "Descartável"
                : activeCard.kind === "virtual"
                  ? "Virtual"
                  : "Físico"}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeRevealed && (
              <button
                type="button"
                data-testid="walk-card-stage-hide-numbers"
                onClick={() => hideRevealedNumbers(true)}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-walk-green/35 bg-walk-green-soft px-3 py-1 text-[11px] font-semibold text-walk-green-text hover:bg-walk-green/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green transition-colors tabular-nums"
              >
                <Clock className="h-3 w-3" aria-hidden="true" />
                <span>{revealSecondsLeft}s</span>
                <span aria-hidden="true">·</span>
                <span>Ocultar</span>
              </button>
            )}
            <button
              type="button"
              data-testid="walk-card-stage-flip"
              aria-pressed={flipped}
              aria-label={flipped ? "Mostrar frente do cartão" : "Mostrar verso do cartão"}
              onClick={() => setFlipped((f) => !f)}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-walk-border/85 bg-walk-surface px-3 py-1 text-[11px] font-semibold text-walk-ink-secondary hover:border-walk-border-strong hover:text-walk-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green transition-colors"
            >
              <RotateCw className="h-3 w-3" aria-hidden="true" />
              <span>{flipped ? "Verso" : "Frente"}</span>
            </button>
            {mobileTilt.supported &&
              !mobileTilt.prefersReducedMotion &&
              mobileTilt.permissionState !== "denied" && (
                <button
                  type="button"
                  data-testid="walk-card-mobile-sensor-toggle"
                  onClick={() => void mobileTilt.toggleSensor()}
                  aria-pressed={mobileTilt.enabled}
                  className={`sm:hidden inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-medium transition-colors min-h-[34px] ${
                    mobileTilt.enabled
                      ? "border-walk-green/45 bg-walk-green/15 text-walk-green-text"
                      : "border-walk-border bg-walk-surface text-walk-ink-muted hover:text-walk-ink"
                  }`}
                >
                  <span>{mobileTilt.enabled ? "Sensor 3D ativo" : "Sensor 3D"}</span>
                </button>
              )}
          </div>
        </div>

        {/* Floating 3D Centerpiece Card (1.586:1 physical ratio + Swipeable on Mobile + Desktop Liquid Cursor Reveal) */}
        <div
          className="flex flex-col items-center gap-3.5 py-2 sm:py-3"
          onTouchStart={(e) => {
            touchStartXRef.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (touchStartXRef.current === null || cards.length <= 1) return;
            const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
            const dx = endX - touchStartXRef.current;
            touchStartXRef.current = null;
            if (Math.abs(dx) >= 44) {
              stepCard(dx < 0 ? 1 : -1);
            }
          }}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeCard.id}
              initial={
                prefersReducedMotion
                  ? false
                  : { opacity: 0.45, scale: 0.98, y: 6 }
              }
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={
                prefersReducedMotion
                  ? undefined
                  : { opacity: 0.45, scale: 0.98, y: -4 }
              }
              transition={{
                duration: prefersReducedMotion ? 0 : 0.2,
                ease: "easeOut",
              }}
              className={`w-full flex justify-center ${
                prefersReducedMotion
                  ? ""
                  : "transition-[filter,opacity] duration-300"
              } ${effectiveStatus === "frozen" ? "saturate-[0.8]" : ""}`}
            >
              <WalkCard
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
                network={activeCard.network}
                cardFunction={activeCard.cardFunction}
                planTier={activeCard.planTier}
                colorPreset={activeCard.colorPreset}
                customText={activeCard.customText}
                customIcon={activeCard.customIcon}
                customIconPosition={activeCard.customIconPosition}
                customImageData={activeCard.customImageData}
                customImageOpacity={activeCard.customImageOpacity}
                studioDesign={activeCard.studioDesign}
                contactlessEnabled={activeCard.contactlessEnabled}
                disposableUsesCount={activeCard.disposableUsesCount}
                flipped={flipped}
                maskSensitive={maskSensitive}
                revealedPan={
                  activeRevealed?.fullPanAvailable
                    ? activeRevealed.fullPan ?? null
                    : null
                }
                revealedCvv={
                  activeRevealed?.cvvAvailable
                    ? activeRevealed.cvv ?? null
                    : null
                }
                isNumbersRevealed={Boolean(activeRevealed)}
                isDemoMode={Boolean(activeRevealed?.isDemoMode)}
                sensorTilt={mobileTilt.sensorTilt}
                showcase
              />
            </motion.div>
          </AnimatePresence>

          {/* Opay-Style Carousel Position Indicators + Quick Previous/Next Arrows */}
          {cards.length > 1 && (
            <div
              data-testid="walk-card-carousel-dots"
              className="flex items-center justify-center gap-3 pt-0.5"
            >
              <button
                type="button"
                aria-label="Cartão anterior"
                onClick={() => stepCard(-1)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-walk-border/80 bg-walk-surface text-walk-ink-secondary hover:border-walk-border-strong hover:text-walk-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green transition-colors"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>

              <div
                className="flex items-center gap-1.5"
                role="group"
                aria-label="Indicadores de posição dos cartões"
              >
                {cards.map((c, idx) => {
                  const isCurrent = idx === activeIndex;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      aria-label={`Cartão ${idx + 1} de ${cards.length}: ${c.label}`}
                      aria-current={isCurrent ? "true" : undefined}
                      onClick={() => selectCardById(c.id)}
                      className={`h-2 rounded-full transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green focus-visible:ring-offset-2 ${
                        isCurrent
                          ? "w-6 bg-walk-green"
                          : "w-2 bg-walk-border-strong hover:bg-walk-ink-muted"
                      }`}
                    />
                  );
                })}
              </div>

              <button
                type="button"
                aria-label="Cartão seguinte"
                onClick={() => stepCard(1)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-walk-border/80 bg-walk-surface text-walk-ink-secondary hover:border-walk-border-strong hover:text-walk-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green transition-colors"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        {/* Swissquote Linked Account Pill right below the Card */}
        <div className="flex flex-col items-center gap-2">
          <div
            data-testid="walk-card-linked-account"
            className="inline-flex max-w-full items-center gap-2 rounded-full border border-walk-border/80 bg-walk-surface px-3 py-1 text-[11px] font-medium text-walk-ink-secondary shadow-walk-xs"
          >
            <CurrencyBadge currency={cardCurrency} size="sm" />
            <span className="truncate">
              Conta associada {cardCurrency}
              {linkedAccountTail
                ? ` · •••• ${maskSensitive ? "••••" : linkedAccountTail}`
                : ""}
            </span>
          </div>

          {/* Subtle Network / Plan / Format Identity Chips */}
          {(activeCard.network || activeCard.planTier || activeCard.kind === "disposable") && (
            <div className="flex flex-wrap items-center justify-center gap-1.5 text-[10.5px]">
              {activeCard.network && (
                <span className="rounded-full border border-walk-border/80 bg-walk-surface px-2.5 py-0.5 font-semibold text-walk-ink">
                  {CARD_NETWORK_SPECS[activeCard.network].name} ·{" "}
                  {CARD_FUNCTION_SPECS[activeCard.cardFunction ?? "debit"].label}
                </span>
              )}
              {activeCard.planTier && (
                <span className="rounded-full border border-walk-border/80 bg-walk-surface px-2.5 py-0.5 font-medium text-walk-ink-secondary">
                  Plano {CARD_PLAN_CATALOG[activeCard.planTier].name}
                </span>
              )}
              <span className="rounded-full border border-walk-border/80 bg-walk-surface px-2.5 py-0.5 font-medium text-walk-ink-muted">
                {CARD_FORMAT_SPECS[activeCard.kind].name}
              </span>
            </div>
          )}
        </div>

        {/* Disposable Virtual Card Auto-Regeneration Strip */}
        {activeCard.kind === "disposable" &&
          effectiveStatus === "active" &&
          onRegenerateDisposable && (
            <div className="rounded-2xl border border-walk-green/30 bg-walk-green-soft/60 dark:bg-[#00291F]/80 p-3.5 space-y-2.5">
              <div className="space-y-0.5">
                <p className="text-xs font-semibold flex items-center gap-1.5 text-walk-green-text">
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Cartão descartável · Auto-regeneração ativa
                </p>
                <p className="text-[11px] text-walk-ink-secondary">
                  Os dados regeneram-se após cada compra online. Regenerações:{" "}
                  <strong className="font-mono text-walk-ink tabular-nums">
                    {activeCard.disposableUsesCount ?? 0}
                  </strong>
                  .
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    onRegenerateDisposable(activeCard, "simulated_purchase")
                  }
                  className="rounded-xl bg-walk-green hover:bg-walk-green-hover disabled:opacity-50 px-3 py-1.5 text-xs font-semibold text-[#FAFBF9] transition-colors"
                >
                  Simular compra & regenerar
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => onRegenerateDisposable(activeCard, "manual")}
                  className="rounded-xl border border-walk-border bg-walk-surface hover:bg-walk-surface-alt disabled:opacity-50 px-3 py-1.5 text-xs font-semibold text-walk-ink transition-colors"
                >
                  Regenerar dados
                </button>
              </div>
            </div>
          )}
      </div>

      {/* Swissquote Monthly Spent vs Monthly Limit Meter + Primary 2-Action Bar + Stacked Settings */}
      <div className="p-5 sm:p-6 space-y-5">
        {/* Monthly Spent / Limit Progress Bar */}
        <div
          data-testid="walk-card-monthly-meter"
          className="space-y-2.5"
        >
          <div className="h-2 w-full overflow-hidden rounded-full bg-walk-muted">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                monthlySpentPct >= 95
                  ? "bg-walk-danger"
                  : monthlySpentPct >= 80
                    ? "bg-walk-warning"
                    : "bg-walk-green"
              }`}
              style={{ width: `${hideBalances ? 0 : monthlySpentPct}%` }}
            />
          </div>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-walk-ink-muted">
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full ${
                    monthlySpentPct >= 95
                      ? "bg-walk-danger"
                      : monthlySpentPct >= 80
                        ? "bg-walk-warning"
                        : "bg-walk-green"
                  }`}
                />
                <span>Gasto mensal</span>
              </p>
              <p className="mt-0.5 font-mono text-sm font-bold text-walk-ink tabular-nums">
                {formatMinorMoney(activeCard.spentThisMonthMinor, cardCurrency, {
                  masked: hideBalances,
                })}
              </p>
            </div>
            <div className="text-right min-w-0">
              <p className="text-[11px] font-medium text-walk-ink-muted">
                Limite mensal
              </p>
              <p className="mt-0.5 font-mono text-sm font-bold text-walk-ink tabular-nums">
                {formatMinorMoney(activeCard.monthlyLimitMinor, cardCurrency, {
                  masked: hideBalances,
                })}
              </p>
            </div>
          </div>
        </div>

        {/* Accessible Swissquote Action Controls (2 Bold Primary Buttons + Clean Settings List) */}
        <WalkCardActions
          variant="swissquote"
          accountId={activeCard.accountId}
          currency={cardCurrency}
          effectiveStatus={effectiveStatus}
          flipped={flipped}
          onToggleFlip={() => setFlipped((v) => !v)}
          sensitiveHidden={maskSensitive}
          onToggleSensitive={() => {
            setLocalMaskSensitive((v) => {
              const next = !v;
              if (next) hideRevealedNumbers();
              return next;
            });
          }}
          detailsOpen={detailsOpen}
          onToggleDetails={() => setDetailsOpen((v) => !v)}
          numbersRevealed={Boolean(activeRevealed)}
          numbersLoading={revealLoading}
          onToggleNumbers={handleToggleNumbers}
          customizeHref={`/app/cartoes/personalizar/${encodeURIComponent(activeCard.id)}`}
          hasDraft={Boolean(activeCard.studioDraft)}
          saving={saving}
          onRequestFreezeToggle={
            onChangeStatus
              ? () =>
                  setConfirmAction({
                    card: activeCard,
                    nextStatus:
                      effectiveStatus === "frozen" ? "active" : "frozen",
                  })
              : undefined
          }
          onRequestCancel={
            onChangeStatus
              ? () =>
                  setConfirmAction({
                    card: activeCard,
                    nextStatus: "cancelled",
                  })
              : undefined
          }
        />

        {revealError && (
          <div
            role="alert"
            className="rounded-xl border border-walk-danger/35 bg-walk-danger-bg px-3.5 py-2.5 text-xs text-walk-danger flex items-center justify-between gap-3"
          >
            <span>{revealError}</span>
            <button
              type="button"
              onClick={() => setRevealError(null)}
              className="shrink-0 text-[11px] font-semibold underline"
            >
              Fechar
            </button>
          </div>
        )}
      </div>

      {/* Controlled "Ver números" Authorized Panel (Time-Bounded, Copyable, Zero Fake PAN/CVV) */}
      <AnimatePresence initial={false}>
        {activeRevealed && (
          <motion.div
            data-testid="walk-card-numbers-panel"
            initial={
              prefersReducedMotion ? false : { height: 0, opacity: 0, y: -4 }
            }
            animate={{ height: "auto", opacity: 1, y: 0 }}
            exit={
              prefersReducedMotion ? undefined : { height: 0, opacity: 0, y: -4 }
            }
            transition={{
              duration: prefersReducedMotion ? 0 : 0.22,
              ease: "easeOut",
            }}
            className="overflow-hidden border-t border-walk-border bg-walk-surface-alt/50"
          >
            <div className="p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-walk-green-text">
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    Credenciais autorizadas
                  </span>
                  {activeRevealed.isDemoMode && (
                    <span className="rounded-full border border-walk-green/25 bg-walk-green-soft px-2 py-0.5 text-[10.5px] font-semibold text-walk-green-text">
                      Demo · PCI
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className="inline-flex items-center gap-1 text-[11px] font-mono tabular-nums text-walk-ink-muted"
                    aria-live="off"
                  >
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    {revealSecondsLeft}s
                  </span>
                  <button
                    type="button"
                    onClick={() => hideRevealedNumbers(true)}
                    className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-walk-border bg-walk-surface px-2.5 text-xs font-semibold text-walk-ink hover:border-walk-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green transition-colors"
                  >
                    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    Ocultar
                  </button>
                </div>
              </div>

              {/* Controlled exposure TTL bar */}
              <div
                aria-hidden="true"
                className="h-1 w-full overflow-hidden rounded-full bg-walk-muted"
              >
                <div
                  className="h-full rounded-full bg-walk-green transition-[width] duration-700 ease-linear"
                  style={{
                    width: `${Math.max(
                      0,
                      Math.min(
                        100,
                        Math.round(
                          (revealSecondsLeft /
                            Math.max(1, activeRevealed.ttlSeconds || 60)) *
                            100
                        )
                      )
                    )}%`,
                  }}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Protected Card Number */}
                <div className="rounded-xl border border-walk-border bg-walk-surface p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-medium text-walk-ink-muted">
                      Número do cartão
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyValue(
                          "last4",
                          activeRevealed.fullPanAvailable && activeRevealed.fullPan
                            ? activeRevealed.fullPan
                            : activeRevealed.last4,
                          activeRevealed.fullPanAvailable && activeRevealed.fullPan
                            ? "Número do cartão"
                            : "Últimos 4 dígitos"
                        )
                      }
                      aria-label={
                        activeRevealed.fullPanAvailable && activeRevealed.fullPan
                          ? "Copiar número completo do cartão"
                          : "Copiar últimos 4 dígitos do cartão"
                      }
                      className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold text-walk-green-text hover:bg-walk-green-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green transition-colors"
                    >
                      {copiedField === "last4" ? (
                        <>
                          <Check className="h-3 w-3" aria-hidden="true" />
                          Copiado
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" aria-hidden="true" />
                          {activeRevealed.fullPanAvailable && activeRevealed.fullPan
                            ? "Copiar PAN"
                            : "Últimos 4"}
                        </>
                      )}
                    </button>
                  </div>
                  <p className="font-mono text-sm font-semibold tabular-nums text-walk-ink">
                    {activeRevealed.fullPanAvailable && activeRevealed.fullPan
                      ? activeRevealed.fullPan
                      : activeRevealed.maskedPan}
                  </p>
                  <p className="text-[11px] text-walk-ink-muted leading-snug">
                    {activeRevealed.fullPanNotice}
                  </p>
                </div>

                {/* Expiry Date */}
                <div className="rounded-xl border border-walk-border bg-walk-surface p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-medium text-walk-ink-muted">
                      Validade
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyValue(
                          "expiry",
                          activeRevealed.expiryDisplay,
                          "Validade"
                        )
                      }
                      aria-label="Copiar validade do cartão"
                      className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold text-walk-green-text hover:bg-walk-green-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green transition-colors"
                    >
                      {copiedField === "expiry" ? (
                        <>
                          <Check className="h-3 w-3" aria-hidden="true" />
                          Copiado
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" aria-hidden="true" />
                          Copiar
                        </>
                      )}
                    </button>
                  </div>
                  <p className="font-mono text-sm font-semibold tabular-nums text-walk-ink">
                    {activeRevealed.expiryDisplay}
                  </p>
                  <p className="text-[11px] text-walk-ink-muted">
                    Formato MM/AA autorizado
                  </p>
                </div>

                {/* Protected CVV */}
                <div className="rounded-xl border border-walk-border bg-walk-surface p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-medium text-walk-ink-muted">
                      Código de segurança (CVV)
                    </p>
                    <Lock
                      className="h-3.5 w-3.5 text-walk-ink-muted"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="font-mono text-sm font-semibold tabular-nums text-walk-ink">
                    {activeRevealed.cvvAvailable && activeRevealed.cvv
                      ? `CVV ${activeRevealed.cvv}`
                      : "CVV •••"}
                  </p>
                  <p className="text-[11px] text-walk-ink-muted leading-snug">
                    {activeRevealed.cvvNotice}
                  </p>
                </div>

                {/* Card Holder */}
                <div className="rounded-xl border border-walk-border bg-walk-surface p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-medium text-walk-ink-muted">
                      Titular
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyValue(
                          "holder",
                          activeRevealed.holderName,
                          "Nome do titular"
                        )
                      }
                      aria-label="Copiar nome do titular do cartão"
                      className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold text-walk-green-text hover:bg-walk-green-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green transition-colors"
                    >
                      {copiedField === "holder" ? (
                        <>
                          <Check className="h-3 w-3" aria-hidden="true" />
                          Copiado
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" aria-hidden="true" />
                          Copiar
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-sm font-semibold text-walk-ink truncate">
                    {activeRevealed.holderName}
                  </p>
                  <p className="text-[11px] text-walk-ink-muted">
                    {activeRevealed.network
                      ? `${CARD_NETWORK_SPECS[activeRevealed.network].name} · ${CARD_FUNCTION_SPECS[activeRevealed.cardFunction].label}`
                      : CARD_FORMAT_SPECS[activeRevealed.kind].name}
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Authorized Details Expandable Drawer (Never exposes PAN/CVV) */}
      <AnimatePresence initial={false}>
        {detailsOpen && (
          <motion.div
            initial={prefersReducedMotion ? false : { height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={prefersReducedMotion ? undefined : { height: 0, opacity: 0 }}
            transition={{
              duration: prefersReducedMotion ? 0 : 0.18,
              ease: "easeOut",
            }}
            className="overflow-hidden border-t border-walk-border bg-walk-surface-alt/65"
          >
            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-walk-ink flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-walk-ink-secondary" />
                  Dados autorizados do cartão
                </p>
                <span className="text-[11px] text-walk-ink-muted font-mono">
                  ID · {activeCard.id.slice(0, 12)}
                </span>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:gap-px bg-walk-border rounded-xl border border-walk-border overflow-hidden text-xs">
                <div className="bg-walk-surface p-3.5">
                  <dt className="text-walk-ink-muted">Titular autorizado</dt>
                  <dd className="mt-0.5 font-bold text-walk-ink">
                    {activeCard.holderName}
                  </dd>
                </div>
                <div className="bg-walk-surface p-3.5">
                  <dt className="text-walk-ink-muted">Rede & Função</dt>
                  <dd className="mt-0.5 font-bold text-walk-ink">
                    {activeCard.network
                      ? `${CARD_NETWORK_SPECS[activeCard.network].name} · ${CARD_FUNCTION_SPECS[activeCard.cardFunction ?? "debit"].label}`
                      : CARD_FUNCTION_SPECS[activeCard.cardFunction ?? "debit"].label}
                  </dd>
                </div>
                <div className="bg-walk-surface p-3.5">
                  <dt className="text-walk-ink-muted">Identificação mascarada</dt>
                  <dd className="mt-0.5 font-mono font-bold text-walk-ink tabular-nums">
                    •••• •••• •••• {maskSensitive ? "••••" : activeCard.last4}
                  </dd>
                </div>
                <div className="bg-walk-surface p-3.5">
                  <dt className="text-walk-ink-muted">Plano, Formato & Material</dt>
                  <dd className="mt-0.5 font-semibold text-walk-ink">
                    {CARD_PLAN_CATALOG[activeCard.planTier ?? "standard"].name} ·{" "}
                    {CARD_FORMAT_SPECS[activeCard.kind].shortLabel} ·{" "}
                    {CARD_MATERIAL_META[activeCard.material]?.label ?? activeCard.material}
                  </dd>
                </div>
                <div className="bg-walk-surface p-3.5">
                  <dt className="text-walk-ink-muted">Validade & Personalização</dt>
                  <dd className="mt-0.5 font-semibold text-walk-ink">
                    <span className="font-mono">
                      {maskSensitive ? "••/••" : activeCard.expiryDisplay}
                    </span>{" "}
                    · {getCardColorPreset(activeCard.colorPreset)?.name ?? activeSpec.name}
                    {activeCard.customText ? ` · "${activeCard.customText}"` : ""}
                  </dd>
                </div>
                <div className="bg-walk-surface p-3.5">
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
                          { masked: maskSensitive }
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
  );

  return (
    <div className="space-y-5">
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {liveStatusMessage}
      </div>

      {/* Keyboard-Accessible Responsive Card Selector Rail */}
      <WalkWalletCardSelector
        cards={cards}
        accounts={accounts}
        selectedId={activeCard.id}
        maskSensitive={maskSensitive}
        now={now}
        onSelect={selectCardById}
      />

      {/* Swissquote 2-Column Split when secondaryColumn is provided; standalone Card Column otherwise */}
      {secondaryColumn ? (
        <div
          data-testid="cartoes-swissquote-grid"
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start w-full max-w-full min-w-0"
        >
          <div className="min-w-0 w-full max-w-full lg:col-span-6 xl:col-span-5">
            {cardControlColumn}
          </div>
          <div className="min-w-0 w-full max-w-full lg:col-span-6 xl:col-span-7 space-y-5">
            {secondaryColumn}
          </div>
        </div>
      ) : (
        cardControlColumn
      )}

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
            ? `${confirmAction.card.label} · •••• ${
                maskSensitive ? "••••" : confirmAction.card.last4
              }`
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
