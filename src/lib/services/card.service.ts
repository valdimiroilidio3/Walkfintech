import crypto from "node:crypto";
import { getDb, runInTransaction, type SqlDatabase } from "../db";
import { logAuditEvent } from "./auth.service";
import { postBalancedLedgerEntries } from "./ledger.service";
import {
  CARD_COLOR_PRESETS,
  CARD_PLAN_CATALOG,
  calculateCardCustomizationUpdatePricing,
  calculateCardIssuancePricing,
} from "../card-catalog";
import {
  deriveLegacyIconPosition,
  sanitizeStudioDesign,
} from "../card-studio";
import { RATE_SCALE } from "../money";

class CardServiceError extends Error {
  statusCode: number;
  code: string;
  constructor(message: string, statusCode = 400, code = "CARD_ERROR") {
    super(message);
    this.name = "CardServiceError";
    this.statusCode = statusCode;
    this.code = code;
  }
}
import type {
  AuthorizedCardRevealData,
  CardAccent,
  CardColorPreset,
  CardCustomIcon,
  CardCustomIconPosition,
  CardDesignStatus,
  CardFunction,
  CardKind,
  CardMaterial,
  CardNetwork,
  CardOrderStatus,
  CardPaymentReceipt,
  CardPlanTier,
  CardRecord,
  CardStatus,
  CardStudioDesign,
  CardTier,
  CurrencyCode,
} from "../types";
import { postgresStoreIsActive } from "../db/postgres-store";
import {
  pgCreateUserCardWithReceipt,
  pgGetUserCardForStudio,
  pgListUserCards,
  pgRegenerateDisposableCard,
  pgRevealAuthorizedCardDetails,
  pgSaveCardDesignDraft,
  pgDiscardCardDesignDraft,
  pgUpdateUserCard,
  type PgCreateUserCardInput,
} from "../db/card.repository";

function parseStudioDesignColumn(raw: unknown): CardStudioDesign | null {
  if (!raw || typeof raw !== "string") return null;
  try {
    const parsed = JSON.parse(raw) as CardStudioDesign;
    if (!parsed || typeof parsed !== "object" || parsed.version !== 1) {
      return null;
    }
    return sanitizeStudioDesign(parsed);
  } catch {
    return null;
  }
}

function assertOwnedCard(
  db: SqlDatabase,
  userId: string,
  cardId: string
): Record<string, unknown> {
  const row = db
    .prepare("SELECT * FROM cards WHERE id = ?")
    .get(cardId) as Record<string, unknown> | undefined;

  if (!row) {
    throw new CardServiceError("Cartão não encontrado.", 404, "CARD_NOT_FOUND");
  }

  if (String(row.user_id) !== userId) {
    throw new CardServiceError(
      "Não tens permissão para aceder ou modificar este cartão.",
      403,
      "CARD_FORBIDDEN"
    );
  }

  return row;
}

function mapCardRow(
  row: Record<string, unknown>,
  spentThisMonthMinor: number
): CardRecord {
  const planTier = (String(row.plan_tier || "standard") as CardPlanTier);
  const colorPreset = (String(row.color_preset || "classic_forest") as CardColorPreset);
  const network = (String(row.network || "visa") as CardNetwork);
  const cardFunction = (String(row.card_function || "debit") as CardFunction);
  const studioDesign = parseStudioDesignColumn(row.studio_design_json);
  const studioDraft = parseStudioDesignColumn(row.studio_draft_json);
  const rawDesignStatus = String(row.design_status || "default");
  const designStatus: CardDesignStatus =
    rawDesignStatus === "draft" || rawDesignStatus === "saved"
      ? rawDesignStatus
      : studioDraft
        ? "draft"
        : studioDesign
          ? "saved"
          : "default";

  return {
    id: String(row.id),
    userId: String(row.user_id),
    accountId: String(row.account_id),
    label: String(row.label),
    holderName: String(row.holder_name),
    tier: String(row.tier) as CardTier,
    kind: String(row.kind) as CardKind,
    network,
    cardFunction,
    planTier,
    colorPreset,
    customText: row.custom_text ? String(row.custom_text) : null,
    customIcon: row.custom_icon ? (String(row.custom_icon) as CardCustomIcon) : null,
    customIconPosition: (String(
      row.custom_icon_position || "top-right"
    ) as CardCustomIconPosition),
    customImageData: row.custom_image_data ? String(row.custom_image_data) : null,
    customImageOpacity:
      row.custom_image_opacity !== null && row.custom_image_opacity !== undefined
        ? Number(row.custom_image_opacity)
        : 85,
    studioDesign,
    studioDraft,
    designStatus,
    designUpdatedAt: row.design_updated_at ? String(row.design_updated_at) : null,
    disposableUsesCount: Number(row.disposable_uses_count ?? 0),
    issuanceFeePaidMinor: Number(row.issuance_fee_paid_minor ?? 0),
    issuanceTxId: row.issuance_tx_id ? String(row.issuance_tx_id) : null,
    status: String(row.status) as CardStatus,
    last4: String(row.last4),
    expiryDisplay: String(row.expiry_display),
    material: String(row.material) as CardMaterial,
    accent: String(row.accent) as CardAccent,
    monthlyLimitMinor: Number(row.monthly_limit_minor),
    dailyLimitMinor: Number(row.daily_limit_minor),
    spentThisMonthMinor,
    onlinePaymentsEnabled: Number(row.online_payments_enabled) === 1,
    internationalEnabled: Number(row.international_enabled) === 1,
    contactlessEnabled: Number(row.contactless_enabled) === 1,
    atmEnabled: Number(row.atm_enabled) === 1,
    orderStatus: row.order_status ? (String(row.order_status) as CardOrderStatus) : null,
    shippingCity: row.shipping_city ? String(row.shipping_city) : null,
    createdAt: String(row.created_at),
  };
}

