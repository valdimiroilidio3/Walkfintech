import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import HomePage, { metadata as homeMetadata } from "@/app/(public)/page";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { WalkHeroCard3D } from "@/components/public/WalkHeroCard3D";
import { WalkStackedCards3D } from "@/components/public/WalkStackedCards3D";
import {
  HomeFaqAccordion,
  LANDING_FAQ_ITEMS,
} from "@/components/public/HomeInteractiveShowcase";
import {
  FannedCardsShowcase,
  HeroAppComposition,
  MobileAppPreviewShowcase,
  WALK_CARD_TIERS,
} from "@/components/public/LandingVisuals";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
}));

describe("Public Landing Page — High-Fidelity Visual Redesign, Honesty & Accessibility", () => {
  it("exports specific Portuguese SEO and Open Graph metadata", () => {
    expect(String(homeMetadata.title)).toContain("WALK Fintech");
    expect(String(homeMetadata.description)).toContain("EUR");
    expect(String(homeMetadata.description)).toContain("MZN");
    expect(homeMetadata.openGraph?.siteName).toBe("WALK Fintech");
    expect((homeMetadata.openGraph as { locale?: string })?.locale).toBe("pt_PT");
  });

  it("renders the dark-emerald reference layout with honest product capabilities, zero invented metrics or partners, and real routes", () => {
    const html = renderToStaticMarkup(<HomePage />);

    // Deep forest-obsidian canvas & luminous emerald system
    expect(html).toContain("#07140D");
    expect(html).toContain("#10241A");
    expect(html).toContain("#19D83F");

    // Hero headline, subtitle & primary CTA
    expect(html).toContain("O teu dinheiro.");
    expect(html).toContain("mundo.");
    expect(html).toContain("WALK.");
    expect(html).toContain("Começar agora");
    expect(html).toContain('href="/registar"');
    expect(html).toContain('href="/entrar?demo=1"');

    // 4-column verifiable capabilities panel (no fabricated user or transaction counts)
    expect(html).toContain("4 moedas");
    expect(html).toContain("EUR, USD, GBP e MZN");
    expect(html).toContain("Dupla entrada");
    expect(html).toContain("60s");
    expect(html).toContain("2 formatos");

    // Discreet capability pillars strip (zero fake third-party partners)
    expect(html).toContain("Contas Multimoeda");
    expect(html).toContain("Ledger Auditável");
    expect(html).toContain("Cartões Instantâneos");
    expect(html).toContain("Câmbio Transparente");
    expect(html).toContain("Sessões Seguras");
    expect(html).toContain("Controlo em Tempo Real");

    // Core 3-feature section
    expect(html).toContain('id="funcionalidades"');
    expect(html).toContain("Tudo o que precisas para gerir o teu dinheiro.");
    expect(html).toContain("Segurança da conta");
    expect(html).toContain("Movimentação multimoeda");
    expect(html).toContain("Gestão de cartões");

    // Featured stacked 3D cards section
    expect(html).toContain('id="cartoes"');
    expect(html).toContain("O teu cartão.");
    expect(html).toContain("O teu controlo.");
    expect(html).toContain("Configurar cartão");
    expect(html).toContain('href="/cartoes"');
    expect(html).toContain('href="/app/cartoes"');

    // Compact security & closing CTA section
    expect(html).toContain('id="seguranca"');
    expect(html).toContain('href="/seguranca"');
    expect(html).toContain('href="/entrar"');

    // Strict honesty: zero real 16-digit PANs, zero CVV, zero invented cashback or third-party brands
    expect(html).not.toMatch(/\b\d{4}\s+\d{4}\s+\d{4}\s+\d{4}\b/);
    expect(html).not.toMatch(/CVV\s+\d{3}/i);
    expect(html).not.toMatch(/\d+(?:[.,]\d+)?%\s*(de\s+)?cashback/i);
    expect(html).not.toMatch(
      /\b(Upwork|Petal|Rakuten|Vice|Dell|Blackcat|Nickel|Sivo|Nedbank|FinBank|Chime|FDIC|Visa|Mastercard|GreenBank)\b/i
    );
  });

  it("renders WalkHeroCard3D and WalkStackedCards3D with masked non-sensitive card visuals and accessible labels", () => {
    const heroCardHtml = renderToStaticMarkup(<WalkHeroCard3D />);
    expect(heroCardHtml).toContain('role="img"');
    expect(heroCardHtml).toContain("Cartão WALK multimoeda");
    expect(heroCardHtml).toContain("CLIENTE WALK");
    expect(heroCardHtml).not.toMatch(/\b\d{4}\s+\d{4}\s+\d{4}\s+\d{4}\b/);

    const stackedHtml = renderToStaticMarkup(<WalkStackedCards3D />);
    expect(stackedHtml).toContain('role="img"');
    expect(stackedHtml).toContain("WALK DARK");
    expect(stackedHtml).toContain("WALK PREMIUM");
    expect(stackedHtml).toContain("WALK PLUS");
    expect(stackedHtml).not.toMatch(/\b\d{4}\s+\d{4}\s+\d{4}\s+\d{4}\b/);
  });

  it("renders all 4 real WALK Card tiers in FannedCardsShowcase without exposing CVV", () => {
    expect(WALK_CARD_TIERS.map((t) => t.name)).toEqual([
      "WALK Plus",
      "WALK Premium",
      "WALK Dark",
      "WALK Black",
    ]);

    const html = renderToStaticMarkup(<FannedCardsShowcase />);
    expect(html).toContain('role="tablist"');
    expect(html).toContain("WALK Plus");
    expect(html).toContain("WALK Premium");
    expect(html).toContain("WALK Dark");
    expect(html).toContain("WALK Black");
    expect(html).toContain('href="/cartoes"');
    expect(html).not.toMatch(/CVV\s+\d{3}/);
  });

  it("renders HeroAppComposition clearly labeled as demonstration", () => {
    const html = renderToStaticMarkup(<HeroAppComposition />);
    expect(html).toContain("Demonstração");
    expect(html).toContain("WALK PREMIUM");
    expect(html).toContain("4821");
  });

  it("renders MobileAppPreviewShowcase with screen tabs and Light/Dark toggle", () => {
    const html = renderToStaticMarkup(<MobileAppPreviewShowcase />);
    expect(html).toContain('role="tablist"');
    expect(html).toContain("Início");
    expect(html).toContain("Cartões");
    expect(html).toContain("Atividade");
    expect(html).toContain("Modo Escuro");
    expect(html).toContain('href="/entrar?demo=1"');
  });

  it("renders accessible 6-item FAQ accordion covering all essential product questions", () => {
    expect(LANDING_FAQ_ITEMS).toHaveLength(6);
    const html = renderToStaticMarkup(<HomeFaqAccordion />);
    expect(html).toContain('aria-expanded="true"');
    expect(html).toContain('role="region"');
    expect(html).toContain("O que é a WALK e movimenta dinheiro real?");
    expect(html).toContain("Como criar uma conta ou testar a demonstração?");
    expect(html).toContain("Como funcionam os cartões WALK?");
    expect(html).toContain("Como contactar o suporte ou esclarecer dúvidas?");
  });

  it("renders PublicHeader and PublicFooter with accessible landmarks and real routes", () => {
    const headerHtml = renderToStaticMarkup(<PublicHeader />);
    expect(headerHtml).toContain("Saltar para o conteúdo principal");
    expect(headerHtml).toContain('href="#funcionalidades"');
    expect(headerHtml).toContain('href="#cartoes"');
    expect(headerHtml).toContain('href="#seguranca"');
    expect(headerHtml).toContain('href="/sobre"');
    expect(headerHtml).toContain('href="/entrar"');
    expect(headerHtml).toContain("Aceder à conta");

    const footerHtml = renderToStaticMarkup(<PublicFooter />);
    expect(footerHtml).toContain('href="/legal/privacidade"');
    expect(footerHtml).toContain('href="/legal/termos"');
    expect(footerHtml).toContain('href="/legal/regulamentar"');
    expect(footerHtml).toContain('href="/contacto"');
    expect(footerHtml).toContain('href="/ajuda"');
    expect(footerHtml).toContain("Nota de transparência");
  });
});
