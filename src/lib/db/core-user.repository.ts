import type {
  BeneficiaryRecord,
  CurrencyCode,
  NotificationRecord,
} from "../types";
import { generateId } from "../security/crypto";
import { pgLogAuditEvent } from "./identity.repository";
import { queryPostgres, withPostgresTransaction } from "./postgres";

type Row = Record<string, unknown>;

function iso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  return value === null || value === undefined ? "" : String(value);
}

function mapBeneficiary(row: Row): BeneficiaryRecord {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    name: String(row.name),
    bankName: String(row.bank_name ?? ""),
    accountIdentifier: String(row.account_identifier ?? ""),
    currency: String(row.currency) as CurrencyCode,
    country: String(row.country ?? ""),
    email: row.email ? String(row.email) : null,
    isFavorite: Boolean(row.is_favorite),
    createdAt: iso(row.created_at),
  };
}

export async function pgListBeneficiaries(userId: string): Promise<BeneficiaryRecord[]> {
  const result = await queryPostgres<Row>(
    `SELECT * FROM beneficiaries
     WHERE user_id=$1
     ORDER BY is_favorite DESC, name ASC`,
    [userId]
  );
  return result.rows.map(mapBeneficiary);
}

export async function pgCreateBeneficiary(params: {
  userId: string;
  name: string;
  bankName: string;
  accountIdentifier: string;
  currency: CurrencyCode;
  country: string;
  email?: string;
  isFavorite?: boolean;
}): Promise<BeneficiaryRecord> {
  const id = generateId("ben");
  const now = new Date().toISOString();
  await withPostgresTransaction(async (client) => {
    await client.query(
      `INSERT INTO beneficiaries (
         id,user_id,name,bank_name,account_identifier,currency,country,email,is_favorite,created_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [
        id,
        params.userId,
        params.name,
        params.bankName,
        params.accountIdentifier.toUpperCase(),
        params.currency,
        params.country,
        params.email || null,
        params.isFavorite ?? false,
        now,
      ]
    );
  });
  await pgLogAuditEvent({
    userId: params.userId,
    action: "beneficiary.created",
    entityType: "beneficiary",
    entityId: id,
    status: "success",
    details: `Beneficiário ${params.name} (${params.currency}) adicionado.`,
  });
  const listed = await pgListBeneficiaries(params.userId);
  return listed.find((item) => item.id === id)!;
}

export async function pgToggleBeneficiaryFavorite(
  userId: string,
  beneficiaryId: string
): Promise<BeneficiaryRecord | null> {
  const current = await queryPostgres<{ is_favorite: boolean }>(
    "SELECT is_favorite FROM beneficiaries WHERE id=$1 AND user_id=$2",
    [beneficiaryId, userId]
  );
  if (!current.rows[0]) return null;
  await queryPostgres(
    "UPDATE beneficiaries SET is_favorite=$1 WHERE id=$2 AND user_id=$3",
    [!current.rows[0].is_favorite, beneficiaryId, userId]
  );
  const listed = await pgListBeneficiaries(userId);
  return listed.find((item) => item.id === beneficiaryId) ?? null;
}

export async function pgDeleteBeneficiary(
  userId: string,
  beneficiaryId: string
): Promise<boolean> {
  const result = await queryPostgres(
    "DELETE FROM beneficiaries WHERE id=$1 AND user_id=$2",
    [beneficiaryId, userId]
  );
  return (result.rowCount ?? 0) > 0;
}

function mapNotification(row: Row): NotificationRecord {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    category: String(row.category) as NotificationRecord["category"],
    title: String(row.title),
    body: String(row.body),
    readAt: row.read_at ? iso(row.read_at) : null,
    actionHref: row.action_href ? String(row.action_href) : null,
    createdAt: iso(row.created_at),
  };
}

export async function pgListNotifications(userId: string): Promise<{
  notifications: NotificationRecord[];
  unreadCount: number;
}> {
  const result = await queryPostgres<Row>(
    `SELECT * FROM notifications
     WHERE user_id=$1
     ORDER BY created_at DESC`,
    [userId]
  );
  const notifications = result.rows.map(mapNotification);
  return {
    notifications,
    unreadCount: notifications.filter((item) => item.readAt === null).length,
  };
}

export async function pgMarkNotificationRead(
  userId: string,
  notificationId?: string
): Promise<{ notifications: NotificationRecord[]; unreadCount: number }> {
  if (notificationId) {
    await queryPostgres(
      `UPDATE notifications SET read_at=COALESCE(read_at,NOW())
       WHERE id=$1 AND user_id=$2`,
      [notificationId, userId]
    );
  } else {
    await queryPostgres(
      `UPDATE notifications SET read_at=COALESCE(read_at,NOW())
       WHERE user_id=$1 AND read_at IS NULL`,
      [userId]
    );
  }
  return pgListNotifications(userId);
}