function generateSyntheticLast4(exclude?: string): string {
  for (let attempt = 0; attempt < 20; attempt++) {
    const candidate = String(1000 + crypto.randomInt(0, 9000));
    if (!exclude || candidate !== exclude) {
      return candidate;
    }
  }
  return String(((Number(exclude || "1000") + 137) % 9000) + 1000);
}

function generateSyntheticExpiry(exclude?: string): string {
  const now = new Date();
  for (let attempt = 0; attempt < 10; attempt++) {
    const month = String(1 + crypto.randomInt(0, 12)).padStart(2, "0");
    const yearOffset = 2 + crypto.randomInt(0, 4);
    const year = String((now.getFullYear() + yearOffset) % 100).padStart(2, "0");
    const value = `${month}/${year}`;
    if (!exclude || value !== exclude) {
      return value;
    }
  }
  const fallbackYear = String((now.getFullYear() + 3) % 100).padStart(2, "0");
  return `11/${fallbackYear}`;
}

function generateCardTxReference(): string {
  const token = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `WLK-CRD-${token}`;
}

function convertEurMinorToAccountCurrency(
  db: SqlDatabase,
  eurMinor: number,
  currency: CurrencyCode
): number {
  if (eurMinor <= 0 || currency === "EUR") return eurMinor;
  const row = db
    .prepare(
      `SELECT market_rate_scaled
       FROM exchange_rates
       WHERE base_currency = 'EUR' AND quote_currency = ?`
    )
    .get(currency) as { market_rate_scaled?: number } | undefined;

  if (!row?.market_rate_scaled) {
    return eurMinor;
  }

  return Math.max(
    1,
    Math.round((eurMinor * Number(row.market_rate_scaled)) / Number(RATE_SCALE))
  );
}

function chargeCardFeeInTransaction(
  db: SqlDatabase,
  params: {
    userId: string;
    paymentAccountId: string;
    cardId: string;
    eurTotalMinor: number;
    planBaseFeeMinor: number;
    customizationFeeMinor: number;
    shippingFeeMinor: number;
    title: string;
    description: string;
    items: Array<{ label: string; amountEurMinor: number }>;
  }
): CardPaymentReceipt | null {
  if (params.eurTotalMinor <= 0) return null;

  const payAccount = db
    .prepare(
      `SELECT id, currency, status
       FROM accounts
       WHERE id = ? AND user_id = ?`
    )
    .get(params.paymentAccountId, params.userId) as
    | { id: string; currency: CurrencyCode; status: string }
    | undefined;

  if (!payAccount || payAccount.status !== "active") {
    throw new CardServiceError(
      "Conta de pagamento inválida ou inativa para liquidar o cartão.",
      400,
      "INVALID_PAYMENT_ACCOUNT"
    );
  }

  const chargedMinor = convertEurMinorToAccountCurrency(
    db,
    params.eurTotalMinor,
    payAccount.currency
  );

  const balanceRow = db
    .prepare(
      `SELECT COALESCE(SUM(amount_minor), 0) AS balance
       FROM ledger_entries
       WHERE account_id = ?`
    )
    .get(payAccount.id) as { balance: number } | undefined;

  const availableMinor = Number(balanceRow?.balance ?? 0);
  if (availableMinor < chargedMinor) {
    throw new CardServiceError(
      "Saldo insuficiente na conta selecionada para pagar a emissão ou personalização deste cartão. Adiciona fundos demo ou escolhe outra conta.",
      400,
      "INSUFFICIENT_BALANCE"
    );
  }

  const now = new Date().toISOString();
  const txId = crypto.randomUUID();
  const reference = generateCardTxReference();

  db.prepare(
    `INSERT INTO transactions (
      id, reference, user_id, account_id, currency, direction, type, status,
      amount_minor, fee_minor, category, title, counterparty_name, description,
      card_id, is_simulated, metadata_json, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, 'debit', 'card_payment', 'completed', ?, 0, 'Cartões', ?, 'WALK Cards', ?, ?, 1, ?, ?, ?)`
  ).run(
    txId,
    reference,
    params.userId,
    payAccount.id,
    payAccount.currency,
    chargedMinor,
    params.title,
    params.description,
    params.cardId,
    JSON.stringify({
      eurTotalMinor: params.eurTotalMinor,
      chargedMinor,
      currency: payAccount.currency,
      items: params.items,
    }),
    now,
    now
  );

  postBalancedLedgerEntries(
    db,
    txId,
    [
      {
        accountId: payAccount.id,
        systemAccountCode: null,
        currency: payAccount.currency,
        amountMinor: -chargedMinor,
      },
      {
        accountId: null,
        systemAccountCode: "SYSTEM_CARD_ISSUANCE_REVENUE",
        currency: payAccount.currency,
        amountMinor: chargedMinor,
      },
    ],
    now
  );

  return {
    transactionId: txId,
    reference,
    chargedMinor,
    currency: payAccount.currency,
    eurTotalMinor: params.eurTotalMinor,
    breakdown: {
      planBaseFeeMinor: params.planBaseFeeMinor,
      customizationFeeMinor: params.customizationFeeMinor,
      shippingFeeMinor: params.shippingFeeMinor,
    },
  };
}

