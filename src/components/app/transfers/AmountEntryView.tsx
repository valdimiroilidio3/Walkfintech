"use client";

import type { KeyboardEvent } from "react";
import { RotateCcw, ArrowRight } from "lucide-react";
import { CurrencyBadge } from "@/components/brand/CurrencyBadge";
import { Button } from "@/components/ui/primitives";
import { formatMinorMoney } from "@/lib/money";
import type { AccountSummary, CurrencyCode } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  appendAmountDecimal,
  appendAmountDigit,
  backspaceAmount,
  formatHeroAmount,
} from "./AmountKeypad";

const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  EUR: "€",
  USD: "$",
  GBP: "£",
  MZN: "MT",
};

const QUICK_AMOUNTS = ["25,00", "50,00", "100,00", "250,00"] as const;

export interface AmountEntryViewProps {
  accounts: AccountSummary[];
  selectedAccount: AccountSummary | null;
  onSelectAccount: (accountId: string) => void;
  recipientLabel?: string | null;
  amountInput: string;
  onAmountChange: (next: string) => void;
  amountMinor: number;
  dailyTransferLimitMinor: number;
  feeMinor: number;
  feeExplanation?: string;
  hideBalances?: boolean;
  error?: string | null;
  canContinue: boolean;
  submitting?: boolean;
  onContinue: () => void;
}

