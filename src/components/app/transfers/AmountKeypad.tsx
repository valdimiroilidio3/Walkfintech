"use client";

import { Delete } from "lucide-react";
import { cn } from "@/lib/utils";

const MAX_INTEGER_DIGITS = 9;

/**
 * Appends a single digit ('0'-'9') to a pt-PT decimal string (using ',' as decimal separator).
 * Prevents leading zeros like "00" and enforces at most 2 decimal places.
 */
export function appendAmountDigit(current: string, digit: string): string {
  if (!/^[0-9]$/.test(digit)) return current;

  const normalized = current.replace(".", ",");
  const commaIdx = normalized.indexOf(",");

  if (commaIdx !== -1) {
    const decimals = normalized.slice(commaIdx + 1);
    if (decimals.length >= 2) return normalized;
    return `${normalized}${digit}`;
  }

  if (normalized === "0") {
    return digit === "0" ? "0" : digit;
  }

  if (normalized.length >= MAX_INTEGER_DIGITS) {
    return normalized;
  }

  return `${normalized}${digit}`;
}

/**
 * Appends a decimal comma ',' if not already present.
 */
export function appendAmountDecimal(current: string): string {
  const normalized = current.replace(".", ",");
  if (normalized.includes(",")) return normalized;
  if (normalized.length === 0) return "0,";
  return `${normalized},`;
}

/**
 * Removes the last character from the amount string.
 */
export function backspaceAmount(current: string): string {
  if (!current || current.length <= 1) return "";
  return current.slice(0, -1);
}

/**
 * Formats the raw typed amount string for large hero display without altering internal state.
 */
export function formatHeroAmount(raw: string): string {
  if (!raw || raw.trim().length === 0) return "0,00";
  const normalized = raw.replace(".", ",");
  const [intPartRaw, decPart] = normalized.split(",");
  const intPart = (intPartRaw || "0").replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  if (decPart === undefined) return intPart;
  return `${intPart},${decPart}`;
}

export interface AmountKeypadProps {
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
  className?: string;
}

const KEY_ROWS = [
  ["1", "2", "3"],
  ["4", "5", "6"],
  ["7", "8", "9"],
  [",", "0", "backspace"],
] as const;

export function AmountKeypad({
  value,
  onChange,
  disabled = false,
  className,
}: AmountKeypadProps) {
  function handleKey(key: string) {
    if (disabled) return;
    if (key === "backspace") {
      onChange(backspaceAmount(value));
      return;
    }
    if (key === ",") {
      onChange(appendAmountDecimal(value));
      return;
    }
    onChange(appendAmountDigit(value, key));
  }

  return (
    <div
      data-testid="amount-keypad"
      role="group"
      aria-label="Teclado numérico do montante"
      className={cn("grid grid-cols-3 gap-2 sm:gap-2.5 select-none", className)}
    >
      {KEY_ROWS.flat().map((key) => {
        const isBackspace = key === "backspace";
        const isDecimal = key === ",";

        return (
          <button
            key={key}
            type="button"
            disabled={disabled}
            data-testid={`keypad-key-${isBackspace ? "backspace" : isDecimal ? "decimal" : key}`}
            aria-label={
              isBackspace
                ? "Apagar último dígito"
                : isDecimal
                  ? "Vírgula decimal"
                  : `Dígito ${key}`
            }
            onClick={() => handleKey(key)}
            className={cn(
              "min-h-[clamp(3rem,13vw,3.75rem)] landscape:min-h-[44px] rounded-[clamp(1.125rem,6vw,1.75rem)] bg-volt-capsule",
              "flex items-center justify-center font-sans text-[clamp(1.25rem,5.4vw,1.55rem)] font-semibold tabular-nums text-volt-ink",
              "hover:bg-volt-capsule-hover active:bg-volt-capsule-hover",
              "motion-safe:transition-all motion-safe:duration-150 motion-safe:active:scale-[0.97]",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-volt-lime",
              "disabled:opacity-45 disabled:pointer-events-none"
            )}
          >
            {isBackspace ? (
              <Delete className="h-5 w-5 text-volt-ink" aria-hidden="true" />
            ) : (
              key
            )}
          </button>
        );
      })}
    </div>
  );
}
