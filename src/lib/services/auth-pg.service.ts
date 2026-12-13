import crypto from "node:crypto";
import { queryPostgres, withPostgresTransaction } from "@/lib/db/postgres";
import { hashPassword, verifyPassword } from "@/lib/security/crypto";

export interface PgUserProfile {
  id: string;
  email: string;
  phone: string | null;
  fullName: string;
  preferredCurrency: "EUR" | "USD" | "GBP" | "MZN";
  avatarUrl: string | null;
  emailVerified: boolean;
}

export async function registerUserPg(input: {
  email: string;
  phone?: string;
  password: string;
  fullName: string;
  preferredCurrency?: "EUR" | "USD" | "GBP" | "MZN";
}): Promise<{ user: PgUserProfile }> {
  const email = input.email.trim().toLowerCase();
  const fullName = input.fullName.trim();
  const preferredCurrency = input.preferredCurrency ?? "EUR";
  const userId = `usr_${crypto.randomUUID()}`;
  const passwordHash = hashPassword(input.password);
  const now = new Date().toISOString();

  await withPostgresTransaction(async (client) => {
    const existing = await client.query<{ id: string }>(
      "SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1",
      [email],
    );
    if (existing.rows.length > 0) {
      throw new Error("Já existe uma conta registada com este e-mail.");
    }

    await client.query(
      `INSERT INTO users (id, email, phone, password_hash, full_name, preferred_currency, email_verified, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, 0, $7, $8)`,
      [userId, email, input.phone?.trim() || null, passwordHash, fullName, preferredCurrency, now, now],
    );

    const currencies = ["EUR", "USD", "GBP", "MZN"] as const;
    for (const curr of currencies) {
      const accId = `acc_${crypto.randomUUID()}`;
      const accNumber = `WALK-${curr}-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
      const isPrimary = curr === preferredCurrency ? 1 : 0;
      await client.query(
        `INSERT INTO accounts (id, user_id, currency, account_number, status, is_primary, created_at)
         VALUES ($1, $2, $3, $4, 'active', $5, $6)`,
        [accId, userId, curr, accNumber, isPrimary, now],
      );
    }
  });

  return {
    user: {
      id: userId,
      email,
      phone: input.phone?.trim() || null,
      fullName,
      preferredCurrency,
      avatarUrl: null,
      emailVerified: false,
    },
  };
}

export async function authenticateUserPg(input: {
  identifier: string;
  password: string;
}): Promise<{ user: PgUserProfile } | null> {
  const ident = input.identifier.trim().toLowerCase();
  const res = await queryPostgres<{
    id: string;
    email: string;
    phone: string | null;
    password_hash: string;
    full_name: string;
    preferred_currency: "EUR" | "USD" | "GBP" | "MZN";
    avatar_url: string | null;
    email_verified: number;
  }>(
    "SELECT id, email, phone, password_hash, full_name, preferred_currency, avatar_url, email_verified FROM users WHERE LOWER(email) = $1 OR phone = $2 LIMIT 1",
    [ident, input.identifier.trim()],
  );
  const row = res.rows[0];
  if (!row) return null;
  if (!verifyPassword(input.password, row.password_hash)) return null;

  return {
    user: {
      id: row.id,
      email: row.email,
      phone: row.phone,
      fullName: row.full_name,
      preferredCurrency: row.preferred_currency,
      avatarUrl: row.avatar_url,
      emailVerified: row.email_verified === 1,
    },
  };
}

export async function createSessionForUserPg(userId: string): Promise<{
  rawToken: string;
  expiresAt: string;
}> {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const sessionId = `ses_${crypto.randomUUID()}`;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();

  await queryPostgres(
    "INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at) VALUES ($1, $2, $3, $4, $5)",
    [sessionId, userId, tokenHash, expiresAt, now.toISOString()],
  );

  return { rawToken, expiresAt };
}

export async function getSessionByRawTokenPg(rawToken: string | undefined): Promise<{
  user: PgUserProfile;
  sessionId: string;
} | null> {
  if (!rawToken) return null;
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const res = await queryPostgres<{
    session_id: string;
    expires_at: string;
    id: string;
    email: string;
    phone: string | null;
    full_name: string;
    preferred_currency: "EUR" | "USD" | "GBP" | "MZN";
    avatar_url: string | null;
    email_verified: number;
  }>(
    `SELECT s.id AS session_id, s.expires_at, u.id, u.email, u.phone, u.full_name, u.preferred_currency, u.avatar_url, u.email_verified
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1
     LIMIT 1`,
    [tokenHash],
  );
  const row = res.rows[0];
  if (!row) return null;
  if (new Date(row.expires_at).getTime() <= Date.now()) return null;

  return {
    sessionId: row.session_id,
    user: {
      id: row.id,
      email: row.email,
      phone: row.phone,
      fullName: row.full_name,
      preferredCurrency: row.preferred_currency,
      avatarUrl: row.avatar_url,
      emailVerified: row.email_verified === 1,
    },
  };
}

export async function revokeSessionByRawTokenPg(rawToken: string | undefined): Promise<void> {
  if (!rawToken) return;
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  await queryPostgres(
    "UPDATE sessions SET revoked_at = $1 WHERE token_hash = $2 AND revoked_at IS NULL",
    [new Date().toISOString(), tokenHash],
  );
}
