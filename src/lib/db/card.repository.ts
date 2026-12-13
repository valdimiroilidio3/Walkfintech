import crypto from "node:crypto";
import type {
  AuthorizedCardRevealData,
  CardAccent,
  CardColorPreset,
  CardCustomIcon,
  CardCustomIconPosition,
  CardFunction,
  CardKind,
  CardMaterial,
  CardNetwork,
  CardPaymentReceipt,
  CardPlanTier,
  CardRecord,
  CardStatus,
  CardStudioDesign,
  CardTier,
  CurrencyCode,
} from "../types";
import {
  CARD_COLOR_PRESETS,
  CARD_PLAN_CATALOG,
  calculateCardCustomizationUpdatePricing,
  calculateCardIssuancePricing,
} from "../card-catalog";
import { generateId } from "../security/crypto";
import { generateReference } from "../utils";
import { pgLogAuditEvent } from "./identity.repository";
import { queryPostgres, withPostgresTransaction } from "./postgres";

type Row = Record<string, unknown>;

export class PgCardServiceError extends Error {
  constructor(
    message: string,
    public readonly statusCode = 400,
    public readonly code = "CARD_ERROR"
  ) {
    super(message);
  }
}

function iso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  return value === null || value === undefined ? "" : String(value);
}

function parseStudio(value: unknown): CardStudioDesign | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(String(value)) as CardStudioDesign;
    return parsed?.version === 1 ? parsed : null;
  } catch {
    return null;
  }
}

function mapCardRow(row: Row, spentThisMonthMinor = 0): CardRecord {
  const studioDesign = parseStudio(row.studio_design_json);
  const studioDraft = parseStudio(row.studio_draft_json);
  return {
    id: String(row.id),
    userId: String(row.user_id),
    accountId: String(row.account_id),
    label: String(row.label),
    holderName: String(row.holder_name),
    tier: String(row.tier) as CardTier,
    kind: String(row.kind) as CardKind,
    network: String(row.network || "visa") as CardNetwork,
    cardFunction: String(row.card_function || "debit") as CardFunction,
    planTier: String(row.plan_tier || "standard") as CardPlanTier,
    colorPreset: String(row.color_preset || "classic_forest") as CardColorPreset,
    customText: row.custom_text ? String(row.custom_text) : null,
    customIcon: row.custom_icon ? String(row.custom_icon) as CardCustomIcon : null,
    customIconPosition: String(row.custom_icon_position || "top-right") as CardCustomIconPosition,
    customImageData: row.custom_image_data ? String(row.custom_image_data) : null,
    customImageOpacity: Number(row.custom_image_opacity ?? 85),
    studioDesign,
    studioDraft,
    designStatus: (String(row.design_status || "default") as "default" | "draft" | "saved"),
    designUpdatedAt: row.design_updated_at ? iso(row.design_updated_at) : null,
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
    onlinePaymentsEnabled: Boolean(row.online_payments_enabled),
    internationalEnabled: Boolean(row.international_enabled),
    contactlessEnabled: Boolean(row.contactless_enabled),
    atmEnabled: Boolean(row.atm_enabled),
    orderStatus: row.order_status ? String(row.order_status) as CardRecord["orderStatus"] : null,
    shippingCity: row.shipping_city ? String(row.shipping_city) : null,
    createdAt: iso(row.created_at),
  };
}

async function getCardMonthlySpend(userId: string, cardId: string): Promise<number> {
  const start = new Date();
  start.setUTCDate(1);
  start.setUTCHours(0, 0, 0, 0);
  const result = await queryPostgres<{ total: string }>(
    `SELECT COALESCE(SUM(amount_minor),0)::text AS total
     FROM transactions
     WHERE user_id=$1 AND card_id=$2 AND direction='debit'
       AND status='completed' AND created_at >= $3`,
    [userId, cardId, start.toISOString()]
  );
  return Number(result.rows[0]?.total ?? 0);
}

