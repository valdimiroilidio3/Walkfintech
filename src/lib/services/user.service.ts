import { getDb, runInTransaction } from "../db";
import { generateId } from "../security/crypto";
import { getUserProfileById, logAuditEvent } from "./auth.service";
import type {
  AuditEventRecord,
  BeneficiaryRecord,
  CurrencyCode,
  LanguageCode,
  NotificationRecord,
  SecurityEventRecord,
  SupportTicketRecord,
  UserProfile,
} from "../types";
import { postgresStoreIsActive } from "../db/postgres-store";
import {
  pgCreateBeneficiary,
  pgDeleteBeneficiary,
  pgListBeneficiaries,
  pgListNotifications,
  pgMarkNotificationRead,
  pgToggleBeneficiaryFavorite,
} from "../db/core-user.repository";

export function updateUserProfile(
  userId: string,
  updates: {
    fullName?: string;
    avatarUrl?: string | null;
    phone?: string | null;
    country?: string;
    preferredLanguage?: LanguageCode;
    timezone?: string;
    displayCurrency?: CurrencyCode;
    hideBalancesDefault?: boolean;
    notifyTransactions?: boolean;
    notifySecurity?: boolean;
    notifyFxAlerts?: boolean;
    compactMode?: boolean;
    dailyTransferLimitMinor?: number;
    travelModeCountry?: string | null;
    travelModeCurrency?: CurrencyCode | null;
    marketingConsent?: boolean;
    analyticsConsent?: boolean;
  }
): UserProfile {
  const existing = getUserProfileById(userId);
  if (!existing) throw new Error("Utilizador não encontrado.");
  if (existing.closedAt) throw new Error("Esta conta encontra-se encerrada.");

  const now = new Date().toISOString();
  const normalizedPhone =
    updates.phone !== undefined
      ? updates.phone && updates.phone.trim().length > 0
        ? updates.phone.trim()
        : null
      : existing.phone;

  const changedFields: string[] = [];
  if (updates.fullName !== undefined && updates.fullName !== existing.fullName)
    changedFields.push("nome");
  if (updates.avatarUrl !== undefined && updates.avatarUrl !== existing.avatarUrl)
    changedFields.push("fotografia");
  if (normalizedPhone !== existing.phone) changedFields.push("telefone");
  if (updates.country !== undefined && updates.country !== existing.country)
    changedFields.push("país");
  if (
    updates.preferredLanguage !== undefined &&
    updates.preferredLanguage !== existing.preferredLanguage
  )
    changedFields.push("idioma");
  if (updates.timezone !== undefined && updates.timezone !== existing.timezone)
    changedFields.push("fuso horário");
  if (
    updates.displayCurrency !== undefined &&
    updates.displayCurrency !== existing.displayCurrency
  )
    changedFields.push("moeda de apresentação");
  if (
    updates.dailyTransferLimitMinor !== undefined &&
    updates.dailyTransferLimitMinor !== existing.dailyTransferLimitMinor
  )
    changedFields.push("limite diário");

  runInTransaction((db) => {
    db.prepare(`
      UPDATE users SET
        full_name = ?,
        avatar_url = ?,
        phone = ?,
        country = ?,
        preferred_language = ?,
        timezone = ?,
        display_currency = ?,
        hide_balances_default = ?,
        notify_transactions = ?,
        notify_security = ?,
        notify_fx_alerts = ?,
        compact_mode = ?,
        daily_transfer_limit_minor = ?,
        travel_mode_country = ?,
        travel_mode_currency = ?,
        marketing_consent = ?,
        analytics_consent = ?,
        updated_at = ?
      WHERE id = ?
    `).run(
      updates.fullName ?? existing.fullName,
      updates.avatarUrl !== undefined ? updates.avatarUrl : existing.avatarUrl,
      normalizedPhone,
      updates.country ?? existing.country,
      updates.preferredLanguage ?? existing.preferredLanguage,
      updates.timezone ?? existing.timezone,
      updates.displayCurrency ?? existing.displayCurrency,
      updates.hideBalancesDefault !== undefined
        ? updates.hideBalancesDefault
          ? 1
          : 0
        : existing.hideBalancesDefault
          ? 1
          : 0,
      updates.notifyTransactions !== undefined
        ? updates.notifyTransactions
          ? 1
          : 0
        : existing.notifyTransactions
          ? 1
          : 0,
      updates.notifySecurity !== undefined
        ? updates.notifySecurity
          ? 1
          : 0
        : existing.notifySecurity
          ? 1
          : 0,
      updates.notifyFxAlerts !== undefined
        ? updates.notifyFxAlerts
          ? 1
          : 0
        : existing.notifyFxAlerts
          ? 1
          : 0,
      updates.compactMode !== undefined
        ? updates.compactMode
          ? 1
          : 0
        : existing.compactMode
          ? 1
          : 0,
      updates.dailyTransferLimitMinor ?? existing.dailyTransferLimitMinor,
      updates.travelModeCountry !== undefined
        ? updates.travelModeCountry
        : existing.travelModeCountry,
      updates.travelModeCurrency !== undefined
        ? updates.travelModeCurrency
        : existing.travelModeCurrency,
      updates.marketingConsent !== undefined
        ? updates.marketingConsent
          ? 1
          : 0
        : existing.marketingConsent
          ? 1
          : 0,
      updates.analyticsConsent !== undefined
        ? updates.analyticsConsent
          ? 1
          : 0
        : existing.analyticsConsent
          ? 1
          : 0,
      now,
      userId
    );

    if (updates.displayCurrency) {
      db.prepare(
        "UPDATE accounts SET is_primary = CASE WHEN currency = ? THEN 1 ELSE 0 END WHERE user_id = ?"
      ).run(updates.displayCurrency, userId);
    }
  });

  logAuditEvent({
    userId,
    action: "profile.updated",
    entityType: "user",
    entityId: userId,
    status: "success",
    details:
      changedFields.length > 0
        ? `Perfil atualizado: ${changedFields.join(", ")}.`
        : "Preferências de perfil atualizadas.",
  });

  return getUserProfileById(userId)!;
}

