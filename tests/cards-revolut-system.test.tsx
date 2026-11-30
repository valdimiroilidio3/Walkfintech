import { describe, it, expect, beforeEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";
import { resetDbConnectionForTests } from "@/lib/db";
import { registerUser } from "@/lib/services/auth.service";
import {
  creditSyntheticDemoFunds,
  getUserAccounts,
  verifyGlobalLedgerInvariant,
} from "@/lib/services/ledger.service";
import { POST as postCard, GET as getCards } from "@/app/api/cards/route";
import { PATCH as patchCard } from "@/app/api/cards/[id]/route";
import { POST as regenerateCard } from "@/app/api/cards/[id]/regenerate/route";
import {
  CARD_COLOR_PRESETS,
  CARD_PLAN_CATALOG,
  calculateCardCustomizationUpdatePricing,
  calculateCardIssuancePricing,
} from "@/lib/card-catalog";
import { WalkCard } from "@/components/cards/WalkCard";
import { CardWalletDeck } from "@/components/app/CardWalletDeck";
import CartoesPublicPage from "@/app/(public)/cartoes/page";
import PrecosPage from "@/app/(public)/precos/page";
import type { CardPaymentReceipt, CardRecord } from "@/lib/types";

function makeReq(
  url: string,
  options?: { method?: string; token?: string; body?: unknown }
) {
  const headers = new Headers();
  headers.set("origin", "http://localhost:3000");
  if (options?.body !== undefined) {
    headers.set("content-type", "application/json");
  }
  if (options?.token) {
    headers.set("cookie", `walk_session=${options.token}`);
  }
  return new NextRequest(url, {
    method: options?.method || "GET",
    headers,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
}

// 1x1 valid transparent PNG data URL
const TINY_PNG_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

beforeEach(() => {
  process.env.WALK_DB_PATH = ":memory:";
  resetDbConnectionForTests();
});

describe("WALK Card Catalog & Pricing Engine (Portugal Reference)", () => {
  it("defines all Portugal plan tiers and exact reference monthly fees", () => {
    expect(CARD_PLAN_CATALOG.standard.monthlyPriceEurMinor).toBe(0);
    expect(CARD_PLAN_CATALOG.plus.monthlyPriceEurMinor).toBe(399);
    expect(CARD_PLAN_CATALOG.premium.monthlyPriceEurMinor).toBe(999);
    expect(CARD_PLAN_CATALOG.metal.monthlyPriceEurMinor).toBe(1799);
    expect(CARD_PLAN_CATALOG.ultra.monthlyPriceEurMinor).toBe(5500);
    expect(CARD_PLAN_CATALOG.special_edition.issuancePhysicalEurMinor).toBe(1499);
  });

  it("allows changing colors freely on Cartão Clássico in every plan", () => {
    const classicKeys = [
      "classic_forest",
      "classic_emerald",
      "classic_obsidian",
      "classic_pearl",
      "classic_ocean",
      "classic_crimson",
    ] as const;
    for (const key of classicKeys) {
      expect(CARD_COLOR_PRESETS[key].allowedPlans).toContain("standard");
      expect(CARD_COLOR_PRESETS[key].allowedPlans).toContain("ultra");
    }
  });

  it("calculates transparent issuance & personalization pricing accurately", () => {
    // Free standard virtual & disposable
    expect(
      calculateCardIssuancePricing({ planTier: "standard", kind: "virtual" })
        .totalFeeEurMinor
    ).toBe(0);
    expect(
      calculateCardIssuancePricing({ planTier: "standard", kind: "disposable" })
        .totalFeeEurMinor
    ).toBe(0);

    // Physical standard + text + icon + full-card image: 699 + 299 + 199 + 499 = 1696
    const stdFull = calculateCardIssuancePricing({
      planTier: "standard",
      kind: "physical",
      customText: "LISBOA",
      customIcon: "star",
      customImageData: "art:emerald_silk",
    });
    expect(stdFull.totalFeeEurMinor).toBe(1696);

    // Metal includes text, icon, and full image at 0 extra fee (total 1799)
    const metalFull = calculateCardIssuancePricing({
      planTier: "metal",
      kind: "physical",
      customText: "VIP",
      customIcon: "crown",
      customImageData: TINY_PNG_DATA_URL,
    });
    expect(metalFull.customizationFeeMinor).toBe(0);
    expect(metalFull.totalFeeEurMinor).toBe(1799);

    // Upgrading Standard -> Ultra charges difference: 5500 - 699 = 4801
    const upgrade = calculateCardCustomizationUpdatePricing({
      currentPlanTier: "standard",
      nextPlanTier: "ultra",
      hadText: false,
      hasText: true,
      hadIcon: false,
      hasIcon: true,
      hadImage: false,
      hasImage: true,
    });
    expect(upgrade.totalFeeEurMinor).toBe(4801);
  });
});

describe("Real Card API, Ledger Payment, Personalization & Disposable Regeneration", () => {
  it("issues disposable virtual cards at 0 balance and regenerates digits atomically", async () => {
    const reg = registerUser({
      fullName: "Sofia Almeida",
      email: "sofia.disp@walk.test",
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
          label: "Compras Online Seguras",
          kind: "disposable",
          network: "mastercard",
          cardFunction: "debit",
          planTier: "standard",
          colorPreset: "classic_ocean",
          tier: "walk_emerald",
        },
      })
    );
    expect(createRes.status).toBe(201);
    const createdData = (await createRes.json()) as {
      card: CardRecord;
      receipt: CardPaymentReceipt | null;
    };
    expect(createdData.receipt).toBeNull();
    expect(createdData.card.kind).toBe("disposable");
    expect(createdData.card.network).toBe("mastercard");
    expect(createdData.card.cardFunction).toBe("debit");
    expect(createdData.card.disposableUsesCount).toBe(0);

    const originalLast4 = createdData.card.last4;
    const regenRes = await regenerateCard(
      makeReq(`http://localhost:3000/api/cards/${createdData.card.id}/regenerate`, {
        method: "POST",
        token: reg.sessionToken,
        body: { reason: "simulated_purchase" },
      }),
      { params: Promise.resolve({ id: createdData.card.id }) }
    );
    expect(regenRes.status).toBe(200);
    const regenBody = (await regenRes.json()) as {
      card: CardRecord;
      previousLast4: string;
    };
    expect(regenBody.previousLast4).toBe(originalLast4);
    expect(regenBody.card.last4).not.toBe(originalLast4);
    expect(regenBody.card.disposableUsesCount).toBe(1);

    // Another user cannot regenerate Sofia's card (IDOR protection)
    const other = registerUser({
      fullName: "Outro Utilizador",
      email: "outro.idor@walk.test",
      password: "WalkPassword2026!",
      country: "Portugal",
      ipAddress: "127.0.0.1",
      userAgent: "Vitest",
    });
    const idorRes = await regenerateCard(
      makeReq(`http://localhost:3000/api/cards/${createdData.card.id}/regenerate`, {
        method: "POST",
        token: other.sessionToken,
        body: { reason: "manual" },
      }),
      { params: Promise.resolve({ id: createdData.card.id }) }
    );
    expect(idorRes.status).toBe(404);
  });

  it("charges exact double-entry ledger fees for paid issuance, full personalization, and plan upgrades", async () => {
    const reg = registerUser({
      fullName: "Tiago Mendes",
      email: "tiago.cards@walk.test",
      password: "WalkPassword2026!",
      country: "Portugal",
      ipAddress: "127.0.0.1",
      userAgent: "Vitest",
    });
    const eurAcc = getUserAccounts(reg.user.id).find((a) => a.currency === "EUR")!;

    // 1. Insufficient balance blocks paid Metal physical card cleanly
    const failRes = await postCard(
      makeReq("http://localhost:3000/api/cards", {
        method: "POST",
        token: reg.sessionToken,
        body: {
          accountId: eurAcc.id,
          label: "WALK Metal Ouro",
          kind: "physical",
          network: "mastercard",
          cardFunction: "credit",
          planTier: "metal",
          colorPreset: "metal_gold",
          tier: "walk_forest",
        },
      })
    );
    expect(failRes.status).toBe(400);

    // 2. Credit 100.00 EUR synthetic demo funds
    creditSyntheticDemoFunds({
      userId: reg.user.id,
      currency: "EUR",
      amountMinor: 10_000,
    });

    // 3. Issue Standard Physical Classic with custom name + icon + uploaded PNG image (16.96 EUR)
    const createRes = await postCard(
      makeReq("http://localhost:3000/api/cards", {
        method: "POST",
        token: reg.sessionToken,
        body: {
          accountId: eurAcc.id,
          label: "Clássico Foto",
          kind: "physical",
          network: "visa",
          cardFunction: "credit",
          planTier: "standard",
          colorPreset: "classic_forest",
          customText: "TIAGO GLOBAL",
          customIcon: "plane",
          customIconPosition: "top-right",
          customImageData: TINY_PNG_DATA_URL,
          customImageOpacity: 90,
          tier: "walk_forest",
          shippingCity: "Coimbra",
        },
      })
    );
    expect(createRes.status).toBe(201);
    const { card, receipt } = (await createRes.json()) as {
      card: CardRecord;
      receipt: CardPaymentReceipt;
    };
    expect(receipt).not.toBeNull();
    expect(receipt.chargedMinor).toBe(1696);
    expect(card.network).toBe("visa");
    expect(card.cardFunction).toBe("credit");
    expect(card.customText).toBe("TIAGO GLOBAL");
    expect(card.customIcon).toBe("plane");
    expect(card.customImageData).toBe(TINY_PNG_DATA_URL);
    expect(card.issuanceFeePaidMinor).toBe(1696);

    const balanceAfterCreate = getUserAccounts(reg.user.id).find(
      (a) => a.currency === "EUR"
    )!.availableMinor;
    expect(balanceAfterCreate).toBe(10_000 - 1696);

    // 4. Changing Cartão Clássico color is completely free (0 debit)
    const colorPatch = await patchCard(
      makeReq(`http://localhost:3000/api/cards/${card.id}`, {
        method: "PATCH",
        token: reg.sessionToken,
        body: { colorPreset: "classic_crimson" },
      }),
      { params: Promise.resolve({ id: card.id }) }
    );
    expect(colorPatch.status).toBe(200);
    const colorBody = (await colorPatch.json()) as {
      card: CardRecord;
      receipt: CardPaymentReceipt | null;
    };
    expect(colorBody.receipt).toBeNull();
    expect(colorBody.card.colorPreset).toBe("classic_crimson");

    // 5. Upgrading Standard -> Ultra (Platina) debits exact delta (48.01 EUR)
    const upgradeRes = await patchCard(
      makeReq(`http://localhost:3000/api/cards/${card.id}`, {
        method: "PATCH",
        token: reg.sessionToken,
        body: {
          planTier: "ultra",
          colorPreset: "ultra_platinum",
          material: "platinum_plated",
        },
      }),
      { params: Promise.resolve({ id: card.id }) }
    );
    expect(upgradeRes.status).toBe(200);
    const upgradeBody = (await upgradeRes.json()) as {
      card: CardRecord;
      receipt: CardPaymentReceipt;
    };
    expect(upgradeBody.receipt.chargedMinor).toBe(4801);
    expect(upgradeBody.card.planTier).toBe("ultra");
    expect(upgradeBody.card.material).toBe("platinum_plated");

    // 6. Rejects unsafe SVG image payload via Zod validation
    const unsafeImgRes = await patchCard(
      makeReq(`http://localhost:3000/api/cards/${card.id}`, {
        method: "PATCH",
        token: reg.sessionToken,
        body: {
          customImageData: "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=",
        },
      }),
      { params: Promise.resolve({ id: card.id }) }
    );
    expect(unsafeImgRes.status).toBe(400);

    // 7. Rejects regeneration on non-disposable physical card
    const nonDispRes = await regenerateCard(
      makeReq(`http://localhost:3000/api/cards/${card.id}/regenerate`, {
        method: "POST",
        token: reg.sessionToken,
      }),
      { params: Promise.resolve({ id: card.id }) }
    );
    expect(nonDispRes.status).toBe(400);

    // 8. Verify listing returns persisted card and ledger zero-sum invariant holds!
    const listRes = await getCards(
      makeReq("http://localhost:3000/api/cards", { token: reg.sessionToken })
    );
    expect(listRes.status).toBe(200);
    const listed = (await listRes.json()).cards as CardRecord[];
    expect(listed).toHaveLength(1);
    expect(listed[0].colorPreset).toBe("ultra_platinum");

    const invariant = verifyGlobalLedgerInvariant();
    expect(invariant.balanced).toBe(true);
  });
});

describe("3D Card Rendering, Network/Function Badges, Personalization & Public Pages", () => {
  it("renders Visa/Mastercard, Debit/Credit, engraved text, icon, and full-card image on WalkCard", () => {
    const htmlVisa = renderToStaticMarkup(
      <WalkCard
        tier="walk_forest"
        material="brushed_metal"
        accent="emerald"
        holderName="DANIEL COSTA"
        last4="4821"
        expiryDisplay="09/29"
        network="visa"
        cardFunction="credit"
        planTier="metal"
        colorPreset="metal_gold"
        customText="COIMBRA VIP"
        customIcon="crown"
        customImageData="art:lisbon_lines"
      />
    );
    expect(htmlVisa).toContain("VISA");
    expect(htmlVisa).toContain("CRÉDITO");
    expect(htmlVisa).toContain("COIMBRA VIP");
    expect(htmlVisa).toContain('data-testid="walk-card-custom-icon"');
    expect(htmlVisa).toContain('data-testid="walk-card-custom-image"');

    const htmlMc = renderToStaticMarkup(
      <WalkCard
        tier="walk_obsidian"
        material="polymer"
        accent="silver"
        holderName="ANA SILVA"
        last4="3164"
        expiryDisplay="04/28"
        kind="disposable"
        network="mastercard"
        cardFunction="debit"
        planTier="standard"
        colorPreset="classic_ocean"
      />
    );
    expect(htmlMc).toContain("mastercard");
    expect(htmlMc).toContain("DÉBITO");
    expect(htmlMc).toContain("Uso Único");
    expect(htmlMc).toContain("DESCARTÁVEL");

    // Without network prop (used on homepage), never leaks Visa or Mastercard
    const htmlHomeSafe = renderToStaticMarkup(
      <WalkCard
        tier="walk_forest"
        material="polymer"
        accent="emerald"
        holderName="TITULAR WALK"
        last4="4821"
        expiryDisplay="09/29"
      />
    );
    expect(htmlHomeSafe).not.toMatch(/\b(Visa|Mastercard)\b/i);
  });

  it("renders disposable auto-regeneration actions inside CardWalletDeck", () => {
    const dispCard: CardRecord = {
      id: "card-disp-1",
      userId: "u-1",
      accountId: "acc-1",
      label: "Descartável Seguro",
      holderName: "DANIEL COSTA",
      tier: "walk_emerald",
      kind: "disposable",
      network: "visa",
      cardFunction: "debit",
      planTier: "standard",
      colorPreset: "classic_emerald",
      disposableUsesCount: 3,
      status: "active",
      last4: "7741",
      expiryDisplay: "08/29",
      material: "polymer",
      accent: "emerald",
      monthlyLimitMinor: 100000,
      dailyLimitMinor: 30000,
      spentThisMonthMinor: 0,
      onlinePaymentsEnabled: true,
      internationalEnabled: true,
      contactlessEnabled: false,
      atmEnabled: false,
      orderStatus: null,
      shippingCity: null,
      createdAt: "2026-01-01T00:00:00.000Z",
    };

    const html = renderToStaticMarkup(
      <CardWalletDeck
        cards={[dispCard]}
        accounts={[]}
        selectedId={dispCard.id}
        onSelect={() => {}}
        onRegenerateDisposable={() => {}}
      />
    );
    expect(html).toContain("Auto-regeneração ativa");
    expect(html).toContain("Simular compra");
    expect(html).toContain("Visa");
    expect(html).toContain("Débito");
  });

  it("renders public /cartoes and /precos with Portugal plans, formats, and customization table", () => {
    const cartoesHtml = renderToStaticMarkup(<CartoesPublicPage />);
    expect(cartoesHtml).toContain("Cartão Físico");
    expect(cartoesHtml).toContain("Cartão Virtual");
    expect(cartoesHtml).toContain("Virtual Descartável");
    expect(cartoesHtml).toContain("Verde Sálvia");
    expect(cartoesHtml).toContain("Aço inoxidável");
    expect(cartoesHtml).toContain("Platina");

    const precosHtml = renderToStaticMarkup(<PrecosPage />);
    expect(precosHtml).toContain("0 €/mês");
    expect(precosHtml).toContain("3,99 €/mês");
    expect(precosHtml).toContain("9,99 €/mês");
    expect(precosHtml).toContain("17,99 €/mês");
    expect(precosHtml).toContain("55,00 €/mês");
    expect(precosHtml).toContain("Edição Especial");
    expect(precosHtml).toContain("Imagem completa");
  });
});
