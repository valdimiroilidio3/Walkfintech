import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";
import { WalkCard } from "@/components/cards/WalkCard";
import { WalkWalletCardSelector } from "@/components/cards/WalkCardSelector";
import { CardWalletDeck } from "@/components/app/CardWalletDeck";
import { CardStudioStage } from "@/components/app/cards/studio/CardStudioStage";
import {
  buildAppliedStudioDesignFromCard,
  ICON_SAFE_PRESETS,
} from "@/lib/card-studio";
import { POST as revealCardPOST } from "@/app/api/cards/[id]/reveal/route";
import { getDb, resetDbConnectionForTests } from "@/lib/db";
import { registerUser } from "@/lib/services/auth.service";
import {
  createUserCard,
  listUserCards,
  updateUserCard,
} from "@/lib/services/card.service";
import { getUserAccounts } from "@/lib/services/ledger.service";
import type { AccountSummary, CardRecord } from "@/lib/types";

const SAMPLE_ACCOUNTS: AccountSummary[] = [
  {
    id: "acc_eur",
    userId: "usr_demo",
    currency: "EUR",
    accountNumber: "DEMO-PT50-0000-1234-5678",
    status: "active",
    balanceMinor: 342050,
    pendingDebitMinor: 0,
    availableMinor: 342050,
    isPrimary: true,
    createdAt: "2026-01-01T10:00:00.000Z",
  },
];

const SAMPLE_CARDS: CardRecord[] = [
  {
    id: "crd_travel",
    userId: "usr_demo",
    accountId: "acc_eur",
    label: "WALK Online & Viagens",
    holderName: "INES FERREIRA",
    tier: "walk_black",
    kind: "virtual",
    network: "visa",
    cardFunction: "debit",
    planTier: "premium",
    colorPreset: "midnight_blue",
    customIcon: "plane",
    customIconPosition: "top-right",
    status: "active",
    last4: "9047",
    expiryDisplay: "11/28",
    material: "matte_titanium",
    accent: "silver",
    monthlyLimitMinor: 150000,
    dailyLimitMinor: 50000,
    spentThisMonthMinor: 24500,
    onlinePaymentsEnabled: true,
    internationalEnabled: true,
    contactlessEnabled: true,
    atmEnabled: false,
    orderStatus: null,
    shippingCity: null,
    createdAt: "2026-01-10T10:00:00.000Z",
  },
  {
    id: "crd_pearl",
    userId: "usr_demo",
    accountId: "acc_eur",
    label: "WALK Cartão Principal com Nome Muito Longo para Truncagem",
    holderName: "INES FERREIRA",
    tier: "walk_pearl",
    kind: "physical",
    network: "mastercard",
    cardFunction: "credit",
    planTier: "metal",
    colorPreset: "classic_pearl",
    status: "frozen",
    last4: "4829",
    expiryDisplay: "08/29",
    material: "polymer",
    accent: "emerald",
    monthlyLimitMinor: 250000,
    dailyLimitMinor: 80000,
    spentThisMonthMinor: 12000,
    onlinePaymentsEnabled: true,
    internationalEnabled: true,
    contactlessEnabled: false,
    atmEnabled: true,
    orderStatus: "delivered_demo",
    shippingCity: "Lisboa",
    createdAt: "2026-01-05T10:00:00.000Z",
  },
];

function authedRevealRequest(cardId: string, token?: string) {
  const headers = new Headers();
  headers.set("content-type", "application/json");
  headers.set("origin", "http://localhost:3000");
  headers.set("host", "localhost:3000");
  if (token) {
    headers.set("cookie", `walk_session=${token}`);
  }
  return new NextRequest(`http://localhost:3000/api/cards/${cardId}/reveal`, {
    method: "POST",
    headers,
  });
}

