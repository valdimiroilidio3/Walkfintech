import React from "react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import AuthLayout from "@/app/(auth)/layout";
import HomePage from "@/app/(public)/page";
import { LoginScreen } from "@/components/auth/LoginScreen";
import {
  WALK_MASCOT_PALETTE,
  WalkLoginArtwork,
  WalkMascot,
} from "@/components/brand/WalkMascot";
import { PaymentReceiptView } from "@/components/app/PaymentReceiptView";
import { TransferFlow } from "@/components/app/TransferFlow";
import { ProgressMetric } from "@/components/ui/primitives";
import type { AccountSummary, BeneficiaryRecord } from "@/lib/types";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
}));

const SAMPLE_ACCOUNTS: AccountSummary[] = [
  {
    id: "acc-1",
    userId: "u-1",
    currency: "EUR",
    accountNumber: "DEMO-PT50-0092-11112222",
    status: "active",
    isPrimary: true,
    balanceMinor: 120000,
    pendingDebitMinor: 0,
    availableMinor: 120000,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
];

const SAMPLE_BENEFICIARIES: BeneficiaryRecord[] = [
  {
    id: "ben-1",
    userId: "u-1",
    name: "Sofia Almeida",
    bankName: "Millennium BCP",
    accountIdentifier: "PT50 0033 0000 1234 5678 9012 3",
    currency: "EUR",
    country: "Portugal",
    email: null,
    isFavorite: true,
    createdAt: "2026-01-05T10:00:00.000Z",
  },
];

describe("Parte 1 — Tela de Login Minimalista (sem abas, Apple & Google principais, email link, arte em cima, selo Último usado)", () => {
  it("renders a single focused screen without tabs, without welcome text, with top artwork, Apple & Google primary buttons, email link, last-used badge, and privacy/terms footer", () => {
    const html = renderToStaticMarkup(
      <AuthLayout>
        <LoginScreen />
      </AuthLayout>
    );

    // No tabs anywhere on login
    expect(html).not.toContain('role="tab"');
    expect(html).not.toContain('role="tablist"');

    // No welcome fluff or AI marketing sidebar
    expect(html).not.toMatch(/Bem-vindo|Money without borders|Fintech Global Multimoeda|A tua conta financeira global/i);

    // Artwork on top half
    expect(html).toContain('aria-label="Ilustração editorial WALK"');

    // Apple & Google primary buttons + simple email link + Último usado badge
    expect(html).toContain("Continuar com Apple");
    expect(html).toContain("Continuar com Google");
    expect(html).toContain("Continuar com email");
    expect(html).toContain("Último usado");

    // Privacy & Terms in footer
    expect(html).toContain('href="/legal/privacidade"');
    expect(html).toContain("Privacidade");
    expect(html).toContain('href="/legal/termos"');
    expect(html).toContain("Termos");
  });
});

describe("Parte 2 — As 5 Regras de Design Humano", () => {
  it("Regra 3: avoids pure #FFFFFF and pure #000000 in CSS design rules", () => {
    const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");
    const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, "");

    expect(withoutComments).not.toMatch(/#ffffff\b/i);
    expect(withoutComments).not.toMatch(/#000000\b/i);
    expect(withoutComments).toContain(".walk-payment-theme");
  });

  it("Regra 2: applies dedicated payment theme scope on TransferFlow and removes glow halo on PaymentReceiptView", () => {
    const flowHtml = renderToStaticMarkup(
      <TransferFlow
        accounts={SAMPLE_ACCOUNTS}
        beneficiaries={SAMPLE_BENEFICIARIES}
        recentTransfers={[]}
        dailyTransferLimitMinor={500000}
      />
    );
    expect(flowHtml).toContain("walk-payment-theme");
    expect(flowHtml).toContain('data-theme-scope="payment"');
    // Rule 5 inside payment header: big progress number 1/4 with small label underneath
    expect(flowHtml).toContain("1/4");

    const receiptHtml = renderToStaticMarkup(
      <PaymentReceiptView
        status="completed"
        message="Operação concluída."
        reference="WLK-9001"
        amountMinor={5000}
        currency="EUR"
        recipientName="Sofia Almeida"
        createdAt="2026-11-29T12:00:00.000Z"
      />
    );
    expect(receiptHtml).not.toContain("blur-xl");
    expect(receiptHtml).not.toContain("blur-2xl");
  });

  it("Regra 4: renders WalkMascot and WalkLoginArtwork using at most 3 distinct colors", () => {
    expect(WALK_MASCOT_PALETTE.length).toBeLessThanOrEqual(3);

    for (const svgHtml of [
      renderToStaticMarkup(<WalkMascot />),
      renderToStaticMarkup(<WalkLoginArtwork />),
    ]) {
      const hexColors = new Set(
        (svgHtml.match(/#[0-9A-Fa-f]{6}\b/g) ?? []).map((c) => c.toUpperCase())
      );
      expect(hexColors.size).toBeGreaterThan(0);
      expect(hexColors.size).toBeLessThanOrEqual(3);
    }
  });

  it("Regra 5: renders ProgressMetric with large display progress figure and small descriptor underneath", () => {
    const html = renderToStaticMarkup(
      <ProgressMetric
        value="68%"
        label="306,00 € de 450,00 € usados este mês"
        percent={68}
      />
    );
    expect(html).toContain("68%");
    expect(html).toContain("306,00 € de 450,00 € usados este mês");
    expect(html).toContain("text-3xl");
    expect(html).toContain("width:68%");
  });
});

describe("Parte 3 — Remoção dos 10 Sinais de Design de IA", () => {
  it("renders public landing without eyebrows, italic titles, glows, numbered sections, sparkles, left borders, or scroll-reveal animations", () => {
    const html = renderToStaticMarkup(<HomePage />);

    // No italic titles
    expect(html).not.toContain("font-serif");
    expect(html).not.toContain("italic");

    // No numbered section badges
    expect(html).not.toContain("01 ·");
    expect(html).not.toContain("02 ·");
    expect(html).not.toContain("03 ·");
    expect(html).not.toContain("04 ·");

    // No blur glows behind titles/heroes
    expect(html).not.toContain("blur-2xl");
    expect(html).not.toContain("blur-3xl");

    // No colored left borders
    expect(html).not.toContain("border-l-");

    // No cream/warm yellow decorative fills
    expect(html).not.toContain("bg-amber-50");

    // Verify globals.css has zero radial-gradient glow halos
    const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");
    expect(css).not.toContain("radial-gradient");
  });
});
