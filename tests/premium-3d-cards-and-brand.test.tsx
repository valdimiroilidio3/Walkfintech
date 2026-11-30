import React from "react";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockUseReducedMotion } = vi.hoisted(() => ({
  mockUseReducedMotion: vi.fn<() => boolean | null>(() => false),
}));

vi.mock("framer-motion", async (importOriginal) => {
  const actual = await importOriginal<typeof import("framer-motion")>();
  return {
    ...actual,
    useReducedMotion: () => mockUseReducedMotion(),
  };
});
import { POST as postCard } from "@/app/api/cards/route";
import { PATCH as patchCard } from "@/app/api/cards/[id]/route";
import { WalkBrandCatalog } from "@/components/brand/WalkBrandCatalog";
import {
  WALK_BRAND_MINT_HEX,
  WalkBrandMark,
  type WalkBrandMarkVariant,
} from "@/components/brand/WalkBrandMark";
import { WalkLogo } from "@/components/brand/WalkLogo";
import { WALK_ICON_NAMES, WalkIcon } from "@/components/brand/WalkIcon";
import { WalkCard } from "@/components/cards/WalkCard";
import { WalkCardActions } from "@/components/cards/WalkCardActions";
import { WalkCardChip } from "@/components/cards/WalkCardChip";
import {
  WalkVariantSelector,
  WalkWalletCardSelector,
} from "@/components/cards/WalkCardSelector";
import { CardWalletDeck } from "@/components/app/CardWalletDeck";
import { HomeCardShowcase } from "@/components/public/HomeInteractiveShowcase";
import { resetDbConnectionForTests } from "@/lib/db";
import {
  getCardVariantSpec,
  resolveCardVariant,
  WALK_BRAND_TOKENS,
  WALK_CARD_VARIANT_LIST,
} from "@/lib/design-tokens";
import { resetRateLimitsForTests } from "@/lib/security/rate-limit";
import {
  registerUser,
  SESSION_COOKIE_NAME,
} from "@/lib/services/auth.service";
import { getUserAccounts } from "@/lib/services/ledger.service";
import type {
  AccountSummary,
  CardDesignVariant,
  CardRecord,
} from "@/lib/types";

