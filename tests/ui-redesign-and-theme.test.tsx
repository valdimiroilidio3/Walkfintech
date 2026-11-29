import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it } from "vitest";
import { DashboardCardsStrip } from "@/components/app/DashboardCardsStrip";
import { MonthlyInsightsBarChart } from "@/components/app/DashboardCharts";
import { MOBILE_BOTTOM_NAV } from "@/components/app/AppShell";
import { ReceiveFundsModal } from "@/components/app/ReceiveFundsModal";
import { TransactionListItem } from "@/components/app/TransactionListItem";
import { WalkLogo } from "@/components/brand/WalkLogo";
import {
  isValidThemePreference,
  resolveThemePreference,
  THEME_STORAGE_KEY,
  ThemeProvider,
} from "@/components/providers/ThemeProvider";
import { resetDbConnectionForTests } from "@/lib/db";
import { resetRateLimitsForTests } from "@/lib/security/rate-limit";
import { registerUser } from "@/lib/services/auth.service";
import { getDashboardAnalytics } from "@/lib/services/finance.service";
import type {
  AccountSummary,
  CardRecord,
  DashboardAnalytics,
  TransactionRecord,
} from "@/lib/types";

describe("Theme system & WALK brand design tokens", () => {
  it("resolves light, dark, and system theme preferences accurately", () => {
    expect(THEME_STORAGE_KEY).toBe("walk_theme_preference");
    expect(isValidThemePreference("light")).toBe(true);
    expect(isValidThemePreference("dark")).toBe(true);
    expect(isValidThemePreference("system")).toBe(true);
    expect(isValidThemePreference("neon")).toBe(false);
    expect(isValidThemePreference(null)).toBe(false);

    expect(resolveThemePreference("light", true)).toBe("light");
    expect(resolveThemePreference("dark", false)).toBe("dark");
    expect(resolveThemePreference("system", true)).toBe("dark");
    expect(resolveThemePreference("system", false)).toBe("light");
  });

  it("renders WalkLogo with light, dark, and auto semantic theme variants", () => {
    const autoHtml = renderToStaticMarkup(<WalkLogo variant="auto" />);
    const lightHtml = renderToStaticMarkup(<WalkLogo variant="light" />);
    const darkHtml = renderToStaticMarkup(<WalkLogo variant="dark" />);

    expect(autoHtml).toContain('aria-label="WALK"');
    expect(autoHtml).toContain("fill-walk-ink");
    expect(lightHtml).toContain("fill-white");
    expect(darkHtml).toContain("fill-[#0F0F0F]");
  });
});

describe("DashboardCardsStrip — real card showcase & security boundaries", () => {
  const sampleAccounts: AccountSummary[] = [
    {
      id: "acc-eur",
      userId: "user-1",
      currency: "EUR",
      accountNumber: "PT50 0099 1234 5678 9012 3456 7",
      status: "active",
      isPrimary: true,
      balanceMinor: 120000,
      pendingDebitMinor: 0,
      availableMinor: 120000,
      createdAt: "2026-01-01T00:00:00.000Z",
    },
    {
      id: "acc-usd",
      userId: "user-1",
      currency: "USD",
      accountNumber: "US90 WALK 8832 0011 4455",
      status: "active",
      isPrimary: false,
      balanceMinor: 85000,
      pendingDebitMinor: 0,
      availableMinor: 85000,
      createdAt: "2026-01-01T00:00:00.000Z",
    },
  ];

  const sampleCards: CardRecord[] = [
    {
      id: "card-1",
      userId: "user-1",
      accountId: "acc-eur",
      label: "WALK Viagem",
      holderName: "DANIEL MENDES",
      kind: "physical",
      tier: "walk_premium",
      material: "brushed_metal",
      accent: "emerald",
      last4: "4829",
      expiryDisplay: "08/29",
      status: "active",
      monthlyLimitMinor: 250000,
      dailyLimitMinor: 80000,
      spentThisMonthMinor: 64500,
      onlinePaymentsEnabled: true,
      contactlessEnabled: true,
      internationalEnabled: true,
      atmEnabled: true,
      orderStatus: "delivered_demo",
      shippingCity: "Lisboa",
      createdAt: "2026-01-10T10:00:00.000Z",
    },
    {
      id: "card-2",
      userId: "user-1",
      accountId: "acc-usd",
      label: "Subscrições Cloud",
      holderName: "DANIEL MENDES",
      kind: "virtual",
      tier: "walk_dark",
      material: "matte_titanium",
      accent: "silver",
      last4: "9012",
      expiryDisplay: "11/28",
      status: "frozen",
      monthlyLimitMinor: 100000,
      dailyLimitMinor: 50000,
      spentThisMonthMinor: 22000,
      onlinePaymentsEnabled: true,
      contactlessEnabled: false,
      internationalEnabled: true,
      atmEnabled: false,
      orderStatus: null,
      shippingCity: null,
      createdAt: "2026-02-15T12:00:00.000Z",
    },
  ];

  it("renders honest empty state when user has zero cards (never fabricates cards)", () => {
    const html = renderToStaticMarkup(
      <DashboardCardsStrip cards={[]} loading={false} />
    );
    expect(html).toContain("Sem cartões emitidos");
    expect(html).toContain("/app/cartoes");
    expect(html).not.toContain("•••• ••••");
  });

  it("displays masked last4, status, and monthly spend without exposing sensitive PAN/CVV", () => {
    const html = renderToStaticMarkup(
      <DashboardCardsStrip
        cards={sampleCards}
        accounts={sampleAccounts}
        hideBalances={false}
      />
    );
    expect(html).toContain("4829");
    expect(html).toContain("WALK Viagem");
    expect(html).toContain("Subscrições Cloud");
    expect(html).toContain("Ativo");
    expect(html).toContain("CVV •••");
    expect(html).not.toMatch(/CVV\s+\d{3}/);

    const hiddenHtml = renderToStaticMarkup(
      <DashboardCardsStrip
        cards={sampleCards}
        accounts={sampleAccounts}
        hideBalances={true}
      />
    );
    expect(hiddenHtml).toContain("••••");
    expect(hiddenHtml).not.toContain("645,00");
  });
});