function getCardMonthlySpend(db: SqlDatabase, userId: string, cardId: string): number {
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);
  const spend = db
    .prepare(
      `SELECT COALESCE(SUM(amount_minor), 0) AS total
       FROM transactions
       WHERE user_id = ?
         AND card_id = ?
         AND direction = 'debit'
         AND status = 'completed'
         AND created_at >= ?`
    )
    .get(userId, cardId, monthStart.toISOString()) as { total: number } | undefined;
  return Number(spend?.total ?? 0);
}

export function listUserCards(userId: string): CardRecord[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT *
       FROM cards
       WHERE user_id = ?
       ORDER BY created_at ASC`
    )
    .all(userId);

  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);

  return rows.map((row) => {
    const spend = db
      .prepare(
        `SELECT COALESCE(SUM(amount_minor), 0) AS total
         FROM transactions
         WHERE user_id = ?
           AND card_id = ?
           AND direction = 'debit'
           AND status = 'completed'
           AND created_at >= ?`
      )
      .get(userId, String(row.id), monthStart.toISOString()) as
      | { total: number }
      | undefined;

    return mapCardRow(row, Number(spend?.total ?? 0));
  });
}

export interface CreateUserCardInput {
  userId: string;
  accountId: string;
  paymentAccountId?: string;
  label: string;
  holderName?: string;
  tier: CardTier;
  kind: CardKind;
  network?: CardNetwork;
  cardFunction?: CardFunction;
  planTier?: CardPlanTier;
  colorPreset?: CardColorPreset;
  customText?: string | null;
  customIcon?: CardCustomIcon | null;
  customIconPosition?: CardCustomIconPosition;
  customImageData?: string | null;
  customImageOpacity?: number;
  material?: CardMaterial;
  accent?: CardAccent;
  monthlyLimitMinor: number;
  dailyLimitMinor: number;
  shippingCity?: string;
}

export function createUserCardWithReceipt(
  input: CreateUserCardInput
): { card: CardRecord; receipt: CardPaymentReceipt | null } {
  const userId = input.userId;
  const planTier: CardPlanTier = input.planTier ?? "standard";
  const planSpec = CARD_PLAN_CATALOG[planTier];
  const colorPreset: CardColorPreset =
    input.colorPreset ?? planSpec.defaultColorPreset;
  const presetSpec = CARD_COLOR_PRESETS[colorPreset];

  if (!presetSpec.allowedPlans.includes(planTier)) {
    throw new CardServiceError(
      `A cor "${presetSpec.name}" está disponível nos planos ${presetSpec.familyLabel}. Seleciona o plano adequado ou uma cor do Cartão Clássico.`,
      400,
      "COLOR_NOT_IN_PLAN"
    );
  }

  const network: CardNetwork = input.network ?? "visa";
  const cardFunction: CardFunction = input.cardFunction ?? "debit";
  const material: CardMaterial =
    input.material ??
    (input.kind === "disposable" ? "polymer" : planSpec.defaultMaterial);
  const accent: CardAccent = input.accent ?? presetSpec.defaultAccent;
  const normalizedCustomText = input.customText?.trim() ? input.customText.trim() : null;
  const normalizedCustomIcon = input.customIcon ?? null;
  const normalizedCustomImage = input.customImageData?.trim()
    ? input.customImageData.trim()
    : null;
  const customIconPosition: CardCustomIconPosition =
    input.customIconPosition ?? "top-right";
  const customImageOpacity = input.customImageOpacity ?? 85;

  const pricing = calculateCardIssuancePricing({
    planTier,
    kind: input.kind,
    customText: normalizedCustomText,
    customIcon: normalizedCustomIcon,
    customImageData: normalizedCustomImage,
  });

  return runInTransaction((db) => {
    const activeCount = db
      .prepare(
        `SELECT COUNT(*) AS count
         FROM cards
         WHERE user_id = ? AND status != 'cancelled'`
      )
      .get(userId) as { count: number } | undefined;

    if (Number(activeCount?.count ?? 0) >= 10) {
      throw new CardServiceError(
        "Atingiste o limite máximo de 10 cartões ativos em ambiente de demonstração.",
        400,
        "MAX_CARDS_REACHED"
      );
    }

    const account = db
      .prepare(
        `SELECT id, currency, status
         FROM accounts
         WHERE id = ? AND user_id = ?`
      )
      .get(input.accountId, userId) as
      | { id: string; currency: CurrencyCode; status: string }
      | undefined;

    if (!account || account.status !== "active") {
      throw new CardServiceError("Conta associada inválida.", 400, "INVALID_ACCOUNT");
    }

    const userRow = db
      .prepare("SELECT full_name FROM users WHERE id = ?")
      .get(userId) as { full_name: string } | undefined;

    if (!userRow) {
      throw new CardServiceError("Utilizador não encontrado.", 404, "USER_NOT_FOUND");
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const last4 = generateSyntheticLast4();
    const expiry = generateSyntheticExpiry();
    const orderStatus: CardOrderStatus | null =
      input.kind === "physical" ? "requested_demo" : null;
    const holderName = (input.holderName?.trim() || userRow.full_name).toUpperCase();

    const receipt = chargeCardFeeInTransaction(db, {
      userId,
      paymentAccountId: input.paymentAccountId ?? input.accountId,
      cardId: id,
      eurTotalMinor: pricing.totalFeeEurMinor,
      planBaseFeeMinor: pricing.planBaseFeeMinor,
      customizationFeeMinor: pricing.customizationFeeMinor,
      shippingFeeMinor: pricing.shippingFeeMinor,
      title: `Emissão Cartão ${planSpec.name} · ${input.label}`,
      description: `${network.toUpperCase()} ${cardFunction === "credit" ? "Crédito" : "Débito"} · ${input.kind === "physical" ? "Físico" : input.kind === "disposable" ? "Virtual Descartável" : "Virtual"}`,
      items: pricing.items,
    });

    db.prepare(
      `INSERT INTO cards (
        id, user_id, account_id, label, holder_name, tier, kind,
        network, card_function, plan_tier, color_preset,
        custom_text, custom_icon, custom_icon_position,
        custom_image_data, custom_image_opacity,
        disposable_uses_count, issuance_fee_paid_minor, issuance_tx_id,
        status, last4, expiry_display, material, accent,
        monthly_limit_minor, daily_limit_minor,
        online_payments_enabled, international_enabled, contactless_enabled, atm_enabled,
        order_status, shipping_city, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, 'active', ?, ?, ?, ?, ?, ?, 1, 1, ?, ?, ?, ?, ?)`
    ).run(
      id,
      userId,
      input.accountId,
      input.label,
      holderName,
      input.tier,
      input.kind,
      network,
      cardFunction,
      planTier,
      colorPreset,
      normalizedCustomText,
      normalizedCustomIcon,
      customIconPosition,
      normalizedCustomImage,
      customImageOpacity,
      receipt?.chargedMinor ?? 0,
      receipt?.transactionId ?? null,
      last4,
      expiry,
      material,
      accent,
      input.monthlyLimitMinor,
      input.dailyLimitMinor,
      input.kind === "disposable" ? 0 : 1,
      input.kind === "physical" ? 1 : 0,
      orderStatus,
      input.kind === "physical" ? input.shippingCity || "Lisboa" : null,
      now
    );

    const created = db
      .prepare("SELECT * FROM cards WHERE id = ?")
      .get(id) as Record<string, unknown>;

    logAuditEvent({
      userId,
      action: "card_created",
      entityType: "card",
      entityId: id,
      status: "success",
      details: `Cartão ${planTier} ${network.toUpperCase()} ${cardFunction} (${input.kind}) •••• ${last4}`,
    });

    return {
      card: mapCardRow(created, 0),
      receipt,
    };
  });
}

export function createUserCard(input: CreateUserCardInput): CardRecord {
  return createUserCardWithReceipt(input).card;
}

export interface UpdateUserCardInput {
  status?: CardStatus;
  label?: string;
  holderName?: string;
  tier?: CardTier;
  network?: CardNetwork;
  cardFunction?: CardFunction;
  planTier?: CardPlanTier;
  colorPreset?: CardColorPreset;
  customText?: string | null;
  customIcon?: CardCustomIcon | null;
  customIconPosition?: CardCustomIconPosition;
  customImageData?: string | null;
  customImageOpacity?: number;
  studioDesign?: CardStudioDesign | null;
  paymentAccountId?: string;
  material?: CardMaterial;
  accent?: CardAccent;
  monthlyLimitMinor?: number;
  dailyLimitMinor?: number;
  onlinePaymentsEnabled?: boolean;
  internationalEnabled?: boolean;
  contactlessEnabled?: boolean;
  atmEnabled?: boolean;
  advanceOrderDemo?: boolean;
}

export function getUserCardForStudio(
  userId: string,
  cardId: string
): CardRecord {
  const db = getDb();
  const row = assertOwnedCard(db, userId, cardId);
  const spent = getCardMonthlySpend(db, userId, cardId);
  return mapCardRow(row, spent);
}

export function saveCardDesignDraft(
  userId: string,
  cardId: string,
  rawDraft: CardStudioDesign
): { card: CardRecord; savedAt: string } {
  return runInTransaction((db) => {
    const existing = assertOwnedCard(db, userId, cardId);

    if (String(existing.status) === "cancelled") {
      throw new CardServiceError(
        "Um cartão cancelado não pode guardar rascunhos de personalização.",
        400,
        "CARD_CANCELLED"
      );
    }

    const sanitized = sanitizeStudioDesign(rawDraft);
    const presetSpec = CARD_COLOR_PRESETS[sanitized.colorPreset];
    if (!presetSpec || !presetSpec.allowedPlans.includes(sanitized.planTier)) {
      throw new CardServiceError(
        `A cor "${presetSpec?.name ?? sanitized.colorPreset}" requer o plano ${presetSpec?.familyLabel ?? "compatível"}.`,
        400,
        "COLOR_NOT_IN_PLAN"
      );
    }

    const nowIso = new Date().toISOString();
    db.prepare(
      `UPDATE cards
       SET studio_draft_json = ?,
           design_status = 'draft',
           design_updated_at = ?
       WHERE id = ? AND user_id = ?`
    ).run(JSON.stringify(sanitized), nowIso, cardId, userId);

    const updated = db
      .prepare("SELECT * FROM cards WHERE id = ?")
      .get(cardId) as Record<string, unknown>;
    const spent = getCardMonthlySpend(db, userId, cardId);

    logAuditEvent({
      userId,
      action: "card_design_draft_saved",
      entityType: "card",
      entityId: cardId,
      status: "success",
      details: `Rascunho guardado: plano=${sanitized.planTier}, cor=${sanitized.colorPreset}, padrão=${sanitized.pattern}`,
    });

    return {
      card: mapCardRow(updated, spent),
      savedAt: nowIso,
    };
  });
}

export function discardCardDesignDraft(
  userId: string,
  cardId: string
): { card: CardRecord } {
  return runInTransaction((db) => {
    const existing = assertOwnedCard(db, userId, cardId);
    const hasAppliedStudio = Boolean(existing.studio_design_json);
    const nextDesignStatus: CardDesignStatus = hasAppliedStudio
      ? "saved"
      : "default";
    const nowIso = new Date().toISOString();

    db.prepare(
      `UPDATE cards
       SET studio_draft_json = NULL,
           design_status = ?,
           design_updated_at = ?
       WHERE id = ? AND user_id = ?`
    ).run(nextDesignStatus, nowIso, cardId, userId);

    const updated = db
      .prepare("SELECT * FROM cards WHERE id = ?")
      .get(cardId) as Record<string, unknown>;
    const spent = getCardMonthlySpend(db, userId, cardId);

    logAuditEvent({
      userId,
      action: "card_design_draft_discarded",
      entityType: "card",
      entityId: cardId,
      status: "success",
      details: `Rascunho descartado (estado restaurado: ${nextDesignStatus})`,
    });

    return {
      card: mapCardRow(updated, spent),
    };
  });
}

export function updateUserCardWithReceipt(
  userId: string,
  cardId: string,
  updates: UpdateUserCardInput
): { card: CardRecord; receipt: CardPaymentReceipt | null } {
  return runInTransaction((db) => {
    const existing = assertOwnedCard(db, userId, cardId);

    if (String(existing.status) === "cancelled" && updates.status !== "cancelled") {
      throw new CardServiceError(
        "Um cartão cancelado não pode ser reativado nem alterado.",
        400,
        "CARD_CANCELLED"
      );
    }

    const sanitizedStudio = updates.studioDesign
      ? sanitizeStudioDesign(updates.studioDesign)
      : undefined;

    const currentPlanTier = (String(existing.plan_tier || "standard") as CardPlanTier);
    const nextPlanTier =
      sanitizedStudio?.planTier ?? updates.planTier ?? currentPlanTier;
    const currentColorPreset = (String(
      existing.color_preset || "classic_forest"
    ) as CardColorPreset);
    const nextColorPreset =
      sanitizedStudio?.colorPreset ?? updates.colorPreset ?? currentColorPreset;
    const presetSpec = CARD_COLOR_PRESETS[nextColorPreset];

    if (
      sanitizedStudio !== undefined ||
      updates.colorPreset !== undefined ||
      updates.planTier !== undefined
    ) {
      if (!presetSpec.allowedPlans.includes(nextPlanTier)) {
        throw new CardServiceError(
          `A cor "${presetSpec.name}" requer o plano ${presetSpec.familyLabel}. Atualiza o plano do cartão ou escolhe uma cor do Cartão Clássico.`,
          400,
          "COLOR_NOT_IN_PLAN"
        );
      }
    }

    const prevText = existing.custom_text ? String(existing.custom_text) : null;
    const nextText =
      sanitizedStudio !== undefined
        ? sanitizedStudio.textLayer?.content ?? null
        : updates.customText !== undefined
          ? updates.customText?.trim() || null
          : prevText;

    const prevIcon = existing.custom_icon
      ? (String(existing.custom_icon) as CardCustomIcon)
      : null;
    const nextIcon =
      sanitizedStudio !== undefined
        ? sanitizedStudio.iconLayer?.icon ?? null
        : updates.customIcon !== undefined
          ? updates.customIcon
          : prevIcon;

    const prevImage = existing.custom_image_data
      ? String(existing.custom_image_data)
      : null;
    const nextImage =
      sanitizedStudio !== undefined
        ? sanitizedStudio.imageLayer?.imageData ?? null
        : updates.customImageData !== undefined
          ? updates.customImageData?.trim() || null
          : prevImage;

    const pricing = calculateCardCustomizationUpdatePricing({
      currentPlanTier,
      nextPlanTier,
      hadText: Boolean(prevText),
      hasText: Boolean(nextText),
      hadIcon: Boolean(prevIcon),
      hasIcon: Boolean(nextIcon),
      hadImage: Boolean(prevImage),
      hasImage: Boolean(nextImage),
    });

    const receipt = chargeCardFeeInTransaction(db, {
      userId,
      paymentAccountId: updates.paymentAccountId ?? String(existing.account_id),
      cardId,
      eurTotalMinor: pricing.totalFeeEurMinor,
      planBaseFeeMinor: pricing.planBaseFeeMinor,
      customizationFeeMinor: pricing.customizationFeeMinor,
      shippingFeeMinor: pricing.shippingFeeMinor,
      title: `Personalização / Upgrade · ${updates.label ?? String(existing.label)}`,
      description: `Plano ${CARD_PLAN_CATALOG[nextPlanTier].name} · Personalização de cartão WALK`,
      items: pricing.items,
    });

    const nextStatus = updates.status ?? String(existing.status);
    const nextLabel = updates.label ?? String(existing.label);
    const nextHolderName = updates.holderName
      ? updates.holderName.trim().toUpperCase()
      : String(existing.holder_name);
    const nextTier =
      sanitizedStudio !== undefined
        ? presetSpec.defaultVariant
        : updates.tier ?? String(existing.tier);
    const nextNetwork =
      sanitizedStudio?.network ??
      updates.network ??
      String(existing.network || "visa");
    const nextCardFunction =
      sanitizedStudio?.cardFunction ??
      updates.cardFunction ??
      String(existing.card_function || "debit");
    const nextMaterial =
      sanitizedStudio?.material ?? updates.material ?? String(existing.material);
    const nextAccent =
      sanitizedStudio !== undefined
        ? presetSpec.defaultAccent
        : updates.accent ?? String(existing.accent);
    const nextIconPosition =
      sanitizedStudio !== undefined
        ? sanitizedStudio.iconLayer
          ? deriveLegacyIconPosition(
              sanitizedStudio.iconLayer.x,
              sanitizedStudio.iconLayer.y
            )
          : "top-right"
        : updates.customIconPosition ??
          String(existing.custom_icon_position || "top-right");
    const nextImageOpacity =
      sanitizedStudio !== undefined
        ? sanitizedStudio.imageLayer?.opacity ?? 85
        : updates.customImageOpacity ??
          Number(existing.custom_image_opacity ?? 85);

    const nowIso = new Date().toISOString();
    const nextStudioDesignJson =
      sanitizedStudio !== undefined
        ? JSON.stringify(sanitizedStudio)
        : existing.studio_design_json
          ? String(existing.studio_design_json)
          : null;
    const nextStudioDraftJson =
      sanitizedStudio !== undefined
        ? null
        : existing.studio_draft_json
          ? String(existing.studio_draft_json)
          : null;
    const nextDesignStatus =
      sanitizedStudio !== undefined
        ? "saved"
        : String(existing.design_status || "default");
    const nextDesignUpdatedAt =
      sanitizedStudio !== undefined
        ? nowIso
        : existing.design_updated_at
          ? String(existing.design_updated_at)
          : null;
    const nextMonthly =
      updates.monthlyLimitMinor ?? Number(existing.monthly_limit_minor);
    const nextDaily = updates.dailyLimitMinor ?? Number(existing.daily_limit_minor);
    const nextOnline =
      updates.onlinePaymentsEnabled !== undefined
        ? updates.onlinePaymentsEnabled
          ? 1
          : 0
        : Number(existing.online_payments_enabled);
    const nextIntl =
      updates.internationalEnabled !== undefined
        ? updates.internationalEnabled
          ? 1
          : 0
        : Number(existing.international_enabled);
    const nextContactless =
      updates.contactlessEnabled !== undefined
        ? updates.contactlessEnabled
          ? 1
          : 0
        : Number(existing.contactless_enabled);
    const nextAtm =
      updates.atmEnabled !== undefined
        ? updates.atmEnabled
          ? 1
          : 0
        : Number(existing.atm_enabled);

    const ORDER_FLOW: CardOrderStatus[] = [
      "requested_demo",
      "in_production_demo",
      "shipped_demo",
      "delivered_demo",
    ];
    let nextOrderStatus: string | null = existing.order_status
      ? String(existing.order_status)
      : null;
    if (updates.advanceOrderDemo && nextOrderStatus) {
      const idx = ORDER_FLOW.indexOf(nextOrderStatus as CardOrderStatus);
      if (idx >= 0 && idx < ORDER_FLOW.length - 1) {
        nextOrderStatus = ORDER_FLOW[idx + 1];
      }
    }

    const nextIssuancePaid =
      Number(existing.issuance_fee_paid_minor ?? 0) + (receipt?.chargedMinor ?? 0);
    const nextIssuanceTxId =
      receipt?.transactionId ??
      (existing.issuance_tx_id ? String(existing.issuance_tx_id) : null);

    db.prepare(
      `UPDATE cards
       SET status = ?,
           label = ?,
           holder_name = ?,
           tier = ?,
           network = ?,
           card_function = ?,
           plan_tier = ?,
           color_preset = ?,
           custom_text = ?,
           custom_icon = ?,
           custom_icon_position = ?,
           custom_image_data = ?,
           custom_image_opacity = ?,
           studio_design_json = ?,
           studio_draft_json = ?,
           design_status = ?,
           design_updated_at = ?,
           issuance_fee_paid_minor = ?,
           issuance_tx_id = ?,
           material = ?,
           accent = ?,
           monthly_limit_minor = ?,
           daily_limit_minor = ?,
           online_payments_enabled = ?,
           international_enabled = ?,
           contactless_enabled = ?,
           atm_enabled = ?,
           order_status = ?
       WHERE id = ? AND user_id = ?`
    ).run(
      nextStatus,
      nextLabel,
      nextHolderName,
      nextTier,
      nextNetwork,
      nextCardFunction,
      nextPlanTier,
      nextColorPreset,
      nextText,
      nextIcon,
      nextIconPosition,
      nextImage,
      nextImageOpacity,
      nextStudioDesignJson,
      nextStudioDraftJson,
      nextDesignStatus,
      nextDesignUpdatedAt,
      nextIssuancePaid,
      nextIssuanceTxId,
      nextMaterial,
      nextAccent,
      nextMonthly,
      nextDaily,
      nextOnline,
      nextIntl,
      nextContactless,
      nextAtm,
      nextOrderStatus,
      cardId,
      userId
    );

    const updated = db
      .prepare("SELECT * FROM cards WHERE id = ?")
      .get(cardId) as Record<string, unknown>;

    const spent = getCardMonthlySpend(db, userId, cardId);

    logAuditEvent({
      userId,
      action: "card_updated",
      entityType: "card",
      entityId: cardId,
      status: "success",
      details: `Cartão atualizado: plano=${nextPlanTier}, cor=${nextColorPreset}, rede=${nextNetwork}, estado=${nextStatus}`,
    });

    return {
      card: mapCardRow(updated, spent),
      receipt,
    };
  });
}

export function updateUserCard(
  userId: string,
  cardId: string,
  updates: UpdateUserCardInput
): CardRecord {
  return updateUserCardWithReceipt(userId, cardId, updates).card;
}

export function regenerateDisposableCard(
  userId: string,
  cardId: string,
  reason: "manual" | "simulated_purchase" = "manual"
): { card: CardRecord; previousLast4: string } {
  return runInTransaction((db) => {
    const existing = db
      .prepare("SELECT * FROM cards WHERE id = ? AND user_id = ?")
      .get(cardId, userId) as Record<string, unknown> | undefined;

    if (!existing) {
      throw new CardServiceError("Cartão não encontrado.", 404, "CARD_NOT_FOUND");
    }

    if (String(existing.kind) !== "disposable") {
      throw new CardServiceError(
        "A regeneração automática de dados só está disponível para cartões virtuais descartáveis.",
        400,
        "NOT_DISPOSABLE_CARD"
      );
    }

    if (String(existing.status) !== "active") {
      throw new CardServiceError(
        "Descongela ou ativa o cartão descartável antes de regenerar os dados.",
        400,
        "CARD_NOT_ACTIVE"
      );
    }

    const previousLast4 = String(existing.last4);
    const previousExpiry = String(existing.expiry_display);
    const nextLast4 = generateSyntheticLast4(previousLast4);
    const nextExpiry = generateSyntheticExpiry(previousExpiry);
    const nextCount = Number(existing.disposable_uses_count ?? 0) + 1;

    db.prepare(
      `UPDATE cards
       SET last4 = ?,
           expiry_display = ?,
           disposable_uses_count = ?
       WHERE id = ? AND user_id = ?`
    ).run(nextLast4, nextExpiry, nextCount, cardId, userId);

    const updated = db
      .prepare("SELECT * FROM cards WHERE id = ?")
      .get(cardId) as Record<string, unknown>;

    const spent = getCardMonthlySpend(db, userId, cardId);

    logAuditEvent({
      userId,
      action: "card_disposable_regenerated",
      entityType: "card",
      entityId: cardId,
      status: "success",
      details: `Regeneração (${reason}): •••• ${previousLast4} -> •••• ${nextLast4} (#${nextCount})`,
    });

    return {
      card: mapCardRow(updated, spent),
      previousLast4,
    };
  });
}

