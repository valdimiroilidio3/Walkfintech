"use client";

import { useState } from "react";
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
  const [localMaskDigits, setLocalMaskDigits] = useState(false);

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

  return (
    <Card padding="md" className="flex flex-col justify-between gap-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-walk-ink">Carteira WALK</h2>
          <p className="text-xs text-walk-ink-muted">
            {cards.length}{" "}
            {cards.length === 1 ? "cartão associado" : "cartões associados"}
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setFlipped((v) => !v)}
            aria-pressed={flipped}
            aria-label={flipped ? "Ver frente do cartão" : "Ver verso do cartão"}
            title={flipped ? "Ver frente" : "Ver verso"}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-walk-border bg-walk-surface-alt text-walk-ink-secondary hover:text-walk-ink hover:border-walk-border-strong transition-colors"
          >
            <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setLocalMaskDigits((v) => !v)}
            aria-pressed={maskDigits}
            aria-label={
              maskDigits ? "Mostrar últimos dígitos" : "Ocultar últimos dígitos"
            }
            title={maskDigits ? "Mostrar dígitos" : "Ocultar dígitos"}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-walk-border bg-walk-surface-alt text-walk-ink-secondary hover:text-walk-ink hover:border-walk-border-strong transition-colors"
          >
            {maskDigits ? (
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
          <Link
            href={`/app/cartoes?cardId=${encodeURIComponent(selected.id)}`}
            className="ml-1 text-xs font-semibold text-walk-ink-secondary hover:text-walk-ink underline underline-offset-4 shrink-0"
          >
            Gerir cartão
          </Link>
        </div>
      </div>

      {/* Interactive 3D Visual Card Stage */}
      <div className="flex justify-center py-1">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={selected.id}
            initial={
              prefersReducedMotion
                ? false
                : { opacity: 0.55, y: 6, scale: 0.985 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              prefersReducedMotion
                ? undefined
                : { opacity: 0.55, y: -4, scale: 0.985 }
            }
            transition={{ duration: prefersReducedMotion ? 0 : 0.18, ease: "easeOut" }}
            className="w-full flex justify-center"
          >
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
              disposableUsesCount={selected.disposableUsesCount}
              flipped={flipped}
              maskSensitive={maskDigits}
              compact
            />
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Miniature Card Selector Rail */}
      {cards.length > 1 && (
        <div
          className="flex items-stretch gap-2 overflow-x-auto pb-1 -mx-1 px-1"
          role="tablist"
          aria-label="Selecionar cartão na carteira"
        >
          {cards.map((card, idx) => {
            const active = idx === safeIndex;
            const cStatus = resolveCardEffectiveStatus(card);
            const spec = getCardVariantSpec(card.tier);
            return (
              <button
                key={card.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setActiveIndex(idx);
                  setFlipped(false);
                }}
                className={`group flex shrink-0 items-center gap-2.5 rounded-2xl border px-3 py-2 text-left transition-all duration-150 ${
                  active
                    ? "border-walk-ink bg-walk-surface-elevated shadow-walk-xs"
                    : "border-walk-border bg-walk-surface-alt/70 hover:border-walk-border-strong"
                }`}
              >
                <span
                  className="flex h-7 w-10 shrink-0 flex-col justify-between rounded-md p-1"
                  style={{
                    background: spec.swatchBackground,
                    color: spec.swatchText,
                    border: `1px solid ${spec.swatchBorder}`,
                  }}
                  aria-hidden="true"
                >
                  <WalkBrandMark variant="card" size={8} decorative />
                  <span className="font-mono text-[7px] leading-none tracking-tighter opacity-90">
                    {maskDigits ? "••••" : card.last4}
                  </span>
                </span>
                <div className="min-w-0">
                  <p className="truncate max-w-[104px] text-xs font-bold text-walk-ink">
                    {card.label}
                  </p>
                  <p className="text-[10px] text-walk-ink-muted flex items-center gap-1">
                    {card.kind === "virtual" ? (
                      <Smartphone className="h-2.5 w-2.5" aria-hidden="true" />
                    ) : (
                      <WalkIcon name="cards" size={10} />
                    )}
                    <span className="font-mono">
                      {maskDigits ? "••••" : `••${card.last4}`}
                    </span>
                    {cStatus !== "active" && (
                      <span className="text-walk-warning font-semibold">
                        · {CARD_STATUS_DISPLAY[cStatus].label}
                      </span>
                    )}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Card Status, Linked Account Currency & Spending Capacity */}
      <div className="rounded-2xl border border-walk-border bg-walk-surface-alt p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <StatusBadge tone={statusMeta.tone}>{statusMeta.label}</StatusBadge>
            <span className="text-walk-ink-muted truncate">
              {selected.kind === "virtual" ? "Virtual" : "Físico"} · ••••{" "}
              {maskDigits ? "••••" : selected.last4}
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
        <div className="space-y-2.5 pt-0.5">
          <ProgressMetric
            value={hideBalances ? "••%" : `${spentPct}%`}
            label={`${formatMinorMoney(selected.spentThisMonthMinor, cardCurrency, {
              masked: hideBalances,
            })} de ${formatMinorMoney(selected.monthlyLimitMinor, cardCurrency, {
              masked: hideBalances,
            })} do limite mensal`}
            percent={spentPct}
          />
          <div className="flex items-center justify-between text-[11px] gap-2 text-walk-ink-muted">
            <span className="inline-flex items-center gap-1.5">
              <CurrencyBadge currency={cardCurrency} size="sm" />
              <span>
                {linkedAccount
                  ? `Disponível: ${formatMinorMoney(linkedAccount.availableMinor, cardCurrency, { masked: hideBalances })}`
                  : `Moeda ${cardCurrency}`}
              </span>
            </span>
            <span className="font-mono font-medium tabular-nums text-walk-ink-secondary">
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