describe("WALK Fintech — Cards Showcase Redesign", () => {
  let tempDbPath = "";

  beforeEach(() => {
    resetDbConnectionForTests();
    tempDbPath = path.join(
      os.tmpdir(),
      `walk-card-showcase-test-${Date.now()}-${Math.random().toString(36).slice(2)}.sqlite`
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

  it("renders clean showcase front face with all essential elements, inline engraved top-right icon, 3D edge depth, and zero constant shimmer", () => {
    const html = renderToStaticMarkup(
      <WalkCard
        tier="walk_black"
        material="matte_titanium"
        accent="silver"
        holderName="INES FERREIRA"
        last4="9047"
        expiryDisplay="11/28"
        label="WALK Online & Viagens"
        currency="EUR"
        kind="virtual"
        network="visa"
        cardFunction="debit"
        planTier="premium"
        colorPreset="midnight_blue"
        customIcon="plane"
        customIconPosition="top-right"
        contactlessEnabled={true}
        showcase
      />
    );

    // Unnecessary card nickname / eyebrow clutter must never appear on the card face
    expect(html.toUpperCase()).not.toContain("ONLINE & VIAGENS");
    expect(html).not.toContain("WALK Online &amp; Viagens");

    // Extract front & back face markup to verify front composition precisely
    const backIdx = html.indexOf('data-card-side="back"');
    const frontHtml = backIdx > -1 ? html.slice(0, backIdx) : html;
    const backHtml = backIdx > -1 ? html.slice(backIdx) : "";

    // Essential front elements: WALK mark, chip, spaced monospaced PAN, single-line holder, expiry, pure VISA mark, NFC
    expect(frontHtml).toContain("WALK");
    expect(frontHtml).toContain("INES FERREIRA");
    expect(frontHtml).toContain("•••• •••• •••• 9047");
    expect(frontHtml).toContain("11/28");
    expect(frontHtml).toContain('data-testid="walk-card-expiry"');
    expect(frontHtml).not.toContain("Titular");
    expect(frontHtml).not.toContain("PREMIUM · VIRTUAL");
    expect(frontHtml).not.toContain("DÉBITO");
    expect(frontHtml).toContain("VISA");
    expect(frontHtml).toContain("tabular-nums");
    expect(frontHtml).toContain("whitespace-nowrap truncate");
    expect(frontHtml).toContain('data-testid="walk-card-contactless"');

    // Centered WALK watermark & collision-free inline top-right engraved icon
    expect(frontHtml).toContain('data-testid="walk-card-brand-watermark"');
    expect(frontHtml).toContain('data-watermark-x="50"');
    expect(frontHtml).toContain('data-watermark-y="50"');
    expect(frontHtml).toContain('viewBox="70 50 260 300"');
    expect(frontHtml).not.toContain("-right-[8%]");
    expect(frontHtml).toContain('data-testid="walk-card-custom-icon"');
    expect(frontHtml).toContain('data-engraved="true"');
    expect(frontHtml).toContain('stroke-width="1.45"');
    // Inline top-right custom icon uses relative alignment inside top-right group (never absolute right-12 collision)
    expect(frontHtml).not.toContain("right-12 sm:right-14");

    // Restrained physical 3D realism — machined edge depth present, zero constant shimmer or idle wobble
    expect(html).toContain('data-showcase="true"');
    expect(html).toContain('data-3d-thickness="true"');
    expect(html).toContain('data-testid="walk-card-ambient-reflection"');
    expect(html).toContain("aspect-[1.586/1]");
    expect(html).not.toContain("walk-card-living-sheen");
    expect(html).not.toContain("walk-card-living-float");
    expect(html).not.toContain("walk-card-living-shadow");

    // Back face carries clean digital security module + protected CVV without duplicating front PAN/expiry
    expect(backHtml).toContain("PROTEÇÃO DIGITAL · 3D SECURE");
    expect(backHtml).toContain("CVV •••");
    expect(backHtml).not.toContain("•••• •••• •••• 9047");
    expect(backHtml).not.toContain("VAL. 11/28");

    // Security invariant: never fabricate real 16-digit PAN or 3-digit CVV
    expect(html).not.toMatch(/\b\d{4}\s+\d{4}\s+\d{4}\s+\d{4}\b/);
    expect(html).not.toMatch(/CVV\s+\d{3}/i);
  });

  it("hides contactless icon when contactlessEnabled is false and keeps high contrast on Pearl light cards", () => {
    const html = renderToStaticMarkup(
      <WalkCard
        tier="walk_pearl"
        material="polymer"
        accent="emerald"
        holderName="INES FERREIRA"
        last4="4829"
        expiryDisplay="08/29"
        label="WALK Principal"
        currency="EUR"
        kind="physical"
        network="mastercard"
        cardFunction="credit"
        colorPreset="classic_pearl"
        contactlessEnabled={false}
        showcase
      />
    );

    expect(html).not.toContain('data-testid="walk-card-contactless"');
    expect(html).toContain("#003328");
    expect(html).toContain("•••• •••• •••• 4829");
    expect(html).toContain("08/29");
  });

  it("centers background WALK emblem at (50%, 50%) by default and allows moving, resizing, or hiding it in Card Studio", () => {
    expect(ICON_SAFE_PRESETS[0]).toMatchObject({ x: 50, y: 50 });

    const baseDesign = buildAppliedStudioDesignFromCard(SAMPLE_CARDS[0]);

    // Studio stage exposes draggable watermark handle centered at 50% x 50%
    const stageHtml = renderToStaticMarkup(
      <CardStudioStage
        card={SAMPLE_CARDS[0]}
        currency="EUR"
        design={baseDesign}
        selectedLayer="watermark"
        onSelectLayer={() => {}}
        onPreviewChange={() => {}}
        onCommitChange={() => {}}
      />
    );
    expect(stageHtml).toContain('data-testid="studio-handle-watermark"');
    expect(stageHtml).toContain('data-testid="studio-resize-watermark"');
    expect(stageHtml).toContain('data-watermark-x="50"');
    expect(stageHtml).toContain('data-watermark-y="50"');

    // Moving watermark in studioDesign updates exact position & scale on card face
    const movedHtml = renderToStaticMarkup(
      <WalkCard
        tier="walk_black"
        material="matte_titanium"
        accent="silver"
        holderName="INES FERREIRA"
        last4="9047"
        expiryDisplay="11/28"
        studioDesign={{
          ...baseDesign,
          watermarkLayer: {
            visible: true,
            x: 68,
            y: 42,
            scale: 1.2,
            opacity: 85,
          },
        }}
        showcase
      />
    );
    expect(movedHtml).toContain('data-watermark-x="68"');
    expect(movedHtml).toContain('data-watermark-y="42"');
    expect(movedHtml).toContain('data-watermark-scale="1.2"');

    // Hiding watermark removes it cleanly from the card face
    const hiddenHtml = renderToStaticMarkup(
      <WalkCard
        tier="walk_black"
        material="matte_titanium"
        accent="silver"
        holderName="INES FERREIRA"
        last4="9047"
        expiryDisplay="11/28"
        studioDesign={{
          ...baseDesign,
          watermarkLayer: {
            visible: false,
            x: 50,
            y: 50,
            scale: 1,
            opacity: 100,
          },
        }}
        showcase
      />
    );
    expect(hiddenHtml).not.toContain('data-testid="walk-card-brand-watermark"');
  });

  it("renders refined responsive selector strip with truncation, network, last4, and active green highlight", () => {
    const html = renderToStaticMarkup(
      <WalkWalletCardSelector
        cards={SAMPLE_CARDS}
        accounts={SAMPLE_ACCOUNTS}
        selectedId="crd_travel"
        onSelect={() => {}}
      />
    );

    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tab"');
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain("md:grid md:grid-cols-2 xl:grid-cols-3");
    expect(html).toContain("WALK Online &amp; Viagens");
    expect(html).toContain("•••• 9047");
    expect(html).toContain("VISA");
    expect(html).toContain("MC");
    expect(html).toContain("Ativo");
    expect(html).toContain("Bloqueado");
    expect(html).toContain("border-walk-green");
    expect(html).toContain("ring-2 ring-walk-green/25");
  });

  it("renders dominant showcase stage and Ver números control in CardWalletDeck", () => {
    const html = renderToStaticMarkup(
      <CardWalletDeck
        cards={SAMPLE_CARDS}
        accounts={SAMPLE_ACCOUNTS}
        selectedId="crd_travel"
        onSelect={() => {}}
      />
    );

    expect(html).toContain('data-testid="walk-card-showcase-stage"');
    expect(html).toContain('data-showcase="true"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('data-testid="wallet-deck-view-numbers"');
    expect(html).toContain("Ver números");
    expect(html).toContain("Detalhes autorizados");
    expect(html).toContain("Personalizar cartão");
    expect(html).not.toMatch(/\b\d{4}\s+\d{4}\s+\d{4}\s+\d{4}\b/);
    expect(html).not.toMatch(/CVV\s+\d{3}/i);
  });

  it("enforces auth, ownership, cancelled guard, no-store headers, and honest Demo PCI disclosure on POST /api/cards/[id]/reveal", async () => {
    const ownerAuth = await registerUser({
      fullName: "Inês Ferreira",
      email: "ines.reveal@walkfintech.test",
      password: "WalkPassword123!",
      country: "Portugal",
      ipAddress: "127.0.0.1",
      userAgent: "vitest",
    });
    const otherAuth = await registerUser({
      fullName: "Outro Utilizador",
      email: "other.reveal@walkfintech.test",
      password: "WalkPassword123!",
      country: "Portugal",
      ipAddress: "127.0.0.1",
      userAgent: "vitest",
    });

    const ownerAccounts = getUserAccounts(ownerAuth.user.id);
    const created = createUserCard({
      userId: ownerAuth.user.id,
      accountId: ownerAccounts[0].id,
      label: "WALK Online & Viagens",
      tier: "walk_black",
      kind: "virtual",
      network: "visa",
      cardFunction: "debit",
      monthlyLimitMinor: 150000,
      dailyLimitMinor: 50000,
    });

    // 1. Unauthenticated -> 401
    const unauthRes = await revealCardPOST(authedRevealRequest(created.id), {
      params: Promise.resolve({ id: created.id }),
    });
    expect(unauthRes.status).toBe(401);

    // 2. Another user -> 403
    const forbiddenRes = await revealCardPOST(
      authedRevealRequest(created.id, otherAuth.sessionToken),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(forbiddenRes.status).toBe(403);

    // 3. Authenticated owner -> 200 with honest Demo PCI disclosure & no-store headers
    const okRes = await revealCardPOST(
      authedRevealRequest(created.id, ownerAuth.sessionToken),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get("cache-control")).toContain("no-store");

    const okJson = await okRes.json();
    expect(okJson.details.cardId).toBe(created.id);
    expect(okJson.details.last4).toBe(created.last4);
    expect(okJson.details.maskedPan).toBe(`•••• •••• •••• ${created.last4}`);
    expect(okJson.details.expiryDisplay).toBe(created.expiryDisplay);
    expect(okJson.details.holderName).toBe(created.holderName);
    expect(okJson.details.isDemoMode).toBe(true);
    expect(okJson.details.fullPanAvailable).toBe(false);
    expect(okJson.details.cvvAvailable).toBe(false);
    expect(okJson.details.ttlSeconds).toBe(60);
    expect(Date.parse(okJson.details.expiresAt)).toBeGreaterThan(
      Date.parse(okJson.details.revealedAt)
    );

    // Audit log recorded without leaking PAN/CVV
    const db = getDb();
    const audit = db
      .prepare(
        "SELECT action, details FROM audit_events WHERE user_id = ? AND entity_id = ? AND action = 'card_details_revealed'"
      )
      .get(ownerAuth.user.id, created.id) as
      | { action: string; details: string }
      | undefined;
    expect(audit).toBeDefined();
    expect(audit?.details).not.toMatch(/\b\d{16}\b/);
    expect(audit?.details).not.toMatch(/CVV\s+\d{3}/i);

    // 4. Cancelled card -> 400
    const cards = listUserCards(ownerAuth.user.id);
    const cardToCancel = cards.find((c) => c.id === created.id)!;
    updateUserCard(ownerAuth.user.id, cardToCancel.id, { status: "cancelled" });
    const cancelledRes = await revealCardPOST(
      authedRevealRequest(created.id, ownerAuth.sessionToken),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(cancelledRes.status).toBe(400);
  });
});
