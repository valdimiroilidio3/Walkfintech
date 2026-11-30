import React from "react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AppShell } from "@/components/app/AppShell";
import { CardWalletDeck } from "@/components/app/CardWalletDeck";
import { DashboardCardsStrip } from "@/components/app/DashboardCardsStrip";
import { ExpensesDonutChart } from "@/components/app/DashboardCharts";
import { TransactionListItem } from "@/components/app/TransactionListItem";
import {
  Card,
  PageHeader,
  ProgressMetric,
  SectionHeader,
} from "@/components/ui/primitives";
import type { AccountSummary, CardRecord, TransactionRecord } from "@/lib/types";

vi.mock("next/navigation", () => ({
  usePathname: () => "/app",
  useRouter: () => ({
    replace: vi.fn(),
    refresh: vi.fn(),
    push: vi.fn(),
  }),
}));

vi.mock("@/components/providers/ThemeProvider", () => ({
  useTheme: () => ({
    resolvedTheme: "light",
    theme: "light",
    setTheme: vi.fn(),
    toggleTheme: vi.fn(),
  }),
}));

vi.mock("@/components/app/AppContext", () => ({
  useAppContext: () => ({
    user: {
      id: "usr_overhaul",
      email: "ana@walk.demo",
      fullName: "Ana Rodrigues",
      avatarUrl: null,
      preferredCurrency: "EUR",
      onboardingCompleted: true,
      onboardingStep: 6,
      compactMode: false,
      analyticsConsent: true,
    },
    hideBalances: false,
    toggleHideBalances: vi.fn(),
    unreadNotifications: 2,
    lastSyncedAt: "2026-11-29T14:30:00.000Z",
    isSyncing: false,
    syncError: null,
    isOffline: false,
    sessionExpired: false,
  }),
}));

const SAMPLE_ACCOUNT: AccountSummary = {
  id: "acc_eur",
  userId: "usr_overhaul",
  currency: "EUR",
  accountNumber: "DEMO-PT50-0092-12345678",
  status: "active",
  isPrimary: true,
  balanceMinor: 325000,
  pendingDebitMinor: 0,
  availableMinor: 325000,
  createdAt: "2026-01-01T00:00:00.000Z",
};

const SAMPLE_CARD: CardRecord = {
  id: "card_1",
  userId: "usr_overhaul",
  accountId: "acc_eur",
  label: "WALK Emerald",
  holderName: "Ana Rodrigues",
  kind: "virtual",
  tier: "walk_emerald",
  material: "polymer",
  accent: "emerald",
  network: "visa",
  cardFunction: "debit",
  planTier: "standard",
  last4: "4821",
  expiryDisplay: "09/29",
  status: "active",
  contactlessEnabled: true,
  onlinePaymentsEnabled: true,
  internationalEnabled: true,
  atmEnabled: false,
  monthlyLimitMinor: 250000,
  dailyLimitMinor: 100000,
  spentThisMonthMinor: 77500,
  orderStatus: null,
  shippingCity: null,
  disposableUsesCount: 0,
  createdAt: "2026-02-01T00:00:00.000Z",
};

