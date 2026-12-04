import crypto from "node:crypto";
import type { PoolClient } from "pg";
import {
  EMAIL_OTP_MAX_ATTEMPTS,
  EMAIL_OTP_RESEND_COOLDOWN_SECONDS,
  EMAIL_OTP_TTL_MS,
  hashEmailOtpCode,
} from "../services/email-otp.service";
import {
  generateId,
  generateOpaqueToken,
  hashPassword,
  hashToken,
  parseDeviceLabel,
  signSessionToken,
  verifyPassword,
} from "../security/crypto";
import { parseIdentifier, phoneMatches } from "../identifier";
import { SUPPORTED_CURRENCIES, type CurrencyCode, type UserProfile, type SessionRecord } from "../types";
import { resolvePostgresConnectionString, withPostgresTransaction, queryPostgres } from "./postgres";

/**
 * Async identity repository backed by PostgreSQL.
 *
 * This is the durable counterpart of the synchronous SQLite code in
 * `auth.service`. It is selected explicitly (see `identityStoreIsPostgres`)
 * so a half-ported deployment can never silently serve users from two stores.
 */

const SESSION_SHORT_MS = 1000 * 60 * 60 * 12;
const SESSION_LONG_MS = 1000 * 60 * 60 * 24 * 14;

export function identityStoreIsPostgres(): boolean {
  if (process.env.WALK_IDENTITY_STORE !== "postgres") return false;
  return Boolean(resolvePostgresConnectionString().url);
}

function iso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  return value === null || value === undefined ? "" : String(value);
}

function isoOrNull(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  return iso(value);
}

type Row = Record<string, unknown>;

export function mapUserRow(row: Row): UserProfile {
  return {
    id: String(row.id),
    email: String(row.email),
    emailVerified: Boolean(row.email_verified),
    fullName: String(row.full_name),
    avatarUrl: row.avatar_url ? String(row.avatar_url) : null,
    phone: row.phone ? String(row.phone) : null,
    country: String(row.country),
    preferredLanguage: (row.preferred_language ? String(row.preferred_language) : "pt-PT") as UserProfile["preferredLanguage"],
    timezone: row.timezone ? String(row.timezone) : "Europe/Lisbon",
    displayCurrency: (row.display_currency ? String(row.display_currency) : "EUR") as CurrencyCode,
    hideBalancesDefault: Boolean(row.hide_balances_default),
    notifyTransactions: row.notify_transactions === undefined ? true : Boolean(row.notify_transactions),
    notifySecurity: row.notify_security === undefined ? true : Boolean(row.notify_security),
    notifyFxAlerts: Boolean(row.notify_fx_alerts),
    compactMode: Boolean(row.compact_mode),
    onboardingStep: Number(row.onboarding_step ?? 1),
    onboardingCompleted: Boolean(row.onboarding_completed),
    verificationStatus: String(row.verification_status ?? "demo_only") as UserProfile["verificationStatus"],
    dailyTransferLimitMinor: Number(row.daily_transfer_limit_minor ?? 500000),
    travelModeCountry: row.travel_mode_country ? String(row.travel_mode_country) : null,
    travelModeCurrency: row.travel_mode_currency ? (String(row.travel_mode_currency) as CurrencyCode) : null,
    marketingConsent: Boolean(row.marketing_consent),
    analyticsConsent: Boolean(row.analytics_consent),
    termsAcceptedAt: isoOrNull(row.terms_accepted_at),
    privacyAcceptedAt: isoOrNull(row.privacy_accepted_at),
    isDemoAccount: Boolean(row.is_demo_account),
    closedAt: isoOrNull(row.closed_at),
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at ?? row.created_at),
  };
}

function syntheticAccountNumber(currency: CurrencyCode, suffix: string): string {
  const prefix: Record<string, string> = {
    EUR: "DEMO-PT50-0092",
    USD: "DEMO-US29-0092",
    GBP: "DEMO-GB81-0092",
    MZN: "DEMO-MZ59-0092",
  };
  return `${prefix[currency] ?? "DEMO-EU00-0092"}-${suffix}`;
}

