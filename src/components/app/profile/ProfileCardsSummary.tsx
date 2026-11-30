"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Palette,
  Plus,
  RefreshCw,
  RotateCw,
} from "lucide-react";
import { useAppContext } from "@/components/app/AppContext";
import { WalkIcon } from "@/components/brand/WalkIcon";
import { WalkCard } from "@/components/cards/WalkCard";
import {
  AlertBanner,
  Button,
  EmptyState,
  Skeleton,
  StatusBadge,
} from "@/components/ui/primitives";
import { getCardVariantSpec } from "@/lib/design-tokens";
import {
  CARD_STATUS_DISPLAY,
  fetchJsonWithTimeout,
  resolveCardCurrency,
  resolveCardEffectiveStatus,
} from "@/lib/wallet-helpers";
import type { AccountSummary, CardRecord } from "@/lib/types";

/**
 * Self-contained real-data card summary embedded on /app/perfil so the
 * account holder can inspect their associated 3D WALK card, flip front/back,
 * hide digits, or jump directly to full management on /app/cartoes.
 */
export function ProfileCardsSummary() {
  const { user, hideBalances, dataVersion, markSessionExpired } =
    useAppContext();

  const [cards, setCards] = useState<CardRecord[]>([]);
  const [accounts, setAccounts] = useState<AccountSummary[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [localMask, setLocalMask] = useState(false);

  const maskDigits = hideBalances || localMask;

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError(null);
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
      return;
    }

    if (!cRes.ok) {
      setError(cRes.error);
      setLoading(false);
      return;
    }

    setCards(Array.isArray(cRes.data.cards) ? cRes.data.cards : []);
    if (aRes.ok) {
      setAccounts(Array.isArray(aRes.data.accounts) ? aRes.data.accounts : []);
    }
    setLoading(false);
  }, [markSessionExpired]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary, dataVersion]);

  const safeIndex =
    cards.length > 0 ? Math.min(activeIndex, cards.length - 1) : 0;
  const primaryCard = cards[safeIndex] ?? null;

  return (
    <section
      aria-labelledby="heading-cartoes-perfil"
      data-testid="profile-cards-summary"
      className="rounded-3xl border border-walk-border/85 bg-walk-surface shadow-walk-xs overflow-hidden"
    >
      <div className="p-5 sm:p-6 border-b border-walk-border/75 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2
            id="heading-cartoes-perfil"
            className="text-base font-bold text-walk-ink flex items-center gap-2"
          >
            <WalkIcon name="cards" size={18} className="text-walk-green-text" />
            Cartões associados ao titular
          </h2>
          <p className="text-xs text-walk-ink-secondary mt-0.5">
            Pré-visualização dos cartões ligados à tua conta WALK.
          </p>
        </div>

        <Link
          href="/app/cartoes"
          className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold text-walk-green-text hover:underline shrink-0"
        >
          Gerir carteira completa
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      <div className="p-5 sm:p-7">
        {loading ? (
          <div className="flex flex-col lg:flex-row items-center gap-6">
            <Skeleton className="aspect-[1.586/1] w-full max-w-[390px] rounded-2xl" />
            <div className="flex-1 w-full space-y-3">
              <Skeleton className="h-5 w-44" />
              <Skeleton className="h-4 w-60" />
              <Skeleton className="h-10 w-52 rounded-xl" />
            </div>
          </div>
        ) : error ? (
          <AlertBanner
            tone="danger"
            title="Não foi possível carregar os cartões"
            description={error}
            action={
              <Button size="sm" variant="outline" onClick={() => void loadSummary()}>
                <RefreshCw className="h-3.5 w-3.5" /> Tentar novamente
              </Button>
            }
          />
        ) : !primaryCard ? (
          <EmptyState
            icon={<WalkIcon name="cards" size={20} />}
            title="Sem cartões associados"
            description="Ainda não configuraste um cartão virtual ou físico nesta conta."
            action={
              <Link href="/app/cartoes">
                <Button size="sm">
                  <Plus className="h-4 w-4" /> Criar cartão conceptual
                </Button>
              </Link>
            }
          />
        ) : (
          (() => {
            const spec = getCardVariantSpec(primaryCard.tier);
            const effectiveStatus = resolveCardEffectiveStatus(primaryCard);
            const statusMeta = CARD_STATUS_DISPLAY[effectiveStatus];
            const currency = resolveCardCurrency(
              primaryCard,
              accounts,
              user.displayCurrency
            );
            return (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
                <div className="lg:col-span-6 space-y-3 min-w-0">
                  <div className="w-full max-w-[400px] mx-auto lg:mx-0">
                    <WalkCard
                      tier={primaryCard.tier}
                      material={primaryCard.material}
                      accent={primaryCard.accent}
                      holderName={primaryCard.holderName}
                      last4={primaryCard.last4}
                      expiryDisplay={primaryCard.expiryDisplay}
                      label={primaryCard.label}
                      status={primaryCard.status}
                      isExpired={effectiveStatus === "expired"}
                      currency={currency}
                      kind={primaryCard.kind}
                      network={primaryCard.network}
                      cardFunction={primaryCard.cardFunction}
                      planTier={primaryCard.planTier}
                      colorPreset={primaryCard.colorPreset}
                      customText={primaryCard.customText}
                      customIcon={primaryCard.customIcon}
                      customIconPosition={primaryCard.customIconPosition}
                      customImageData={primaryCard.customImageData}
                      customImageOpacity={primaryCard.customImageOpacity}
                      studioDesign={primaryCard.studioDesign}
                      contactlessEnabled={primaryCard.contactlessEnabled}
                      disposableUsesCount={primaryCard.disposableUsesCount}
                      flipped={flipped}
                      maskSensitive={maskDigits}
                      minimalFace
                    />
                  </div>

                  {cards.length > 1 && (
                    <div className="flex items-center justify-center lg:justify-start gap-2.5 pt-1">
                      <button
                        type="button"
                        aria-label="Cartão anterior"
                        onClick={() => {
                          setFlipped(false);
                          setActiveIndex((prev) =>
                            prev === 0 ? cards.length - 1 : prev - 1
                          );
                        }}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-walk-border bg-walk-surface-alt text-walk-ink-secondary hover:border-walk-border-strong hover:text-walk-ink transition-colors"
                      >
                        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <div className="flex items-center gap-1.5">
                        {cards.map((c, idx) => (
                          <button
                            key={c.id}
                            type="button"
                            aria-label={`Selecionar ${c.label}`}
                            aria-current={idx === safeIndex ? "true" : undefined}
                            onClick={() => {
                              setFlipped(false);
                              setActiveIndex(idx);
                            }}
                            className={`h-1.5 rounded-full transition-all ${
                              idx === safeIndex
                                ? "w-5 bg-walk-green"
                                : "w-1.5 bg-walk-border-strong hover:bg-walk-ink-muted"
                            }`}
                          />
                        ))}
                      </div>
                      <button
                        type="button"
                        aria-label="Cartão seguinte"
                        onClick={() => {
                          setFlipped(false);
                          setActiveIndex((prev) => (prev + 1) % cards.length);
                        }}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-walk-border bg-walk-surface-alt text-walk-ink-secondary hover:border-walk-border-strong hover:text-walk-ink transition-colors"
                      >
                        <ChevronRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <span className="font-mono text-[11px] text-walk-ink-muted tabular-nums">
                        {safeIndex + 1}/{cards.length}
                      </span>
                    </div>
                  )}
                </div>

                <div className="lg:col-span-6 w-full space-y-4 min-w-0">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge tone={statusMeta.tone}>
                        {statusMeta.label}
                      </StatusBadge>
                      <span className="text-sm font-bold text-walk-ink truncate">
                        {primaryCard.label}
                      </span>
                    </div>
                    <p className="text-xs text-walk-ink-muted">
                      {spec.name} ({spec.edition}) ·{" "}
                      {primaryCard.kind === "disposable"
                        ? "Descartável"
                        : primaryCard.kind === "virtual"
                          ? "Virtual"
                          : "Físico"}{" "}
                      · {currency}
                    </p>
                  </div>

                  <p className="text-xs text-walk-ink-secondary leading-relaxed">
                    {cards.length === 1
                      ? "Tens 1 cartão associado a esta conta."
                      : `Tens ${cards.length} cartões associados a esta conta.`}{" "}
                    Titular registado:{" "}
                    <strong className="text-walk-ink">{primaryCard.holderName}</strong>{" "}
                    ·{" "}
                    <span className="font-mono tabular-nums">
                      •••• {maskDigits ? "••••" : primaryCard.last4}
                    </span>
                    .
                  </p>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="min-h-[40px]"
                      onClick={() => setFlipped((v) => !v)}
                    >
                      <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                      {flipped ? "Ver frente" : "Ver verso"}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="min-h-[40px]"
                      onClick={() => setLocalMask((v) => !v)}
                    >
                      {maskDigits ? (
                        <>
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          Mostrar dígitos
                        </>
                      ) : (
                        <>
                          <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                          Ocultar dígitos
                        </>
                      )}
                    </Button>
                    {primaryCard.status !== "cancelled" && (
                      <Link
                        href={`/app/cartoes/personalizar/${encodeURIComponent(primaryCard.id)}`}
                      >
                        <Button type="button" size="sm" variant="outline" className="min-h-[40px]">
                          <Palette className="h-3.5 w-3.5 text-walk-green-text" aria-hidden="true" />
                          Personalizar
                        </Button>
                      </Link>
                    )}
                    <Link href={`/app/cartoes?cardId=${encodeURIComponent(primaryCard.id)}`}>
                      <Button type="button" size="sm" className="min-h-[40px]">
                        Abrir controlos
                      </Button>
                    </Link>
                  </div>
                </div>
              </div>
            );
          })()
        )}
      </div>
    </section>
  );
}
