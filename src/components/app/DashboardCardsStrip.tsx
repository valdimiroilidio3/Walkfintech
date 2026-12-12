"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  Eye,
  EyeOff,
  Lock,
  Plus,
  RefreshCw,
  RotateCw,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { WalkBrandMark } from "@/components/brand/WalkBrandMark";
import { WalkIcon } from "@/components/brand/WalkIcon";
import { WalkCard } from "@/components/cards/WalkCard";
import { CurrencyBadge } from "@/components/brand/CurrencyBadge";
import {
  AlertBanner,
  Button,
  Card,
  EmptyState,
  ProgressMetric,
  Skeleton,
  StatusBadge,
} from "@/components/ui/primitives";
import { getCardColorPreset } from "@/lib/card-catalog";
import { getCardVariantSpec } from "@/lib/design-tokens";
import { formatMinorMoney } from "@/lib/money";
import {
  CARD_STATUS_DISPLAY,
  resolveCardCurrency,
  resolveCardEffectiveStatus,
} from "@/lib/wallet-helpers";
import type { AccountSummary, CardRecord, CurrencyCode } from "@/lib/types";

interface DashboardCardsStripProps {
  cards: CardRecord[];
  accounts?: AccountSummary[];
  fallbackCurrency?: CurrencyCode;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  hideBalances?: boolean;
}

