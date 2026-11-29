import {
  BPS_SCALE,
  RATE_SCALE,
  RATE_SCALE_NUM,
  calculateBpsFeeMinor,
  convertMinorByScaledRate,
  divideRoundBigInt,
} from "./money";
import {
  SUPPORTED_CURRENCIES,
  type CurrencyCode,
  type ExchangeRateRecord,
} from "./types";

/**
 * WALK Independent FX Conversion Engine
 * -----------------------------------------------------------------------------
 * Decoupled from UI and database transport.
 * - Uses EUR as the internal triangulation anchor when direct pairs aren't seeded.
 * - Clearly separates market reference rate, WALK offered rate (after spread),
 *   explicit fee, net converted principal, and estimated final credit.
 * - Enforces quote expiration (default 60 seconds) and explicit provider metadata.
 * - NEVER claims synthetic demo reference rates are live market feeds.
 */

export const DEMO_FX_PROVIDER_NAME =
  "WALK Demo Reference Feed (sintético — não é cotação de mercado em tempo real)";

export const DEFAULT_QUOTE_TTL_SECONDS = 60;

/**
 * Synthetic reference market rates against 1 EUR (scaled by 1_000_000).
 * Anchored coherently with the WALK visual reference (1 EUR ≈ 73.50 MZN).
 */
export const SYNTHETIC_EUR_MARKET_RATES_SCALED: Record<CurrencyCode, number> = {
  EUR: 1_000_000, // 1.000000
  USD: 1_085_000, // 1.085000
  GBP: 855_000, // 0.855000
  MZN: 73_500_000, // 73.500000
};

export interface FxRuleConfig {
  spreadBps: number; // e.g., 25 bps = 0.25% spread vs reference
  feeBps: number; // transparent conversion fee in bps (e.g., 5 bps = 0.05%)
  minFeeMinorByCurrency: Record<CurrencyCode, number>;
  quoteTtlSeconds: number;
}

export const DEFAULT_FX_RULES: FxRuleConfig = {
  spreadBps: 25, // 0.25%
  feeBps: 5, // 0.05% (e.g., 1000 EUR -> 0,50 EUR fee, matching WALK design reference!)
  minFeeMinorByCurrency: {
    EUR: 50, // 0,50 EUR
    USD: 50, // 0,50 USD
    GBP: 50, // 0,50 GBP
    MZN: 3500, // 35,00 MZN
  },
  quoteTtlSeconds: DEFAULT_QUOTE_TTL_SECONDS,
};

export interface FxCalculationInput {
  fromCurrency: CurrencyCode;
  toCurrency: CurrencyCode;
  sourceAmountMinor: number;
  rateRecord: ExchangeRateRecord;
  now?: Date;
  quoteTtlSeconds?: number;
}

export interface FxCalculationOutput {
  fromCurrency: CurrencyCode;
  toCurrency: CurrencyCode;
  sourceAmountMinor: number;
  marketRateScaled: number;
  offeredRateScaled: number;
  spreadBps: number;
  feeMinor: number;
  netSourceAmountMinor: number;
  estimatedReceiveMinor: number;
  providerName: string;
  isSynthetic: boolean;
  rateUpdatedAt: string;
  calculatedAt: string;
  expiresAt: string;
}

/**
 * Generates a full matrix of ExchangeRateRecord pairs from EUR-anchored reference rates.
 */
export function buildSyntheticRateMatrix(
  updatedAtIso: string,
  rules: FxRuleConfig = DEFAULT_FX_RULES
): ExchangeRateRecord[] {
  const rates: ExchangeRateRecord[] = [];

  for (const base of SUPPORTED_CURRENCIES) {
    for (const quote of SUPPORTED_CURRENCIES) {
      if (base === quote) continue;

      const basePerEur = BigInt(SYNTHETIC_EUR_MARKET_RATES_SCALED[base]);
      const quotePerEur = BigInt(SYNTHETIC_EUR_MARKET_RATES_SCALED[quote]);

      // quote per 1 base = (quotePerEur * RATE_SCALE) / basePerEur
      const marketRateScaled = Number(
        divideRoundBigInt(quotePerEur * RATE_SCALE, basePerEur, "HALF_EVEN")
      );

      rates.push({
        baseCurrency: base,
        quoteCurrency: quote,
        marketRateScaled,
        walkSpreadBps: rules.spreadBps,
        feeBps: rules.feeBps,
        minFeeMinor: rules.minFeeMinorByCurrency[base],
        providerName: DEMO_FX_PROVIDER_NAME,
        isSynthetic: true,
        updatedAt: updatedAtIso,
      });
    }
  }

  return rates;
}

