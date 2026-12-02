import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DashboardCardsStrip } from "@/components/app/DashboardCardsStrip";
import { WalkCard } from "@/components/cards/WalkCard";
import { WalkWalletCardSelector } from "@/components/cards/WalkCardSelector";
import type { AccountSummary, CardRecord } from "@/lib/types";

const SAMPLE_ACCOUNTS: AccountSummary[] = [
  {
    id: "acc-eur-1",
    userId: "user-1",
    currency: "EUR",
    accountNumber: "DEMO-PT50000201231234567890154",
    status: "active",
    isPrimary: true,
    balanceMinor: 1245000,
    pendingDebitMinor: 0,
    availableMinor: 1245000,
    createdAt: "2026-01-01T10:00:00.000Z",
  },
  {
    id: "acc-mzn-1",
    userId: "user-1",
    currency: "MZN",
    accountNumber: "DEMO-MZ59000100000012345678901",
    status: "active",
    isPrimary: false,
    balanceMinor: 86240000,
    pendingDebitMinor: 0,
    availableMinor: 86240000,
    createdAt: "2026-01-01T10:00:00.000Z",
  },
];

const SAMPLE_CARDS: CardRecord[] = [
  {
    id: "card-1",
    userId: "user-1",
    accountId: "acc-eur-1",
    label: "WALK Principal",
    holderName: "SOFIA MENDES",
    kind: "physical",
    tier: "walk_forest",
    material: "polymer",
    accent: "emerald",
    network: "mastercard",
    cardFunction: "debit",
    planTier: "plus",
    colorPreset: "classic_forest",
    customText: null,
    customIcon: null,
    customIconPosition: "top-right",
    customImageData: null,
    customImageOpacity: 35,
    disposableUsesCount: 0,
    last4: "4821",
    expiryDisplay: "08/29",
    status: "active",
    monthlyLimitMinor: 250000,
    dailyLimitMinor: 50000,
    spentThisMonthMinor: 78500,
    onlinePaymentsEnabled: true,
    internationalEnabled: true,
    contactlessEnabled: true,
    atmEnabled: true,
    orderStatus: "delivered_demo",
    shippingCity: "Lisboa",
    createdAt: "2026-01-10T10:00:00.000Z",
  },
  {
    id: "card-2",
    userId: "user-1",
    accountId: "acc-mzn-1",
    label: "WALK Virtual Online",
    holderName: "SOFIA MENDES",
    kind: "virtual",
    tier: "walk_emerald",
    material: "polymer",
    accent: "emerald",
    network: "visa",
    cardFunction: "debit",
    planTier: "standard",
    colorPreset: "classic_emerald",
    customText: null,
    customIcon: null,
    customIconPosition: "top-right",
    customImageData: null,
    customImageOpacity: 35,
    disposableUsesCount: 0,
    last4: "9042",
    expiryDisplay: "11/28",
    status: "active",
    monthlyLimitMinor: 15000000,
    dailyLimitMinor: 3500000,
    spentThisMonthMinor: 3200000,
    onlinePaymentsEnabled: true,
    internationalEnabled: true,
    contactlessEnabled: true,
    atmEnabled: false,
    orderStatus: null,
    shippingCity: null,
    createdAt: "2026-02-14T10:00:00.000Z",
  },
  {
    id: "card-3",
    userId: "user-1",
    accountId: "acc-eur-1",
    label: "WALK Viagem Black",
    holderName: "SOFIA MENDES",
    kind: "physical",
    tier: "walk_obsidian",
    material: "brushed_metal",
    accent: "silver",
    network: "mastercard",
    cardFunction: "debit",
    planTier: "metal",
    colorPreset: "metal_black",
    customText: null,
    customIcon: null,
    customIconPosition: "top-right",
    customImageData: null,
    customImageOpacity: 35,
    disposableUsesCount: 0,
    last4: "7315",
    expiryDisplay: "03/30",
    status: "frozen",
    monthlyLimitMinor: 500000,
    dailyLimitMinor: 100000,
    spentThisMonthMinor: 120000,
    onlinePaymentsEnabled: true,
    internationalEnabled: true,
    contactlessEnabled: true,
    atmEnabled: true,
    orderStatus: "delivered_demo",
    shippingCity: "Porto",
    createdAt: "2026-03-01T10:00:00.000Z",
  },
];

function readWorkspaceFile(relativePath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relativePath), "utf8");
}

