import React from "react";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import HomePage, { metadata as homeMetadata } from "@/app/(public)/page";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { PublicHeader } from "@/components/layout/PublicHeader";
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

describe("Public Landing Page — SEO, Structure, Honesty & Accessibility", () => {
  it("exports specific Portuguese SEO and Open Graph metadata", () => {
    expect(String(homeMetadata.title)).toContain("WALK Fintech");
    expect(String(homeMetadata.description)).toContain("EUR");
    expect(String(homeMetadata.description)).toContain("MZN");
    expect(homeMetadata.openGraph?.siteName).toBe("WALK Fintech");
    expect((homeMetadata.openGraph as { locale?: string })?.locale).toBe("pt_PT");
  });

  it("renders full-screen dark WALK hero, rewards architecture without fake cashback, real app feature links, and zero third-party brand leakage", () => {
    const html = renderToStaticMarkup(<HomePage />);

    // Local optimized hero asset exists and is referenced (zero external image URLs)
    expect(existsSync(join(process.cwd(), "public/images/walk-hero-bg.jpg"))).toBe(true);
    expect(html).toContain("walk-hero-bg.jpg");

    // Core hero & primary/secondary CTAs
    expect(html).toContain("O teu dinheiro.");
    expect(html).toContain("Mais possibilidades.");
    expect(html).toContain("À tua maneira.");
    expect(html).toContain("Explorar a WALK");
    expect(html).toContain("Entrar na minha conta");
    expect(html).toContain("Move-te com a WALK.");
    expect(html).toContain('href="/registar"');
    expect(html).toContain('href="/entrar"');
    expect(html).toContain('href="/entrar?demo=1"');
    expect(html).toContain('href="#funcionalidades"');

    // Anchor sections including rewards/advantages & multi-currency wallets
    expect(html).toContain('id="cartoes"');
    expect(html).toContain('id="recompensas"');
    expect(html).toContain('id="funcionalidades"');
    expect(html).toContain('id="carteiras"');
    expect(html).toContain('id="como-funciona"');
    expect(html).toContain('id="seguranca"');
    expect(html).toContain('id="faq"');

    // Real implemented app routes linked from alternating feature showcase
    expect(html).toContain('href="/app"');
    expect(html).toContain('href="/app/cartoes"');
    expect(html).toContain('href="/app/movimentos"');
    expect(html).toContain('href="/app/transferencias"');
    expect(html).toContain('href="/app/estatisticas"');
    expect(html).toContain('href="/app/perfil"');

    // Transparent demo disclosure & no fabricated cashback percentages or third-party claims
    expect(html).toContain("Demonstração");
    expect(html).toContain("não se apresenta aqui como banco licenciado");
    expect(html).not.toMatch(/\d+(?:[.,]\d+)?%\s*(de\s+)?cashback/i);
    expect(html).not.toMatch(/\b(Blackcat|Nickel|Sivo|Nedbank|FinBank|Chime|FDIC|Visa|Mastercard)\b/i);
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

  it("renders PublicHeader and PublicFooter with accessible landmarks and valid links", () => {
    const headerHtml = renderToStaticMarkup(<PublicHeader />);
    expect(headerHtml).toContain("Saltar para o conteúdo principal");
    expect(headerHtml).toContain('href="#cartoes"');
    expect(headerHtml).toContain('href="#funcionalidades"');
    expect(headerHtml).toContain('href="#recompensas"');
    expect(headerHtml).toContain('href="#como-funciona"');
    expect(headerHtml).toContain('href="#seguranca"');
    expect(headerHtml).toContain('href="/entrar"');
    expect(headerHtml).toContain('href="/registar"');
    expect(headerHtml).toContain("Abrir conta");

    const footerHtml = renderToStaticMarkup(<PublicFooter />);
    expect(footerHtml).toContain('href="/legal/privacidade"');
    expect(footerHtml).toContain('href="/legal/termos"');
    expect(footerHtml).toContain('href="/legal/regulamentar"');
    expect(footerHtml).toContain('href="/contacto"');
    expect(footerHtml).toContain('href="/ajuda"');
    expect(footerHtml).toContain("Nota de transparência");
  });
});
