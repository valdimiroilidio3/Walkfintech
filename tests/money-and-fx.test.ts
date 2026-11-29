import { describe, expect, it } from "vitest";
import {
  calculateBpsFeeMinor,
  computeDeltaPercent,
  convertMinorByScaledRate,
  divideRoundBigInt,
  formatMinorMoney,
  formatScaledRate,
  parseMoneyInputToMinor,
} from "@/lib/money";
import {
  buildSyntheticRateMatrix,
  calculateFxQuote,
  isQuoteExpired,
} from "@/lib/fx-engine";

describe("WALK Monetary Precision Engine (Integer Minor Units)", () => {
  it("parses European and US decimal strings into exact integer minor units without float drift", () => {
    expect(parseMoneyInputToMinor("3250,00", "EUR")).toBe(325000);
    expect(parseMoneyInputToMinor("3.250,50", "EUR")).toBe(325050);
    expect(parseMoneyInputToMinor("1,250.75", "USD")).toBe(125075);
    expect(parseMoneyInputToMinor("0,01", "GBP")).toBe(1);
    expect(parseMoneyInputToMinor("19.99", "EUR")).toBe(1999);
    expect(parseMoneyInputToMinor("42000", "MZN")).toBe(4200000);

    // Classic float trap: 0.1 + 0.2 !== 0.3 in IEEE-754, exact in minor units
    const a = parseMoneyInputToMinor("0.10", "EUR");
    const b = parseMoneyInputToMinor("0.20", "EUR");
    expect(a + b).toBe(30);
  });

  it("rejects malformed or negative monetary strings", () => {
    expect(() => parseMoneyInputToMinor("", "EUR")).toThrow();
    expect(() => parseMoneyInputToMinor("-50,00", "EUR")).toThrow();
    expect(() => parseMoneyInputToMinor("12,345", "EUR")).toThrow();
    expect(() => parseMoneyInputToMinor("abc", "USD")).toThrow();
  });

  it("performs exact BigInt division with explicit rounding modes", () => {
    // 5 / 2 = 2.5
    expect(divideRoundBigInt(5n, 2n, "HALF_EVEN")).toBe(2n);
    expect(divideRoundBigInt(7n, 2n, "HALF_EVEN")).toBe(4n);
    expect(divideRoundBigInt(5n, 2n, "HALF_UP")).toBe(3n);
    expect(divideRoundBigInt(5n, 2n, "FLOOR")).toBe(2n);
    expect(divideRoundBigInt(5n, 2n, "CEIL")).toBe(3n);
  });

  it("formats minor units cleanly with European Portuguese separators and privacy masking", () => {
    expect(formatMinorMoney(325000, "EUR")).toBe("3.250,00 EUR");
    expect(formatMinorMoney(-5420, "EUR")).toBe("-54,20 EUR");
    expect(formatMinorMoney(50000, "EUR", { signed: true })).toBe("+500,00 EUR");
    expect(formatMinorMoney(4200000, "MZN")).toBe("42.000,00 MZN");
    expect(formatMinorMoney(325000, "EUR", { masked: true })).toBe("•••••• EUR");
  });

  it("computes basis-point fees and minimum fees accurately", () => {
    // 1000.00 EUR at 5 bps (0.05%) = 0.50 EUR (50 minor)
    expect(calculateBpsFeeMinor(100000, 5, 50)).toBe(50);
    // 100.00 EUR at 5 bps = 5 minor -> minimum fee 50 applies
    expect(calculateBpsFeeMinor(10000, 5, 50)).toBe(50);
    // 10,000.00 EUR at 15 bps = 15.00 EUR (1500 minor)
    expect(calculateBpsFeeMinor(1000000, 15, 50)).toBe(1500);
  });

  it("converts scaled FX rates accurately and computes period deltas safely", () => {
    // 1000.00 EUR at 73.500000 MZN/EUR = 73500.00 MZN
    expect(convertMinorByScaledRate(100000, 73_500_000)).toBe(7350000);
    expect(formatScaledRate(73_500_000, 2)).toBe("73,50");
    expect(computeDeltaPercent(542000, 529297)).toBe(2.4);
    expect(computeDeltaPercent(10000, 0)).toBeNull();
  });
});

describe("WALK Independent FX Conversion Engine", () => {
  const nowIso = "2026-11-29T12:00:00.000Z";
  const matrix = buildSyntheticRateMatrix(nowIso);

  it("generates all 12 directed currency pairs across EUR, USD, GBP, MZN", () => {
    expect(matrix).toHaveLength(12);
    const eurMzn = matrix.find(
      (r) => r.baseCurrency === "EUR" && r.quoteCurrency === "MZN"
    );
    expect(eurMzn).toBeDefined();
    expect(eurMzn?.marketRateScaled).toBe(73_500_000);
    expect(eurMzn?.isSynthetic).toBe(true);
  });

  it("separates market reference rate, WALK offered rate, commission, and estimated output", () => {
    const eurMzn = matrix.find(
      (r) => r.baseCurrency === "EUR" && r.quoteCurrency === "MZN"
    )!;
    const quote = calculateFxQuote({
      fromCurrency: "EUR",
      toCurrency: "MZN",
      sourceAmountMinor: 100000, // 1000.00 EUR
      rateRecord: eurMzn,
      now: new Date(nowIso),
      quoteTtlSeconds: 60,
    });

    expect(quote.feeMinor).toBe(50); // 0.50 EUR transparent fee
    expect(quote.netSourceAmountMinor).toBe(99950);
    expect(quote.offeredRateScaled).toBeLessThan(quote.marketRateScaled);
    expect(quote.estimatedReceiveMinor).toBeGreaterThan(7_300_000);
    expect(quote.expiresAt).toBe("2026-11-29T12:01:00.000Z");
    expect(isQuoteExpired(quote.expiresAt, new Date("2026-11-29T12:00:30.000Z"))).toBe(
      false
    );
    expect(isQuoteExpired(quote.expiresAt, new Date("2026-11-29T12:01:01.000Z"))).toBe(
      true
    );
  });

  it("rejects same-currency conversions and amounts below minimum fee", () => {
    const eurUsd = matrix.find(
      (r) => r.baseCurrency === "EUR" && r.quoteCurrency === "USD"
    )!;
    expect(() =>
      calculateFxQuote({
        fromCurrency: "EUR",
        toCurrency: "EUR",
        sourceAmountMinor: 10000,
        rateRecord: eurUsd,
      })
    ).toThrow();

    expect(() =>
      calculateFxQuote({
        fromCurrency: "EUR",
        toCurrency: "USD",
        sourceAmountMinor: 40, // below 50 minor min fee
        rateRecord: eurUsd,
      })
    ).toThrow();
  });
});
