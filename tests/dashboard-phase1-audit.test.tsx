import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";
import { GET as dashboardGET } from "@/app/api/dashboard/route";
import { POST as demoTopupPOST } from "@/app/api/accounts/demo-topup/route";
import { AppContextProvider } from "@/components/app/AppContext";
import { AppShell } from "@/components/app/AppShell";
import { DashboardCardsStrip } from "@/components/app/DashboardCardsStrip";
import {
  BalanceEvolutionChart,
  ExpensesDonutChart,
} from "@/components/app/DashboardCharts";
import { ReceiveFundsModal } from "@/components/app/ReceiveFundsModal";
import { TransactionListItem } from "@/components/app/TransactionListItem";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { resetDbConnectionForTests } from "@/lib/db";
import { convertForValuation } from "@/lib/fx-engine";
import { registerUser } from "@/lib/services/auth.service";
import { getDashboardAnalytics } from "@/lib/services/finance.service";
import { listExchangeRates } from "@/lib/services/fx.service";
import {
  creditSyntheticDemoFunds,
  getUserAccounts,
} from "@/lib/services/ledger.service";
import { createTransfer } from "@/lib/services/transfer.service";
import { createBeneficiary } from "@/lib/services/user.service";
import type {
  AccountSummary,
  CardRecord,
  TransactionRecord,
  UserProfile,
} from "@/lib/types";

vi.mock("next/navigation", () => ({
  usePathname: () => "/app",
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
}));

