"use client";

import Link from "next/link";
import {
  Ban,
  CreditCard,
  Eye,
  EyeOff,
  Loader2,
  Palette,
  RotateCw,
  ShieldCheck,
} from "lucide-react";
import { WalkIcon } from "@/components/brand/WalkIcon";
import type { CurrencyCode } from "@/lib/types";
import type { EffectiveCardStatus } from "@/lib/wallet-helpers";

export interface WalkCardActionsProps {
  accountId: string;
  currency: CurrencyCode;
  effectiveStatus: EffectiveCardStatus;
  flipped: boolean;
  onToggleFlip: () => void;
  sensitiveHidden: boolean;
  onToggleSensitive: () => void;
  detailsOpen: boolean;
  onToggleDetails: () => void;
  numbersRevealed?: boolean;
  numbersLoading?: boolean;
  onToggleNumbers?: () => void;
  customizeHref?: string;
  hasDraft?: boolean;
  saving?: boolean;
  onRequestFreezeToggle?: () => void;
  onRequestCancel?: () => void;
}

/**
 * Accessible action controls bar wired strictly to real card operations and
 * authorized display toggles (front/back flip, mask/reveal authorized digits,
 * authorized details drawer, freeze/unfreeze, transfer, and cancel).
 */
export function WalkCardActions({
  accountId,
  currency,
  effectiveStatus,
  flipped,
  onToggleFlip,
  sensitiveHidden,
  onToggleSensitive,
  detailsOpen,
  onToggleDetails,
  numbersRevealed = false,
  numbersLoading = false,
  onToggleNumbers,
  customizeHref,
  hasDraft = false,
  saving = false,
  onRequestFreezeToggle,
  onRequestCancel,
}: WalkCardActionsProps) {
  const canToggleFreeze =
    effectiveStatus === "active" || effectiveStatus === "frozen";
  const canCancel = effectiveStatus !== "cancelled";

  return (
    <div className="grid grid-cols-2 sm:flex sm:flex-wrap justify-center gap-2 pt-1">
      {onToggleNumbers && canCancel && (
        <button
          type="button"
          data-testid="wallet-deck-view-numbers"
          disabled={numbersLoading}
          onClick={onToggleNumbers}
          aria-expanded={numbersRevealed}
          className={`col-span-2 sm:col-span-1 inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-semibold transition-colors disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#19D83F] ${
            numbersRevealed
              ? "bg-white text-[#003328] hover:bg-emerald-50 shadow-sm"
              : "border border-white/25 bg-white/14 text-white hover:bg-white/22 shadow-sm"
          }`}
        >
          {numbersLoading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : numbersRevealed ? (
            <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {numbersRevealed ? "Ocultar números" : "Ver números"}
        </button>
      )}

      {customizeHref && canCancel && (
        <Link
          href={customizeHref}
          data-testid="wallet-deck-customize-link"
          className="col-span-2 sm:col-span-1 inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[#008542] px-4 text-xs font-semibold text-white hover:bg-[#00994C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#19D83F] transition-colors shadow-sm"
        >
          <Palette className="h-3.5 w-3.5" aria-hidden="true" />
          {hasDraft ? "Continuar rascunho" : "Personalizar cartão"}
        </Link>
      )}

      <button
        type="button"
        onClick={onToggleFlip}
        aria-pressed={flipped}
        className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 text-xs font-semibold text-white hover:bg-white/18 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#19D83F] transition-colors"
      >
        <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
        {flipped ? "Ver frente" : "Ver verso"}
      </button>

      <button
        type="button"
        onClick={onToggleSensitive}
        aria-pressed={sensitiveHidden}
        className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 text-xs font-semibold text-white hover:bg-white/18 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#19D83F] transition-colors"
      >
        {sensitiveHidden ? (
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
      </button>

      <button
        type="button"
        onClick={onToggleDetails}
        aria-expanded={detailsOpen}
        className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 text-xs font-semibold text-white hover:bg-white/18 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#19D83F] transition-colors"
      >
        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
        {detailsOpen ? "Ocultar detalhes" : "Detalhes autorizados"}
      </button>

      {canToggleFreeze && onRequestFreezeToggle && (
        <button
          type="button"
          disabled={saving}
          onClick={onRequestFreezeToggle}
          className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#19D83F] ${
            effectiveStatus === "frozen"
              ? "bg-walk-green text-white hover:bg-walk-green-hover"
              : "border border-white/15 bg-white/10 text-white hover:bg-white/18"
          }`}
        >
          {effectiveStatus === "frozen" ? (
            <>
              <WalkIcon name="card-unlock" size={15} />
              Desbloquear
            </>
          ) : (
            <>
              <WalkIcon name="card-lock" size={15} />
              Bloquear
            </>
          )}
        </button>
      )}

      <Link
        href={`/app/transferencias?accountId=${encodeURIComponent(accountId)}`}
        className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 text-xs font-semibold text-white hover:bg-white/18 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#19D83F] transition-colors"
      >
        <WalkIcon name="transfers" size={15} />
        Enviar ({currency})
      </Link>

      {canCancel && onRequestCancel && (
        <button
          type="button"
          disabled={saving}
          onClick={onRequestCancel}
          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-red-400/30 bg-red-500/15 px-3.5 text-xs font-semibold text-red-100 hover:bg-red-500/25 transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300"
        >
          <Ban className="h-3.5 w-3.5" aria-hidden="true" />
          Cancelar cartão
        </button>
      )}
    </div>
  );
}
