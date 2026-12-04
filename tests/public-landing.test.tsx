import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import HomePage, { metadata as homeMetadata } from "@/app/(public)/page";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { CinematicHeroSection } from "@/components/public/landing/CinematicHeroSection";
import { WalkHeroSection } from "@/components/public/landing/WalkHeroSection";
import { WalkInteractiveCard3D } from "@/components/public/landing/WalkInteractiveCard3D";
import { WALK_MOTION } from "@/components/public/landing/motion/walk-motion-system";
import {
  DEMO_EXPENSE_SERIES,
  DEMO_TRANSACTIONS_PREVIEW,
  DEMO_WALLET_CURRENCIES,
  HERO_BENEFITS,
  WALK_LANDING_BREAKPOINTS,
  WALK_LANDING_COLORS,
} from "@/components/public/landing/landing-tokens";
import { AnalyticsPhoneContent } from "@/components/public/landing/AnalyticsPhoneContent";
import { WalletPhoneContent } from "@/components/public/landing/WalletPhoneContent";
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

const mockUsePathname = vi.fn(() => "/");
vi.mock("next/navigation", () => ({
  usePathname: () => mockUsePathname(),
}));

describe("Public Landing Page — Premium Cinematic Redesign, Honesty & Accessibility", () => {
  it("exports specific Portuguese SEO and Open Graph metadata", () => {
    expect(String(homeMetadata.title)).toContain("WALK Fintech");
    expect(String(homeMetadata.description)).toContain("EUR");
    expect(String(homeMetadata.description)).toContain("MZN");
    expect(homeMetadata.openGraph?.siteName).toBe("WALK Fintech");
    expect((homeMetadata.openGraph as { locale?: string })?.locale).toBe("pt_PT");
  });

  it("defines reusable WALK landing design tokens matching the obsidian-emerald palette and validated breakpoints", () => {
    expect(WALK_LANDING_COLORS).toMatchObject({
      bgPrimary: "#020806",
      bgSecondary: "#06130F",
      surfaceElevated: "#0B1A15",
      greenPrimary: "#00F58A",
      greenSecondary: "#00C978",
      greenSoft: "#A2FFC9",
      textPrimary: "#F5F8F6",
      textSecondary: "#A1ADA7",
      borderSubtle: "rgba(160, 255, 205, 0.14)",
    });
    expect(WALK_LANDING_BREAKPOINTS).toMatchObject({
      xs: 320,
      sm: 375,
      mobileMax: 430,
      tablet: 768,
      desktop: 1024,
      wide: 1440,
    });
    expect(DEMO_WALLET_CURRENCIES.map((c) => c.code)).toEqual([
      "EUR",
      "USD",
      "GBP",
      "MZN",
    ]);
    expect(HERO_BENEFITS.map((b) => b.title)).toEqual([
      "Rápido",
      "Seguro",
      "Multimoeda",
      "Inteligente",
    ]);
    expect(DEMO_EXPENSE_SERIES).toHaveLength(7);
    expect(DEMO_TRANSACTIONS_PREVIEW.length).toBeGreaterThanOrEqual(3);
  });

  it("renders the complete single-page 2-column dark hero with exact European Portuguese copy, interactive 3D card with EMV chip, bottom highlights strip, and zero third-party logos", () => {
    mockUsePathname.mockReturnValue("/");
    const html = renderToStaticMarkup(<HomePage />);

    // Deep obsidian #050505 canvas & WALK lime-green #B9FF00 tokens
    expect(html).toContain("#050505");
    expect(html).toContain("#B9FF00");

    // Exact European Portuguese Hero copy
    expect(html).toContain("WALK FINTECH · O TEU DINHEIRO, AO TEU RITMO");
    expect(html).toContain("O teu dinheiro.");
    expect(html).toContain("O teu cartão.");
    expect(html).toContain("O teu controlo.");
    expect(html).toContain(
      "Gere a tua conta, acompanha as tuas operações e utiliza o teu cartão WALK de forma simples, diretamente na app."
    );
    expect(html).toContain("Conta e operações num só lugar.");
    expect(html).toContain("Cartão virtual e físico.");
    expect(html).toContain("Gestão simples através da app.");
    expect(html).toContain("Obter o cartão");
    expect(html).toContain("Descobrir a WALK");
    expect(html).toContain('href="/registar"');
    expect(html).toContain('href="#funcionalidades"');
    expect(html).toContain('href="/entrar"');
    expect(html).toContain('href="/entrar?demo=1"');

    // Dominant interactive 3D WALK card centerpiece with EMV chip & cursor-mask
    expect(html).toContain('data-testid="walk-landing-hero"');
    expect(html).toContain('data-testid="walk-hero-3d-card-stage"');
    expect(html).toContain('data-testid="walk-card-cursor-mask"');
    expect(html).toContain('data-card-side="front"');
    expect(html).toContain('data-color-preset="lime_edition"');
    expect(html).toContain("EDIÇÃO ESPECIAL");
    expect(html).toContain("aspect-[1.586/1]");

    // Integrated bottom 3-highlight strip & legal/security access bar
    expect(html).toContain('data-testid="walk-hero-highlights-strip"');
    expect(html).toContain("Contas em 4 moedas");
    expect(html).toContain("Como começar");
    expect(html).toContain("Controlo imediato");
    expect(html).toContain('data-testid="walk-hero-legal-bar"');
    expect(html).toContain('href="/legal/privacidade"');
    expect(html).toContain('href="/legal/termos"');
    expect(html).toContain('href="/legal/regulamentar"');

    // Horizontal overflow guard
    expect(html).toContain("overflow-x-clip");

    // Section A: Dark-to-light architectural transition + 4 verifiable platform pillars (no fabricated metrics)
    expect(html).toContain('data-testid="walk-section-transition"');
    expect(html).toContain("Arquitetura WALK");
    expect(html).toContain("4 moedas");
    expect(html).toContain("EUR, USD, GBP e MZN");
    expect(html).toContain("3 formatos");
    expect(html).toContain("Dupla entrada");
    expect(html).toContain("60s");
    expect(html).not.toMatch(/ativa[cç][aã]o instant[aâ]nea/i);

    // Section B: 4 Unique Redesigned Signature Cards (#funcionalidades)
    expect(html).toContain('data-testid="walk-section-benefits"');
    expect(html).toContain('id="funcionalidades"');
    expect(html).toContain("Por que escolher a WALK?");
    // Card 1 — Cartão financeiro (standalone sculpted metallic card, zero phone mockup)
    expect(html).toContain('data-testid="walk-card-financial"');
    expect(html).toContain('data-testid="walk-card-financial-stage"');
    expect(html).toContain("Cartão WALK");
    expect(html).toContain("Gestão completa do cartão");
    // Card 2 — Multimoeda (orbital international currency circulation)
    expect(html).toContain('data-testid="walk-card-multicurrency"');
    expect(html).toContain('data-testid="walk-card-multicurrency-orbit"');
    expect(html).toContain("Quatro moedas, sem complicações");
    // Card 3 — Segurança (volumetric 3D shield + real security layers)
    expect(html).toContain('data-testid="walk-card-security"');
    expect(html).toContain('data-testid="walk-card-security-shield"');
    expect(html).toContain("Segurança em cada camada");
    expect(html).toContain("Sessões HttpOnly");
    expect(html).toContain("PIN no servidor");
    expect(html).toContain("WebAuthn opcional");
    // Card 4 — Pagamentos e transferências (animated routing network + real app links)
    expect(html).toContain('data-testid="walk-card-payments"');
    expect(html).toContain('data-testid="walk-card-payments-flow"');
    expect(html).toContain("Pagamentos e Transferências");
    expect(html).toContain("Pagamentos e transferências fluidas");
    expect(html).toContain("LEDGER 0");
    // Premium cursor spotlight & bounded desktop tilt microinteraction hooks
    expect(html).toContain('data-walk-spotlight="lime"');
    expect(html).toContain('data-walk-spotlight="mint-light"');
    expect(html).toContain('data-walk-spotlight="emerald"');
    expect(html).toContain('data-walk-tilt="enabled"');

    // Section C: Interactive Layered Product Experience (#cartoes)
    expect(html).toContain('data-testid="walk-section-experience"');
    expect(html).toContain('id="cartoes"');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="switch"');
    expect(html).toContain("Congelar cartão");
    expect(html).toContain("Compras online");
    expect(html).toContain("Contactless NFC");
    expect(html).toContain("Configurar cartão");
    expect(html).toContain('href="/cartoes"');
    expect(html).toContain('href="/entrar?next=/app/cartoes"');

    // Section D: Connected 3-step real flow (#como-funciona)
    expect(html).toContain('data-testid="walk-section-how-it-works"');
    expect(html).toContain('id="como-funciona"');
    expect(html).toContain("Como funciona o cartão WALK");
    expect(html).toContain("Passo 1");
    expect(html).toContain("Passo 2");
    expect(html).toContain("Passo 3");
    expect(html).toContain("Cria a tua conta WALK");
    expect(html).toContain("Carrega a conta e cria o cartão");
    expect(html).toContain("Acompanha cada operação na app");
    expect(html).toContain("Já tenho conta · Entrar");

    // Section E & F: Sober dark security architecture (#seguranca) + Hero-coherent closing CTA
    expect(html).toContain('data-testid="walk-section-security"');
    expect(html).toContain('id="seguranca"');
    expect(html).toContain("Proteção construída em cada camada da conta.");
    expect(html).toContain("Sessões HttpOnly revogáveis");
    expect(html).toContain("PIN de 4 dígitos no servidor");
    expect(html).toContain("Biometria WebAuthn");
    expect(html).toContain('href="/seguranca"');
    expect(html).toContain('data-testid="walk-section-closing-cta"');
    expect(html).toContain("Pronto para experimentar a WALK?");
    expect(html).toContain("Criar conta");
    expect(html).toContain("Já tenho conta");

    // Strict honesty: zero fake metrics, zero 16-digit PANs, zero CVV, zero unauthorized third-party logos
    expect(html).not.toContain("+250 mil");
    expect(html).not.toContain("+1 milhão");
    expect(html).not.toContain("99,9%");
    expect(html).not.toMatch(/\b\d{4}\s+\d{4}\s+\d{4}\s+\d{4}\b/);
    expect(html).not.toMatch(/CVV\s+\d{3}/i);
    expect(html).not.toMatch(/\d+(?:[.,]\d+)?%\s*(de\s+)?cashback/i);
    expect(html).not.toMatch(
      /\b(Upwork|Petal|Rakuten|Vice|Dell|Blackcat|Nickel|Sivo|Nedbank|FinBank|Chime|FDIC|Visa|Mastercard|Apple Pay|Google Pay|SEPA|GreenBank)\b/i
    );
  });

  it("guarantees visible-first below-the-hero rendering with zero opacity:0 voids, relative scroll target, and unified 1320px desktop container", () => {
    mockUsePathname.mockReturnValue("/");
    const html = renderToStaticMarkup(<HomePage />);

    // Split right at Section A to isolate everything below the untouched Hero
    const transitionIdx = html.indexOf('data-testid="walk-section-transition"');
    expect(transitionIdx).toBeGreaterThan(0);
    const belowHeroHtml = html.slice(transitionIdx);

    // Zero inline opacity:0 anywhere below the Hero — prevents blank white/black section voids
    expect(belowHeroHtml).not.toMatch(/opacity\s*:\s*0(?:\s|;|"|'|$)/i);

    // Non-static positioning on #cartoes scroll target prevents Framer Motion useScroll warning
    expect(belowHeroHtml).toMatch(
      /<section[^>]*id="cartoes"[^>]*class="[^"]*\brelative\b[^"]*"/
    );

    // Consistent wide desktop container across all below-hero sections and footer
    expect(belowHeroHtml).toContain("max-w-[1320px]");
    const footerHtml = renderToStaticMarkup(<PublicFooter />);
    expect(footerHtml).toContain("max-w-[1320px]");
  });

  it("renders 4 visually distinct signature cards (standalone financial card without phone wrapper, orbital multi-currency, volumetric security shield, animated payments flow) with non-blocking spotlights", () => {
    mockUsePathname.mockReturnValue("/");
    const html = renderToStaticMarkup(<HomePage />);

    const benefitsStart = html.indexOf('data-testid="walk-section-benefits"');
    const benefitsEnd = html.indexOf('data-testid="walk-section-experience"');
    expect(benefitsStart).toBeGreaterThan(0);
    expect(benefitsEnd).toBeGreaterThan(benefitsStart);
    const benefitsHtml = html.slice(benefitsStart, benefitsEnd);

    // Distinct card surfaces & radii — never duplicate templates
    expect(benefitsHtml).toContain("bg-[#080A08]");
    expect(benefitsHtml).toContain("bg-[#F5F7F5]");
    expect(benefitsHtml).toContain("bg-[#061812]");
    expect(benefitsHtml).toContain("bg-[#EAF1EC]");
    expect(benefitsHtml).toContain("rounded-[28px]");
    expect(benefitsHtml).toContain("rounded-[24px]");
    expect(benefitsHtml).toContain("rounded-[30px]");

    // Card 1 standalone protagonist — strictly zero phone wrapper inside Card 1
    const card1Start = benefitsHtml.indexOf('data-testid="walk-card-financial"');
    const card2Start = benefitsHtml.indexOf('data-testid="walk-card-multicurrency"');
    const card1Html = benefitsHtml.slice(card1Start, card2Start);
    expect(card1Html).toContain("walk-card1-studio");
    expect(card1Html).toContain("linear-gradient(128deg, #D5FF4D");
    expect(card1Html).not.toMatch(/smartphone|iphone|phone-frame|telem[óo]vel/i);

    // Card 2 orbital currency tokens
    const card3Start = benefitsHtml.indexOf('data-testid="walk-card-security"');
    const card2Html = benefitsHtml.slice(card2Start, card3Start);
    for (const currency of ["EUR", "USD", "GBP", "MZN"]) {
      expect(card2Html).toContain(currency);
    }

    // Card 4 real public product links remain intact and clickable
    const card4Start = benefitsHtml.indexOf('data-testid="walk-card-payments"');
    const card4Html = benefitsHtml.slice(card4Start);
    expect(card4Html).toContain('href="/contas"');
    expect(card4Html).toContain('href="/pagamentos"');
    expect(card4Html).toContain('href="/viagens"');
    expect(card4Html).toContain('href="/seguranca"');

    // Every spotlight overlay stays non-blocking (pointer-events-none)
    expect(benefitsHtml).toContain("pointer-events-none absolute inset-0 z-20");
    // Zero browser motion-sensor permission prompts
    expect(benefitsHtml).not.toContain("DeviceOrientationEvent");
    expect(benefitsHtml).not.toContain("requestPermission");
  });

  it("enforces WALK Master Motion System tokens, visible-first SSR across Hero + all sections, 3D card & app stages, and SVG stroke-draw choreography", () => {
    mockUsePathname.mockReturnValue("/");

    // Motion tokens define custom non-linear curves & bounded viewport cadence
    expect(WALK_MOTION.ease.cinematic).toHaveLength(4);
    expect(WALK_MOTION.ease.maskReveal).toHaveLength(4);
    expect(WALK_MOTION.viewport.once).toBe(true);

    const html = renderToStaticMarkup(<HomePage />);
    const footerHtml = renderToStaticMarkup(<PublicFooter />);

    // Global top scroll progress hairline
    expect(html).toContain('data-testid="walk-scroll-progress-rail"');

    // Visible-first invariant across the ENTIRE landing page (including Hero) and Footer:
    // content stays readable even if client JS/animation hydration fails
    expect(html).not.toMatch(/opacity\s*:\s*0(?:\s|;|"|'|$)/i);
    expect(footerHtml).not.toMatch(/opacity\s*:\s*0(?:\s|;|"|'|$)/i);

    // 3D interactive Card Studio stage (#cartoes)
    expect(html).toContain('data-testid="walk-studio-3d-card-stage"');
    expect(html).toContain('data-walk-3d-stage="active"');

    // Interactive WALK App 3D Demonstration Stage (#como-funciona) clearly marked as Demo
    expect(html).toContain('data-testid="walk-app-interactive-stage"');
    expect(html).toContain('data-testid="walk-app-3d-phone-stage"');
    expect(html).toContain("WALK App · Demonstração interativa");
    expect(html).toContain("Valores ilustrativos · Sem dados reais");
    expect(html).toContain("Carteira &amp; Moedas");
    expect(html).toContain("Análise &amp; Movimentos");

    // SVG stroke-draw choreography active on security shields, closing horizon & footer hairline
    expect(html).toContain('pathLength="1"');
    expect(footerHtml).toContain('pathLength="1"');
  });

  it("renders WalkHeroSection and WalkInteractiveCard3D with accessible heading landmark and zero fake card numbers", () => {
    const heroHtml = renderToStaticMarkup(<WalkHeroSection />);
    expect(heroHtml).toContain('aria-labelledby="walk-hero-heading"');
    expect(heroHtml).toContain('id="walk-hero-heading"');
    expect(heroHtml).not.toMatch(/\b\d{4}\s+\d{4}\s+\d{4}\s+\d{4}\b/);
    expect(heroHtml).not.toMatch(/\b(Visa|Mastercard)\b/i);

    const cardHtml = renderToStaticMarkup(<WalkInteractiveCard3D />);
    expect(cardHtml).toContain('data-testid="walk-hero-3d-card-stage"');
    expect(cardHtml).toContain("aspect-[1.586/1]");
    expect(cardHtml).not.toMatch(/\b(Visa|Mastercard)\b/i);
  });

  it("renders front and rear hero smartphone mockups with tabular balances, currency selector, SVG chart, and real app deep-links", () => {
    const frontHtml = renderToStaticMarkup(
      <WalletPhoneContent selectedCurrency="MZN" onSelectCurrency={() => {}} />
    );
    expect(frontHtml).toContain("Demo");
    expect(frontHtml).toContain("862 400,00 MT");
    expect(frontHtml).toContain("tabular-nums");
    expect(frontHtml).toContain('aria-label="Selecionar moeda de demonstração"');
    expect(frontHtml).toContain('href="/entrar?next=/app/transferencias"');
    expect(frontHtml).toContain('href="/entrar?next=/app/contas"');
    expect(frontHtml).toContain('href="/entrar?next=/app/pagamentos"');
    expect(frontHtml).not.toMatch(/\b\d{4}\s+\d{4}\s+\d{4}\s+\d{4}\b/);

    const rearHtml = renderToStaticMarkup(<AnalyticsPhoneContent />);
    expect(rearHtml).toContain("Análise financeira");
    expect(rearHtml).toContain("Despesas da semana · Demo");
    expect(rearHtml).toContain("-14,2%");
    expect(rearHtml).toContain("Gráfico demonstrativo de evolução de despesas semanais");
    expect(rearHtml).toContain("Movimentos recentes (demo)");
    expect(rearHtml).toContain("Câmbio EUR → USD");

    const heroHtml = renderToStaticMarkup(<CinematicHeroSection />);
    expect(heroHtml).toContain('aria-labelledby="walk-hero-heading"');
    expect(heroHtml).toContain('id="walk-hero-heading"');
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

  it("renders compact sticky #050505 PublicHeader on / (official WALK logo + Produto/Preços/Segurança nav + Obter o cartão CTA + mobile menu trigger) and preserves full nav on secondary pages", () => {
    mockUsePathname.mockReturnValue("/");
    const homeHeaderHtml = renderToStaticMarkup(<PublicHeader />);
    expect(homeHeaderHtml).toContain('data-testid="walk-home-header"');
    expect(homeHeaderHtml).toContain("#050505");
    expect(homeHeaderHtml).toContain("#B9FF00");
    expect(homeHeaderHtml).toContain("Saltar para o conteúdo principal");
    expect(homeHeaderHtml).toContain('aria-label="WALK — Página inicial"');
    expect(homeHeaderHtml).toContain("Produto");
    expect(homeHeaderHtml).toContain('aria-controls="walk-product-menu"');
    expect(homeHeaderHtml).toContain('href="/contas"');
    expect(homeHeaderHtml).toContain('href="/cartoes"');
    expect(homeHeaderHtml).toContain('href="/pagamentos"');
    expect(homeHeaderHtml).toContain('href="/viagens"');
    expect(homeHeaderHtml).toContain("Preços");
    expect(homeHeaderHtml).toContain('href="/precos"');
    expect(homeHeaderHtml).toContain("Segurança");
    expect(homeHeaderHtml).toContain('href="/seguranca"');
    expect(homeHeaderHtml).toContain('data-testid="walk-home-scroll-progress"');
    expect(homeHeaderHtml).toContain("Entrar");
    expect(homeHeaderHtml).toContain("Obter o cartão");
    expect(homeHeaderHtml).toContain('href="/registar"');
    expect(homeHeaderHtml).toContain('aria-controls="walk-home-mobile-menu"');
    expect(homeHeaderHtml).toContain('aria-label="Abrir menu de navegação"');

    mockUsePathname.mockReturnValue("/cartoes");
    const secondaryHeaderHtml = renderToStaticMarkup(<PublicHeader />);
    // Product pages now live in the primary navigation, with the current page marked
    expect(secondaryHeaderHtml).toContain("Produto");
    expect(secondaryHeaderHtml).toContain('href="/contas"');
    expect(secondaryHeaderHtml).toContain("Preços");
    expect(secondaryHeaderHtml).toContain('href="/precos"');
    expect(secondaryHeaderHtml).toContain('aria-current="page"');
    expect(secondaryHeaderHtml).toContain('href="/entrar"');
    expect(secondaryHeaderHtml).toContain('href="/registar"');
    expect(secondaryHeaderHtml).toContain('aria-controls="walk-public-mobile-menu"');
    expect(secondaryHeaderHtml).toContain('aria-label="Abrir menu de navegação"');
    mockUsePathname.mockReturnValue("/");

    const footerHtml = renderToStaticMarkup(<PublicFooter />);
    expect(footerHtml).toContain('data-testid="walk-public-footer"');
    expect(footerHtml).toContain('data-testid="walk-footer-nav-grid"');
    expect(footerHtml).toContain("grid-cols-2");
    expect(footerHtml).toContain("lg:grid-cols-4");
    expect(footerHtml).toContain("#B9FF00");
    expect(footerHtml).toContain("Obter o cartão");
    expect(footerHtml).toContain("Entrar");
    expect(footerHtml).toContain('href="/legal/privacidade"');
    expect(footerHtml).toContain('href="/legal/termos"');
    expect(footerHtml).toContain('href="/legal/regulamentar"');
    expect(footerHtml).toContain('href="/contacto"');
    expect(footerHtml).toContain('href="/ajuda"');
    expect(footerHtml).toContain("Nota de transparência");
  });
});
