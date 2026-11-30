"use client";

import { useRef, type KeyboardEvent } from "react";
import { RefreshCw, Smartphone } from "lucide-react";
import { WalkBrandMark } from "@/components/brand/WalkBrandMark";
import { WalkIcon } from "@/components/brand/WalkIcon";
import { getCardColorPreset } from "@/lib/card-catalog";
import {
  getCardVariantSpec,
  WALK_CARD_VARIANT_LIST,
} from "@/lib/design-tokens";
import {
  CARD_STATUS_DISPLAY,
  resolveCardCurrency,
  resolveCardEffectiveStatus,
} from "@/lib/wallet-helpers";
import type { AccountSummary, CardDesignVariant, CardRecord } from "@/lib/types";
import { cn } from "@/lib/utils";

export interface WalkWalletCardSelectorProps {
  cards: CardRecord[];
  accounts: AccountSummary[];
  selectedId: string;
  onSelect: (cardId: string) => void;
  maskSensitive?: boolean;
  now?: Date;
  ariaLabel?: string;
}

/**
 * Keyboard-accessible horizontal card selector rail for real user cards.
 * Displays an edition-accurate miniature swatch, card type, currency,
 * masked/hidden digits, and real effective card status.
 */
export function WalkWalletCardSelector({
  cards,
  accounts,
  selectedId,
  onSelect,
  maskSensitive = false,
  now,
  ariaLabel = "Cartões na carteira digital WALK",
}: WalkWalletCardSelectorProps) {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  function selectAndFocus(nextIndex: number) {
    const nextCard = cards[nextIndex];
    if (!nextCard) return;
    onSelect(nextCard.id);
    tabRefs.current[nextIndex]?.focus();
  }

  function handleKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (cards.length < 2) return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      selectAndFocus((index + 1) % cards.length);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      selectAndFocus((index - 1 + cards.length) % cards.length);
    } else if (e.key === "Home") {
      e.preventDefault();
      selectAndFocus(0);
    } else if (e.key === "End") {
      e.preventDefault();
      selectAndFocus(cards.length - 1);
    }
  }

  const useDesktopGrid = cards.length <= 6;

  return (
    <div
      data-testid="walk-wallet-selector"
      className={cn(
        "flex w-full max-w-full min-w-0 items-stretch gap-3 overflow-x-auto overscroll-x-contain snap-x snap-mandatory scroll-px-1 pb-1.5",
        useDesktopGrid &&
          "md:grid md:grid-cols-2 xl:grid-cols-3 md:overflow-visible md:pb-0"
      )}
      role="tablist"
      aria-label={ariaLabel}
    >
      {cards.map((card, index) => {
        const isSelected = card.id === selectedId;
        const eff = resolveCardEffectiveStatus(card, now);
        const meta = CARD_STATUS_DISPLAY[eff];
        const cur = resolveCardCurrency(card, accounts, "EUR");
        const spec = getCardVariantSpec(card.tier);
        const effectivePresetId = card.studioDesign?.colorPreset ?? card.colorPreset;
        const preset = getCardColorPreset(effectivePresetId);
        const effectiveNetwork = card.studioDesign?.network ?? card.network;

        const statusDotClass =
          eff === "active"
            ? "bg-walk-green"
            : eff === "frozen"
              ? "bg-walk-warning"
              : eff === "cancelled"
                ? "bg-walk-danger"
                : "bg-walk-ink-muted";

        const statusTextClass =
          eff === "active"
            ? "text-walk-green-text"
            : eff === "frozen"
              ? "text-walk-warning"
              : eff === "cancelled"
                ? "text-walk-danger"
                : "text-walk-ink-muted";

        return (
          <button
            key={card.id}
            ref={(el) => {
              tabRefs.current[index] = el;
            }}
            type="button"
            role="tab"
            data-testid={`selector-card-${card.id}`}
            aria-selected={isSelected}
            tabIndex={isSelected ? 0 : -1}
            onClick={() => onSelect(card.id)}
            onKeyDown={(e) => handleKeyDown(e, index)}
            className={cn(
              "group relative flex shrink-0 snap-start items-center gap-3.5 rounded-2xl border px-3.5 py-3 min-h-[70px] text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green",
              useDesktopGrid
                ? "w-[82%] min-w-[244px] max-w-[300px] md:w-full md:min-w-0 md:max-w-none"
                : "w-[82%] min-w-[244px] max-w-[290px] sm:w-[262px]",
              isSelected
                ? "border-walk-green bg-walk-green-soft/30 shadow-walk-sm ring-2 ring-walk-green/25"
                : "border-walk-border bg-walk-surface/85 hover:border-walk-border-strong hover:bg-walk-surface"
            )}
          >
            {/* Miniature edition-faithful card swatch */}
            <span
              className={cn(
                "flex h-10 w-[62px] shrink-0 flex-col justify-between rounded-[9px] p-1.5 shadow-walk-xs transition-transform duration-150",
                isSelected && "scale-[1.02]",
                eff !== "active" && "opacity-70 saturate-50"
              )}
              style={{
                background: preset ? preset.surfaceGradient : spec.swatchBackground,
                color: preset ? preset.textPrimary : spec.swatchText,
                border: `1px solid ${preset ? preset.borderColor : spec.swatchBorder}`,
              }}
              aria-hidden="true"
            >
              <span className="flex items-center justify-between gap-1">
                <WalkBrandMark variant="card" size={10} decorative />
                <span className="text-[7.5px] font-semibold tracking-wider opacity-85">
                  {cur}
                </span>
              </span>
              <span className="font-mono text-[8.5px] leading-none tracking-tight tabular-nums opacity-95">
                {maskSensitive ? "••••" : `••${card.last4}`}
              </span>
            </span>

            {/* Card Title, Network, Last 4 Digits & Status */}
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center justify-between gap-2 min-w-0">
                <p className="truncate text-[13px] font-semibold text-walk-ink leading-tight">
                  {card.label}
                </p>
                {effectiveNetwork && (
                  <span className="shrink-0 rounded-md border border-walk-border bg-walk-surface-alt px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-walk-ink-secondary leading-none">
                    {effectiveNetwork === "mastercard" ? "MC" : "VISA"}
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 text-[11px] text-walk-ink-muted min-w-0">
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  {card.kind === "disposable" ? (
                    <RefreshCw
                      className="h-3 w-3 shrink-0 text-walk-green"
                      aria-hidden="true"
                    />
                  ) : card.kind === "virtual" ? (
                    <Smartphone className="h-3 w-3 shrink-0" aria-hidden="true" />
                  ) : (
                    <WalkIcon name="cards" size={12} className="shrink-0" />
                  )}
                  <span className="font-mono tabular-nums truncate">
                    {maskSensitive ? "•••• ••••" : `•••• ${card.last4}`}
                  </span>
                </span>

                <span
                  className={cn(
                    "inline-flex items-center gap-1 shrink-0 text-[11px] font-semibold",
                    statusTextClass
                  )}
                >
                  <span
                    className={cn("h-1.5 w-1.5 rounded-full", statusDotClass)}
                    aria-hidden="true"
                  />
                  {meta.label}
                </span>
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}

export interface WalkVariantSelectorProps {
  selectedVariant: CardDesignVariant;
  onSelect: (variant: CardDesignVariant) => void;
  disabled?: boolean;
  tone?: "app" | "light";
  ariaLabel?: string;
}

/**
 * Interactive selector across all 5 original WALK visual card editions:
 * Forest (Signature), Obsidian (Black), Emerald (Digital), Pearl (Minimal),
 * and Pulse (Limited Edition).
 */
export function WalkVariantSelector({
  selectedVariant,
  onSelect,
  disabled = false,
  tone = "app",
  ariaLabel = "Selecionar edição visual do cartão WALK",
}: WalkVariantSelectorProps) {
  function handleKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (disabled) return;
    const total = WALK_CARD_VARIANT_LIST.length;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      e.preventDefault();
      onSelect(WALK_CARD_VARIANT_LIST[(index + 1) % total].id);
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      e.preventDefault();
      onSelect(WALK_CARD_VARIANT_LIST[(index - 1 + total) % total].id);
    }
  }

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
    >
      {WALK_CARD_VARIANT_LIST.map((variant, index) => {
        const active = variant.id === selectedVariant;
        return (
          <button
            key={variant.id}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            disabled={disabled}
            onClick={() => onSelect(variant.id)}
            onKeyDown={(e) => handleKeyDown(e, index)}
            className={cn(
              "group flex items-center gap-3 rounded-2xl border p-3 text-left transition-all duration-150 disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008542]",
              tone === "app"
                ? active
                  ? "border-walk-green bg-walk-green-soft/60 ring-1 ring-walk-green/25"
                  : "border-walk-border bg-walk-surface-alt/80 hover:border-walk-border-strong hover:bg-walk-surface"
                : active
                  ? "border-[#003328] bg-[#EEF4F0] shadow-walk-xs"
                  : "border-[#DCE2DF] bg-[#F9FAF9] hover:border-[#B9C8BF]"
            )}
          >
            <span
              className="flex h-10 w-14 shrink-0 flex-col justify-between rounded-lg p-1.5 shadow-walk-xs"
              style={{
                background: variant.swatchBackground,
                color: variant.swatchText,
                border: `1px solid ${variant.swatchBorder}`,
              }}
              aria-hidden="true"
            >
              <WalkBrandMark variant="card" size={11} decorative />
              <span className="h-1 w-5 rounded-full bg-current opacity-60" />
            </span>

            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p
                  className={cn(
                    "truncate text-xs font-bold",
                    tone === "app" ? "text-walk-ink" : "text-[#0F0F0F]"
                  )}
                >
                  {variant.name}
                </p>
                <span
                  className={cn(
                    "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold",
                    tone === "app"
                      ? active
                        ? "bg-walk-green text-white"
                        : "bg-walk-muted text-walk-ink-muted"
                      : active
                        ? "bg-[#003328] text-white"
                        : "bg-[#E6ECE9] text-[#48524D]"
                  )}
                >
                  {variant.edition}
                </span>
              </div>
              <p
                className={cn(
                  "mt-0.5 line-clamp-1 text-[11px]",
                  tone === "app" ? "text-walk-ink-muted" : "text-[#48524D]"
                )}
              >
                {variant.tagline}
              </p>
            </div>
          </button>
        );
      })}
    </div>
  );
}