const SAMPLE_ACCOUNTS: AccountSummary[] = [
  {
    id: "acc-eur",
    userId: "u-1",
    currency: "EUR",
    accountNumber: "DEMO-PT50-0092-11112222",
    status: "active",
    isPrimary: true,
    balanceMinor: 245000,
    pendingDebitMinor: 0,
    availableMinor: 245000,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
];

const SAMPLE_CARD: CardRecord = {
  id: "crd-forest-1",
  userId: "u-1",
  accountId: "acc-eur",
  label: "WALK Principal",
  holderName: "INÊS FERREIRA",
  tier: "walk_forest",
  kind: "physical",
  status: "active",
  last4: "7391",
  expiryDisplay: "10/30",
  material: "matte_titanium",
  accent: "emerald",
  monthlyLimitMinor: 350000,
  dailyLimitMinor: 100000,
  spentThisMonthMinor: 48000,
  onlinePaymentsEnabled: true,
  internationalEnabled: true,
  contactlessEnabled: true,
  atmEnabled: true,
  orderStatus: "delivered_demo",
  shippingCity: "Coimbra",
  createdAt: "2026-01-15T10:00:00.000Z",
};

function makeReq(
  url: string,
  opts: { method?: string; token?: string; body?: unknown } = {}
): NextRequest {
  const headers: Record<string, string> = {
    origin: "http://localhost:3000",
    host: "localhost:3000",
  };
  if (opts.token) {
    headers.cookie = `${SESSION_COOKIE_NAME}=${opts.token}`;
  }
  if (opts.body !== undefined) {
    headers["content-type"] = "application/json";
  }
  return new NextRequest(url, {
    method: opts.method ?? "GET",
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
}

describe("WALK Brand Identity Tokens, Geometric Mark & Custom Icon Family", () => {
  it("centralizes official brand colors, 3D depth metrics, and 5 distinct card variants with legacy mapping", () => {
    expect(WALK_BRAND_TOKENS.colors.white).toBe("#FFFFFF");
    expect(WALK_BRAND_TOKENS.colors.walkGreen).toBe("#008542");
    expect(WALK_BRAND_TOKENS.colors.forest).toBe("#003328");
    expect(WALK_BRAND_TOKENS.colors.obsidian).toBe("#0F0F0F");

    expect(WALK_CARD_VARIANT_LIST.map((v) => v.id)).toEqual([
      "walk_forest",
      "walk_obsidian",
      "walk_emerald",
      "walk_pearl",
      "walk_pulse",
    ]);

    // Legacy DB card tiers resolve deterministically without destructive migrations
    expect(resolveCardVariant("walk_premium")).toBe("walk_forest");
    expect(resolveCardVariant("walk_black")).toBe("walk_obsidian");
    expect(resolveCardVariant("walk_dark")).toBe("walk_emerald");
    expect(resolveCardVariant("walk_plus")).toBe("walk_pearl");
    expect(resolveCardVariant("walk_pulse")).toBe("walk_pulse");
  });

  it("renders all 6 WalkBrandMark variants with accessible SVG semantics", () => {
    const variants: WalkBrandMarkVariant[] = [
      "primary",
      "avatar",
      "mono",
      "negative",
      "compact",
      "card",
    ];
    for (const variant of variants) {
      const html = renderToStaticMarkup(
        <WalkBrandMark variant={variant} size="md" />
      );
      expect(html).toContain("<svg");
      expect(html).toContain('role="img"');
      expect(html).toContain("Símbolo WALK Fintech");
    }

    const decorativeHtml = renderToStaticMarkup(
      <WalkBrandMark variant="card" decorative />
    );
    expect(decorativeHtml).toContain('aria-hidden="true"');
    expect(decorativeHtml).not.toContain('role="img"');

    // Official WALK emblem lockup inside WalkLogo (default showMark=true) & wordmark-only mode
    const lockupHtml = renderToStaticMarkup(<WalkLogo variant="light" />);
    expect(lockupHtml).toContain(WALK_BRAND_MINT_HEX);
    expect(lockupHtml).toContain('aria-label="WALK"');

    const wordmarkOnlyHtml = renderToStaticMarkup(
      <WalkLogo variant="light" showMark={false} />
    );
    expect(wordmarkOnlyHtml).not.toContain(WALK_BRAND_MINT_HEX);
    expect(wordmarkOnlyHtml).toContain('aria-label="WALK"');
  });

  it("ships official WALK favicon, app icon, Apple touch icon, SVG icon, and PWA manifest", () => {
    const requiredAssets = [
      "src/app/favicon.ico",
      "src/app/icon.png",
      "src/app/apple-icon.png",
      "public/favicon.ico",
      "public/favicon.svg",
      "public/walk-logo.png",
      "public/walk-icon.svg",
      "public/icon-192.png",
      "public/icon-512.png",
      "public/icon-maskable-192.png",
      "public/icon-maskable-512.png",
      "public/apple-touch-icon.png",
      "public/manifest.webmanifest",
    ];

    for (const relPath of requiredAssets) {
      const fullPath = join(process.cwd(), relPath);
      expect(existsSync(fullPath), `${relPath} must exist`).toBe(true);
      expect(statSync(fullPath).size, `${relPath} must be non-empty`).toBeGreaterThan(0);
    }

    const manifest = JSON.parse(
      readFileSync(join(process.cwd(), "public/manifest.webmanifest"), "utf8")
    ) as { name: string; short_name: string; icons: Array<{ src: string; purpose?: string }> };
    expect(manifest.name).toBe("WALK Fintech");
    expect(manifest.short_name).toBe("WALK");
    expect(manifest.icons.map((i) => i.src)).toEqual(
      expect.arrayContaining([
        "/icon-192.png",
        "/icon-512.png",
        "/icon-maskable-192.png",
        "/icon-maskable-512.png",
        "/walk-icon.svg",
      ])
    );

    const layoutSrc = readFileSync(
      join(process.cwd(), "src/app/layout.tsx"),
      "utf8"
    );
    expect(layoutSrc).toContain('manifest: "/manifest.webmanifest"');
    expect(layoutSrc).toContain("/favicon.ico");
    expect(layoutSrc).toContain("/favicon.svg");
    expect(layoutSrc).toContain("/apple-touch-icon.png");
    expect(layoutSrc).toContain("appleWebApp");
  });

  it("renders all 13 functional WALK SVG icons and the visual brand catalog", () => {
    expect(WALK_ICON_NAMES).toHaveLength(13);
    for (const name of WALK_ICON_NAMES) {
      const html = renderToStaticMarkup(<WalkIcon name={name} label={name} />);
      expect(html).toContain('viewBox="0 0 24 24"');
      expect(html).toContain(`aria-label="${name}"`);
    }

    const catalogHtml = renderToStaticMarkup(<WalkBrandCatalog />);
    expect(catalogHtml).toContain("Símbolo geométrico e variantes da marca");
    expect(catalogHtml).toContain("13 ícones vetoriais em grelha 24×24");
    expect(catalogHtml).toContain("Bloqueio de cartão");
    expect(catalogHtml).toContain("Desbloqueio de cartão");
  });
});

describe("WALK 3D Card System — Variants, Front/Back Flip, Sensitive Masking, Accessibility & Reduced Motion", () => {
  afterEach(() => {
    mockUseReducedMotion.mockReturnValue(false);
    vi.restoreAllMocks();
  });

  it("renders all 5 bespoke card variants with unique integrated artwork, metallic chip, and zero real PAN/CVV", () => {
    const variants: CardDesignVariant[] = [
      "walk_forest",
      "walk_obsidian",
      "walk_emerald",
      "walk_pearl",
      "walk_pulse",
    ];

    const renderedArtworks = new Set<string>();

    for (const variant of variants) {
      const spec = getCardVariantSpec(variant);
      const html = renderToStaticMarkup(
        <WalkCard
          tier={variant}
          material={spec.defaultMaterial}
          accent={spec.defaultAccent}
          holderName="INÊS FERREIRA"
          last4="7391"
          expiryDisplay="10/30"
          currency="EUR"
          kind={spec.recommendedKind === "virtual" ? "virtual" : "physical"}
        />
      );

      expect(html).toContain(`data-variant="${variant}"`);
      expect(html).toContain(spec.badgeText);
      expect(html).toContain('data-card-side="front"');
      expect(html).toContain('data-card-side="back"');
      expect(html).toContain("•••• •••• •••• 7391");
      expect(html).toContain("CVV •••");
      expect(html).not.toMatch(/\b\d{4}\s+\d{4}\s+\d{4}\s+\d{4}\b/);
      expect(html).not.toMatch(/CVV\s+\d{3}/i);
      renderedArtworks.add(html);
    }

    // All 5 variants produce distinct compositions
    expect(renderedArtworks.size).toBe(5);

    const chipHtml = renderToStaticMarkup(<WalkCardChip finish="dual-pulse" />);
    expect(chipHtml).toContain("<svg");
    expect(chipHtml).toContain('aria-hidden="true"');
  });

  it("supports explicit front/back flip state and coherent back face security markings", () => {
    const frontHtml = renderToStaticMarkup(
      <WalkCard
        tier="walk_obsidian"
        material="brushed_metal"
        accent="obsidian"
        holderName="INÊS FERREIRA"
        last4="7391"
        expiryDisplay="10/30"
        flipped={false}
      />
    );
    expect(frontHtml).toContain('data-flipped="false"');
    expect(frontHtml).toContain("rotateY(0deg)");

    const backHtml = renderToStaticMarkup(
      <WalkCard
        tier="walk_obsidian"
        material="brushed_metal"
        accent="obsidian"
        holderName="INÊS FERREIRA"
        last4="7391"
        expiryDisplay="10/30"
        flipped={true}
      />
    );
    expect(backHtml).toContain('data-flipped="true"');
    expect(backHtml).toContain("rotateY(180deg)");
    expect(backHtml).toContain("ASSINATURA AUTORIZADA · WALK");
    expect(backHtml).toContain("CVV •••");
  });

  it("masks last4 digits and expiry completely when sensitive data hiding is active", () => {
    const visibleHtml = renderToStaticMarkup(
      <WalkCard
        tier="walk_emerald"
        material="polymer"
        accent="emerald"
        holderName="INÊS FERREIRA"
        last4="7391"
        expiryDisplay="10/30"
        maskSensitive={false}
      />
    );
    expect(visibleHtml).toContain("•••• •••• •••• 7391");
    expect(visibleHtml).toContain("10/30");

    const hiddenHtml = renderToStaticMarkup(
      <WalkCard
        tier="walk_emerald"
        material="polymer"
        accent="emerald"
        holderName="INÊS FERREIRA"
        last4="7391"
        expiryDisplay="10/30"
        maskSensitive={true}
      />
    );
    expect(hiddenHtml).toContain("•••• •••• •••• ••••");
    expect(hiddenHtml).toContain("••/••");
    expect(hiddenHtml).not.toContain("7391");
    expect(hiddenHtml).not.toContain("10/30");
  });

  it("respects prefers-reduced-motion by disabling animated 3D transitions", () => {
    mockUseReducedMotion.mockReturnValue(true);

    const reducedHtml = renderToStaticMarkup(
      <WalkCard
        tier="walk_pulse"
        material="carbon"
        accent="emerald"
        holderName="INÊS FERREIRA"
        last4="7391"
        expiryDisplay="10/30"
      />
    );

    expect(reducedHtml).toContain('data-reduced-motion="true"');
    expect(reducedHtml).toContain("transition-none");
  });

  it("provides keyboard-accessible selectors, action controls, responsive sizing, and public 5-edition showcase", () => {
    const variantSelHtml = renderToStaticMarkup(
      <WalkVariantSelector
        selectedVariant="walk_pulse"
        onSelect={() => {}}
      />
    );
    expect(variantSelHtml).toContain('role="tablist"');
    expect(variantSelHtml).toContain('role="tab"');
    expect(variantSelHtml).toContain('aria-selected="true"');
    expect(variantSelHtml).toContain("WALK Forest");
    expect(variantSelHtml).toContain("WALK Obsidian");
    expect(variantSelHtml).toContain("WALK Emerald");
    expect(variantSelHtml).toContain("WALK Pearl");
    expect(variantSelHtml).toContain("WALK Pulse");

    const walletSelHtml = renderToStaticMarkup(
      <WalkWalletCardSelector
        cards={[SAMPLE_CARD]}
        accounts={SAMPLE_ACCOUNTS}
        selectedId={SAMPLE_CARD.id}
        maskSensitive={true}
        onSelect={() => {}}
      />
    );
    expect(walletSelHtml).toContain('role="tablist"');
    expect(walletSelHtml).toContain("•••• ••••");
    expect(walletSelHtml).not.toContain("7391");

    const actionsHtml = renderToStaticMarkup(
      <WalkCardActions
        accountId="acc-eur"
        currency="EUR"
        effectiveStatus="active"
        flipped={false}
        onToggleFlip={() => {}}
        sensitiveHidden={false}
        onToggleSensitive={() => {}}
        detailsOpen={false}
        onToggleDetails={() => {}}
        onRequestFreezeToggle={() => {}}
        onRequestCancel={() => {}}
      />
    );
    expect(actionsHtml).toContain("Ver verso");
    expect(actionsHtml).toContain("Ocultar dígitos");
    expect(actionsHtml).toContain("Detalhes autorizados");
    expect(actionsHtml).toContain("Bloquear");
    expect(actionsHtml).toContain("Cancelar cartão");
    expect(actionsHtml).toContain('aria-pressed="false"');
    expect(actionsHtml).toContain("min-h-[40px]");

    const deckHtml = renderToStaticMarkup(
      <CardWalletDeck
        cards={[SAMPLE_CARD]}
        accounts={SAMPLE_ACCOUNTS}
        selectedId={SAMPLE_CARD.id}
        onSelect={() => {}}
        hideBalances={true}
      />
    );
    expect(deckHtml).toContain("WALK Forest — Signature");
    expect(deckHtml).toContain("Mostrar dígitos");
    expect(deckHtml).not.toContain("7391");

    const showcaseHtml = renderToStaticMarkup(<HomeCardShowcase />);
    expect(showcaseHtml).toContain("WALK Forest");
    expect(showcaseHtml).toContain("WALK Obsidian");
    expect(showcaseHtml).toContain("WALK Emerald");
    expect(showcaseHtml).toContain("WALK Pearl");
    expect(showcaseHtml).toContain("WALK Pulse");
    expect(showcaseHtml).toContain("Ver verso");
    expect(showcaseHtml).toContain("Ocultar dígitos");
  });
});

describe("API Persistence for the 5 Original WALK Card Visual Editions", () => {
  beforeEach(() => {
    process.env.WALK_DB_PATH = ":memory:";
    resetDbConnectionForTests();
    resetRateLimitsForTests();
  });

  it("creates and updates cards using all 5 new edition keys via real /api/cards endpoints", async () => {
    const reg = registerUser({
      fullName: "Inês Ferreira",
      email: "ines.cards@walk.test",
      password: "WalkPassword2026!",
      country: "Portugal",
      ipAddress: "127.0.0.1",
      userAgent: "Vitest",
    });
    const eurAcc = getUserAccounts(reg.user.id).find((a) => a.currency === "EUR")!;

    const createRes = await postCard(
      makeReq("http://localhost:3000/api/cards", {
        method: "POST",
        token: reg.sessionToken,
        body: {
          accountId: eurAcc.id,
          label: "WALK Pulse Collector",
          tier: "walk_pulse",
          kind: "virtual",
          material: "carbon",
          accent: "emerald",
          monthlyLimitMinor: 250000,
          dailyLimitMinor: 75000,
        },
      })
    );
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()).card as CardRecord;
    expect(created.tier).toBe("walk_pulse");
    expect(created.material).toBe("carbon");

    const patchRes = await patchCard(
      makeReq(`http://localhost:3000/api/cards/${created.id}`, {
        method: "PATCH",
        token: reg.sessionToken,
        body: {
          tier: "walk_pearl",
          material: "polymer",
          accent: "silver",
          status: "frozen",
        },
      }),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(patchRes.status).toBe(200);
    const updated = (await patchRes.json()).card as CardRecord;
    expect(updated.tier).toBe("walk_pearl");
    expect(updated.status).toBe("frozen");
  });
});