/**
 * Calculates an FX conversion quote strictly in integer minor units.
 *
 * Accounting invariant:
 * - User's source account is debited `sourceAmountMinor`.
 * - Commission `feeMinor` is deducted transparently from `sourceAmountMinor`
 *   (or rejected if sourceAmountMinor <= feeMinor).
 * - Remaining `netSourceAmountMinor = sourceAmountMinor - feeMinor` is converted
 *   at `offeredRateScaled` (derived from `marketRateScaled` minus `walkSpreadBps`).
 */
export function calculateFxQuote(
  input: FxCalculationInput
): FxCalculationOutput {
  const { fromCurrency, toCurrency, sourceAmountMinor, rateRecord } = input;

  if (fromCurrency === toCurrency) {
    throw new Error("Seleciona duas moedas diferentes para efetuar câmbio.");
  }

  if (!Number.isSafeInteger(sourceAmountMinor) || sourceAmountMinor <= 0) {
    throw new Error("O montante a converter deve ser superior a zero.");
  }

  if (
    rateRecord.baseCurrency !== fromCurrency ||
    rateRecord.quoteCurrency !== toCurrency
  ) {
    throw new Error("A taxa fornecida não corresponde ao par de moedas selecionado.");
  }

  if (rateRecord.marketRateScaled <= 0) {
    throw new Error("Taxa de câmbio indisponível para este par.");
  }

  // Offered rate reflects explicit WALK spread vs market reference rate
  const spreadMultiplier = BPS_SCALE - BigInt(rateRecord.walkSpreadBps);
  const offeredRateScaled = Number(
    divideRoundBigInt(
      BigInt(rateRecord.marketRateScaled) * spreadMultiplier,
      BPS_SCALE,
      "HALF_EVEN"
    )
  );

  const feeMinor = calculateBpsFeeMinor(
    sourceAmountMinor,
    rateRecord.feeBps,
    rateRecord.minFeeMinor,
    "HALF_UP"
  );

  if (sourceAmountMinor <= feeMinor) {
    throw new Error(
      "O montante é demasiado baixo para cobrir a comissão mínima de conversão."
    );
  }

  const netSourceAmountMinor = sourceAmountMinor - feeMinor;
  const estimatedReceiveMinor = convertMinorByScaledRate(
    netSourceAmountMinor,
    offeredRateScaled,
    "HALF_EVEN"
  );

  if (estimatedReceiveMinor <= 0) {
    throw new Error(
      "O valor estimado a receber é inferior à unidade monetária mínima."
    );
  }

  const now = input.now ?? new Date();
  const ttlSeconds = input.quoteTtlSeconds ?? DEFAULT_QUOTE_TTL_SECONDS;
  const expiresAt = new Date(now.getTime() + ttlSeconds * 1000);

  return {
    fromCurrency,
    toCurrency,
    sourceAmountMinor,
    marketRateScaled: rateRecord.marketRateScaled,
    offeredRateScaled,
    spreadBps: rateRecord.walkSpreadBps,
    feeMinor,
    netSourceAmountMinor,
    estimatedReceiveMinor,
    providerName: rateRecord.providerName,
    isSynthetic: rateRecord.isSynthetic,
    rateUpdatedAt: rateRecord.updatedAt,
    calculatedAt: now.toISOString(),
    expiresAt: expiresAt.toISOString(),
  };
}

/**
 * Checks whether a quote has expired at `now`.
 */
export function isQuoteExpired(expiresAtIso: string, now: Date = new Date()): boolean {
  const expiresMs = Date.parse(expiresAtIso);
  if (Number.isNaN(expiresMs)) return true;
  return now.getTime() >= expiresMs;
}

/**
 * Converts an amount in `currency` to its display equivalent in `displayCurrency`
 * using market reference rates (for portfolio valuation / reporting, no fee applied).
 */
export function convertForValuation(
  amountMinor: number,
  currency: CurrencyCode,
  displayCurrency: CurrencyCode,
  rates: ExchangeRateRecord[]
): number {
  if (currency === displayCurrency || amountMinor === 0) {
    return amountMinor;
  }
  const direct = rates.find(
    (r) => r.baseCurrency === currency && r.quoteCurrency === displayCurrency
  );
  if (direct) {
    return convertMinorByScaledRate(amountMinor, direct.marketRateScaled, "HALF_EVEN");
  }
  // Fallback via EUR anchor
  const basePerEur = BigInt(SYNTHETIC_EUR_MARKET_RATES_SCALED[currency]);
  const quotePerEur = BigInt(SYNTHETIC_EUR_MARKET_RATES_SCALED[displayCurrency]);
  const rateScaled = Number(
    divideRoundBigInt(quotePerEur * BigInt(RATE_SCALE_NUM), basePerEur, "HALF_EVEN")
  );
  return convertMinorByScaledRate(amountMinor, rateScaled, "HALF_EVEN");
}