describe("Design System & Global Layout Overhaul (Etapas B–D)", () => {
  it("renders unified PageHeader, SectionHeader, Card variants, and compact ProgressMetric cleanly", () => {
    const html = renderToStaticMarkup(
      <div className="space-y-6">
        <PageHeader
          title="Olá, Ana"
          description="Referência em EUR · 01 nov – 29 nov"
          actions={<button type="button">Atualizar</button>}
        />
        <Card variant="elevated" padding="md">
          <SectionHeader
            title="Contas Multimoeda"
            description="Saldos nativos por moeda"
            action={<a href="/app/contas">Gerir contas</a>}
          />
          <ProgressMetric
            size="sm"
            value="31%"
            label="775,00 € de 2 500,00 € do limite mensal"
            percent={31}
          />
        </Card>
      </div>
    );

    expect(html).toContain('data-testid="walk-page-header"');
    expect(html).toContain("walk-page-title");
    expect(html).toContain("walk-section-title");
    expect(html).toContain("31%");
    expect(html).toContain("width:31%");
    expect(html).toContain("bg-walk-green");
  });

  it("renders AppShell with deep WALK Forest desktop spine, 4 balanced sidebar groups, active WALK green pill, and low-chrome header", () => {
    const html = renderToStaticMarkup(
      <AppShell>
        <div>Conteúdo principal</div>
      </AppShell>
    );

    expect(html).toContain('data-testid="walk-desktop-sidebar"');
    expect(html).toContain("bg-[#00221A]");
    expect(html).toContain("Principal");
    expect(html).toContain("Operações");
    expect(html).toContain("Análise");
    expect(html).toContain("Conta");
    expect(html).toContain("bg-walk-canvas");
    expect(html).toContain('aria-current="page"');
    expect(html).toContain("bg-walk-green");
    expect(html).not.toContain("border-l-");
    expect(html).toContain("Terminar sessão");
  });

  it("renders Billi-inspired TransactionListItem with day/weekday stamp, recurring icon, and clean right-aligned tabular amount", () => {
    const recurringTx: TransactionRecord = {
      id: "tx_netflix_1",
      userId: "usr_overhaul",
      accountId: "acc_eur",
      type: "card_payment",
      direction: "debit",
      status: "completed",
      title: "Netflix Portugal",
      category: "Subscrições",
      counterpartyName: "Netflix International B.V.",
      description: null,
      cardId: null,
      fxQuoteId: null,
      fxRateApplied: null,
      isSimulated: true,
      metadata: null,
      amountMinor: 1199,
      feeMinor: 0,
      currency: "EUR",
      reference: "WLK-SUB-01",
      createdAt: "2026-11-29T10:15:00.000Z",
      updatedAt: "2026-11-29T10:15:00.000Z",
    };

    const html = renderToStaticMarkup(
      <TransactionListItem tx={recurringTx} />
    );

    expect(html).toContain("Netflix Portugal");
    expect(html).toContain("29");
    expect(html).toContain("11,99");
    expect(html).toContain("lucide-refresh-cw");
  });

  it("renders DashboardCardsStrip with proportional compact ProgressMetric and hairline footer separation", () => {
    const html = renderToStaticMarkup(
      <DashboardCardsStrip
        cards={[SAMPLE_CARD]}
        accounts={[SAMPLE_ACCOUNT]}
        fallbackCurrency="EUR"
      />
    );

    expect(html).toContain("Carteira WALK");
    expect(html).toContain("31%");
    expect(html).toContain("do limite mensal");
    expect(html).toContain("border-t border-walk-border/75");
    // Compact mode avoids oversized 36px metric inside sidebar card
    expect(html).not.toContain("text-3xl sm:text-4xl");
  });

  it("prevents ExpensesDonutChart squashing on 1024px–1279px screens while staying side-by-side on sm and xl+", () => {
    const html = renderToStaticMarkup(
      <ExpensesDonutChart
        data={[
          { category: "Alimentação", amountMinor: 42000, percentage: 60, count: 4 },
          { category: "Transportes", amountMinor: 28000, percentage: 40, count: 2 },
        ]}
        currency="EUR"
        hideBalances={false}
        days={30}
      />
    );

    expect(html).toContain("sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2");
    expect(html).toContain("Alimentação");
    expect(html).toContain("Transportes");
  });

  it("renders Swissquote-inspired 2-column CardWalletDeck with linked account, monthly meter, primary 2-action bar, and settings list", () => {
    const html = renderToStaticMarkup(
      <CardWalletDeck
        cards={[SAMPLE_CARD]}
        accounts={[SAMPLE_ACCOUNT]}
        selectedId={SAMPLE_CARD.id}
        onSelect={() => {}}
        onChangeStatus={() => {}}
        secondaryColumn={<div data-testid="mock-overview">Resumo</div>}
      />
    );

    expect(html).toContain('data-testid="cartoes-swissquote-grid"');
    expect(html).toContain("lg:col-span-5");
    expect(html).toContain("lg:col-span-7");
    expect(html).toContain('data-testid="walk-card-control-column"');
    expect(html).toContain('data-testid="walk-card-linked-account"');
    expect(html).toContain('data-testid="walk-card-monthly-meter"');
    expect(html).toContain('data-testid="walk-card-primary-actions"');
    expect(html).toContain('data-testid="walk-card-settings-list"');
    expect(html).toContain("Conta associada EUR");
    expect(html).toContain("Gasto mensal");
    expect(html).toContain("Limite mensal");
    expect(html).toContain('data-testid="mock-overview"');

    const cartoesSrc = readFileSync(
      join(process.cwd(), "src/app/app/cartoes/page.tsx"),
      "utf8"
    );
    expect(cartoesSrc).toContain("<PageHeader");
    expect(cartoesSrc).toContain('data-testid="cartoes-overview-card"');
    expect(cartoesSrc).toContain('data-testid="cartoes-payments-history"');
    expect(cartoesSrc).toContain('data-testid="cartoes-limits-controls"');
    expect(cartoesSrc).not.toContain("Virtuais Descartáveis");
  });

  it("defines editorial typography tokens in globals.css without pure black/white or radial glows", () => {
    const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");
    const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, "");

    expect(withoutComments).toContain("--border-subtle");
    expect(withoutComments).toContain(".walk-page-title");
    expect(withoutComments).toContain(".walk-section-title");
    expect(withoutComments).not.toMatch(/#ffffff\b/i);
    expect(withoutComments).not.toMatch(/#000000\b/i);
    expect(withoutComments).not.toContain("radial-gradient");
  });
});
