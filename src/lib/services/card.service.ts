import { getDb } from "../db";
import { generateId } from "../security/crypto";
import { getUserProfileById, logAuditEvent } from "./auth.service";
import { getUserAccountById } from "./ledger.service";
import { isNotificationChannelEnabled } from "./user.service";
import type {
  CardAccent,
  CardKind,
  CardMaterial,
  CardOrderStatus,
  CardRecord,
  CardStatus,
  CardTier,
} from "../types";

function mapCardRow(row: Record<string, unknown>, spentThisMonthMinor: number): CardRecord {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    accountId: String(row.account_id),
    label: String(row.label),
    holderName: String(row.holder_name),
    tier: String(row.tier) as CardTier,
    kind: String(row.kind) as CardKind,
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
    orderStatus: row.order_status ? (String(row.order_status) as CardOrderStatus) : null,
    shippingCity: row.shipping_city ? String(row.shipping_city) : null,
    createdAt: String(row.created_at),
  };
}

export function listUserCards(userId: string): CardRecord[] {
  const db = getDb();
  const startOfMonth = new Date();
  startOfMonth.setUTCDate(1);
  startOfMonth.setUTCHours(0, 0, 0, 0);

  const rows = db
    .prepare("SELECT * FROM cards WHERE user_id = ? ORDER BY created_at ASC")
    .all(userId);

  const spendRows = db
    .prepare(`
      SELECT card_id, COALESCE(SUM(amount_minor), 0) AS total_spent
      FROM transactions
      WHERE user_id = ?
        AND card_id IS NOT NULL
        AND direction = 'debit'
        AND status = 'completed'
        AND created_at >= ?
      GROUP BY card_id
    `)
    .all(userId, startOfMonth.toISOString());

  const spendMap = new Map<string, number>();
  for (const s of spendRows) {
    spendMap.set(String(s.card_id), Number(s.total_spent));
  }

  return rows.map((r) => mapCardRow(r, spendMap.get(String(r.id)) ?? 0));
}

export function createUserCard(params: {
  userId: string;
  accountId: string;
  label: string;
  tier: CardTier;
  kind: CardKind;
  material: CardMaterial;
  accent: CardAccent;
  monthlyLimitMinor: number;
  dailyLimitMinor: number;
  shippingCity?: string;
}): CardRecord {
  const user = getUserProfileById(params.userId);
  if (!user) throw new Error("Utilizador não encontrado.");

  const account = getUserAccountById(params.userId, params.accountId);
  if (!account) throw new Error("Conta associada não encontrada.");

  const db = getDb();
  const existingCount = db
    .prepare("SELECT COUNT(*) as c FROM cards WHERE user_id = ? AND status != 'cancelled'")
    .get(params.userId) as { c: number };
  if (Number(existingCount.c) >= 6) {
    throw new Error("Limite máximo de 6 cartões ativos em modo de demonstração atingido.");
  }

  const cardId = generateId("crd");
  const now = new Date();
  const expiryYear = String((now.getUTCFullYear() + 4) % 100).padStart(2, "0");
  const expiryMonth = String(now.getUTCMonth() + 1).padStart(2, "0");
  const last4 = String(1000 + Math.floor(Math.random() * 8999));
  const orderStatus: CardOrderStatus | null =
    params.kind === "physical" ? "requested_demo" : null;

  db.prepare(`
    INSERT INTO cards (
      id, user_id, account_id, label, holder_name, tier, kind, status,
      last4, expiry_display, material, accent, monthly_limit_minor, daily_limit_minor,
      online_payments_enabled, international_enabled, contactless_enabled, atm_enabled,
      order_status, shipping_city, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, ?, ?, 1, 1, 1, ?, ?, ?, ?)
  `).run(
    cardId,
    params.userId,
    account.id,
    params.label,
    user.fullName.toUpperCase(),
    params.tier,
    params.kind,
    last4,
    `${expiryMonth}/${expiryYear}`,
    params.material,
    params.accent,
    params.monthlyLimitMinor,
    Math.min(params.dailyLimitMinor, params.monthlyLimitMinor),
    params.kind === "physical" ? 1 : 0,
    orderStatus,
    params.shippingCity ?? null,
    now.toISOString()
  );

  if (isNotificationChannelEnabled(db, params.userId, "transactions")) {
    db.prepare(`
      INSERT INTO notifications (id, user_id, category, title, body, read_at, action_href, created_at)
      VALUES (?, ?, 'card', ?, ?, NULL, '/app/cartoes', ?)
    `).run(
      generateId("ntf"),
      params.userId,
      params.kind === "physical"
        ? `Pedido de cartão físico registado (Demo)`
        : `Cartão virtual criado · •••• ${last4}`,
      `Cartão conceptual ${params.label} configurado em ambiente de demonstração.`,
      now.toISOString()
    );
  }

  logAuditEvent({
    userId: params.userId,
    action: "card.created",
    entityType: "card",
    entityId: cardId,
    status: "success",
    details: `Cartão ${params.kind} (${params.tier}) criado em modo demo (•••• ${last4}).`,
  });

  const row = db.prepare("SELECT * FROM cards WHERE id = ?").get(cardId)!;
  return mapCardRow(row, 0);
}