function buildAuthedRequest(
  url: string,
  opts: { method?: string; token?: string; body?: unknown; headers?: Record<string, string> } = {}
) {
  const headers = new Headers(opts.headers);
  headers.set("origin", "http://localhost:3000");
  headers.set("host", "localhost:3000");
  if (opts.body !== undefined) {
    headers.set("content-type", "application/json");
  }
  if (opts.token) {
    headers.set("cookie", `walk_session=${opts.token}`);
  }
  return new NextRequest(url, {
    method: opts.method ?? "GET",
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
}

describe("WALK Fintech — Master Prompt 01 (Phase 1 Dashboard Audit & Integrity)", () => {
  let tempDbPath = "";

  beforeEach(() => {
    resetDbConnectionForTests();
    tempDbPath = path.join(
      os.tmpdir(),
      `walk-dashboard-phase1-${Date.now()}-${Math.random().toString(36).slice(2)}.sqlite`
    );
    process.env.WALK_DB_PATH = tempDbPath;
  });

  afterEach(() => {
    resetDbConnectionForTests();
    delete process.env.WALK_DB_PATH;
    if (tempDbPath && fs.existsSync(tempDbPath)) {
      fs.rmSync(tempDbPath, { force: true });
    }
  });

  it("enforces authentication, user isolation, and no-store cache headers on GET /api/dashboard", async () => {
    const unauth = await dashboardGET(
      buildAuthedRequest("http://localhost:3000/api/dashboard?currency=EUR&days=30")
    );
    expect(unauth.status).toBe(401);

    const userA = await registerUser({
      fullName: "Ana Silva",
      email: "ana.dash@walkfintech.test",
      password: "WalkPassword123!",
      country: "Portugal",
      ipAddress: "127.0.0.1",
      userAgent: "vitest",
    });
    const userB = await registerUser({
      fullName: "Bruno Costa",
      email: "bruno.dash@walkfintech.test",
      password: "WalkPassword123!",
      country: "Portugal",
      ipAddress: "127.0.0.1",
      userAgent: "vitest",
    });

    creditSyntheticDemoFunds({
      userId: userA.user.id,
      currency: "EUR",
      amountMinor: 250_000,
    });
    creditSyntheticDemoFunds({
      userId: userB.user.id,
      currency: "EUR",
      amountMinor: 99_900,
    });

    const resA = await dashboardGET(
      buildAuthedRequest("http://localhost:3000/api/dashboard?currency=EUR&days=30", {
        token: userA.sessionToken,
      })
    );
    expect(resA.status).toBe(200);
    expect(resA.headers.get("cache-control")).toContain("no-store");
    expect(resA.headers.get("cache-control")).toContain("private");

    const jsonA = await resA.json();
    expect(jsonA.user.id).toBe(userA.user.id);
    expect(jsonA.analytics.totalBalanceDisplayMinor).toBe(250_000);
    expect(jsonA.analytics.accounts.every((a: AccountSummary) => a.userId === userA.user.id)).toBe(true);
  });

  it("converts multi-currency balances accurately (never naively summing), reconciles balanceSeries with ledger_entries, tracks pending debits, and includes fees in outflows", async () => {
    const auth = await registerUser({
      fullName: "Carla Mendes",
      email: "carla.ledger@walkfintech.test",
      password: "WalkPassword123!",
      country: "Portugal",
      ipAddress: "127.0.0.1",
      userAgent: "vitest",
    });

    // Credit EUR 1,000.00 + USD 500.00 + MZN 73,500.00
    creditSyntheticDemoFunds({
      userId: auth.user.id,
      currency: "EUR",
      amountMinor: 100_000,
    });
    creditSyntheticDemoFunds({
      userId: auth.user.id,
      currency: "USD",
      amountMinor: 50_000,
    });
    creditSyntheticDemoFunds({
      userId: auth.user.id,
      currency: "MZN",
      amountMinor: 7_350_000,
    });

    const accounts = getUserAccounts(auth.user.id);
    const eurAcc = accounts.find((a) => a.currency === "EUR")!;
    const usdAcc = accounts.find((a) => a.currency === "USD")!;

    // International USD beneficiary triggers transparent fee on transfer_out
    const intlBeneficiary = createBeneficiary({
      userId: auth.user.id,
      name: "Acme Supplies US",
      bankName: "Mercury Bank",
      accountIdentifier: "US99000123456789",
      currency: "USD",
      country: "Estados Unidos",
    });

    const completedTx = createTransfer({
      userId: auth.user.id,
      kind: "beneficiary",
      fromAccountId: usdAcc.id,
      beneficiaryId: intlBeneficiary.id,
      amountMinor: 10_000, // 100.00 USD -> incurs fee
      demoScenario: "success",
      idempotencyKey: "tx-fee-check-1",
    });
    expect(completedTx.feeMinor).toBeGreaterThan(0);

    // Create a pending EUR debit to verify totalAvailable vs totalBalance distinction
    const ptBeneficiary = createBeneficiary({
      userId: auth.user.id,
      name: "Loja Lisboa",
      bankName: "Banco PT",
      accountIdentifier: "PT50000201231234567890154",
      currency: "EUR",
      country: "Portugal",
    });
    createTransfer({
      userId: auth.user.id,
      kind: "beneficiary",
      fromAccountId: eurAcc.id,
      beneficiaryId: ptBeneficiary.id,
      amountMinor: 15_000, // 150.00 EUR pending
      demoScenario: "pending",
      idempotencyKey: "tx-pending-check-1",
    });

    const analytics = getDashboardAnalytics(auth.user.id, "EUR", 30);
    const rates = listExchangeRates();

    // Must NOT naively sum raw minor units across EUR + USD + MZN
    const naiveSum = accounts.reduce((s, a) => s + a.balanceMinor, 0);
    expect(analytics.totalBalanceDisplayMinor).not.toBe(naiveSum);
    expect(analytics.hasMultiCurrencyAccounts).toBe(true);
    expect(analytics.rangeDays).toBe(30);
    expect(analytics.periodStartDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(analytics.periodEndDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    // Final point of balanceSeries reconciles 100% with ledger totalBalanceDisplayMinor
    expect(analytics.balanceSeries.length).toBeGreaterThan(0);
    expect(
      analytics.balanceSeries[analytics.balanceSeries.length - 1].balanceMinor
    ).toBe(analytics.totalBalanceDisplayMinor);

    // Pending debit is explicitly reflected in totalPendingDebitDisplayMinor & totalAvailableDisplayMinor
    expect(analytics.totalPendingDebitDisplayMinor).toBe(15_000);
    expect(analytics.totalAvailableDisplayMinor).toBe(
      analytics.totalBalanceDisplayMinor - 15_000
    );

    // Outflows include both principal AND fee in reference currency
    const expectedUsdDebitInEur =
      convertForValuation(completedTx.amountMinor, "USD", "EUR", rates) +
      convertForValuation(completedTx.feeMinor, "USD", "EUR", rates);
    expect(analytics.outflowsThisMonthDisplayMinor).toBe(expectedUsdDebitInEur);
  });

  it("prevents duplicate demo top-up ledger credits when the same Idempotency-Key is replayed", async () => {
    const auth = await registerUser({
      fullName: "Diogo Pereira",
      email: "diogo.idem@walkfintech.test",
      password: "WalkPassword123!",
      country: "Portugal",
      ipAddress: "127.0.0.1",
      userAgent: "vitest",
    });

    const key = "idem-topup-unique-12345";
    const first = await demoTopupPOST(
      buildAuthedRequest("http://localhost:3000/api/accounts/demo-topup", {
        method: "POST",
        token: auth.sessionToken,
        headers: { "Idempotency-Key": key },
        body: { currency: "EUR", amountMinor: 25_000 },
      })
    );
    expect(first.status).toBe(201);
    const firstJson = await first.json();

    const replay = await demoTopupPOST(
      buildAuthedRequest("http://localhost:3000/api/accounts/demo-topup", {
        method: "POST",
        token: auth.sessionToken,
        headers: { "Idempotency-Key": key },
        body: { currency: "EUR", amountMinor: 25_000 },
      })
    );
    expect(replay.status).toBe(201);
    const replayJson = await replay.json();

    // Must return the exact same transaction and credit EUR 250.00 ONCE, never twice
    expect(replayJson.transaction.id).toBe(firstJson.transaction.id);
    const eurAcc = getUserAccounts(auth.user.id).find((a) => a.currency === "EUR")!;
    expect(eurAcc.balanceMinor).toBe(25_000);
  });

  it("renders TransactionListItem with counterparty, accessible direction cues, exact tx id, and balance hiding", () => {
    const sampleTx: TransactionRecord = {
      id: "tx_audit_99",
      reference: "WLK-99",
      userId: "u1",
      accountId: "a1",
      currency: "EUR",
      direction: "credit",
      type: "transfer_in",
      status: "completed",
      amountMinor: 84_500,
      feeMinor: 0,
      category: "Rendimentos",
      title: "Pagamento de Fatura #204",
      counterpartyName: "Studio Atlântico Lda.",
      description: null,
      cardId: null,
      fxQuoteId: null,
      fxRateApplied: null,
      isSimulated: true,
      metadata: null,
      createdAt: "2026-11-29T10:30:00.000Z",
      updatedAt: "2026-11-29T10:30:00.000Z",
    };

    const visibleHtml = renderToStaticMarkup(
      <TransactionListItem tx={sampleTx} hideBalances={false} />
    );
    expect(visibleHtml).toContain('data-tx-id="tx_audit_99"');
    expect(visibleHtml).toContain("Pagamento de Fatura #204");
    expect(visibleHtml).toContain("Studio Atlântico Lda.");
    expect(visibleHtml).toContain("Entrada:");
    expect(visibleHtml).toContain("845,00");
    expect(visibleHtml).toContain("Concluído");

    const hiddenHtml = renderToStaticMarkup(
      <TransactionListItem tx={sampleTx} hideBalances={true} />
    );
    expect(hiddenHtml).not.toContain("845,00");
    expect(hiddenHtml).toContain("••••");
  });

  it("renders DashboardCardsStrip with disposable label fix, studioDesign sync, and clean error/empty states", () => {
    const accounts: AccountSummary[] = [
      {
        id: "acc_eur",
        userId: "u1",
        currency: "EUR",
        accountNumber: "DEMO-PT500001",
        status: "active",
        isPrimary: true,
        balanceMinor: 150_000,
        pendingDebitMinor: 0,
        availableMinor: 150_000,
        createdAt: "2026-01-01T10:00:00.000Z",
      },
    ];

    const disposableCard: CardRecord = {
      id: "crd_disp_1",
      userId: "u1",
      accountId: "acc_eur",
      label: "WALK Online Seguro",
      holderName: "INÊS FERREIRA",
      kind: "disposable",
      tier: "walk_emerald",
      material: "polymer",
      accent: "emerald",
      network: "visa",
      cardFunction: "debit",
      planTier: "standard",
      colorPreset: "classic_emerald",
      studioDesign: {
        version: 1,
        colorPreset: "midnight_blue",
        pattern: "none",
        material: "matte_titanium",
        planTier: "standard",
        network: "visa",
        cardFunction: "debit",
        textLayer: {
          content: "VIAGENS",
          x: 50,
          y: 54,
          size: "md",
          align: "center",
          color: "#FFFFFF",
        },
        iconLayer: null,
        imageLayer: null,
        watermarkLayer: {
          visible: true,
          x: 50,
          y: 50,
          scale: 1,
          opacity: 100,
        },
      },
      last4: "6182",
      expiryDisplay: "10/29",
      status: "active",
      monthlyLimitMinor: 100_000,
      dailyLimitMinor: 50_000,
      spentThisMonthMinor: 12_000,
      onlinePaymentsEnabled: true,
      internationalEnabled: true,
      contactlessEnabled: false,
      atmEnabled: false,
      orderStatus: null,
      shippingCity: null,
      createdAt: "2026-01-01T10:00:00.000Z",
    };

    const html = renderToStaticMarkup(
      <DashboardCardsStrip
        cards={[disposableCard]}
        accounts={accounts}
        fallbackCurrency="EUR"
      />
    );
    // Disposable card must be labeled "Descartável", never mislabeled as "Físico"
    expect(html).toContain("Descartável");
    expect(html).not.toContain("Físico · ••••");
    // Studio design text and contactless=false are honored identically to /app/cartoes
    expect(html).toContain("VIAGENS");
    expect(html).not.toContain('data-testid="walk-card-contactless"');
  });

  it("renders ReceiveFundsModal with both account coordinates and demo top-up form, plus clean chart empty states and honest AppShell sync state", () => {
    const accounts: AccountSummary[] = [
      {
        id: "acc_eur",
        userId: "u1",
        currency: "EUR",
        accountNumber: "DEMO-PT500001999",
        status: "active",
        isPrimary: true,
        balanceMinor: 50_000,
        pendingDebitMinor: 0,
        availableMinor: 50_000,
        createdAt: "2026-01-01T10:00:00.000Z",
      },
    ];

    const topupModalHtml = renderToStaticMarkup(
      <ReceiveFundsModal
        open={true}
        onClose={() => {}}
        holderName="Inês Ferreira"
        accounts={accounts}
        isDemo={true}
        defaultMode="topup"
      />
    );
    expect(topupModalHtml).toContain("Adicionar fundos (Demo)");
    expect(topupModalHtml).toContain("Creditar fundos demo em EUR");
    expect(topupModalHtml).toContain("Dados da conta");

    const emptyChartsHtml = renderToStaticMarkup(
      <ThemeProvider>
        <div>
          <BalanceEvolutionChart data={[]} currency="EUR" hideBalances={false} days={30} />
          <ExpensesDonutChart data={[]} currency="EUR" hideBalances={false} days={30} />
        </div>
      </ThemeProvider>
    );
    expect(emptyChartsHtml).toContain("Sem histórico suficiente");
    expect(emptyChartsHtml).toContain("EUR");
    expect(emptyChartsHtml).toContain("Sem despesas categorizadas nos últimos 30 dias");

    const demoUser: UserProfile = {
      id: "u1",
      email: "ines@walkfintech.test",
      emailVerified: true,
      fullName: "Inês Ferreira",
      avatarUrl: null,
      phone: null,
      country: "Portugal",
      preferredLanguage: "pt-PT",
      timezone: "Europe/Lisbon",
      displayCurrency: "EUR",
      hideBalancesDefault: false,
      notifyTransactions: true,
      notifySecurity: true,
      notifyFxAlerts: true,
      compactMode: false,
      onboardingStep: 6,
      onboardingCompleted: true,
      verificationStatus: "demo_only",
      dailyTransferLimitMinor: 500_000,
      travelModeCountry: null,
      travelModeCurrency: null,
      marketingConsent: false,
      analyticsConsent: false,
      termsAcceptedAt: "2026-01-01T10:00:00.000Z",
      privacyAcceptedAt: "2026-01-01T10:00:00.000Z",
      isDemoAccount: true,
      closedAt: null,
      createdAt: "2026-01-01T10:00:00.000Z",
      updatedAt: "2026-01-01T10:00:00.000Z",
    };

    const shellHtml = renderToStaticMarkup(
      <ThemeProvider>
        <AppContextProvider initialUser={demoUser} initialUnreadCount={2}>
          <AppShell>
            <div>Conteúdo</div>
          </AppShell>
        </AppContextProvider>
      </ThemeProvider>
    );
    // Initial render before server sync must NOT falsely claim "Ledger sincronizado"
    expect(shellHtml).toContain('data-testid="app-sync-status"');
    expect(shellHtml).toContain('data-sync-state="idle"');
    expect(shellHtml).not.toContain("Ledger sincronizado");
    // Balance privacy button must remain visible without hidden < 360px drop
    expect(shellHtml).toContain("Ocultar saldos");
  });
});
