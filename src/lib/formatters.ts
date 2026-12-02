import type { CurrencyCode } from "./types";

export type SupportedLocale = "pt-PT" | "en-GB";

const CURRENCY_DECIMALS: Record<CurrencyCode, number> = {
  EUR: 2,
  USD: 2,
  GBP: 2,
  MZN: 2,
};

export function formatLocalMoney(
  amountMinor: number,
  currency: CurrencyCode,
  locale: SupportedLocale = "pt-PT"
): string {
  if (!Number.isFinite(amountMinor)) {
    return `0,00 ${currency}`;
  }
  const decimals = CURRENCY_DECIMALS[currency] ?? 2;
  const major = amountMinor / 10 ** decimals;
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(major);
}

export function formatLocalDate(
  input: string | Date | null | undefined,
  locale: SupportedLocale = "pt-PT",
  timeZone = "UTC"
): string {
  if (!input) return "—";
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone,
  }).format(date);
}