export function updateUserCard(
  userId: string,
  cardId: string,
  updates: {
    status?: CardStatus;
    label?: string;
    tier?: CardTier;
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
): CardRecord {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM cards WHERE id = ? AND user_id = ?")
    .get(cardId, userId);

  if (!row) throw new Error("Cartão não encontrado.");

  if (String(row.status) === "cancelled") {
    throw new Error("Um cartão cancelado não pode ser reativado.");
  }

  let nextOrderStatus = row.order_status ? String(row.order_status) : null;
  if (updates.advanceOrderDemo && nextOrderStatus) {
    const sequence: CardOrderStatus[] = [
      "requested_demo",
      "in_production_demo",
      "shipped_demo",
      "delivered_demo",
    ];
    const idx = sequence.indexOf(nextOrderStatus as CardOrderStatus);
    if (idx >= 0 && idx < sequence.length - 1) {
      nextOrderStatus = sequence[idx + 1];
    }
  }

  const nextMonthly = updates.monthlyLimitMinor ?? Number(row.monthly_limit_minor);
  const nextDaily = Math.min(
    nextMonthly,
    updates.dailyLimitMinor ?? Number(row.daily_limit_minor)
  );

  db.prepare(`
    UPDATE cards SET
      status = ?,
      label = ?,
      tier = ?,
      material = ?,
      accent = ?,
      monthly_limit_minor = ?,
      daily_limit_minor = ?,
      online_payments_enabled = ?,
      international_enabled = ?,
      contactless_enabled = ?,
      atm_enabled = ?,
      order_status = ?
    WHERE id = ? AND user_id = ?
  `).run(
    updates.status ?? String(row.status),
    updates.label ?? String(row.label),
    updates.tier ?? String(row.tier),
    updates.material ?? String(row.material),
    updates.accent ?? String(row.accent),
    nextMonthly,
    nextDaily,
    updates.onlinePaymentsEnabled !== undefined
      ? updates.onlinePaymentsEnabled
        ? 1
        : 0
      : Number(row.online_payments_enabled),
    updates.internationalEnabled !== undefined
      ? updates.internationalEnabled
        ? 1
        : 0
      : Number(row.international_enabled),
    updates.contactlessEnabled !== undefined
      ? updates.contactlessEnabled
        ? 1
        : 0
      : Number(row.contactless_enabled),
    updates.atmEnabled !== undefined
      ? updates.atmEnabled
        ? 1
        : 0
      : Number(row.atm_enabled),
    nextOrderStatus,
    cardId,
    userId
  );

  logAuditEvent({
    userId,
    action: "card.updated",
    entityType: "card",
    entityId: cardId,
    status: "success",
    details: `Configuração do cartão atualizada (estado=${updates.status ?? String(row.status)}).`,
  });

  const all = listUserCards(userId);
  return all.find((c) => c.id === cardId)!;
}