export async function pgFindUserByIdentifier(identifier: string): Promise<Row | null> {
  const parsed = parseIdentifier(identifier);
  if (!parsed) return null;

  if (parsed.kind === "email") {
    const result = await queryPostgres<Row>(
      "SELECT * FROM users WHERE lower(email) = $1 LIMIT 1",
      [parsed.value]
    );
    return result.rows[0] ?? null;
  }

  const result = await queryPostgres<Row>(
    "SELECT * FROM users WHERE phone IS NOT NULL AND phone <> ''"
  );
  const matches = result.rows.filter((row) =>
    phoneMatches(String(row.phone ?? ""), parsed.digits)
  );
  return matches.length === 1 ? matches[0] : null;
}

async function insertSession(
  client: PoolClient,
  params: {
    sessionId: string;
    userId: string;
    email: string;
    rememberMe: boolean;
    ipAddress: string;
    userAgent: string;
    now: Date;
  }
): Promise<{ rawToken: string; expiresAt: string }> {
  const expiresAtDate = new Date(
    params.now.getTime() + (params.rememberMe ? SESSION_LONG_MS : SESSION_SHORT_MS)
  );
  const expiresAt = expiresAtDate.toISOString();
  const rawToken = signSessionToken({
    sid: params.sessionId,
    uid: params.userId,
    email: params.email,
    exp: expiresAtDate.getTime(),
  });

  await client.query(
    `INSERT INTO sessions (
       id, user_id, token_hash, device_label, user_agent, ip_address,
       created_at, last_active_at, expires_at, revoked_at
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $7, $8, NULL)`,
    [
      params.sessionId,
      params.userId,
      hashToken(rawToken),
      parseDeviceLabel(params.userAgent),
      params.userAgent.slice(0, 240),
      params.ipAddress,
      params.now.toISOString(),
      expiresAt,
    ]
  );

  return { rawToken, expiresAt };
}