describe("Responsive mobile dashboard layout & bank card proportions", () => {
  it("enforces global border-box, 100% max-width, overflow-x: clip, safe-area padding, and zero zoom/scale hacks in globals.css", () => {
    const css = readWorkspaceFile("src/app/globals.css");

    expect(css).toContain("box-sizing: border-box;");
    expect(css).toContain("overflow-x: clip;");
    expect(css).toContain("max-width: 100%;");
    expect(css).toContain(".pb-mobile-nav-safe");
    expect(css).toContain("env(safe-area-inset-bottom");
    // Must never mask layout issues via CSS zoom
    expect(css).not.toMatch(/\bzoom\s*:/i);
  });

  it("keeps AppShell fluid at 100% width with overflow-x-clip, min-w-0 wrappers, 44px touch targets, and safe bottom nav clearance", () => {
    const shell = readWorkspaceFile("src/components/app/AppShell.tsx");

    expect(shell).toContain("w-full max-w-full overflow-x-clip");
    expect(shell).toContain("flex-1 flex flex-col w-full max-w-full min-w-0");
    // Sidebar offset stays, now applied conditionally so pay screens can go full bleed.
    expect(shell).toContain('!focusMode && "lg:pl-64"');
    expect(shell).toContain("pb-mobile-nav-safe");
    expect(shell).toContain("h-11 w-11");
    expect(shell).toContain("max-w-full lg:max-w-7xl min-w-0");
  });

  it("prevents CSS Grid mobile blowout on /app with grid-cols-1 + min-w-0 tracks, fluid hero balance, and ergonomic filters", () => {
    const page = readWorkspaceFile("src/app/app/page.tsx");

    // Both 12-column grids explicitly stack as 1 column on mobile and prevent track overflow
    expect(page).toContain(
      "grid grid-cols-1 lg:grid-cols-12 gap-5 items-start w-full max-w-full min-w-0"
    );
    expect(page).toContain("min-w-0 w-full max-w-full lg:col-span-5");
    expect(page).toContain("min-w-0 w-full max-w-full lg:col-span-7");

    // Hero balance scales fluidly without awkward currency wrap
    expect(page).toContain('data-testid="dashboard-balance-hero"');
    expect(page).toContain("text-[clamp(1.65rem,7vw,2.75rem)]");
    expect(page).toContain("whitespace-nowrap");

    // Quick actions grid uses 3 columns on mobile and comfortable 48px icons
    expect(page).toContain("grid-cols-4");
    expect(page).toContain("h-12 w-12");

    // Filter controls use >= 44px touch targets and structured 2-group mobile wrapping
    expect(page).toContain("min-h-[44px]");
    expect(page).toContain("h-11 w-11");
  });

  it("renders WalkCard with true ISO 1.586/1 bank card proportions and fluid min(100%, 380px) centering", () => {
    const compactHtml = renderToStaticMarkup(
      <WalkCard
        tier="walk_forest"
        material="polymer"
        accent="emerald"
        holderName="SOFIA MENDES"
        last4="4821"
        expiryDisplay="08/29"
        label="WALK Principal"
        status="active"
        currency="EUR"
        kind="physical"
        network="mastercard"
        cardFunction="debit"
        compact
      />
    );

    expect(compactHtml).toContain("aspect-[1.586/1]");
    expect(compactHtml).toContain("w-[min(100%,380px)]");
    expect(compactHtml).toContain("mx-auto");
    expect(compactHtml).toContain("SOFIA MENDES");
    expect(compactHtml).toContain("4821");
    expect(compactHtml).toContain("08/29");
    expect(compactHtml).toContain("whitespace-nowrap");
  });

  it("renders DashboardCardsStrip with a strictly contained snapping card carousel, peeking width, and readable limits panel", () => {
    const html = renderToStaticMarkup(
      <DashboardCardsStrip
        cards={SAMPLE_CARDS}
        accounts={SAMPLE_ACCOUNTS}
        fallbackCurrency="EUR"
      />
    );

    // Strictly contained card container & horizontal carousel strip
    expect(html).toContain("overflow-hidden");
    expect(html).toContain('data-testid="dashboard-card-selector-rail"');
    expect(html).toContain("overflow-x-auto overscroll-x-contain snap-x snap-mandatory");
    // Mobile peeking card width (78% width so the next card peeks clearly on mobile)
    expect(html).toContain("w-[78%] min-w-[205px]");
    expect(html).toContain("snap-start");
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tab"');
    expect(html).toContain("1/3");

    // Real account balances and spending limits displayed cleanly
    expect(html).toContain("Carteira WALK");
    expect(html).toContain("3 cartões associados");
    expect(html).toContain("Disponível:");
    expect(html).toContain("Restante:");
    expect(html).toContain("do limite mensal");
  });

  it("confines horizontal scroll inside WalkWalletCardSelector without negative margin overflow", () => {
    const html = renderToStaticMarkup(
      <WalkWalletCardSelector
        cards={SAMPLE_CARDS}
        accounts={SAMPLE_ACCOUNTS}
        selectedId="card-1"
        onSelect={() => {}}
      />
    );

    expect(html).toContain("w-full max-w-full min-w-0");
    expect(html).toContain("overflow-x-auto overscroll-x-contain snap-x snap-mandatory");
    expect(html).not.toContain("-mx-1");
  });
});