export function DashboardCardsStrip({
  cards,
  accounts = [],
  fallbackCurrency = "EUR",
  loading = false,
  error = null,
  onRetry,
  hideBalances = false,
}: DashboardCardsStripProps) {
  const prefersReducedMotion = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [localMaskDigits, setLocalMaskDigits] = useState(false);
  const [tilt, setTilt] = useState({ rotateX: 0, rotateY: 0, glareX: 50, glareY: 50 });

  const handleCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion || e.pointerType === "touch") return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    setTilt({
      rotateX: (0.5 - y) * 10,
      rotateY: (x - 0.5) * 12,
      glareX: x * 100,
      glareY: y * 100,
    });
  };

  const resetCardTilt = () => {
    setTilt({ rotateX: 0, rotateY: 0, glareX: 50, glareY: 50 });
  };

  const maskDigits = hideBalances || localMaskDigits;

  if (loading) {
    return (
      <Card padding="md" className="space-y-4">
        <div className="flex items-center justify-between">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-4 w-20" />
        </div>
        <Skeleton className="aspect-[1.586/1] w-full max-w-[340px] rounded-2xl mx-auto" />
        <Skeleton className="h-14 w-full rounded-xl" />
      </Card>
    );
  }

  if (error) {
    return (
      <Card padding="md" className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-walk-ink">Carteira WALK</h2>
            <p className="text-xs text-walk-ink-muted">
              Cartões virtuais e físicos associados
            </p>
          </div>
          <Link
            href="/app/cartoes"
            className="text-xs font-semibold text-walk-ink-secondary hover:text-walk-ink underline underline-offset-4"
          >
            Abrir carteira
          </Link>
        </div>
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
      <Card padding="md" className="flex flex-col justify-between">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-sm font-bold text-walk-ink">Cartões WALK</h2>
            <p className="text-xs text-walk-ink-muted">
              Físicos e virtuais ligados às tuas contas
            </p>
          </div>
        </div>
        <EmptyState
          icon={<WalkIcon name="cards" size={20} />}
          title="Sem cartões emitidos"
          description="Cria o teu primeiro cartão virtual ou físico WALK com controlo instantâneo de limites."
          action={
            <Link href="/app/cartoes">
              <Button size="sm">
                <Plus className="h-4 w-4" /> Criar cartão
              </Button>
            </Link>
          }
        />
      </Card>
    );
  }

  const safeIndex = Math.min(activeIndex, cards.length - 1);
  const selected = cards[safeIndex];
  const effectiveStatus = resolveCardEffectiveStatus(selected);
  const statusMeta = CARD_STATUS_DISPLAY[effectiveStatus];
  const linkedAccount = accounts.find((a) => a.id === selected.accountId);
  const cardCurrency: CurrencyCode = resolveCardCurrency(
    selected,
    accounts,
    fallbackCurrency
  );
  const remainingLimitMinor = Math.max(
    0,
    selected.monthlyLimitMinor - selected.spentThisMonthMinor
  );
  const spentPct =
    selected.monthlyLimitMinor > 0
      ? Math.min(
          100,
          Math.round(
            (selected.spentThisMonthMinor / selected.monthlyLimitMinor) * 100
          )
        )
      : 0;

  function selectCardByIndex(nextIdx: number) {
    setActiveIndex(nextIdx);
    setFlipped(false);
    const btn = tabRefs.current[nextIdx];
    if (btn) {
      btn.focus();
      btn.scrollIntoView({
        behavior: prefersReducedMotion ? "auto" : "smooth",
        block: "nearest",
        inline: "nearest",
      });
    }
  }

  function handleSelectorKeyDown(e: KeyboardEvent<HTMLButtonElement>, idx: number) {
    if (cards.length < 2) return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      selectCardByIndex((idx + 1) % cards.length);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      selectCardByIndex((idx - 1 + cards.length) % cards.length);
    } else if (e.key === "Home") {
      e.preventDefault();
      selectCardByIndex(0);
    } else if (e.key === "End") {
      e.preventDefault();
      selectCardByIndex(cards.length - 1);
    }
  }

  return (
    <Card
      padding="md"
      className="flex flex-col justify-between gap-4 sm:gap-5 w-full max-w-full min-w-0 overflow-hidden"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
        <div className="min-w-0">
          <h2 className="walk-section-title text-walk-ink">
            Carteira WALK
          </h2>
          <p className="mt-0.5 text-xs text-walk-ink-muted">
            {cards.length}{" "}
            {cards.length === 1 ? "cartão associado" : "cartões associados"}
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setFlipped((v) => !v)}
            aria-pressed={flipped}
            aria-label={flipped ? "Ver frente do cartão" : "Ver verso do cartão"}
            title={flipped ? "Ver frente" : "Ver verso"}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-walk-ink-secondary hover:bg-walk-muted/65 hover:text-walk-ink transition-colors"
          >
            <RotateCw className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setLocalMaskDigits((v) => !v)}
            aria-pressed={maskDigits}
            aria-label={
              maskDigits ? "Mostrar últimos dígitos" : "Ocultar últimos dígitos"
            }
            title={maskDigits ? "Mostrar dígitos" : "Ocultar dígitos"}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-walk-ink-secondary hover:bg-walk-muted/65 hover:text-walk-ink transition-colors"
          >
            {maskDigits ? (
              <Eye className="h-4 w-4" aria-hidden="true" />
            ) : (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
          <Link
            href={`/app/cartoes?cardId=${encodeURIComponent(selected.id)}`}
            className="inline-flex min-h-[40px] items-center rounded-xl px-2.5 text-xs font-semibold text-walk-green-text hover:bg-walk-green-soft/70 transition-colors shrink-0"
          >
            Gerir
          </Link>
        </div>
      </div>

      {/* Interactive 3D Visual Card Stage — full fluid width with real ISO aspect-ratio */}
      <div className="w-full min-w-0 flex justify-center py-1 sm:py-2">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={selected.id}
            initial={
              prefersReducedMotion
                ? false
                : { opacity: 0.55, y: 6, scale: 0.985 }
            }
            animate={{
              opacity: 1,
              y: 0,
              scale: 1,
              rotateX: prefersReducedMotion ? 0 : tilt.rotateX,
              rotateY: prefersReducedMotion ? 0 : tilt.rotateY,
            }}
            exit={
              prefersReducedMotion
                ? undefined
                : { opacity: 0.55, y: -4, scale: 0.985 }
            }
            transition={{ type: "spring", stiffness: 260, damping: 24 }}
            onPointerMove={handleCardPointerMove}
            onPointerLeave={resetCardTilt}
            style={{ transformPerspective: 1000, transformStyle: "preserve-3d" }}
            className="relative w-full min-w-0 flex justify-center"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-10 rounded-2xl transition-opacity duration-300"
              style={{
                background: `radial-gradient(circle at ${tilt.glareX}% ${tilt.glareY}%, rgba(163, 230, 53, 0.16), transparent 55%)`,
                opacity: tilt.rotateX === 0 && tilt.rotateY === 0 ? 0 : 1,
              }}
            />
            <WalkCard
              tier={selected.tier}
              material={selected.material}
              accent={selected.accent}
              holderName={selected.holderName}
              last4={selected.last4}
              expiryDisplay={selected.expiryDisplay}
              label={selected.label}
              status={selected.status}
              isExpired={effectiveStatus === "expired"}
              currency={cardCurrency}
              kind={selected.kind}
              network={selected.network}
              cardFunction={selected.cardFunction}
              planTier={selected.planTier}
              colorPreset={selected.colorPreset}
              customText={selected.customText}
              customIcon={selected.customIcon}
              customIconPosition={selected.customIconPosition}
              customImageData={selected.customImageData}
              customImageOpacity={selected.customImageOpacity}
              studioDesign={selected.studioDesign}
              contactlessEnabled={selected.contactlessEnabled}
              disposableUsesCount={selected.disposableUsesCount}
              flipped={flipped}
              maskSensitive={maskDigits}
              minimalFace
              compact
            />
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Accessible Horizontal Card Carousel — peeking next card, scroll confined to strip */}
      {cards.length > 1 && (
        <div className="w-full max-w-full min-w-0 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-walk-ink-muted">
            <span className="font-medium">Selecionar cartão</span>
            <span className="font-mono tabular-nums">
              {safeIndex + 1}/{cards.length}
            </span>
          </div>
          <div
            data-testid="dashboard-card-selector-rail"
            className="no-scrollbar flex w-full max-w-full min-w-0 items-stretch gap-2.5 overflow-x-auto overscroll-x-contain snap-x snap-mandatory scroll-px-1 pb-1.5"
            role="tablist"
            aria-label="Selecionar cartão na carteira"
          >
            {cards.map((card, idx) => {
              const active = idx === safeIndex;
              const cStatus = resolveCardEffectiveStatus(card);
              const spec = getCardVariantSpec(card.tier);
              const preset = getCardColorPreset(
                card.studioDesign?.colorPreset ?? card.colorPreset
              );
              return (
                <button
                  key={card.id}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  tabIndex={active ? 0 : -1}
                  onKeyDown={(e) => handleSelectorKeyDown(e, idx)}
                  onClick={() => {
                    setActiveIndex(idx);
                    setFlipped(false);
                  }}
                  className={`group flex w-[78%] min-w-[205px] max-w-[250px] sm:w-auto sm:min-w-[210px] shrink-0 snap-start items-center gap-3 rounded-2xl border px-3.5 py-2.5 min-h-[56px] text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green ${
                    active
                      ? "border-walk-green bg-walk-surface-elevated shadow-walk-xs ring-1 ring-walk-green/20"
                      : "border-walk-border bg-walk-surface-alt/70 hover:border-walk-border-strong"
                  }`}
                >
                  <span
                    className="flex h-8 w-12 shrink-0 flex-col justify-between rounded-md p-1.5"
                    style={{
                      background: preset ? preset.surfaceGradient : spec.swatchBackground,
                      color: preset ? preset.textPrimary : spec.swatchText,
                      border: `1px solid ${preset ? preset.borderColor : spec.swatchBorder}`,
                    }}
                    aria-hidden="true"
                  >
                    <WalkBrandMark variant="card" size={8} decorative />
                    <span className="font-mono text-[7px] leading-none tracking-tighter opacity-90">
                      {maskDigits ? "••••" : card.last4}
                    </span>
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-walk-ink">
                      {card.label}
                    </p>
                    <p className="mt-0.5 text-[11px] text-walk-ink-muted flex items-center gap-1 truncate">
                      {card.kind === "disposable" ? (
                        <RefreshCw className="h-3 w-3 shrink-0 text-walk-green-text" aria-hidden="true" />
                      ) : card.kind === "virtual" ? (
                        <Smartphone className="h-3 w-3 shrink-0" aria-hidden="true" />
                      ) : (
                        <WalkIcon name="cards" size={11} />
                      )}
                      <span className="font-mono shrink-0">
                        {maskDigits ? "••••" : `••${card.last4}`}
                      </span>
                      {cStatus !== "active" && (
                        <span className="text-walk-warning font-semibold truncate">
                          · {CARD_STATUS_DISPLAY[cStatus].label}
                        </span>
                      )}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Card Status, Linked Account Currency & Spending Capacity — clean architectural footer without box-in-box */}
      <div className="w-full min-w-0 border-t border-walk-border/75 pt-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <StatusBadge tone={statusMeta.tone}>{statusMeta.label}</StatusBadge>
            <span className="text-walk-ink-muted truncate">
              {selected.kind === "disposable"
                ? "Descartável"
                : selected.kind === "virtual"
                  ? "Virtual"
                  : "Físico"}{" "}
              · •••• {maskDigits ? "••••" : selected.last4}
            </span>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-walk-ink-muted shrink-0">
            {effectiveStatus === "frozen" ? (
              <>
                <Lock className="h-3 w-3 text-walk-warning" /> Pausado
              </>
            ) : effectiveStatus === "expired" ||
              effectiveStatus === "cancelled" ? (
              <>
                <AlertTriangle className="h-3 w-3 text-walk-danger" /> Inativo
              </>
            ) : (
              <>
                <ShieldCheck className="h-3 w-3 text-walk-green-text" />{" "}
                Protegido
              </>
            )}
          </span>
        </div>

        {/* Linked account balance & spending limit */}
        <div className="w-full min-w-0 space-y-2.5">
          <ProgressMetric
            size="sm"
            value={hideBalances ? "••%" : `${spentPct}%`}
            label={`${formatMinorMoney(selected.spentThisMonthMinor, cardCurrency, {
              masked: hideBalances,
            })} de ${formatMinorMoney(selected.monthlyLimitMinor, cardCurrency, {
              masked: hideBalances,
            })} do limite mensal`}
            percent={spentPct}
          />
          <div className="flex flex-col min-[380px]:flex-row min-[380px]:items-center justify-between text-xs gap-1.5 text-walk-ink-muted min-w-0">
            <span className="inline-flex items-center gap-1.5 min-w-0">
              <CurrencyBadge currency={cardCurrency} size="sm" />
              <span className="truncate">
                {linkedAccount
                  ? `Disponível: ${formatMinorMoney(linkedAccount.availableMinor, cardCurrency, { masked: hideBalances })}`
                  : `Moeda ${cardCurrency}`}
              </span>
            </span>
            <span className="font-mono font-medium tabular-nums text-walk-ink-secondary shrink-0">
              Restante:{" "}
              {formatMinorMoney(remainingLimitMinor, cardCurrency, {
                masked: hideBalances,
              })}
            </span>
          </div>
        </div>
      </div>
    </Card>
  );
}