export function isNotificationChannelEnabled(
  db: ReturnType<typeof getDb>,
  userId: string,
  channel: "transactions" | "security"
): boolean {
  const column =
    channel === "transactions" ? "notify_transactions" : "notify_security";
  const row = db
    .prepare(`SELECT ${column} as enabled FROM users WHERE id = ?`)
    .get(userId) as { enabled?: number } | undefined;
  if (!row || row.enabled === undefined) return true;
  return Boolean(row.enabled);
}

export function listBeneficiaries(userId: string): BeneficiaryRecord[] {
  const db = getDb();
  const rows = db
    .prepare(
      "SELECT * FROM beneficiaries WHERE user_id = ? ORDER BY is_favorite DESC, name ASC"
    )
    .all(userId);
  return rows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    name: String(r.name),
    bankName: String(r.bank_name),
    accountIdentifier: String(r.account_identifier),
    currency: String(r.currency) as CurrencyCode,
    country: String(r.country),
    email: r.email ? String(r.email) : null,
    isFavorite: Boolean(r.is_favorite),
    createdAt: String(r.created_at),
  }));
}

export function createBeneficiary(params: {
  userId: string;
  name: string;
  bankName: string;
  accountIdentifier: string;
  currency: CurrencyCode;
  country: string;
  email?: string;
  isFavorite?: boolean;
}): BeneficiaryRecord {
  const db = getDb();
  const id = generateId("ben");
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO beneficiaries (
      id, user_id, name, bank_name, account_identifier, currency, country, email, is_favorite, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    params.userId,
    params.name,
    params.bankName,
    params.accountIdentifier.toUpperCase(),
    params.currency,
    params.country,
    params.email || null,
    params.isFavorite ? 1 : 0,
    now
  );

  logAuditEvent({
    userId: params.userId,
    action: "beneficiary.created",
    entityType: "beneficiary",
    entityId: id,
    status: "success",
    details: `Beneficiário ${params.name} (${params.currency}) adicionado.`,
  });

  return listBeneficiaries(params.userId).find((b) => b.id === id)!;
}

export function toggleBeneficiaryFavorite(
  userId: string,
  beneficiaryId: string
): BeneficiaryRecord | null {
  const db = getDb();
  const row = db
    .prepare("SELECT is_favorite FROM beneficiaries WHERE id = ? AND user_id = ?")
    .get(beneficiaryId, userId);
  if (!row) return null;

  db.prepare("UPDATE beneficiaries SET is_favorite = ? WHERE id = ? AND user_id = ?").run(
    row.is_favorite ? 0 : 1,
    beneficiaryId,
    userId
  );

  return listBeneficiaries(userId).find((b) => b.id === beneficiaryId) ?? null;
}

export function deleteBeneficiary(userId: string, beneficiaryId: string): boolean {
  const db = getDb();
  const res = db
    .prepare("DELETE FROM beneficiaries WHERE id = ? AND user_id = ?")
    .run(beneficiaryId, userId);
  return Number(res.changes) > 0;
}

export async function listBeneficiariesForStore(
  userId: string
): Promise<BeneficiaryRecord[]> {
  if (postgresStoreIsActive()) return pgListBeneficiaries(userId);
  return listBeneficiaries(userId);
}

export async function createBeneficiaryForStore(params: Parameters<typeof createBeneficiary>[0]) {
  if (postgresStoreIsActive()) return pgCreateBeneficiary(params);
  return createBeneficiary(params);
}

