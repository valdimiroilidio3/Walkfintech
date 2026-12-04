"use client";

import { useId, useState } from "react";
import {
  ChevronUp,
  CreditCard,
  FileDown,
  Save,
} from "lucide-react";
import { Button } from "@/components/ui/primitives";
import {
  CARD_PLAN_CATALOG,
  type CardPricingBreakdown,
} from "@/lib/card-catalog";
import type { CardRecord, CardStudioDesign } from "@/lib/types";
import { cn } from "@/lib/utils";

const euroFormatter = new Intl.NumberFormat("pt-PT", {
  style: "currency",
  currency: "EUR",
});

function formatEuro(amountMinor: number): string {
  return euroFormatter.format(amountMinor / 100);
}

export interface CardStudioCostBarProps {
  card: CardRecord;
  design: CardStudioDesign;
  pricing: CardPricingBreakdown;
  savingMode: null | "save" | "draft" | "discard";
  disabled: boolean;
  onSaveDraft: () => void;
  onRequestSave: () => void;
}

/**
 * Fixed cost bar: the current plan and the personalization cost stay visible
 * while the design is edited, instead of only in the summary at the bottom.
 */
export function CardStudioCostBar({
  card,
  design,
  pricing,
  savingMode,
  disabled,
  onSaveDraft,
  onRequestSave,
}: CardStudioCostBarProps) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const detailsId = useId();

  const currentPlan = CARD_PLAN_CATALOG[card.planTier ?? "standard"];
  const nextPlan = CARD_PLAN_CATALOG[design.planTier];
  const planChanged = nextPlan.id !== currentPlan.id;
  const total = pricing.totalFeeEurMinor;
  const customization = pricing.customizationFeeMinor;

  return (
    <div
      data-testid="studio-cost-bar"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-walk-border bg-walk-surface shadow-[0_-10px_30px_-24px_rgba(0,0,0,0.45)]"
    >
      {detailsOpen && (
        <div
          id={detailsId}
          className="border-b border-walk-border bg-walk-surface"
        >
          <div className="mx-auto max-w-[1480px] space-y-2 px-3 py-3 sm:px-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-walk-ink-muted">
              Detalhe do custo
            </p>
            {pricing.items.length > 0 ? (
              <ul className="divide-y divide-walk-border/70 rounded-xl border border-walk-border bg-walk-surface-alt/60">
                {pricing.items.map((item) => (
                  <li
                    key={item.label}
                    className="flex items-center justify-between gap-3 px-3 py-2 text-xs"
                  >
                    <span className="text-walk-ink-secondary">
                      {item.label}
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-walk-ink">
                      {formatEuro(item.amountEurMinor)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-xl border border-walk-border bg-walk-surface-alt/60 px-3 py-2 text-xs text-walk-ink-secondary">
                Sem custos adicionais nesta alteração. Mudar cor, padrão, rede ou
                modalidade não tem custo.
              </p>
            )}
            <p className="text-[11px] leading-relaxed text-walk-ink-muted">
              Valores únicos de emissão e upgrade no ambiente Demo. A mensalidade
              do plano aparece junto ao nome do plano.
            </p>
          </div>
        </div>
      )}

      <div className="mx-auto max-w-[1480px] px-3 py-2 sm:px-6 sm:py-2.5">
        <div className="flex items-start justify-between gap-3 md:items-center md:gap-5">
          {/* Current plan */}
          <div className="flex min-w-0 flex-1 items-center gap-2 md:flex-none">
            <span className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-walk-green-soft text-walk-green-text sm:flex">
              <CreditCard className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="whitespace-nowrap text-[10px] font-semibold uppercase tracking-wide text-walk-ink-muted">
                Plano actual
              </p>
              <p className="truncate text-[13px] font-bold text-walk-ink sm:text-sm">
                {currentPlan.name}{" "}
                <span className="text-[10px] font-medium text-walk-ink-muted sm:text-[11px]">
                  {currentPlan.billingLabel}
                </span>
              </p>
              {planChanged && (
                <p className="truncate text-[10px] font-semibold text-amber-700">
                  A passar para {nextPlan.name} · {nextPlan.billingLabel}
                </p>
              )}
            </div>
          </div>

          <span
            className="hidden h-8 w-px shrink-0 bg-walk-border sm:block"
            aria-hidden="true"
          />

          {/* Personalization cost (desktop row) */}
          <div className="hidden min-w-0 md:block">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-walk-ink-muted">
              Personalizações
            </p>
            <p
              data-testid="studio-cost-bar-customization"
              className="font-mono text-sm font-bold tabular-nums text-walk-ink"
            >
              {formatEuro(customization)}
            </p>
          </div>

          {/* Total + breakdown toggle */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <div className="text-right">
              <p className="whitespace-nowrap text-[10px] font-semibold uppercase tracking-wide text-walk-ink-muted">
                <span className="md:hidden">Total</span>
                <span className="hidden md:inline">Total desta alteração</span>
              </p>
              <p
                data-testid="studio-cost-bar-total"
                className="font-mono text-sm font-bold tabular-nums text-walk-ink sm:text-base"
              >
                {formatEuro(total)}
              </p>
            </div>
            <button
              type="button"
              data-testid="studio-cost-bar-toggle"
              aria-expanded={detailsOpen}
              aria-controls={detailsId}
              onClick={() => setDetailsOpen((open) => !open)}
              className="flex h-8 items-center justify-center gap-1 rounded-lg border border-walk-border bg-walk-surface-alt px-2 text-[11px] font-semibold text-walk-ink-secondary hover:bg-walk-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green"
            >
              <ChevronUp
                className={cn(
                  "h-3.5 w-3.5 transition-transform",
                  detailsOpen && "rotate-180"
                )}
                aria-hidden="true"
              />
              <span className="text-[10px] sm:text-[11px]">Detalhe</span>
            </button>
          </div>
        </div>

        {/* Mobile-only personalization line, kept out of the cramped top row */}
        <div className="mt-1.5 flex items-center justify-between gap-3 md:hidden">
          <span className="text-[10px] font-semibold uppercase tracking-wide text-walk-ink-muted">
            Personalizações
          </span>
          <span
            data-testid="studio-cost-bar-customization-mobile"
            className="font-mono text-xs font-bold tabular-nums text-walk-ink"
          >
            {formatEuro(customization)}
          </span>
        </div>

        {/* Mobile actions live in this same bar, above the safe-area inset */}
        <div className="mt-2 flex items-center gap-2 pb-[env(safe-area-inset-bottom,0px)] md:hidden">
          <Button
            type="button"
            variant="outline"
            size="sm"
            loading={savingMode === "draft"}
            disabled={disabled}
            onClick={onSaveDraft}
            className="min-h-[38px] flex-1"
          >
            <FileDown className="h-3.5 w-3.5" /> Rascunho
          </Button>
          <Button
            type="button"
            size="sm"
            loading={savingMode === "save"}
            disabled={disabled}
            onClick={onRequestSave}
            className="min-h-[38px] flex-1"
          >
            <Save className="h-3.5 w-3.5" /> Guardar design
          </Button>
        </div>
      </div>
    </div>
  );
}