export function AmountEntryView({
  accounts,
  selectedAccount,
  onSelectAccount,
  recipientLabel,
  amountInput,
  onAmountChange,
  amountMinor,
  dailyTransferLimitMinor,
  feeMinor,
  feeExplanation,
  hideBalances = false,
  error,
  canContinue,
  submitting = false,
  onContinue,
}: AmountEntryViewProps) {
  const currency: CurrencyCode = selectedAccount?.currency ?? "EUR";
  const symbol = CURRENCY_SYMBOLS[currency] ?? currency;
  const formattedHero = formatHeroAmount(amountInput);
  const isZero = !amountInput || amountMinor <= 0;

  const isInsufficientBalance =
    selectedAccount !== null &&
    amountMinor > 0 &&
    amountMinor + feeMinor > selectedAccount.availableMinor;

  const isOverDailyLimit =
    amountMinor > 0 &&
    dailyTransferLimitMinor > 0 &&
    amountMinor > dailyTransferLimitMinor;

  // Progressive font sizing for long amounts so digits never clip
  const digitCount = formattedHero.replace(/\s/g, "").length;
  const heroSizeClass =
    digitCount >= 11
      ? "text-3xl sm:text-4xl"
      : digitCount >= 8
        ? "text-4xl sm:text-5xl"
        : "text-5xl sm:text-[56px]";

  // Unique available currencies from user's accounts
  const currencyAccounts = accounts.reduce<
    Array<{ currency: CurrencyCode; accountId: string }>
  >((acc, account) => {
    if (!acc.some((item) => item.currency === account.currency)) {
      acc.push({ currency: account.currency, accountId: account.id });
    }
    return acc;
  }, []);

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (submitting) return;
    if (/^[0-9]$/.test(e.key)) {
      e.preventDefault();
      onAmountChange(appendAmountDigit(amountInput, e.key));
      return;
    }
    if (e.key === "," || e.key === ".") {
      e.preventDefault();
      onAmountChange(appendAmountDecimal(amountInput));
      return;
    }
    if (e.key === "Backspace") {
      e.preventDefault();
      onAmountChange(backspaceAmount(amountInput));
      return;
    }
    if (e.key === "Delete" || e.key === "Escape") {
      e.preventDefault();
      onAmountChange("");
    }
  }

  return (
    <div
      data-testid="amount-entry-view"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      className="mx-auto w-full max-w-md rounded-3xl border border-walk-border bg-walk-surface p-4 sm:p-6 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green"
    >
      {/* 1. Compact header + account indicator */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-walk-border/60">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-walk-ink-muted">
            Enviar dinheiro
          </p>
          {selectedAccount && (
            <p className="truncate text-xs text-walk-ink-secondary mt-0.5">
              Conta {selectedAccount.currency} · {selectedAccount.accountNumber}
            </p>
          )}
        </div>
        {amountInput.length > 0 && (
          <button
            type="button"
            data-testid="amount-clear-button"
            onClick={() => onAmountChange("")}
            aria-label="Limpar montante"
            className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-walk-border px-2.5 py-1 text-[11px] font-medium text-walk-ink-secondary hover:text-walk-ink hover:border-walk-border-strong transition-colors"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>Limpar</span>
          </button>
        )}
      </div>

      {/* 2. Selected recipient pill */}
      {recipientLabel && (
        <div className="mt-3 flex justify-center">
          <span
            data-testid="amount-recipient-pill"
            className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-walk-border bg-walk-surface-elevated px-3 py-1 text-xs font-medium text-walk-ink"
          >
            <span className="text-walk-ink-muted">Para</span>
            <span className="truncate font-semibold">{recipientLabel}</span>
          </span>
        </div>
      )}

      {/* 3. Hero Amount Display */}
      <div className="py-5 sm:py-6 text-center">
        <div
          id="trf-amount"
          data-testid="trf-amount-display"
          aria-live="polite"
          className={cn(
            "inline-flex items-baseline justify-center gap-1.5 font-sans font-bold tracking-tight tabular-nums leading-none motion-safe:transition-all motion-safe:duration-150",
            heroSizeClass,
            isZero ? "text-walk-ink-muted" : "text-walk-ink"
          )}
        >
          <span>{formattedHero}</span>
          <span className="text-xl sm:text-2xl font-semibold text-walk-ink-secondary">
            {symbol}
          </span>
        </div>

        {/* 4. Discrete Currency Selector */}
        {currencyAccounts.length > 0 && (
          <div
            data-testid="amount-currency-selector"
            role="group"
            aria-label="Selecionar moeda da conta"
            className="mt-3.5 flex flex-wrap items-center justify-center gap-1.5"
          >
            {currencyAccounts.map((item) => {
              const active = item.currency === currency;
              return (
                <button
                  key={item.accountId}
                  type="button"
                  onClick={() => onSelectAccount(item.accountId)}
                  aria-pressed={active}
                  className={cn(
                    "inline-flex min-h-[32px] items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors",
                    active
                      ? "border-walk-green/60 bg-walk-green/15 text-walk-green-text"
                      : "border-walk-border bg-walk-surface-elevated text-walk-ink-secondary hover:text-walk-ink"
                  )}
                >
                  <CurrencyBadge currency={item.currency} size="sm" />
                  <span>{item.currency}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* 5. Contextual Balance & Feedback */}
        <div className="mt-3 space-y-1 text-xs">
          {selectedAccount && (
            <p
              data-testid="amount-available-balance"
              className="text-walk-ink-secondary tabular-nums"
            >
              Saldo disponível:{" "}
              <span className="font-semibold text-walk-ink">
                {formatMinorMoney(
                  selectedAccount.availableMinor,
                  selectedAccount.currency,
                  { masked: hideBalances }
                )}
              </span>
            </p>
          )}

          {isInsufficientBalance && (
            <p
              data-testid="amount-insufficient-warning"
              className="font-medium text-walk-danger"
              role="alert"
            >
              Saldo insuficiente para este montante e comissão.
            </p>
          )}

          {!isInsufficientBalance && isOverDailyLimit && (
            <p
              data-testid="amount-limit-warning"
              className="font-medium text-walk-danger"
              role="alert"
            >
              Ultrapassa o limite diário configurado (
              {formatMinorMoney(dailyTransferLimitMinor, "EUR")}).
            </p>
          )}

          {!isInsufficientBalance && !isOverDailyLimit && error && (
            <p className="font-medium text-walk-danger" role="alert">
              {error}
            </p>
          )}

          {feeExplanation && amountMinor > 0 && (
            <p className="text-[11px] text-walk-ink-muted">{feeExplanation}</p>
          )}
        </div>
      </div>

      {/* Quick amount presets */}
      <div className="mb-3 flex flex-wrap items-center justify-center gap-1.5">
        {QUICK_AMOUNTS.map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => onAmountChange(preset)}
            className="min-h-[34px] rounded-full border border-walk-border bg-walk-surface-elevated px-3 py-1 text-xs font-semibold tabular-nums text-walk-ink-secondary hover:border-walk-green/45 hover:text-walk-green-text transition-colors"
          >
            {preset} {symbol}
          </button>
        ))}
      </div>

      {/* 6. Native Mobile Decimal Input */}
      <div className="mb-3 flex justify-center">
        <input
          type="text"
          inputMode="decimal"
          enterKeyHint="done"
          autoComplete="off"
          aria-label={`Montante em ${currency}`}
          data-testid="native-amount-input"
          value={amountInput}
          disabled={submitting}
          onChange={(e) => {
            const raw = e.target.value.replace(/[^0-9.,]/g, "");
            onAmountChange(raw);
          }}
          placeholder="0,00"
          className="w-full max-w-[240px] rounded-2xl border border-walk-border bg-walk-surface-elevated px-4 py-3 text-center text-lg font-semibold tabular-nums text-walk-ink-primary placeholder:text-walk-ink-muted focus:border-walk-green focus:outline-none focus:ring-2 focus:ring-walk-green/30"
        />
      </div>

      {/* 7. Primary Continue Button (safe-area aware) */}
      <div className="mt-4 pb-[max(0.25rem,env(safe-area-inset-bottom))]">
        <Button
          type="button"
          data-testid="amount-continue-button"
          variant="primary"
          size="lg"
          disabled={!canContinue || isZero || isInsufficientBalance || isOverDailyLimit || submitting}
          loading={submitting}
          onClick={onContinue}
          className="w-full min-h-[50px] rounded-2xl bg-[#D6FF38] text-[#071006] hover:bg-[#c8f22b] text-sm font-bold"
        >
          <span>Continuar</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