export async function pgRegisterUser(input: {
  fullName: string;
  email: string;
  phone?: string | null;
  password: string;
  country: string;
  ipAddress: string;
  userAgent: string;
}): Promise<{
  user: UserProfile;
  sessionToken: string;
  expiresAt: string;
  verificationTokenDev: string;
  otp: {
    alreadyVerified: boolean;
    email: string;
    fullName: string;
    rawOtpCode: string;
    expiresAt: string;
    cooldownSeconds: number;
  };
}> {
  const email = input.email.toLowerCase();
  const verificationTokenDev = generateOpaqueToken(24);
  const now = new Date();

  const { user, sessionToken, expiresAt, otp } = await withPostgresTransaction(async (client) => {
    const existing = await client.query("SELECT id FROM users WHERE lower(email) = lower($1) LIMIT 1", [email]);
    if (existing.rowCount) {
      throw new Error("Já existe uma conta registada com este endereço de e-mail.");
    }

    const userId = generateId("usr");

    await client.query(
      `INSERT INTO users (
         id, email, password_hash, email_verified, full_name, phone, country,
         display_currency, hide_balances_default, onboarding_step, onboarding_completed,
         verification_status, daily_transfer_limit_minor, marketing_consent, analytics_consent,
         terms_accepted_at, privacy_accepted_at, is_demo_account, created_at, updated_at
       ) VALUES ($1,$2,$3,false,$4,$5,$6,'EUR',false,1,false,'demo_only',500000,false,true,$7,$7,false,$7,$7)`,
      [
        userId,
        email,
        hashPassword(input.password),
        input.fullName,
        input.phone?.trim() ? input.phone.trim() : null,
        input.country,
        now.toISOString(),
      ]
    );

    for (const currency of SUPPORTED_CURRENCIES) {
      const accountId = generateId("acc");
      await client.query(
        `INSERT INTO accounts (id, user_id, currency, account_number, status, is_primary, created_at, updated_at)
         VALUES ($1,$2,$3,$4,'active',$5,$6,$6)`,
        [
          accountId,
          userId,
          currency,
          syntheticAccountNumber(currency, accountId.slice(-8).toUpperCase()),
          currency === "EUR",
          now.toISOString(),
        ]
      );
    }

    // Onboarding state lives in the same store as the identity: the KYC row and
    // the first e-mail OTP are written inside this transaction, so a failure
    // rolls everything back instead of leaving a code stranded in SQLite.
    await client.query(
      `INSERT INTO kyc_profiles (user_id, onboarding_stage, kyc_status, residence_country, created_at, updated_at)
       VALUES ($1, 'account_created', 'not_started', $2, $3, $3)
       ON CONFLICT (user_id) DO NOTHING`,
      [userId, input.country || "Portugal", now.toISOString()]
    );

    const rawOtpCode = crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");
    const otpSalt = generateOpaqueToken(16);
    const otpExpiresAt = new Date(now.getTime() + EMAIL_OTP_TTL_MS).toISOString();
    await client.query(
      `INSERT INTO email_otp_codes (
         id, user_id, email, code_salt, code_hash, attempts, max_attempts,
         expires_at, consumed_at, invalidated_at, created_at
       ) VALUES ($1,$2,$3,$4,$5,0,$6,$7,NULL,NULL,$8)`,
      [
        generateId("otp"),
        userId,
        email,
        otpSalt,
        hashEmailOtpCode(userId, email, otpSalt, rawOtpCode),
        EMAIL_OTP_MAX_ATTEMPTS,
        otpExpiresAt,
        now.toISOString(),
      ]
    );

    await client.query(
      `INSERT INTO email_verifications (id, user_id, token_hash, expires_at, used_at, created_at)
       VALUES ($1,$2,$3,$4,NULL,$5)`,
      [
        generateId("emv"),
        userId,
        hashToken(verificationTokenDev),
        new Date(now.getTime() + 24 * 3600 * 1000).toISOString(),
        now.toISOString(),
      ]
    );

    await client.query(
      `INSERT INTO notifications (id, user_id, category, title, body, read_at, action_href, created_at)
       VALUES ($1,$2,'system',$3,$4,NULL,'/onboarding',$5)`,
      [
        generateId("ntf"),
        userId,
        "Bem-vindo à WALK",
        "A tua conta foi criada com saldo inicial 0,00. Conclui o onboarding para configurar moeda e segurança.",
        now.toISOString(),
      ]
    );

    await client.query(
      `INSERT INTO security_events (id, user_id, event_type, severity, summary, ip_address, user_agent, created_at)
       VALUES ($1,$2,'user_registered','info',$3,$4,$5,$6)`,
      [
        generateId("sec"),
        userId,
        "Nova conta criada e sessão iniciada.",
        input.ipAddress,
        input.userAgent.slice(0, 200),
        now.toISOString(),
      ]
    );

    const sessionId = generateId("ses");
    const session = await insertSession(client, {
      sessionId,
      userId,
      email,
      rememberMe: true,
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
      now,
    });

    const row = await client.query("SELECT * FROM users WHERE id = $1", [userId]);
    return {
      user: mapUserRow(row.rows[0]),
      sessionToken: session.rawToken,
      expiresAt: session.expiresAt,
      otp: {
        alreadyVerified: false,
        email,
        fullName: input.fullName,
        rawOtpCode,
        expiresAt: otpExpiresAt,
        cooldownSeconds: EMAIL_OTP_RESEND_COOLDOWN_SECONDS,
      },
    };
  });

  await pgLogAuditEvent({
    userId: user.id,
    action: "auth.register",
    entityType: "user",
    entityId: user.id,
    status: "success",
    details: "Registo de utilizador e abertura de contas multimoeda EUR/USD/GBP/MZN.",
  });

  return { user, sessionToken, expiresAt, verificationTokenDev, otp };
}

export async function pgAuthenticateUser(input: {
  email: string;
  password: string;
  rememberMe: boolean;
  ipAddress: string;
  userAgent: string;
}): Promise<{ user: UserProfile; sessionToken: string; expiresAt: string }> {
  const row = await pgFindUserByIdentifier(input.email);

  if (!row || !verifyPassword(input.password, String(row.password_hash))) {
    if (row) {
      await pgLogSecurityEvent({
        userId: String(row.id),
        eventType: "login_failed",
        severity: "warning",
        summary: "Tentativa de início de sessão com credenciais incorretas.",
        ipAddress: input.ipAddress,
        userAgent: input.userAgent,
      });
    }
    throw new Error("E-mail/telefone ou palavra-passe incorretos.");
  }

  if (row.closed_at) {
    throw new Error("Esta conta foi encerrada e não permite novos inícios de sessão.");
  }

  const user = mapUserRow(row);
  const now = new Date();

  const session = await withPostgresTransaction(async (client) =>
    insertSession(client, {
      sessionId: generateId("ses"),
      userId: user.id,
      email: user.email,
      rememberMe: input.rememberMe,
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
      now,
    })
  );

  await pgLogSecurityEvent({
    userId: user.id,
    eventType: "login_success",
    severity: "info",
    summary: `Sessão iniciada em ${parseDeviceLabel(input.userAgent)}.`,
    ipAddress: input.ipAddress,
    userAgent: input.userAgent,
  });

  return { user, sessionToken: session.rawToken, expiresAt: session.expiresAt };
}