export async function toggleBeneficiaryFavoriteForStore(
  userId: string,
  beneficiaryId: string
) {
  if (postgresStoreIsActive()) {
    return pgToggleBeneficiaryFavorite(userId, beneficiaryId);
  }
  return toggleBeneficiaryFavorite(userId, beneficiaryId);
}

export async function deleteBeneficiaryForStore(
  userId: string,
  beneficiaryId: string
) {
  if (postgresStoreIsActive()) {
    return pgDeleteBeneficiary(userId, beneficiaryId);
  }
  return deleteBeneficiary(userId, beneficiaryId);
}

export async function listNotificationsForStore(userId: string) {
  if (postgresStoreIsActive()) return pgListNotifications(userId);
  return listNotifications(userId);
}

export async function markNotificationReadForStore(
  userId: string,
  notificationId?: string
) {
  if (postgresStoreIsActive()) {
    return pgMarkNotificationRead(userId, notificationId);
  }
  markNotificationRead(userId, notificationId);
  return listNotifications(userId);
}

export function listNotifications(userId: string): {
  items: NotificationRecord[];
  unreadCount: number;
} {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 60")
    .all(userId);
  const items = rows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    category: String(r.category) as NotificationRecord["category"],
    title: String(r.title),
    body: String(r.body),
    readAt: r.read_at ? String(r.read_at) : null,
    actionHref: r.action_href ? String(r.action_href) : null,
    createdAt: String(r.created_at),
  }));
  const unreadCount = items.filter((n) => !n.readAt).length;
  return { items, unreadCount };
}

export function markNotificationRead(
  userId: string,
  notificationId?: string
): void {
  const db = getDb();
  const now = new Date().toISOString();
  if (notificationId) {
    db.prepare(
      "UPDATE notifications SET read_at = ? WHERE id = ? AND user_id = ? AND read_at IS NULL"
    ).run(now, notificationId, userId);
  } else {
    db.prepare(
      "UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL"
    ).run(now, userId);
  }
}

export function listSecurityEvents(userId: string): SecurityEventRecord[] {
  const db = getDb();
  const rows = db
    .prepare(
      "SELECT * FROM security_events WHERE user_id = ? ORDER BY created_at DESC LIMIT 40"
    )
    .all(userId);
  return rows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    eventType: String(r.event_type),
    severity: String(r.severity) as SecurityEventRecord["severity"],
    summary: String(r.summary),
    ipAddress: String(r.ip_address),
    userAgent: String(r.user_agent),
    createdAt: String(r.created_at),
  }));
}

export function listAuditEvents(userId: string): AuditEventRecord[] {
  const db = getDb();
  const rows = db
    .prepare(
      "SELECT * FROM audit_events WHERE user_id = ? ORDER BY created_at DESC LIMIT 40"
    )
    .all(userId);
  return rows.map((r) => ({
    id: String(r.id),
    userId: r.user_id ? String(r.user_id) : null,
    action: String(r.action),
    entityType: String(r.entity_type),
    entityId: r.entity_id ? String(r.entity_id) : null,
    status: String(r.status) as AuditEventRecord["status"],
    details: String(r.details),
    createdAt: String(r.created_at),
  }));
}

export function listSupportTickets(userId: string): SupportTicketRecord[] {
  const db = getDb();
  const rows = db
    .prepare(
      "SELECT * FROM support_tickets WHERE user_id = ? ORDER BY created_at DESC"
    )
    .all(userId);
  return rows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    subject: String(r.subject),
    category: String(r.category),
    transactionRef: r.transaction_ref ? String(r.transaction_ref) : null,
    message: String(r.message),
    status: String(r.status) as SupportTicketRecord["status"],
    createdAt: String(r.created_at),
  }));
}

export function createSupportTicket(params: {
  userId: string;
  subject: string;
  category: string;
  transactionRef?: string | null;
  message: string;
}): SupportTicketRecord {
  const db = getDb();
  const id = generateId("tkt");
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO support_tickets (id, user_id, subject, category, transaction_ref, message, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 'open', ?)
  `).run(
    id,
    params.userId,
    params.subject,
    params.category,
    params.transactionRef || null,
    params.message,
    now
  );

  return {
    id,
    userId: params.userId,
    subject: params.subject,
    category: params.category,
    transactionRef: params.transactionRef || null,
    message: params.message,
    status: "open",
    createdAt: now,
  };
}

export function savePublicContactMessage(params: {
  name: string;
  email: string;
  topic: string;
  message: string;
}): { id: string; createdAt: string } {
  const db = getDb();
  const id = generateId("cnt");
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO contact_messages (id, name, email, topic, message, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, params.name, params.email, params.topic, params.message, now);
  return { id, createdAt: now };
}