export async function pgListUserCards(userId: string): Promise<CardRecord[]> {
  const result = await queryPostgres<Row>(
    "SELECT * FROM cards WHERE user_id=$1 ORDER BY created_at ASC",
    [userId]
  );
  const cards: CardRecord[] = [];
  for (const row of result.rows) {
    cards.push(mapCardRow(row, await getCardMonthlySpend(userId, String(row.id))));
  }
  return cards;
}

export interface PgCreateUserCardInput {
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

function generateLast4(exclude?: string): string {
  for (let i = 0; i < 20; i++) {
    const candidate = String(1000 + crypto.randomInt(0, 9000));
    if (candidate !== exclude) return candidate;
  }
  return "4821";
}

function generateExpiry(): string {
  const now = new Date();
  const month = String(1 + crypto.randomInt(0, 12)).padStart(2, "0");
  const year = String((now.getFullYear() + 3) % 100).padStart(2, "0");
  return `${month}/${year}`;
}

export async function pgCreateUserCardWithReceipt(
  input: PgCreateUserCardInput
): Promise<{ card: CardRecord; receipt: CardPaymentReceipt | null }> {
  const planTier = input.planTier ?? "standard";
  const plan = CARD_PLAN_CATALOG[planTier];
  const colorPreset = input.colorPreset ?? plan.defaultColorPreset;
  const preset = CARD_COLOR_PRESETS[colorPreset];
  if (!preset.allowedPlans.includes(planTier)) {
    throw new PgCardServiceError(
      `A cor "${preset.name}" não está disponível neste plano.`,
      400,
      "COLOR_NOT_IN_PLAN"
    );
  }

  const pricing = calculateCardIssuancePricing({
    planTier,
    kind: input.kind,
    customText: input.customText?.trim() || null,
    customIcon: input.customIcon ?? null,
    customImageData: input.customImageData?.trim() || null,
  });

  return withPostgresTransaction(async (client) => {
    const active = await client.query<{ count: string }>(
      "SELECT COUNT(*)::text AS count FROM cards WHERE user_id=$1 AND status!='cancelled'",
      [input.userId]
    );
    if (Number(active.rows[0]?.count ?? 0) >= 10) {
      throw new PgCardServiceError("Atingiste o limite máximo de 10 cartões ativos.", 400, "MAX_CARDS_REACHED");
    }

    const account = await client.query<Row>(
      "SELECT id,currency,status FROM accounts WHERE id=$1 AND user_id=$2",
      [input.accountId, input.userId]
    );
    if (!account.rows[0] || String(account.rows[0].status) !== "active") {
      throw new PgCardServiceError("Conta associada inválida.", 400, "INVALID_ACCOUNT");
    }

    const user = await client.query<Row>(
      "SELECT full_name FROM users WHERE id=$1",
      [input.userId]
    );
    if (!user.rows[0]) {
      throw new PgCardServiceError("Utilizador não encontrado.", 404, "USER_NOT_FOUND");
    }

    const network = input.network ?? "visa";
    const cardFunction = input.cardFunction ?? "debit";
    const material = input.material ??
      (input.kind === "disposable" ? "polymer" : plan.defaultMaterial);
    const accent = input.accent ?? preset.defaultAccent;
    const holderName = (input.holderName?.trim() || String(user.rows[0].full_name)).toUpperCase();
    const cardId = generateId("card");
    const now = new Date().toISOString();
    const last4 = generateLast4();
    const expiry = generateExpiry();

    let receipt: CardPaymentReceipt | null = null;
    if (pricing.totalFeeEurMinor > 0) {
      const paymentAccount = await client.query<Row>(
        "SELECT id,currency,status FROM accounts WHERE id=$1 AND user_id=$2",
        [input.paymentAccountId ?? input.accountId, input.userId]
      );
      if (!paymentAccount.rows[0] || String(paymentAccount.rows[0].status) !== "active") {
        throw new PgCardServiceError("Conta de pagamento inválida.", 400, "INVALID_PAYMENT_ACCOUNT");
      }
      const currency = String(paymentAccount.rows[0].currency) as CurrencyCode;
      let chargedMinor = pricing.totalFeeEurMinor;
      if (currency !== "EUR") {
        const rate = await client.query<{ market_rate_scaled: string }>(
          "SELECT market_rate_scaled FROM exchange_rates WHERE base_currency='EUR' AND quote_currency=$1",
          [currency]
        );
        if (rate.rows[0]) {
          chargedMinor = Math.max(1, Math.round(
            (chargedMinor * Number(rate.rows[0].market_rate_scaled)) / 1_000_000
          ));
        }
      }

      const balance = await client.query<{ balance: string }>(
        `SELECT COALESCE(SUM(CASE entry_type WHEN 'credit' THEN amount_minor ELSE -amount_minor END),0)::text AS balance
         FROM ledger_entries WHERE account_id=$1`,
        [String(paymentAccount.rows[0].id)]
      );
      if (Number(balance.rows[0]?.balance ?? 0) < chargedMinor) {
        throw new PgCardServiceError(
          "Saldo insuficiente na conta selecionada para pagar a emissão.",
          400,
          "INSUFFICIENT_BALANCE"
        );
      }

      const txId = generateId("tx");
      const reference = generateReference("WLK-CRD");
      await client.query(
        `INSERT INTO transactions (
           id,reference,user_id,account_id,currency,direction,type,status,
           amount_minor,fee_minor,category,title,counterparty_name,description,
           card_id,is_simulated,metadata_json,created_at,updated_at
         ) VALUES (
           $1,$2,$3,$4,$5,'debit','card_payment','completed',
           $6,0,'Cartões',$7,'WALK Cards',$8,$9,true,$10,$11,$11
         )`,
        [
          txId,
          reference,
          input.userId,
          String(paymentAccount.rows[0].id),
          currency,
          chargedMinor,
          `Emissão Cartão ${plan.name} · ${input.label}`,
          `${network.toUpperCase()} ${cardFunction === "credit" ? "Crédito" : "Débito"}`,
          cardId,
          JSON.stringify({
            eurTotalMinor: pricing.totalFeeEurMinor,
            chargedMinor,
            currency,
            items: pricing.items,
          }),
          now,
        ]
      );
      await client.query(
        `INSERT INTO ledger_entries (
           id,transaction_id,account_id,user_id,system_account_code,
           entry_type,amount_minor,currency,balance_after_minor,created_at
         ) VALUES
           ($1,$2,$3,$4,NULL,'debit',$5,$6,0,$7),
           ($8,$2,NULL,$4,'SYSTEM_CARD_ISSUANCE_REVENUE','credit',$5,$6,0,$7)`,
        [
          generateId("ldg"),
          txId,
          String(paymentAccount.rows[0].id),
          input.userId,
          chargedMinor,
          currency,
          now,
          generateId("ldg"),
        ]
      );
      receipt = {
        transactionId: txId,
        reference,
        chargedMinor,
        currency,
        eurTotalMinor: pricing.totalFeeEurMinor,
        breakdown: {
          planBaseFeeMinor: pricing.planBaseFeeMinor,
          customizationFeeMinor: pricing.customizationFeeMinor,
          shippingFeeMinor: pricing.shippingFeeMinor,
        },
      };
    }

    await client.query(
      `INSERT INTO cards (
         id,user_id,account_id,label,holder_name,tier,kind,
         network,card_function,plan_tier,color_preset,
         custom_text,custom_icon,custom_icon_position,
         custom_image_data,custom_image_opacity,
         disposable_uses_count,issuance_fee_paid_minor,issuance_tx_id,
         status,last4,expiry_display,material,accent,
         monthly_limit_minor,daily_limit_minor,
         online_payments_enabled,international_enabled,contactless_enabled,atm_enabled,
         order_status,shipping_city,created_at
       ) VALUES (
           $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,
           0,$17,$18,'active',$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31
       )`,
      [
        cardId,
        input.userId,
        input.accountId,
        input.label,
        holderName,
        input.tier,
        input.kind,
        network,
        cardFunction,
        planTier,
        colorPreset,
        input.customText?.trim() || null,
        input.customIcon ?? null,
        input.customIconPosition ?? "top-right",
        input.customImageData?.trim() || null,
        input.customImageOpacity ?? 85,
        receipt?.chargedMinor ?? 0,
        receipt?.transactionId ?? null,
        last4,
        expiry,
        material,
        accent,
        input.monthlyLimitMinor,
        input.dailyLimitMinor,
        input.kind === "disposable" ? false : true,
        input.kind === "physical" ? true : false,
        input.kind === "disposable" ? false : true,
        input.kind === "physical" ? true : false,
        input.kind === "physical" ? "requested_demo" : null,
        input.kind === "physical" ? input.shippingCity || "Lisboa" : null,
        now,
      ]
    );

    const created = await client.query<Row>("SELECT * FROM cards WHERE id=$1", [cardId]);
    await pgLogAuditEvent({
      userId: input.userId,
      action: "card_created",
      entityType: "card",
      entityId: cardId,
      status: "success",
      details: `Cartão ${planTier} ${network.toUpperCase()} ${cardFunction} (${input.kind}) •••• ${last4}`,
    });
    return { card: mapCardRow(created.rows[0], 0), receipt };
  });
}

export async function pgGetUserCardForStudio(
  userId: string,
  cardId: string
): Promise<CardRecord> {
  const result = await queryPostgres<Row>(
    "SELECT * FROM cards WHERE id=$1 AND user_id=$2",
    [cardId, userId]
  );
  if (!result.rows[0]) throw new PgCardServiceError("Cartão não encontrado.", 404, "CARD_NOT_FOUND");
  return mapCardRow(result.rows[0], await getCardMonthlySpend(userId, cardId));
}

export async function pgUpdateUserCard(
  userId: string,
  cardId: string,
  updates: Record<string, unknown>
): Promise<{ card: CardRecord; receipt: CardPaymentReceipt | null }> {
  return withPostgresTransaction(async (client) => {
    const existing = await client.query<Row>(
      "SELECT * FROM cards WHERE id=$1 AND user_id=$2",
      [cardId, userId]
    );
    if (!existing.rows[0]) throw new PgCardServiceError("Cartão não encontrado.", 404, "CARD_NOT_FOUND");
    const row = existing.rows[0];
    if (String(row.status) === "cancelled" && updates.status !== "cancelled") {
      throw new PgCardServiceError("Um cartão cancelado não pode ser reativado nem alterado.", 400, "CARD_CANCELLED");
    }

    const nextPlan = String(updates.planTier ?? row.plan_tier ?? "standard") as CardPlanTier;
    const nextColor = String(updates.colorPreset ?? row.color_preset ?? "classic_forest") as CardColorPreset;
    const preset = CARD_COLOR_PRESETS[nextColor];
    if (!preset.allowedPlans.includes(nextPlan)) {
      throw new PgCardServiceError("A cor selecionada não está disponível neste plano.", 400, "COLOR_NOT_IN_PLAN");
    }

    const fields: string[] = [];
    const values: unknown[] = [];
    let i = 1;
    const set = (sql: string, value: unknown) => {
      fields.push(sql.replace("?", `$${i++}`));
      values.push(value);
    };
    if (updates.status !== undefined) set("status = ?", updates.status);
    if (updates.label !== undefined) set("label = ?", updates.label);
    if (updates.holderName !== undefined) set("holder_name = ?", updates.holderName);
    if (updates.tier !== undefined) set("tier = ?", updates.tier);
    if (updates.network !== undefined) set("network = ?", updates.network);
    if (updates.cardFunction !== undefined) set("card_function = ?", updates.cardFunction);
    if (updates.planTier !== undefined) set("plan_tier = ?", updates.planTier);
    if (updates.colorPreset !== undefined) set("color_preset = ?", updates.colorPreset);
    if (updates.customText !== undefined) set("custom_text = ?", updates.customText);
    if (updates.customIcon !== undefined) set("custom_icon = ?", updates.customIcon);
    if (updates.customIconPosition !== undefined) set("custom_icon_position = ?", updates.customIconPosition);
    if (updates.customImageData !== undefined) set("custom_image_data = ?", updates.customImageData);
    if (updates.customImageOpacity !== undefined) set("custom_image_opacity = ?", updates.customImageOpacity);
    if (updates.studioDesign !== undefined) {
      set("studio_design_json = ?", updates.studioDesign ? JSON.stringify(updates.studioDesign) : null);
      set("design_status = ?", updates.studioDesign ? "saved" : "default");
    }
    if (updates.material !== undefined) set("material = ?", updates.material);
    if (updates.accent !== undefined) set("accent = ?", updates.accent);
    if (updates.monthlyLimitMinor !== undefined) set("monthly_limit_minor = ?", updates.monthlyLimitMinor);
    if (updates.dailyLimitMinor !== undefined) set("daily_limit_minor = ?", updates.dailyLimitMinor);
    if (updates.onlinePaymentsEnabled !== undefined) set("online_payments_enabled = ?", updates.onlinePaymentsEnabled);
    if (updates.internationalEnabled !== undefined) set("international_enabled = ?", updates.internationalEnabled);
    if (updates.contactlessEnabled !== undefined) set("contactless_enabled = ?", updates.contactlessEnabled);
    if (updates.atmEnabled !== undefined) set("atm_enabled = ?", updates.atmEnabled);
    if (updates.advanceOrderDemo && String(row.kind) === "physical") set("order_status = ?", "requested_demo");

    let receipt: CardPaymentReceipt | null = null;
    const pricing = calculateCardCustomizationUpdatePricing({
      currentPlanTier: String(row.plan_tier ?? "standard") as CardPlanTier,
      nextPlanTier: nextPlan,
      hadText: Boolean(row.custom_text),
      hasText: updates.customText === undefined ? Boolean(row.custom_text) : Boolean(updates.customText),
      hadIcon: Boolean(row.custom_icon),
      hasIcon: updates.customIcon === undefined ? Boolean(row.custom_icon) : Boolean(updates.customIcon),
      hadImage: Boolean(row.custom_image_data),
      hasImage: updates.customImageData === undefined ? Boolean(row.custom_image_data) : Boolean(updates.customImageData),
    });
    if (pricing.totalFeeEurMinor > 0) {
      const paymentAccountId = String(updates.paymentAccountId ?? row.account_id);
      const account = await client.query<Row>(
        "SELECT id,currency,status FROM accounts WHERE id=$1 AND user_id=$2",
        [paymentAccountId, userId]
      );
      if (!account.rows[0] || String(account.rows[0].status) !== "active") {
        throw new PgCardServiceError("Conta de pagamento inválida.", 400, "INVALID_PAYMENT_ACCOUNT");
      }
      const currency = String(account.rows[0].currency) as CurrencyCode;
      let charged = pricing.totalFeeEurMinor;
      if (currency !== "EUR") {
        const rate = await client.query<{ market_rate_scaled: string }>(
          "SELECT market_rate_scaled FROM exchange_rates WHERE base_currency='EUR' AND quote_currency=$1",
          [currency]
        );
        if (rate.rows[0]) charged = Math.max(1, Math.round(charged * Number(rate.rows[0].market_rate_scaled) / 1_000_000));
      }
      const balance = await client.query<{ balance: string }>(
        `SELECT COALESCE(SUM(CASE entry_type WHEN 'credit' THEN amount_minor ELSE -amount_minor END),0)::text AS balance
         FROM ledger_entries WHERE account_id=$1`,
        [paymentAccountId]
      );
      if (Number(balance.rows[0]?.balance ?? 0) < charged) {
        throw new PgCardServiceError("Saldo insuficiente para a personalização.", 400, "INSUFFICIENT_BALANCE");
      }
      const txId = generateId("tx");
      const now = new Date().toISOString();
      const reference = generateReference("WLK-CRD");
      await client.query(
        `INSERT INTO transactions (
           id,reference,user_id,account_id,currency,direction,type,status,
           amount_minor,fee_minor,category,title,counterparty_name,
           card_id,is_simulated,metadata_json,created_at,updated_at
         ) VALUES (
           $1,$2,$3,$4,$5,'debit','card_payment','completed',
           $6,0,'Cartões','Personalização Cartão','WALK Cards',$7,true,$8,$9,$9
         )`,
        [
          txId, reference, userId, paymentAccountId, currency, charged,
          cardId, JSON.stringify({ eurTotalMinor: pricing.totalFeeEurMinor, chargedMinor: charged }),
          now,
        ]
      );
      await client.query(
        `INSERT INTO ledger_entries (
           id,transaction_id,account_id,user_id,system_account_code,
           entry_type,amount_minor,currency,balance_after_minor,created_at
         ) VALUES
           ($1,$2,$3,$4,NULL,'debit',$5,$6,0,$7),
           ($8,$2,NULL,$4,'SYSTEM_CARD_ISSUANCE_REVENUE','credit',$5,$6,0,$7)`,
        [generateId("ldg"), txId, paymentAccountId, userId, charged, currency, now, generateId("ldg")]
      );
      receipt = {
        transactionId: txId,
        reference,
        chargedMinor: charged,
        currency,
        eurTotalMinor: pricing.totalFeeEurMinor,
        breakdown: {
          planBaseFeeMinor: pricing.planBaseFeeMinor,
          customizationFeeMinor: pricing.customizationFeeMinor,
          shippingFeeMinor: pricing.shippingFeeMinor,
        },
      };
    }

    if (fields.length) {
      values.push(cardId, userId);
      await client.query(
        `UPDATE cards SET ${fields.join(", ")} WHERE id=$${i} AND user_id=$${i + 1}`,
        values
      );
    }
    const updated = await client.query<Row>(
      "SELECT * FROM cards WHERE id=$1 AND user_id=$2",
      [cardId, userId]
    );
    await pgLogAuditEvent({
      userId,
      action: "card_updated",
      entityType: "card",
      entityId: cardId,
      status: "success",
      details: "Cartão atualizado no PostgreSQL.",
    });
    return { card: mapCardRow(updated.rows[0], await getCardMonthlySpend(userId, cardId)), receipt };
  });
}

export async function pgRegenerateDisposableCard(
  userId: string,
  cardId: string,
  reason: "manual" | "simulated_purchase" = "manual"
): Promise<{ card: CardRecord; previousLast4: string }> {
  return withPostgresTransaction(async (client) => {
    const existing = await client.query<Row>(
      "SELECT * FROM cards WHERE id=$1 AND user_id=$2",
      [cardId, userId]
    );
    if (!existing.rows[0]) throw new PgCardServiceError("Cartão não encontrado.", 404, "CARD_NOT_FOUND");
    const row = existing.rows[0];
    if (String(row.kind) !== "disposable") {
      throw new PgCardServiceError("A regeneração só está disponível para cartões descartáveis.", 400, "NOT_DISPOSABLE");
    }
    if (String(row.status) !== "active") {
      throw new PgCardServiceError("Ativa o cartão antes de regenerar.", 400, "CARD_NOT_ACTIVE");
    }
    const previousLast4 = String(row.last4);
    const nextLast4 = generateLast4(previousLast4);
    const now = new Date();
    const nextExpiry = `${String(1 + crypto.randomInt(0, 12)).padStart(2, "0")}/${String((now.getFullYear() + 3) % 100).padStart(2, "0")}`;
    const nextCount = Number(row.disposable_uses_count ?? 0) + 1;
    await client.query(
      "UPDATE cards SET last4=$1,expiry_display=$2,disposable_uses_count=$3 WHERE id=$4 AND user_id=$5",
      [nextLast4, nextExpiry, nextCount, cardId, userId]
    );
    const updated = await client.query<Row>(
      "SELECT * FROM cards WHERE id=$1",
      [cardId]
    );
    await pgLogAuditEvent({
      userId,
      action: "card_disposable_regenerated",
      entityType: "card",
      entityId: cardId,
      status: "success",
      details: `Regeneração (${reason}) do cartão descartável.`,
    });
    return { card: mapCardRow(updated.rows[0], await getCardMonthlySpend(userId, cardId)), previousLast4 };
  });
}

export async function pgSaveCardDesignDraft(
  userId: string,
  cardId: string,
  rawDraft: CardStudioDesign
): Promise<{ card: CardRecord; savedAt: string }> {
  const now = new Date().toISOString();
  const result = await queryPostgres<Row>(
    `UPDATE cards
     SET studio_draft_json=$1, design_status='draft', design_updated_at=$2
     WHERE id=$3 AND user_id=$4
     RETURNING *`,
    [JSON.stringify(rawDraft), now, cardId, userId]
  );
  if (!result.rows[0]) throw new PgCardServiceError("Cartão não encontrado.", 404, "CARD_NOT_FOUND");
  await pgLogAuditEvent({
    userId,
    action: "card_design_draft_saved",
    entityType: "card",
    entityId: cardId,
    status: "success",
    details: "Rascunho guardado no PostgreSQL.",
  });
  return { card: mapCardRow(result.rows[0], await getCardMonthlySpend(userId, cardId)), savedAt: now };
}

export async function pgDiscardCardDesignDraft(
  userId: string,
  cardId: string
): Promise<{ card: CardRecord }> {
  const now = new Date().toISOString();
  const result = await queryPostgres<Row>(
    `UPDATE cards
     SET studio_draft_json=NULL, design_status='default', design_updated_at=$1
     WHERE id=$2 AND user_id=$3
     RETURNING *`,
    [now, cardId, userId]
  );
  if (!result.rows[0]) throw new PgCardServiceError("Cartão não encontrado.", 404, "CARD_NOT_FOUND");
  await pgLogAuditEvent({
    userId,
    action: "card_design_draft_discarded",
    entityType: "card",
    entityId: cardId,
    status: "success",
    details: "Rascunho descartado no PostgreSQL.",
  });
  return { card: mapCardRow(result.rows[0], await getCardMonthlySpend(userId, cardId)) };
}

export async function pgRevealAuthorizedCardDetails(
  userId: string,
  cardId: string
): Promise<AuthorizedCardRevealData> {
  const result = await queryPostgres<Row>(
    "SELECT * FROM cards WHERE id=$1 AND user_id=$2",
    [cardId, userId]
  );
  if (!result.rows[0]) throw new PgCardServiceError("Cartão não encontrado.", 404, "CARD_NOT_FOUND");
  const row = result.rows[0];
  if (String(row.status) === "cancelled") {
    throw new PgCardServiceError("Não é possível visualizar dados de cartão cancelado.", 400, "CARD_CANCELLED");
  }
  const now = new Date();
  const last4 = String(row.last4);
  await pgLogAuditEvent({
    userId,
    action: "card_details_revealed",
    entityType: "card",
    entityId: cardId,
    status: "success",
    details: `Visualização autorizada dos dados do cartão (•••• ${last4}).`,
  });
  return {
    cardId,
    holderName: String(row.holder_name),
    maskedPan: `•••• •••• •••• ${last4}`,
    last4,
    expiryDisplay: String(row.expiry_display),
    fullPanAvailable: false,
    fullPanNotice: "Número completo protegido: não é gerado nem armazenado em modo Demo.",
    cvvAvailable: false,
    cvvNotice: "Código CVV protegido: nunca é armazenado neste ambiente.",
    network: row.network ? String(row.network) as CardNetwork : null,
    cardFunction: String(row.card_function || "debit") as CardFunction,
    kind: String(row.kind) as CardKind,
    status: String(row.status) as CardStatus,
    isDemoMode: true,
    ttlSeconds: 60,
    revealedAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + 60_000).toISOString(),
  };
}
