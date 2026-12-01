"use client";

import Link from "next/link";
import {
  Ban,
  ChevronRight,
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
  variant?: "stage" | "swissquote";
}

/**
 * Accessible action controls wired strictly to real card operations and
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
  variant = "stage",
}: WalkCardActionsProps) {
  const canToggleFreeze =
    effectiveStatus === "active" || effectiveStatus === "frozen";
  const canCancel = effectiveStatus !== "cancelled";

  if (variant === "swissquote") {
    const showPrimaryNumbers = Boolean(onToggleNumbers && canCancel);
    const showPrimaryFreeze = Boolean(canToggleFreeze && onRequestFreezeToggle);

    return (
      <div className="space-y-4">
        {/* Mobile Opay-Style 3 Circular Quick Actions (Ver números · Detalhes · Bloquear) */}
        {(showPrimaryNumbers || showPrimaryFreeze) && (
          <div
            data-testid="walk-card-mobile-quick-actions"
            className="grid grid-cols-3 gap-2 pt-0.5 sm:hidden"
          >
            {showPrimaryNumbers && onToggleNumbers && (
              <button
                type="button"
                disabled={numbersLoading}
                onClick={onToggleNumbers}
                aria-expanded={numbersRevealed}
                className="group flex flex-col items-center gap-2 rounded-2xl py-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green disabled:opacity-60"
              >
                <span
                  className={`flex h-[52px] w-[52px] items-center justify-center rounded-full shadow-walk-xs transition-all duration-150 group-active:scale-95 ${
                    numbersRevealed
                      ? "bg-walk-green text-[#FAFBF9]"
                      : "bg-[#00221A] text-[#FAFBF9] dark:bg-walk-surface-elevated dark:text-walk-ink dark:border dark:border-walk-border-strong"
                  }`}
                >
                  {numbersLoading ? (
                    <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                  ) : numbersRevealed ? (
                    <EyeOff className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <CreditCard className="h-5 w-5" aria-hidden="true" />
                  )}
                </span>
                <span className="text-[11px] font-semibold text-walk-ink leading-tight text-center">
                  {numbersRevealed ? "Ocultar" : "Ver números"}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleDetails}
              aria-expanded={detailsOpen}
              className="group flex flex-col items-center gap-2 rounded-2xl py-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green"
            >
              <span
                className={`flex h-[52px] w-[52px] items-center justify-center rounded-full shadow-walk-xs transition-all duration-150 group-active:scale-95 ${
                  detailsOpen
                    ? "bg-walk-green text-[#FAFBF9]"
                    : "bg-[#00221A] text-[#FAFBF9] dark:bg-walk-surface-elevated dark:text-walk-ink dark:border dark:border-walk-border-strong"
                }`}
              >
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-[11px] font-semibold text-walk-ink leading-tight text-center">
                Detalhes
              </span>
            </button>

            {showPrimaryFreeze && onRequestFreezeToggle && (
              <button
                type="button"
                disabled={saving}
                onClick={onRequestFreezeToggle}
                className="group flex flex-col items-center gap-2 rounded-2xl py-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green disabled:opacity-50"
              >
                <span
                  className={`flex h-[52px] w-[52px] items-center justify-center rounded-full shadow-walk-xs transition-all duration-150 group-active:scale-95 ${
                    effectiveStatus === "frozen"
                      ? "bg-walk-green text-[#FAFBF9]"
                      : "bg-[#00221A] text-[#FAFBF9] dark:bg-walk-surface-elevated dark:text-walk-ink dark:border dark:border-walk-border-strong"
                  }`}
                >
                  <WalkIcon
                    name={
                      effectiveStatus === "frozen"
                        ? "card-unlock"
                        : "card-lock"
                    }
                    size={20}
                  />
                </span>
                <span className="text-[11px] font-semibold text-walk-ink leading-tight text-center">
                  {effectiveStatus === "frozen" ? "Desbloquear" : "Bloquear"}
                </span>
              </button>
            )}
          </div>
        )}

        {/* Desktop Swissquote Primary 2-Action Bar: Bold Card Info + Lock/Unlock */}
        {(showPrimaryNumbers || showPrimaryFreeze) && (
          <div
            data-testid="walk-card-primary-actions"
            className={`hidden sm:grid gap-2.5 ${
              showPrimaryNumbers && showPrimaryFreeze
                ? "grid-cols-2"
                : "grid-cols-1"
            }`}
          >
            {showPrimaryNumbers && onToggleNumbers && (
              <button
                type="button"
                data-testid="wallet-deck-view-numbers"
                disabled={numbersLoading}
                onClick={onToggleNumbers}
                aria-expanded={numbersRevealed}
                className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-3.5 text-xs sm:text-[13px] font-semibold transition-colors disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green ${
                  numbersRevealed
                    ? "bg-walk-green text-[#FAFBF9] hover:bg-walk-green-hover shadow-walk-xs"
                    : "bg-[#00221A] text-[#FAFBF9] hover:bg-[#003328] dark:bg-walk-surface-elevated dark:text-walk-ink dark:border dark:border-walk-border-strong dark:hover:bg-walk-muted"
                }`}
              >
                {numbersLoading ? (
                  <Loader2
                    className="h-4 w-4 animate-spin shrink-0"
                    aria-hidden="true"
                  />
                ) : numbersRevealed ? (
                  <EyeOff className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <CreditCard className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span className="truncate">
                  {numbersRevealed ? "Ocultar números" : "Ver números"}
                </span>
              </button>
            )}

            {showPrimaryFreeze && onRequestFreezeToggle && (
              <button
                type="button"
                data-testid="wallet-deck-freeze-toggle"
                disabled={saving}
                onClick={onRequestFreezeToggle}
                className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-3.5 text-xs sm:text-[13px] font-semibold transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green ${
                  effectiveStatus === "frozen"
                    ? "bg-walk-green text-[#FAFBF9] hover:bg-walk-green-hover shadow-walk-xs"
                    : "bg-[#0F1714] text-[#FAFBF9] hover:bg-[#1D2823] dark:bg-walk-surface-elevated dark:text-walk-ink dark:border dark:border-walk-border-strong dark:hover:bg-walk-muted"
                }`}
              >
                {effectiveStatus === "frozen" ? (
                  <>
                    <WalkIcon name="card-unlock" size={16} />
                    <span className="truncate">Desbloquear</span>
                  </>
                ) : (
                  <>
                    <WalkIcon name="card-lock" size={16} />
                    <span className="truncate">Bloquear</span>
                  </>
                )}
              </button>
            )}
          </div>
        )}

        {/* Section Caption + Clean Stacked Card Settings Rows */}
        <div className="space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-walk-ink-muted pt-1">
            Gerir cartão
          </p>
          <div
            data-testid="walk-card-settings-list"
            className="divide-y divide-walk-border/60 border-t border-walk-border/70 pt-1"
          >
          {customizeHref && canCancel && (
            <Link
              href={customizeHref}
              data-testid="wallet-deck-customize-link"
              className="group flex min-h-[48px] w-full items-center justify-between gap-3 py-2.5 px-1.5 -mx-1.5 rounded-xl hover:bg-walk-muted/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green"
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-walk-green-soft text-walk-green-text">
                  <Palette className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[13px] font-semibold text-walk-ink truncate">
                    {hasDraft ? "Continuar rascunho" : "Personalizar cartão"}
                  </span>
                  <span className="block text-[11px] text-walk-ink-muted truncate">
                    Cores, gravação, ícone e acabamento
                  </span>
                </span>
              </span>
              <ChevronRight
                className="h-4 w-4 shrink-0 text-walk-ink-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-walk-ink"
                aria-hidden="true"
              />
            </Link>
          )}

          <div
            data-testid="walk-card-apple-wallet-unavailable"
            aria-disabled="true"
            className="flex min-h-[48px] w-full items-center justify-between gap-3 py-2.5 px-1.5 -mx-1.5 rounded-xl opacity-70 cursor-not-allowed"
          >
            <span className="flex items-center gap-3 min-w-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-walk-surface-elevated border border-walk-border text-walk-ink-muted">
                <CreditCard className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block text-[13px] font-semibold text-walk-ink truncate">
                  Apple Wallet
                </span>
                <span className="block text-[11px] text-walk-ink-muted truncate">
                  Indisponível — requer integração com emissor
                </span>
              </span>
            </span>
            <span className="shrink-0 rounded-full border border-walk-border px-2 py-0.5 text-[10px] font-mono uppercase tracking-[0.1em] text-walk-ink-muted">
              Em breve
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleDetails}
            aria-expanded={detailsOpen}
            className="group flex min-h-[48px] w-full items-center justify-between gap-3 py-2.5 px-1.5 -mx-1.5 rounded-xl text-left hover:bg-walk-muted/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green"
          >
            <span className="flex items-center gap-3 min-w-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-walk-surface-alt border border-walk-border/75 text-walk-ink-secondary">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block text-[13px] font-semibold text-walk-ink truncate">
                  {detailsOpen ? "Ocultar detalhes" : "Detalhes autorizados"}
                </span>
                <span className="block text-[11px] text-walk-ink-muted truncate">
                  Titular, validade, material e conta associada
                </span>
              </span>
            </span>
            <ChevronRight
              className={`h-4 w-4 shrink-0 text-walk-ink-muted transition-transform duration-150 ${
                detailsOpen ? "rotate-90 text-walk-green-text" : "group-hover:translate-x-0.5 group-hover:text-walk-ink"
              }`}
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={onToggleFlip}
            aria-pressed={flipped}
            className="group flex min-h-[48px] w-full items-center justify-between gap-3 py-2.5 px-1.5 -mx-1.5 rounded-xl text-left hover:bg-walk-muted/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green"
          >
            <span className="flex items-center gap-3 min-w-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-walk-surface-alt border border-walk-border/75 text-walk-ink-secondary">
                <RotateCw className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block text-[13px] font-semibold text-walk-ink truncate">
                  {flipped ? "Ver frente" : "Ver verso"}
                </span>
                <span className="block text-[11px] text-walk-ink-muted truncate">
                  Alternar visualização 3D do cartão
                </span>
              </span>
            </span>
            <ChevronRight
              className="h-4 w-4 shrink-0 text-walk-ink-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-walk-ink"
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={onToggleSensitive}
            aria-pressed={sensitiveHidden}
            className="group flex min-h-[48px] w-full items-center justify-between gap-3 py-2.5 px-1.5 -mx-1.5 rounded-xl text-left hover:bg-walk-muted/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green"
          >
            <span className="flex items-center gap-3 min-w-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-walk-surface-alt border border-walk-border/75 text-walk-ink-secondary">
                {sensitiveHidden ? (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                )}
              </span>
              <span className="min-w-0">
                <span className="block text-[13px] font-semibold text-walk-ink truncate">
                  {sensitiveHidden ? "Mostrar dígitos" : "Ocultar dígitos"}
                </span>
                <span className="block text-[11px] text-walk-ink-muted truncate">
                  Privacidade dos últimos 4 dígitos no ecrã
                </span>
              </span>
            </span>
            <ChevronRight
              className="h-4 w-4 shrink-0 text-walk-ink-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-walk-ink"
              aria-hidden="true"
            />
          </button>

          <Link
            href={`/app/transferencias?accountId=${encodeURIComponent(accountId)}`}
            className="group flex min-h-[48px] w-full items-center justify-between gap-3 py-2.5 px-1.5 -mx-1.5 rounded-xl hover:bg-walk-muted/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green"
          >
            <span className="flex items-center gap-3 min-w-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-walk-surface-alt border border-walk-border/75 text-walk-ink-secondary">
                <WalkIcon name="transfers" size={16} />
              </span>
              <span className="min-w-0">
                <span className="block text-[13px] font-semibold text-walk-ink truncate">
                  Enviar ({currency})
                </span>
                <span className="block text-[11px] text-walk-ink-muted truncate">
                  Transferir fundos a partir da conta associada
                </span>
              </span>
            </span>
            <ChevronRight
              className="h-4 w-4 shrink-0 text-walk-ink-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-walk-ink"
              aria-hidden="true"
            />
          </Link>

          {canCancel && onRequestCancel && (
            <button
              type="button"
              disabled={saving}
              onClick={onRequestCancel}
              className="group flex min-h-[48px] w-full items-center justify-between gap-3 py-2.5 px-1.5 -mx-1.5 rounded-xl text-left hover:bg-walk-danger-bg/60 transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-danger"
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-walk-danger-bg text-walk-danger">
                  <Ban className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[13px] font-semibold text-walk-danger truncate">
                    Cancelar cartão
                  </span>
                  <span className="block text-[11px] text-walk-ink-muted truncate">
                    Encerramento permanente e irreversível
                  </span>
                </span>
              </span>
              <ChevronRight
                className="h-4 w-4 shrink-0 text-walk-danger/65 transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </button>
          )}
          </div>
        </div>
      </div>
    );
  }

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