export async function pgSessionByRawToken(
  rawToken: string | undefined | null
): Promise<{ user: UserProfile; sessionId: string } | null> {
  if (!rawToken) return null;

  const result = await queryPostgres<Row>(
    `SELECT s.id AS session_id, s.expires_at, s.revoked_at, u.*
       FROM sessions s
       JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = $1
      LIMIT 1`,
    [hashToken(rawToken)]
  );

  const row = result.rows[0];
  if (!row) return null;
  if (row.revoked_at) return null;
  if (row.closed_at) return null;
  if (Date.parse(iso(row.expires_at)) <= Date.now()) return null;

  await queryPostgres("UPDATE sessions SET last_active_at = NOW() WHERE id = $1", [
    String(row.session_id),
  ]);

  return { user: mapUserRow(row), sessionId: String(row.session_id) };
}

export async function pgRevokeSessionByRawToken(rawToken: string | undefined): Promise<void> {
  if (!rawToken) return;
  await queryPostgres(
    "UPDATE sessions SET revoked_at = NOW() WHERE token_hash = $1 AND revoked_at IS NULL",
    [hashToken(rawToken)]
  );
}

export async function pgListUserSessions(
  userId: string,
  currentSessionId?: string
): Promise<SessionRecord[]> {
  const result = await queryPostgres<Row>(
    `SELECT * FROM sessions
      WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > NOW()
      ORDER BY last_active_at DESC`,
    [userId]
  );

  return result.rows.map((row) => ({
    id: String(row.id),
    userId: String(row.user_id),
    deviceLabel: String(row.device_label ?? "Sessão Web"),
    userAgent: String(row.user_agent ?? ""),
    ipAddress: String(row.ip_address ?? ""),
    createdAt: iso(row.created_at),
    lastActiveAt: iso(row.last_active_at),
    expiresAt: iso(row.expires_at),
    revokedAt: isoOrNull(row.revoked_at),
    isCurrent: currentSessionId ? String(row.id) === currentSessionId : false,
  }));
}

export async function pgRevokeUserSession(
  userId: string,
  sessionIdToRevoke: string
): Promise<boolean> {
  const result = await queryPostgres(
    "UPDATE sessions SET revoked_at = NOW() WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL",
    [sessionIdToRevoke, userId]
  );
  if (!result.rowCount) return false;

  await pgLogSecurityEvent({
    userId,
    eventType: "session_revoked",
    severity: "info",
    summary: `Sessão ${sessionIdToRevoke} encerrada manualmente pelo utilizador.`,
    ipAddress: "0.0.0.0",
    userAgent: "WALK Session Manager",
  });
  return true;
}

export async function pgRevokeAllOtherSessions(
  userId: string,
  currentSessionId: string
): Promise<number> {
  const result = await queryPostgres(
    "UPDATE sessions SET revoked_at = NOW() WHERE user_id = $1 AND id <> $2 AND revoked_at IS NULL",
    [userId, currentSessionId]
  );
  const count = result.rowCount ?? 0;

  await pgLogSecurityEvent({
    userId,
    eventType: "sessions_revoked_bulk",
    severity: "warning",
    summary: `Encerradas ${count} outras sessões ativas em dispositivos autorizados.`,
    ipAddress: "0.0.0.0",
    userAgent: "WALK Session Manager",
  });
  return count;
}

export async function pgLogSecurityEvent(params: {
  userId: string;
  eventType: string;
  severity: "info" | "warning" | "critical";
  summary: string;
  ipAddress: string;
  userAgent: string;
}): Promise<void> {
  await queryPostgres(
    `INSERT INTO security_events (id, user_id, event_type, severity, summary, ip_address, user_agent, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,NOW())`,
    [
      generateId("sec"),
      params.userId,
      params.eventType,
      params.severity,
      params.summary,
      params.ipAddress,
      params.userAgent.slice(0, 200),
    ]
  );
}

export async function pgLogAuditEvent(params: {
  userId: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  status: "success" | "failure" | "pending";
  details: string;
}): Promise<void> {
  await queryPostgres(
    `INSERT INTO audit_events (id, user_id, action, entity_type, entity_id, status, details, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,NOW())`,
    [
      generateId("aud"),
      params.userId,
      params.action,
      params.entityType,
      params.entityId ?? null,
      params.status,
      params.details,
    ]
  );
}
