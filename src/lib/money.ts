import { CURRENCY_META, type CurrencyCode } from "./types";

/**
 * WALK Monetary Precision Engine
 * -----------------------------------------------------------------------------
 * All critical monetary values are stored and calculated strictly as integer
 * minor units (e.g., 1 EUR = 100 cêntimos, 1 USD = 100 cents, 1 MZN = 100 centavos).
 * Exchange rates are represented as scaled integers with RATE_SCALE = 1_000_000
 * (6 decimal digits of precision), using BigInt intermediate arithmetic with
 * explicit rounding (HALF_EVEN / banker's rounding by default).
 *
 * Floating-point numbers are NEVER used as the source of truth for balances,
 * transfers, commissions, or FX settlements.
 */

export const RATE_SCALE = 1_000_000n;
export const RATE_SCALE_NUM = 1_000_000;
export const BPS_SCALE = 10_000n;

export type RoundingMode = "HALF_EVEN" | "HALF_UP" | "FLOOR" | "CEIL";

/**
 * Exact integer division with explicit rounding mode on BigInt values.
 * Handles positive and negative numerators predictably (denominator must be > 0).
 */
export function divideRoundBigInt(
  numerator: bigint,
  denominator: bigint,
  mode: RoundingMode = "HALF_EVEN"
): bigint {
  if (denominator <= 0n) {
    throw new Error("Denominator must be a positive integer.");
  }
  if (numerator === 0n) return 0n;

  const isNegative = numerator < 0n;
  const absNum = isNegative ? -numerator : numerator;
  const quotient = absNum / denominator;
  const remainder = absNum % denominator;

  if (remainder === 0n) {
    return isNegative ? -quotient : quotient;
  }

  const twiceRem = remainder * 2n;
  let roundedAbs = quotient;

  switch (mode) {
    case "FLOOR":
      if (isNegative) {
        roundedAbs = quotient + 1n;
      }
      break;
    case "CEIL":
      if (!isNegative) {
        roundedAbs = quotient + 1n;
      }
      break;
    case "HALF_UP":
      if (twiceRem >= denominator) {
        roundedAbs = quotient + 1n;
      }
      break;
    case "HALF_EVEN":
      if (twiceRem > denominator) {
        roundedAbs = quotient + 1n;
      } else if (twiceRem === denominator && quotient % 2n === 1n) {
        roundedAbs = quotient + 1n;
      }
      break;
  }

  return isNegative ? -roundedAbs : roundedAbs;
}

/**
 * Safely converts a decimal string input (e.g. "1250.50", "1250,50", "1 250,50")
 * into exact integer minor units without floating-point parseFloat error.
 */
export function parseMoneyInputToMinor(
  rawInput: string,
  currency: CurrencyCode
): number {
  const cleaned = rawInput.trim().replace(/\s+/g, "");
  if (!cleaned) {
    throw new Error("Montante obrigatório.");
  }

  // Normalize European/US decimal separator:
  // If both '.' and ',' exist, the rightmost one is the decimal separator.
  let normalized = cleaned;
  const lastComma = normalized.lastIndexOf(",");
  const lastDot = normalized.lastIndexOf(".");

  if (lastComma > -1 && lastDot > -1) {
    if (lastComma > lastDot) {
      normalized = normalized.replace(/\./g, "").replace(",", ".");
    } else {
      normalized = normalized.replace(/,/g, "");
    }
  } else if (lastComma > -1) {
    // Only comma present — treat as decimal if <= 2 trailing digits or single comma
    const parts = normalized.split(",");
    if (parts.length === 2 && parts[1].length <= 2) {
      normalized = `${parts[0]}.${parts[1]}`;
    } else {
      throw new Error("Formato de montante inválido.");
    }
  }

  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    throw new Error("Introduz um montante válido com até 2 casas decimais.");
  }

  const minorUnits = CURRENCY_META[currency].minorUnits;
  const [wholePart, fracPart = ""] = normalized.split(".");
  const paddedFrac = fracPart.padEnd(minorUnits, "0").slice(0, minorUnits);

  const wholeBig = BigInt(wholePart);
  const factor = BigInt(10 ** minorUnits);
  const totalMinor = wholeBig * factor + BigInt(paddedFrac || "0");

  if (totalMinor > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new Error("Montante excede o limite suportado.");
  }

  return Number(totalMinor);
}

