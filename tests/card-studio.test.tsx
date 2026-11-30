import { describe, it, expect, beforeEach, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";

const mockUsePathname = vi.fn(() => "/app/cartoes/personalizar/card-demo-1");
const mockPush = vi.fn();
const mockReplace = vi.fn();
const mockRefresh = vi.fn();

vi.mock("next/navigation", () => ({
  usePathname: () => mockUsePathname(),
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
    refresh: mockRefresh,
  }),
  useSearchParams: () => new URLSearchParams(),
}));

import { resetDbConnectionForTests } from "@/lib/db";
import { registerUser } from "@/lib/services/auth.service";
import {
  creditSyntheticDemoFunds,
  getUserAccounts,
  verifyGlobalLedgerInvariant,
} from "@/lib/services/ledger.service";
import { POST as postCard } from "@/app/api/cards/route";
import { GET as getCardById, PATCH as patchCard } from "@/app/api/cards/[id]/route";
import {
  PUT as putCardDraft,
  DELETE as deleteCardDraft,
} from "@/app/api/cards/[id]/draft/route";
import {
  areStudioDesignsEqual,
  buildAppliedStudioDesignFromCard,
  buildFactoryDefaultStudioDesign,
  buildStudioDesignSummary,
  CARD_RESERVED_ZONES,
  CARD_SAFE_PRINT_AREA,
  clampToSafeStudioPosition,
  containsSensitiveCardPattern,
  createStudioHistory,
  resolveInitialStudioDesign,
  resolveStudioStatusDisplay,
  snapWithAlignmentGuides,
  studioHistoryReducer,
} from "@/lib/card-studio";
import { processCardImageUpload } from "@/lib/card-image-upload";
import { cardStudioDesignSchema, cardStudioDraftSchema } from "@/lib/validation";
import { calculateCardCustomizationUpdatePricing } from "@/lib/card-catalog";
import { WalkCard } from "@/components/cards/WalkCard";
import { CardWalletDeck } from "@/components/app/CardWalletDeck";
import { CardStudioStage } from "@/components/app/cards/studio/CardStudioStage";
import { CardStudioToolPanel } from "@/components/app/cards/studio/CardStudioToolPanel";
import { CardDesignReviewModal } from "@/components/app/cards/studio/CardDesignReviewModal";
import { CardStudioWorkspace } from "@/components/app/cards/studio/CardStudioWorkspace";
import { AppContextProvider } from "@/components/app/AppContext";
import { AppShell } from "@/components/app/AppShell";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import type {
  CardPaymentReceipt,
  CardRecord,
  CardStudioDesign,
  UserProfile,
} from "@/lib/types";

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

const TINY_PNG_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