const AUTHORIZED_REVEAL_TTL_SECONDS = 60;

/**
 * Returns strictly authorized, time-bounded card disclosure details for the
 * authenticated owner. Never fabricates fake 16-digit PANs or plaintext CVVs:
 * exposes only genuinely persisted attributes (masked PAN / last4, expiry,
 * holder, network, mode) and honestly marks PCI-protected fields unavailable
 * in Demo Mode.
 */
export function revealAuthorizedCardDetails(
  userId: string,
  cardId: string
): AuthorizedCardRevealData {
  const db = getDb();
  const row = assertOwnedCard(db, userId, cardId);
  const status = String(row.status) as CardStatus;

  if (status === "cancelled") {
    throw new CardServiceError(
      "Não é possível visualizar os dados numéricos de um cartão cancelado.",
      400,
      "CARD_CANCELLED"
    );
  }

  const now = new Date();
  const revealedAt = now.toISOString();
  const expiresAt = new Date(
    now.getTime() + AUTHORIZED_REVEAL_TTL_SECONDS * 1000
  ).toISOString();
  const last4 = String(row.last4);

  logAuditEvent({
    userId,
    action: "card_details_revealed",
    entityType: "card",
    entityId: cardId,
    status: "success",
    details: `Visualização autorizada dos dados do cartão (•••• ${last4}, TTL ${AUTHORIZED_REVEAL_TTL_SECONDS}s)`,
  });

  return {
    cardId,
    holderName: String(row.holder_name),
    maskedPan: `•••• •••• •••• ${last4}`,
    last4,
    expiryDisplay: String(row.expiry_display),
    fullPanAvailable: false,
    fullPanNotice:
      "Número completo (PAN) protegido: não é gerado nem armazenado em modo Demo; requer emissor PCI-DSS.",
    cvvAvailable: false,
    cvvNotice:
      "Código CVV protegido: nunca é armazenado nem simulado em texto simples neste ambiente.",
    network: row.network ? (String(row.network) as CardNetwork) : null,
    cardFunction: (String(row.card_function || "debit") as CardFunction),
    kind: String(row.kind) as CardKind,
    status,
    isDemoMode: true,
    ttlSeconds: AUTHORIZED_REVEAL_TTL_SECONDS,
    revealedAt,
    expiresAt,
  };
}