/**
 * Formats integer minor units as human-readable currency string
 * matching WALK's European Portuguese editorial convention (e.g. "3.250,00 EUR" or "€3.250,00").
 */
export function formatMinorMoney(
  amountMinor: number,
  currency: CurrencyCode,
  options?: {
    showCode?: boolean;
    showSymbol?: boolean;
    signed?: boolean;
    masked?: boolean;
  }
): string {
  const showCode = options?.showCode ?? true;
  const showSymbol = options?.showSymbol ?? false;
  const signed = options?.signed ?? false;
  const masked = options?.masked ?? false;

  if (masked) {
    return showCode ? `•••••• ${currency}` : "••••••";
  }

  if (!Number.isSafeInteger(amountMinor)) {
    throw new Error(`Invalid minor unit amount: ${amountMinor}`);
  }

  const isNegative = amountMinor < 0;
  const absMinor = Math.abs(amountMinor);
  const whole = Math.floor(absMinor / 100);
  const frac = absMinor % 100;

  const wholeFormatted = whole
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const fracFormatted = frac.toString().padStart(2, "0");

  const signPrefix = isNegative ? "-" : signed && amountMinor > 0 ? "+" : "";
  const meta = CURRENCY_META[currency];

  if (showSymbol && !showCode) {
    return `${signPrefix}${meta.symbol}${wholeFormatted},${fracFormatted}`;
  }
  if (showSymbol && showCode) {
    return `${signPrefix}${meta.symbol}${wholeFormatted},${fracFormatted} ${currency}`;
  }
  return `${signPrefix}${wholeFormatted},${fracFormatted} ${currency}`;
}

/**
 * Formats minor units to plain decimal string for inputs (e.g. "250.00").
 */
export function minorToPlainDecimal(amountMinor: number): string {
  const sign = amountMinor < 0 ? "-" : "";
  const abs = Math.abs(amountMinor);
  const whole = Math.floor(abs / 100);
  const frac = abs % 100;
  return `${sign}${whole}.${frac.toString().padStart(2, "0")}`;
}

/**
 * Applies a basis-points fee (e.g., 35 bps = 0.35%) using exact integer BigInt math.
 */
export function calculateBpsFeeMinor(
  amountMinor: number,
  feeBps: number,
  minFeeMinor = 0,
  mode: RoundingMode = "HALF_UP"
): number {
  if (amountMinor <= 0 || (feeBps <= 0 && minFeeMinor <= 0)) return 0;
  const computed = Number(
    divideRoundBigInt(BigInt(amountMinor) * BigInt(feeBps), BPS_SCALE, mode)
  );
  return Math.max(computed, minFeeMinor);
}

/**
 * Converts an integer minor-unit amount using a scaled integer FX rate
 * (where rateScaled = rate * 1_000_000).
 */
export function convertMinorByScaledRate(
  amountMinor: number,
  rateScaled: number,
  mode: RoundingMode = "HALF_EVEN"
): number {
  if (!Number.isSafeInteger(amountMinor)) {
    throw new Error("Source amount must be a safe integer in minor units.");
  }
  if (!Number.isSafeInteger(rateScaled) || rateScaled <= 0) {
    throw new Error("FX rate must be a positive scaled integer.");
  }
  const result = divideRoundBigInt(
    BigInt(amountMinor) * BigInt(rateScaled),
    RATE_SCALE,
    mode
  );
  if (result > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new Error("Converted amount exceeds safe integer bounds.");
  }
  return Number(result);
}

/**
 * Formats a scaled FX rate (1_000_000 scale) cleanly for display (e.g., "73,5000" or "1,0842").
 */
export function formatScaledRate(rateScaled: number, decimals = 4): string {
  const scaledBig = BigInt(Math.round(rateScaled));
  const divisor = 10n ** BigInt(6 - decimals);
  const rounded = divideRoundBigInt(scaledBig, divisor, "HALF_UP");
  const factor = 10n ** BigInt(decimals);
  const whole = rounded / factor;
  const frac = (rounded % factor).toString().padStart(decimals, "0");
  return `${whole.toString()},${frac}`;
}

/**
 * Computes percentage change between two integer values safely (returns null if base is 0).
 */
export function computeDeltaPercent(
  currentMinor: number,
  previousMinor: number
): number | null {
  if (previousMinor === 0) return null;
  const diff = currentMinor - previousMinor;
  return Math.round((diff / Math.abs(previousMinor)) * 1000) / 10; // 1 decimal place
}