describe("TransactionListItem & ReceiveFundsModal", () => {
  const sampleTx: TransactionRecord = {
    id: "tx-1",
    userId: "user-1",
    accountId: "acc-1",
    type: "card_payment",
    direction: "debit",
    status: "pending",
    amountMinor: 1450,
    feeMinor: 0,
    currency: "EUR",
    title: "Café da Baixa",
    counterpartyName: "Café da Baixa Lda",
    category: "Alimentação",
    reference: "WLK-99102",
    description: "Pequeno-almoço",
    cardId: "card-1",
    fxQuoteId: null,
    fxRateApplied: null,
    isSimulated: true,
    metadata: null,
    createdAt: "2026-11-28T09:15:00.000Z",
    updatedAt: "2026-11-28T09:15:00.000Z",
  };

  it("renders signed amount, category, status badge, and respects balance masking", () => {
    const html = renderToStaticMarkup(
      <TransactionListItem tx={sampleTx} hideBalances={false} />
    );
    expect(html).toContain("Café da Baixa");
    expect(html).toContain("Alimentação");
    expect(html).toContain("Pendente");
    expect(html).toContain("14,50");

    const masked = renderToStaticMarkup(
      <TransactionListItem tx={sampleTx} hideBalances={true} />
    );
    expect(masked).not.toContain("14,50");
    expect(masked).toContain("••••");
  });

  it("shows real user IBAN and holder details in ReceiveFundsModal", () => {
    const accounts: AccountSummary[] = [
      {
        id: "acc-eur",
        userId: "user-1",
        currency: "EUR",
        accountNumber: "PT50 0099 1234 5678 9012 3456 7",
        status: "active",
        isPrimary: true,
        balanceMinor: 120000,
        pendingDebitMinor: 0,
        availableMinor: 120000,
        createdAt: "2026-01-01T00:00:00.000Z",
      },
    ];
    const html = renderToStaticMarkup(
      <ReceiveFundsModal
        open={true}
        onClose={() => {}}
        holderName="Daniel Mendes"
        accounts={accounts}
      />
    );
    expect(html).toContain("Receber dinheiro");
    expect(html).toContain("PT50 0099 1234 5678 9012 3456 7");
    expect(html).toContain("Daniel Mendes");
  });
});

describe("MonthlyInsightsBarChart & 6-month real ledger analytics", () => {
  beforeEach(() => {
    process.env.WALK_DB_PATH = ":memory:";
    resetDbConnectionForTests();
    resetRateLimitsForTests();
  });

  it("returns 6 months of real cashflow series with zeros for a fresh account (no fabricated history)", async () => {
    const reg = await registerUser({
      fullName: "Ana Rodrigues",
      email: "ana.analytics@walk.test",
      password: "WalkPassword2026!",
      country: "Portugal",
      ipAddress: "127.0.0.1",
      userAgent: "Vitest",
    });

    const analytics = getDashboardAnalytics(reg.user.id, "EUR", 30);
    expect(analytics.cashflowSeries).toHaveLength(6);
    expect(analytics.totalBalanceDisplayMinor).toBe(0);
    expect(
      analytics.cashflowSeries.every(
        (m) => m.inflowsMinor === 0 && m.outflowsMinor === 0
      )
    ).toBe(true);

    const emptyChartHtml = renderToStaticMarkup(
      <ThemeProvider>
        <MonthlyInsightsBarChart
          data={analytics.cashflowSeries}
          currency="EUR"
          hideBalances={false}
          metric="outflows"
        />
      </ThemeProvider>
    );
    expect(emptyChartHtml).toContain("Sem despesas registadas neste período");
  });

  it("renders interactive month tabs and real amounts when ledger data exists", () => {
    const series: DashboardAnalytics["cashflowSeries"] = [
      { month: "2026-06", label: "jun", inflowsMinor: 210000, outflowsMinor: 84000 },
      { month: "2026-07", label: "jul", inflowsMinor: 210000, outflowsMinor: 92000 },
      { month: "2026-08", label: "ago", inflowsMinor: 245000, outflowsMinor: 121000 },
      { month: "2026-09", label: "set", inflowsMinor: 210000, outflowsMinor: 78000 },
      { month: "2026-10", label: "out", inflowsMinor: 220000, outflowsMinor: 95000 },
      { month: "2026-11", label: "nov", inflowsMinor: 215000, outflowsMinor: 64000 },
    ];

    const html = renderToStaticMarkup(
      <ThemeProvider>
        <MonthlyInsightsBarChart
          data={series}
          currency="EUR"
          hideBalances={false}
          metric="outflows"
        />
      </ThemeProvider>
    );
    expect(html).toContain('role="tablist"');
    expect(html).toContain("ago");
    expect(html).toContain("1");
    expect(html).toContain("210,00");
  });
});

describe("Mobile bottom navigation contract", () => {
  it("prioritizes 5 clean, compact, real application routes without dead links", () => {
    expect(MOBILE_BOTTOM_NAV).toHaveLength(5);
    expect(MOBILE_BOTTOM_NAV.map((i) => i.href)).toEqual([
      "/app",
      "/app/contas",
      "/app/transferencias",
      "/app/estatisticas",
      "/app/perfil",
    ]);
    expect(MOBILE_BOTTOM_NAV.some((i) => i.accent)).toBe(true);
  });
});