export async function listUserCardsForStore(userId: string): Promise<CardRecord[]> {
  if (postgresStoreIsActive()) return pgListUserCards(userId);
  return listUserCards(userId);
}

export async function createUserCardWithReceiptForStore(
  input: CreateUserCardInput
): Promise<{ card: CardRecord; receipt: CardPaymentReceipt | null }> {
  if (postgresStoreIsActive()) {
    return pgCreateUserCardWithReceipt(input as PgCreateUserCardInput);
  }
  return createUserCardWithReceipt(input);
}

export async function getUserCardForStore(
  userId: string,
  cardId: string
): Promise<CardRecord> {
  if (postgresStoreIsActive()) return pgGetUserCardForStudio(userId, cardId);
  return getUserCardForStudio(userId, cardId);
}

export async function updateUserCardWithReceiptForStore(
  userId: string,
  cardId: string,
  updates: UpdateUserCardInput
) {
  if (postgresStoreIsActive()) {
    return pgUpdateUserCard(userId, cardId, updates as unknown as Record<string, unknown>);
  }
  return updateUserCardWithReceipt(userId, cardId, updates);
}

export async function regenerateDisposableCardForStore(
  userId: string,
  cardId: string,
  reason: "manual" | "simulated_purchase" = "manual"
) {
  if (postgresStoreIsActive()) {
    return pgRegenerateDisposableCard(userId, cardId, reason);
  }
  return regenerateDisposableCard(userId, cardId, reason);
}

export async function revealAuthorizedCardDetailsForStore(
  userId: string,
  cardId: string
) {
  if (postgresStoreIsActive()) {
    return pgRevealAuthorizedCardDetails(userId, cardId);
  }
  return revealAuthorizedCardDetails(userId, cardId);
}

export async function saveCardDesignDraftForStore(
  userId: string,
  cardId: string,
  rawDraft: CardStudioDesign
) {
  if (postgresStoreIsActive()) {
    return pgSaveCardDesignDraft(userId, cardId, rawDraft);
  }
  return saveCardDesignDraft(userId, cardId, rawDraft);
}

export async function discardCardDesignDraftForStore(
  userId: string,
  cardId: string
) {
  if (postgresStoreIsActive()) {
    return pgDiscardCardDesignDraft(userId, cardId);
  }
  return discardCardDesignDraft(userId, cardId);
}