const SAMPLE_USER: UserProfile = {
  id: "u-studio-1",
  email: "ines.studio@walk.test",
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
  notifyFxAlerts: false,
  compactMode: false,
  onboardingStep: 3,
  onboardingCompleted: true,
  verificationStatus: "verified",
  dailyTransferLimitMinor: 500_000,
  travelModeCountry: null,
  travelModeCurrency: null,
  marketingConsent: false,
  analyticsConsent: false,
  termsAcceptedAt: "2026-01-01T00:00:00.000Z",
  privacyAcceptedAt: "2026-01-01T00:00:00.000Z",
  isDemoAccount: true,
  closedAt: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const SAMPLE_CARD: CardRecord = {
  id: "card-studio-1",
  userId: "u-studio-1",
  accountId: "acc-eur-1",
  label: "WALK Principal",
  holderName: "INES FERREIRA",
  tier: "walk_forest",
  kind: "virtual",
  network: "visa",
  cardFunction: "debit",
  planTier: "standard",
  colorPreset: "classic_forest",
  customText: null,
  customIcon: null,
  customIconPosition: "top-right",
  customImageData: null,
  customImageOpacity: 85,
  studioDesign: null,
  studioDraft: null,
  designStatus: "default",
  designUpdatedAt: null,
  disposableUsesCount: 0,
  issuanceFeePaidMinor: 0,
  issuanceTxId: null,
  status: "active",
  last4: "4821",
  expiryDisplay: "09/29",
  material: "polymer",
  accent: "emerald",
  monthlyLimitMinor: 200_000,
  dailyLimitMinor: 50_000,
  spentThisMonthMinor: 12_500,
  onlinePaymentsEnabled: true,
  internationalEnabled: true,
  contactlessEnabled: true,
  atmEnabled: true,
  orderStatus: null,
  shippingCity: null,
  createdAt: "2026-01-01T00:00:00.000Z",
};

beforeEach(() => {
  process.env.WALK_DB_PATH = ":memory:";
  resetDbConnectionForTests();
  mockUsePathname.mockReturnValue("/app/cartoes/personalizar/card-studio-1");
});

describe("1–2 & 5. Card Studio API — Ownership, Authorization (401/403/404), Draft Persistence & Final Save", () => {
  it("loads owned card via GET /api/cards/[id], blocks cross-user access with 403, missing with 404, unauthenticated with 401", async () => {
    const owner = registerUser({
      fullName: "Inês Ferreira",
      email: "ines.owner@walk.test",
      password: "WalkPassword2026!",
      country: "Portugal",
      ipAddress: "127.0.0.1",
      userAgent: "Vitest",
    });
    const intruder = registerUser({
      fullName: "Utilizador Externo",
      email: "intruder.studio@walk.test",
      password: "WalkPassword2026!",
      country: "Portugal",
      ipAddress: "127.0.0.1",
      userAgent: "Vitest",
    });

    const eurAcc = getUserAccounts(owner.user.id).find((a) => a.currency === "EUR")!;
    const createRes = await postCard(
      makeReq("http://localhost:3000/api/cards", {
        method: "POST",
        token: owner.sessionToken,
        body: {
          accountId: eurAcc.id,
          label: "Cartão Estúdio",
          kind: "virtual",
          network: "visa",
          cardFunction: "debit",
          planTier: "standard",
          colorPreset: "classic_forest",
        },
      })
    );
    expect(createRes.status).toBe(201);
    const { card } = (await createRes.json()) as { card: CardRecord };

    // 1. Valid owned card opens cleanly (200)
    const getOwned = await getCardById(
      makeReq(`http://localhost:3000/api/cards/${card.id}`, {
        token: owner.sessionToken,
      }),
      { params: Promise.resolve({ id: card.id }) }
    );
    expect(getOwned.status).toBe(200);
    const ownedJson = (await getOwned.json()) as { card: CardRecord };
    expect(ownedJson.card.id).toBe(card.id);
    expect(ownedJson.card.designStatus).toBe("default");

    // 2. Unauthenticated request rejected with 401
    const getAnon = await getCardById(
      makeReq(`http://localhost:3000/api/cards/${card.id}`),
      { params: Promise.resolve({ id: card.id }) }
    );
    expect(getAnon.status).toBe(401);

    // 3. Non-existent card returns 404
    const getMissing = await getCardById(
      makeReq("http://localhost:3000/api/cards/card-inexistente-xyz", {
        token: owner.sessionToken,
      }),
      { params: Promise.resolve({ id: "card-inexistente-xyz" }) }
    );
    expect(getMissing.status).toBe(404);

    // 4. Cross-user GET, PATCH, PUT /draft, DELETE /draft ALL blocked with 403
    const getForbidden = await getCardById(
      makeReq(`http://localhost:3000/api/cards/${card.id}`, {
        token: intruder.sessionToken,
      }),
      { params: Promise.resolve({ id: card.id }) }
    );
    expect(getForbidden.status).toBe(403);

    const draftPayload: CardStudioDesign = {
      version: 1,
      colorPreset: "classic_obsidian",
      pattern: "walk_lines",
      material: "polymer",
      planTier: "standard",
      network: "visa",
      cardFunction: "debit",
      textLayer: null,
      iconLayer: null,
      imageLayer: null,
    };

    const putDraftForbidden = await putCardDraft(
      makeReq(`http://localhost:3000/api/cards/${card.id}/draft`, {
        method: "PUT",
        token: intruder.sessionToken,
        body: { draft: draftPayload },
      }),
      { params: Promise.resolve({ id: card.id }) }
    );
    expect(putDraftForbidden.status).toBe(403);

    const deleteDraftForbidden = await deleteCardDraft(
      makeReq(`http://localhost:3000/api/cards/${card.id}/draft`, {
        method: "DELETE",
        token: intruder.sessionToken,
      }),
      { params: Promise.resolve({ id: card.id }) }
    );
    expect(deleteDraftForbidden.status).toBe(403);

    const patchForbidden = await patchCard(
      makeReq(`http://localhost:3000/api/cards/${card.id}`, {
        method: "PATCH",
        token: intruder.sessionToken,
        body: { studioDesign: draftPayload },
      }),
      { params: Promise.resolve({ id: card.id }) }
    );
    expect(patchForbidden.status).toBe(403);
  });

  it("saves and restores drafts without debiting funds, discards drafts cleanly, and persists full studio designs via PATCH", async () => {
    const reg = registerUser({
      fullName: "Diogo Almeida",
      email: "diogo.studio@walk.test",
      password: "WalkPassword2026!",
      country: "Portugal",
      ipAddress: "127.0.0.1",
      userAgent: "Vitest",
    });
    creditSyntheticDemoFunds({
      userId: reg.user.id,
      currency: "EUR",
      amountMinor: 10_000,
    });
    const eurAcc = getUserAccounts(reg.user.id).find((a) => a.currency === "EUR")!;

    const createRes = await postCard(
      makeReq("http://localhost:3000/api/cards", {
        method: "POST",
        token: reg.sessionToken,
        body: {
          accountId: eurAcc.id,
          label: "WALK Viagem",
          kind: "virtual",
          network: "visa",
          cardFunction: "debit",
          planTier: "standard",
          colorPreset: "classic_forest",
        },
      })
    );
    const { card } = (await createRes.json()) as { card: CardRecord };

    const studioDraft: CardStudioDesign = {
      version: 1,
      colorPreset: "classic_obsidian",
      pattern: "walk_lines",
      material: "polymer",
      planTier: "standard",
      network: "mastercard",
      cardFunction: "credit",
      textLayer: {
        content: "COIMBRA STUDIO",
        x: 50,
        y: 64,
        size: "lg",
        align: "center",
        color: "#19D83F",
      },
      iconLayer: {
        icon: "walk",
        x: 80,
        y: 26,
        scale: 1.2,
        color: "#FFFFFF",
      },
      imageLayer: {
        imageData: TINY_PNG_DATA_URL,
        opacity: 82,
        scale: 1.15,
        offsetX: 5,
        offsetY: -5,
      },
    };

    // Save Draft -> persists draft WITHOUT mutating applied card or charging balance
    const putRes = await putCardDraft(
      makeReq(`http://localhost:3000/api/cards/${card.id}/draft`, {
        method: "PUT",
        token: reg.sessionToken,
        body: { draft: studioDraft },
      }),
      { params: Promise.resolve({ id: card.id }) }
    );
    expect(putRes.status).toBe(200);
    const putJson = (await putRes.json()) as { card: CardRecord; savedAt: string };
    expect(putJson.savedAt).toBeTruthy();
    expect(putJson.card.designStatus).toBe("draft");
    expect(putJson.card.studioDraft?.textLayer?.content).toBe("COIMBRA STUDIO");
    expect(putJson.card.colorPreset).toBe("classic_forest"); // applied card untouched!

    const balanceAfterDraft = getUserAccounts(reg.user.id).find(
      (a) => a.currency === "EUR"
    )!.availableMinor;
    expect(balanceAfterDraft).toBe(10_000); // zero fee for saving draft!

    // Reopen card -> restores saved draft cleanly
    const reopenRes = await getCardById(
      makeReq(`http://localhost:3000/api/cards/${card.id}`, {
        token: reg.sessionToken,
      }),
      { params: Promise.resolve({ id: card.id }) }
    );
    const reopened = (await reopenRes.json()) as { card: CardRecord };
    const resolved = resolveInitialStudioDesign(reopened.card);
    expect(resolved.restoredFromDraft).toBe(true);
    expect(resolved.design.colorPreset).toBe("classic_obsidian");
    expect(resolved.design.pattern).toBe("walk_lines");
    expect(resolved.design.iconLayer?.icon).toBe("walk");

    // Save final design -> applies studioDesign, syncs legacy fields, clears draft, marks saved
    const saveRes = await patchCard(
      makeReq(`http://localhost:3000/api/cards/${card.id}`, {
        method: "PATCH",
        token: reg.sessionToken,
        body: { studioDesign: studioDraft, paymentAccountId: eurAcc.id },
      }),
      { params: Promise.resolve({ id: card.id }) }
    );
    expect(saveRes.status).toBe(200);
    const saveJson = (await saveRes.json()) as {
      card: CardRecord;
      receipt: CardPaymentReceipt | null;
    };
    expect(saveJson.card.designStatus).toBe("saved");
    expect(saveJson.card.studioDraft).toBeNull();
    expect(saveJson.card.studioDesign?.pattern).toBe("walk_lines");
    expect(saveJson.card.colorPreset).toBe("classic_obsidian");
    expect(saveJson.card.network).toBe("mastercard");
    expect(saveJson.card.cardFunction).toBe("credit");
    expect(saveJson.card.customText).toBe("COIMBRA STUDIO");
    expect(saveJson.card.customIcon).toBe("walk");
    expect(saveJson.card.customImageData).toBe(TINY_PNG_DATA_URL);
    expect(saveJson.receipt?.chargedMinor).toBe(997); // Standard text + icon + image fees

    // Save another draft on top of saved design, then discard it -> restores 'saved' cleanly
    await putCardDraft(
      makeReq(`http://localhost:3000/api/cards/${card.id}/draft`, {
        method: "PUT",
        token: reg.sessionToken,
        body: { draft: { ...studioDraft, pattern: "topographic" } },
      }),
      { params: Promise.resolve({ id: card.id }) }
    );
    const discardRes = await deleteCardDraft(
      makeReq(`http://localhost:3000/api/cards/${card.id}/draft`, {
        method: "DELETE",
        token: reg.sessionToken,
      }),
      { params: Promise.resolve({ id: card.id }) }
    );
    expect(discardRes.status).toBe(200);
    const discarded = (await discardRes.json()) as { card: CardRecord };
    expect(discarded.card.studioDraft).toBeNull();
    expect(discarded.card.designStatus).toBe("saved");

    // Global double-entry ledger invariant still balanced!
    expect(verifyGlobalLedgerInvariant().balanced).toBe(true);
  });

  it("handles persistence errors cleanly without corrupting state and prevents duplicate fee charges on repeated saves", async () => {
    const reg = registerUser({
      fullName: "Rita Nogueira",
      email: "rita.studio@walk.test",
      password: "WalkPassword2026!",
      country: "Portugal",
      ipAddress: "127.0.0.1",
      userAgent: "Vitest",
    });
    creditSyntheticDemoFunds({
      userId: reg.user.id,
      currency: "EUR",
      amountMinor: 1_500, // 15.00 EUR
    });
    const eurAcc = getUserAccounts(reg.user.id).find((a) => a.currency === "EUR")!;

    const createRes = await postCard(
      makeReq("http://localhost:3000/api/cards", {
        method: "POST",
        token: reg.sessionToken,
        body: {
          accountId: eurAcc.id,
          label: "WALK Proteção",
          kind: "virtual",
          network: "visa",
          cardFunction: "debit",
          planTier: "standard",
          colorPreset: "classic_forest",
        },
      })
    );
    const { card } = (await createRes.json()) as { card: CardRecord };

    // 1. Attempting an upgrade exceeding available balance fails cleanly (400) & preserves original card/balance
    const insufficientRes = await patchCard(
      makeReq(`http://localhost:3000/api/cards/${card.id}`, {
        method: "PATCH",
        token: reg.sessionToken,
        body: {
          studioDesign: {
            version: 1,
            colorPreset: "ultra_platinum",
            pattern: "diagonal_sheen",
            material: "platinum_plated",
            planTier: "ultra",
            network: "visa",
            cardFunction: "debit",
            textLayer: null,
            iconLayer: null,
            imageLayer: null,
          },
          paymentAccountId: eurAcc.id,
        },
      }),
      { params: Promise.resolve({ id: card.id }) }
    );
    expect(insufficientRes.status).toBe(400);

    const afterFail = (await (
      await getCardById(
        makeReq(`http://localhost:3000/api/cards/${card.id}`, {
          token: reg.sessionToken,
        }),
        { params: Promise.resolve({ id: card.id }) }
      )
    ).json()) as { card: CardRecord };
    expect(afterFail.card.colorPreset).toBe("classic_forest");
    expect(
      getUserAccounts(reg.user.id).find((a) => a.currency === "EUR")!.availableMinor
    ).toBe(1_500);

    // 2. Duplicate save of the exact same paid customization debits ONLY ONCE
    const paidDesign: CardStudioDesign = {
      version: 1,
      colorPreset: "classic_obsidian",
      pattern: "radial_glow",
      material: "polymer",
      planTier: "standard",
      network: "visa",
      cardFunction: "debit",
      textLayer: {
        content: "RITA STUDIO",
        x: 50,
        y: 64,
        size: "md",
        align: "center",
        color: "#FFFFFF",
      },
      iconLayer: null,
      imageLayer: null,
    };

    const firstSave = await patchCard(
      makeReq(`http://localhost:3000/api/cards/${card.id}`, {
        method: "PATCH",
        token: reg.sessionToken,
        body: { studioDesign: paidDesign, paymentAccountId: eurAcc.id },
      }),
      { params: Promise.resolve({ id: card.id }) }
    );
    expect(firstSave.status).toBe(200);
    const firstJson = (await firstSave.json()) as {
      card: CardRecord;
      receipt: CardPaymentReceipt | null;
    };
    expect(firstJson.receipt?.chargedMinor).toBe(299); // Standard text fee

    const duplicateSave = await patchCard(
      makeReq(`http://localhost:3000/api/cards/${card.id}`, {
        method: "PATCH",
        token: reg.sessionToken,
        body: { studioDesign: paidDesign, paymentAccountId: eurAcc.id },
      }),
      { params: Promise.resolve({ id: card.id }) }
    );
    expect(duplicateSave.status).toBe(200);
    const dupJson = (await duplicateSave.json()) as {
      card: CardRecord;
      receipt: CardPaymentReceipt | null;
    };
    expect(dupJson.receipt).toBeNull(); // Zero duplicate debit!
    expect(
      getUserAccounts(reg.user.id).find((a) => a.currency === "EUR")!.availableMinor
    ).toBe(1_500 - 299);

    // 3. Cancelled card rejects saving drafts or designs cleanly
    await patchCard(
      makeReq(`http://localhost:3000/api/cards/${card.id}`, {
        method: "PATCH",
        token: reg.sessionToken,
        body: { status: "cancelled" },
      }),
      { params: Promise.resolve({ id: card.id }) }
    );
    const cancelledDraft = await putCardDraft(
      makeReq(`http://localhost:3000/api/cards/${card.id}/draft`, {
        method: "PUT",
        token: reg.sessionToken,
        body: { draft: paidDesign },
      }),
      { params: Promise.resolve({ id: card.id }) }
    );
    expect(cancelledDraft.status).toBe(400);
    expect(verifyGlobalLedgerInvariant().balanced).toBe(true);
  });
});

describe("6–8. Undo/Redo/Reset, Safe Print Zone Protection, File Validation & Sensitive Data Guard", () => {
  it("supports deterministic undo, redo, reset, and dirty tracking via studioHistoryReducer", () => {
    const initial = buildAppliedStudioDesignFromCard(SAMPLE_CARD);
    let state = createStudioHistory(initial);

    const step1: CardStudioDesign = { ...initial, colorPreset: "classic_obsidian" };
    const step2: CardStudioDesign = { ...step1, pattern: "radial_glow" };
    const step3: CardStudioDesign = {
      ...step2,
      textLayer: {
        content: "WALK VIP",
        x: 50,
        y: 64,
        size: "md",
        align: "center",
        color: "#19D83F",
      },
    };

    state = studioHistoryReducer(state, { type: "COMMIT", next: step1 });
    state = studioHistoryReducer(state, { type: "COMMIT", next: step2 });
    state = studioHistoryReducer(state, { type: "COMMIT", next: step3 });
    expect(state.past).toHaveLength(3);
    expect(areStudioDesignsEqual(state.present, state.lastSaved)).toBe(false);

    // Undo twice
    state = studioHistoryReducer(state, { type: "UNDO" });
    expect(state.present.textLayer).toBeNull();
    expect(state.present.pattern).toBe("radial_glow");

    state = studioHistoryReducer(state, { type: "UNDO" });
    expect(state.present.pattern).toBe("none");
    expect(state.present.colorPreset).toBe("classic_obsidian");

    // Redo once
    state = studioHistoryReducer(state, { type: "REDO" });
    expect(state.present.pattern).toBe("radial_glow");

    // Reset to factory default
    const factory = buildFactoryDefaultStudioDesign(SAMPLE_CARD);
    state = studioHistoryReducer(state, { type: "RESET_TO_TARGET", target: factory });
    expect(state.present.colorPreset).toBe("classic_forest");
    expect(state.present.pattern).toBe("none");

    // Reset itself is undoable
    state = studioHistoryReducer(state, { type: "UNDO" });
    expect(state.present.pattern).toBe("radial_glow");

    // Marking saved clears dirty state
    state = studioHistoryReducer(state, { type: "MARK_SAVED", saved: state.present });
    expect(areStudioDesignsEqual(state.present, state.lastSaved)).toBe(true);
  });

  it("clamps coordinates inside safe print margins, prevents overlapping chip/network/brand, and snaps alignment guides", () => {
    // Dragging into EMV chip zone (x: 12, y: 46) gets pushed cleanly clear
    const chipZone = CARD_RESERVED_ZONES.find((z) => z.id === "emv_chip")!;
    const placedFromChip = clampToSafeStudioPosition(12, 46, "icon");
    expect(placedFromChip.avoidedZone).toBe("emv_chip");
    const stillOverlapsChip =
      placedFromChip.x + 6.5 > chipZone.x1 &&
      placedFromChip.x - 6.5 < chipZone.x2 &&
      placedFromChip.y + 8 > chipZone.y1 &&
      placedFromChip.y - 8 < chipZone.y2;
    expect(stillOverlapsChip).toBe(false);

    // Dragging beyond right/bottom edge gets clamped inside safe print margin
    const clampedEdge = clampToSafeStudioPosition(99, 99, "text");
    expect(clampedEdge.clampedToSafeArea).toBe(true);
    expect(clampedEdge.x).toBeLessThanOrEqual(CARD_SAFE_PRINT_AREA.x2);
    expect(clampedEdge.y).toBeLessThanOrEqual(CARD_SAFE_PRINT_AREA.y2);

    // Center alignment snapping activates near 50%
    const snapped = snapWithAlignmentGuides(49.2, 63.5);
    expect(snapped.x).toBe(50);
    expect(snapped.verticalGuide).toBe(50);
    expect(snapped.y).toBe(64);
    expect(snapped.horizontalGuide).toBe(64);
  });

  it("rejects invalid file formats, oversized files, unsafe SVG payloads, PAN/CVV text, and unexpected sensitive fields", async () => {
    // Client upload validator rejects SVG & PDF
    const svgFile = new File(["<svg></svg>"], "malicious.svg", {
      type: "image/svg+xml",
    });
    await expect(processCardImageUpload(svgFile)).rejects.toThrow(
      /Formato inválido/i
    );

    const pdfFile = new File(["%PDF-1.7"], "doc.pdf", {
      type: "application/pdf",
    });
    await expect(processCardImageUpload(pdfFile)).rejects.toThrow(
      /Formato inválido/i
    );

    // Rejects > 10 MB oversized image
    const bigFile = new File([new Uint8Array(10 * 1024 * 1024 + 512)], "huge.png", {
      type: "image/png",
    });
    await expect(processCardImageUpload(bigFile)).rejects.toThrow(/10 MB/i);

    // Sensitive PAN/CVV detection
    expect(containsSensitiveCardPattern("4532 1234 5678 9012")).toBe(true);
    expect(containsSensitiveCardPattern("CVV 842")).toBe(true);
    expect(containsSensitiveCardPattern("WALK VIAGEM 2026")).toBe(false);

    // Server Zod schema blocks PAN text, SVG data URLs, and extra sensitive keys (strict mode)
    const panAttempt = cardStudioDesignSchema.safeParse({
      version: 1,
      colorPreset: "classic_forest",
      pattern: "none",
      material: "polymer",
      planTier: "standard",
      network: "visa",
      cardFunction: "debit",
      textLayer: {
        content: "4532 1234 5678 9012",
        x: 50,
        y: 64,
        size: "md",
        align: "center",
        color: "auto",
      },
      iconLayer: null,
      imageLayer: null,
    });
    expect(panAttempt.success).toBe(false);

    const svgImageAttempt = cardStudioDesignSchema.safeParse({
      version: 1,
      colorPreset: "classic_forest",
      pattern: "none",
      material: "polymer",
      planTier: "standard",
      network: "visa",
      cardFunction: "debit",
      textLayer: null,
      iconLayer: null,
      imageLayer: {
        imageData: "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=",
        opacity: 85,
        scale: 1,
        offsetX: 0,
        offsetY: 0,
      },
    });
    expect(svgImageAttempt.success).toBe(false);

    const sensitiveFieldAttempt = cardStudioDraftSchema.safeParse({
      draft: {
        version: 1,
        colorPreset: "classic_forest",
        pattern: "none",
        material: "polymer",
        planTier: "standard",
        network: "visa",
        cardFunction: "debit",
        textLayer: null,
        iconLayer: null,
        imageLayer: null,
        pan: "4532123456789012",
        cvv: "123",
      },
    });
    expect(sensitiveFieldAttempt.success).toBe(false);
  });
});

describe("3–4 & 9–12. Real-Time Rendering, Responsive Studio Shell, Honest AI & Review States, A11y & Zero Regressions", () => {
  const customStudioDesign: CardStudioDesign = {
    version: 1,
    colorPreset: "classic_obsidian",
    pattern: "walk_lines",
    material: "polymer",
    planTier: "standard",
    network: "mastercard",
    cardFunction: "credit",
    textLayer: {
      content: "WALK LISBOA",
      x: 50,
      y: 64,
      size: "md",
      align: "center",
      color: "#19D83F",
    },
    iconLayer: {
      icon: "walk",
      x: 80,
      y: 26,
      scale: 1.1,
      color: "#FFFFFF",
    },
    imageLayer: {
      imageData: "art:emerald_silk",
      opacity: 85,
      scale: 1.2,
      offsetX: 5,
      offsetY: 0,
    },
  };

  it("renders studioDesign faithfully on WalkCard with normalized layers, pattern, image crop, and network badge", () => {
    const html = renderToStaticMarkup(
      <WalkCard
        tier="walk_forest"
        material="polymer"
        accent="emerald"
        holderName="INES FERREIRA"
        last4="4821"
        expiryDisplay="09/29"
        studioDesign={customStudioDesign}
        studioMode
      />
    );

    expect(html).toContain('data-testid="walk-card-studio-pattern"');
    expect(html).toContain('data-pattern="walk_lines"');
    expect(html).toContain('data-testid="walk-card-studio-layers"');
    expect(html).toContain("WALK LISBOA");
    expect(html).toContain('data-icon="walk"');
    expect(html).toContain('data-testid="walk-card-custom-image"');
    expect(html).toContain("scale(1.2)");
    expect(html).toContain("mastercard");
    expect(html).toContain("CRÉDITO");
  });

  it("renders dominant desktop/mobile CardStudioStage, accessible handles, zoom controls, and safe layout classes", () => {
    const html = renderToStaticMarkup(
      <CardStudioStage
        card={SAMPLE_CARD}
        currency="EUR"
        design={customStudioDesign}
        selectedLayer="text"
        onSelectLayer={() => {}}
        onPreviewChange={() => {}}
        onCommitChange={() => {}}
      />
    );

    expect(html).toContain('data-testid="card-studio-stage"');
    expect(html).toContain("max-w-[680px]");
    expect(html).toContain("xl:max-w-[700px]");
    expect(html).toContain("1.586 / 1");
    expect(html).toContain('data-testid="studio-zoom-value"');
    expect(html).toContain("100%");
    expect(html).toContain('data-testid="studio-handle-text"');
    expect(html).toContain('data-testid="studio-handle-icon"');
    expect(html).toContain('aria-label="Reduzir zoom"');
    expect(html).toContain('aria-label="Aumentar zoom"');
  });

  it("renders honest AI unavailable panel (never faking AI results) and all 5 accessible creative tabs", () => {
    const pricing = calculateCardCustomizationUpdatePricing({
      currentPlanTier: "standard",
      nextPlanTier: "standard",
      hadText: false,
      hasText: true,
      hadIcon: false,
      hasIcon: true,
      hadImage: false,
      hasImage: false,
    });

    const htmlAi = renderToStaticMarkup(
      <CardStudioToolPanel
        activeTab="ia"
        onTabChange={() => {}}
        design={customStudioDesign}
        onCommitDesign={() => {}}
        onSelectLayer={() => {}}
        pricing={pricing}
        accounts={[]}
        paymentAccountId="acc-eur-1"
        onPaymentAccountChange={() => {}}
        currency="EUR"
      />
    );

    expect(htmlAi).toContain('role="tablist"');
    expect(htmlAi).toContain("Aparência");
    expect(htmlAi).toContain("Texto");
    expect(htmlAi).toContain("Ícones");
    expect(htmlAi).toContain("Imagem");
    expect(htmlAi).toContain('data-testid="studio-ai-panel"');
    expect(htmlAi).toContain("Indisponível");
    expect(htmlAi).toContain("não simula resultados falsos de IA");
    expect(htmlAi).toContain("Geração com IA indisponível neste ambiente");
  });

  it("clearly distinguishes saved design vs draft in CardDesignReviewModal and status helpers with honest demo copy", () => {
    expect(
      resolveStudioStatusDisplay({ designStatus: "default", hasDraft: false, isDirty: true }).label
    ).toBe("Alterações por guardar");
    expect(
      resolveStudioStatusDisplay({ designStatus: "draft", hasDraft: true, isDirty: false }).label
    ).toBe("Rascunho guardado");
    expect(
      resolveStudioStatusDisplay({ designStatus: "saved", hasDraft: false, isDirty: false }).label
    ).toBe("Design guardado");

    const summary = buildStudioDesignSummary(customStudioDesign);
    expect(summary.some((s) => s.value.includes("WALK LISBOA"))).toBe(true);

    const savedModalHtml = renderToStaticMarkup(
      <CardDesignReviewModal
        open
        mode="saved"
        card={SAMPLE_CARD}
        currency="EUR"
        design={customStudioDesign}
        receipt={null}
        onContinueEditing={() => {}}
        onReturnToCards={() => {}}
      />
    );
    expect(savedModalHtml).toContain("Design visual guardado");
    expect(savedModalHtml).toContain("Design guardado");
    expect(savedModalHtml).toContain("não são executadas neste ambiente");

    const draftModalHtml = renderToStaticMarkup(
      <CardDesignReviewModal
        open
        mode="draft"
        card={SAMPLE_CARD}
        currency="EUR"
        design={customStudioDesign}
        receipt={null}
        onContinueEditing={() => {}}
        onReturnToCards={() => {}}
      />
    );
    expect(draftModalHtml).toContain("Rascunho de personalização guardado");
    expect(draftModalHtml).toContain("ainda não aplicado ao cartão");
  });

  it("renders dedicated studio shell without dashboard sidebar clutter and renders full CardStudioWorkspace with zero horizontal overflow", () => {
    const studioHtml = renderToStaticMarkup(
      <ThemeProvider>
        <AppContextProvider initialUser={SAMPLE_USER} initialUnreadCount={0}>
          <AppShell>
            <CardStudioWorkspace cardId={SAMPLE_CARD.id} initialCard={SAMPLE_CARD} />
          </AppShell>
        </AppContextProvider>
      </ThemeProvider>
    );

    // Focused Studio Shell: NO dashboard sidebar or bottom navigation clutter!
    expect(studioHtml).toContain('data-studio-shell="true"');
    expect(studioHtml).toContain("overflow-x-clip");
    expect(studioHtml).not.toContain('aria-label="Navegação principal"');
    expect(studioHtml).not.toContain("Movimentos deste cartão");
    expect(studioHtml).toContain("Estúdio de cartões");
    expect(studioHtml).toContain('data-testid="studio-save-design-button"');
    expect(studioHtml).toContain('data-testid="studio-save-draft-button"');
    expect(studioHtml).toContain('data-testid="studio-undo-button"');
    expect(studioHtml).toContain('data-testid="studio-redo-button"');
    expect(studioHtml).toContain('data-testid="studio-reset-button"');
  });

  it("keeps /app/cartoes CardWalletDeck focused on management with direct Personalizar cartão link and saved studioDesign parity", () => {
    const cardWithSavedStudio: CardRecord = {
      ...SAMPLE_CARD,
      studioDesign: customStudioDesign,
      designStatus: "saved",
    };

    const deckHtml = renderToStaticMarkup(
      <CardWalletDeck
        cards={[cardWithSavedStudio]}
        accounts={[]}
        selectedId={cardWithSavedStudio.id}
        onSelect={() => {}}
        onChangeStatus={() => {}}
      />
    );

    expect(deckHtml).toContain(
      `href="/app/cartoes/personalizar/${cardWithSavedStudio.id}"`
    );
    expect(deckHtml).toContain("Personalizar cartão");
    expect(deckHtml).toContain("WALK LISBOA");
    expect(deckHtml).toContain('data-pattern="walk_lines"');
    expect(deckHtml).toContain("Bloquear");
    expect(deckHtml).toContain("Ver verso");

    // When a draft exists, link highlights resuming the draft
    const cardWithDraft: CardRecord = {
      ...cardWithSavedStudio,
      studioDraft: customStudioDesign,
      designStatus: "draft",
    };
    const draftDeckHtml = renderToStaticMarkup(
      <CardWalletDeck
        cards={[cardWithDraft]}
        accounts={[]}
        selectedId={cardWithDraft.id}
        onSelect={() => {}}
      />
    );
    expect(draftDeckHtml).toContain("Continuar rascunho");
  });
});
