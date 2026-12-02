import { describe, expect, it } from "vitest";
import { formatLocalDate, formatLocalMoney } from "../src/lib/formatters";

describe("Phase 6: Local Formatting & Accessibility Helpers", () => {
  it("formats EUR, USD, GBP, and MZN across pt-PT and en-GB locales", () => {
    const eurPt = formatLocalMoney(125050, "EUR", "pt-PT");
    const usdEn = formatLocalMoney(125050, "USD", "en-GB");
    const gbpEn = formatLocalMoney(125050, "GBP", "en-GB");
    const mznPt = formatLocalMoney(125050, "MZN", "pt-PT");

    expect(eurPt).toContain("1250,50");
    expect(usdEn).toContain("1,250.50");
    expect(gbpEn).toContain("£1,250.50");
    expect(mznPt).toContain("1250,50");
  });

  it("handles invalid dates and null values gracefully without throwing", () => {
    expect(formatLocalDate(null)).toBe("—");
    expect(formatLocalDate(undefined)).toBe("—");
    expect(formatLocalDate("not-a-date")).toBe("—");
    expect(formatLocalDate("2026-11-29T12:00:00Z", "en-GB", "UTC")).toContain("2026");
  });
});
