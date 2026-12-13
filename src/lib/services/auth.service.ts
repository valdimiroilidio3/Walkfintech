import { cookies } from "next/headers";
import { getDb, runInTransaction } from "../db";
import { parseIdentifier, phoneMatches } from "../identifier";
import { createDefaultAccountsForUser, ensureDemoSeeded } from "../db/seed";
import {
  generateId,
  generateOpaqueToken,
  hashPassword,
  hashToken,
  parseDeviceLabel,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from "../security/crypto";
import type {
  CurrencyCode,
  LanguageCode,
  SessionRecord,
  UserProfile,
  VerificationStatus,
  WebAuthnCredentialRecord,
} from "../types";

export class AuthError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly statusCode = 400
  ) {
    super(message);
    this.name = "AuthError";
  }
}

export const SESSION_COOKIE_NAME = "walk_session";
const SESSION_SHORT_MS = 1000 * 60 * 60 * 12; // 12 hours
const SESSION_LONG_MS = 1000 * 60 * 60 * 24 * 14; // 14 days

function mapUserRow(row: Record<string, unknown>): UserProfile {
  return {
    id: String(row.id),
    email: String(row.email),
    emailVerified: Boolean(row.email_verified),
    fullName: String(row.full_name),
    avatarUrl: row.avatar_url ? String(row.avatar_url) : null,
    phone: row.phone ? String(row.phone) : null,
    country: String(row.country),
    preferredLanguage: (row.preferred_language
      ? String(row.preferred_language)
      : "pt-PT") as LanguageCode,
    timezone: row.timezone ? String(row.timezone) : "Europe/Lisbon",
    displayCurrency: String(row.display_currency) as CurrencyCode,
    hideBalancesDefault: Boolean(row.hide_balances_default),
    notifyTransactions:
      row.notify_transactions === undefined ? true : Boolean(row.notify_transactions),
    notifySecurity:
      row.notify_security === undefined ? true : Boolean(row.notify_security),
    notifyFxAlerts: Boolean(row.notify_fx_alerts),
    compactMode: Boolean(row.compact_mode),
    onboardingStep: Number(row.onboarding_step),
    onboardingCompleted: Boolean(row.onboarding_completed),
    verificationStatus: String(row.verification_status) as VerificationStatus,
    dailyTransferLimitMinor: Number(row.daily_transfer_limit_minor),
    travelModeCountry: row.travel_mode_country ? String(row.travel_mode_country) : null,
    travelModeCurrency: row.travel_mode_currency
      ? (String(row.travel_mode_currency) as CurrencyCode)
      : null,
    marketingConsent: Boolean(row.marketing_consent),
    analyticsConsent: Boolean(row.analytics_consent),
    termsAcceptedAt: row.terms_accepted_at ? String(row.terms_accepted_at) : null,
    privacyAcceptedAt: row.privacy_accepted_at ? String(row.privacy_accepted_at) : null,
    isDemoAccount: Boolean(row.is_demo_account),
    closedAt: row.closed_at ? String(row.closed_at) : null,
    createdAt: String(row.created_at),
    updatedAt: row.updated_at ? String(row.updated_at) : String(row.created_at),
  };
}

export function logSecurityEvent(params: {
  userId: string;
  eventType: string;
  severity: "info" | "warning" | "critical";
  summary: string;
  ipAddress: string;
  userAgent: string;
}): void {
  const db = getDb();
  const nowIso = new Date().toISOString();
  db.prepare(`
    INSERT INTO security_events (id, user_id, event_type, severity, summary, ip_address, user_agent, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    generateId("sec"),
    params.userId,
    params.eventType,
    params.severity,
    params.summary,
    params.ipAddress,
    params.userAgent.slice(0, 200),
    nowIso
  );

  const notifiableEvents = new Set([
    "password_changed",
    "sessions_revoked_all",
    "passkey_registered",
    "passkey_removed",
  ]);
  if (notifiableEvents.has(params.eventType)) {
    const pref = db
      .prepare("SELECT notify_security FROM users WHERE id = ?")
      .get(params.userId) as { notify_security?: number } | undefined;
    if (pref?.notify_security === undefined || Boolean(pref.notify_security)) {
      db.prepare(`
        INSERT INTO notifications (id, user_id, category, title, body, read_at, action_href, created_at)
        VALUES (?, ?, 'security', ?, ?, NULL, '/app/seguranca', ?)
      `).run(
        generateId("ntf"),
        params.userId,
        "Alerta de segurança da conta",
        params.summary,
        nowIso
      );
    }
  }
}

export function logAuditEvent(params: {
  userId: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  status: "success" | "failure" | "pending";
  details: string;
}): void {
  const db = getDb();
  db.prepare(`
    INSERT INTO audit_events (id, user_id, action, entity_type, entity_id, status, details, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    generateId("aud"),
    params.userId,
    params.action,
    params.entityType,
    params.entityId ?? null,
    params.status,
    params.details,
    new Date().toISOString()
  );
}

export function createSessionForUser(params: {
  userId: string;
  rememberMe: boolean;
  ipAddress: string;
  userAgent: string;
}): { rawToken: string; sessionId: string; expiresAt: string } {
  const db = getDb();
  const userRow = db
    .prepare("SELECT email FROM users WHERE id = ?")
    .get(params.userId);
  const email = userRow?.email ? String(userRow.email) : "";

  const sessionId = generateId("ses");
  const now = new Date();
  const expiresAtDate = new Date(
    now.getTime() + (params.rememberMe ? SESSION_LONG_MS : SESSION_SHORT_MS)
  );
  const expiresAt = expiresAtDate.toISOString();
  const rawToken = signSessionToken({
    sid: sessionId,
    uid: params.userId,
    email,
    exp: expiresAtDate.getTime(),
  });
  const tokenHash = hashToken(rawToken);

  db.prepare(`
    INSERT INTO sessions (
      id, user_id, token_hash, device_label, user_agent, ip_address,
      created_at, last_active_at, expires_at, revoked_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)
  `).run(
    sessionId,
    params.userId,
    tokenHash,
    parseDeviceLabel(params.userAgent),
    params.userAgent.slice(0, 240),
    params.ipAddress,
    now.toISOString(),
    now.toISOString(),
    expiresAt
  );

  return { rawToken, sessionId, expiresAt };
}

function findUserRowByEmailOrPhone(
  identifier: string
): Record<string, unknown> | undefined {
  const db = getDb();
  const parsed = parseIdentifier(identifier);
  if (!parsed) return undefined;

  if (parsed.kind === "email") {
    return db
      .prepare("SELECT * FROM users WHERE lower(email) = ?")
      .get(parsed.value);
  }

  // Stored as "+351 912 345 678" by one user and typed as "912345678" by the
  // next: compare canonical digits and accept a country-code-less match only
  // when it is unambiguous.
  const rows = db
    .prepare("SELECT * FROM users WHERE phone IS NOT NULL AND phone != ''")
    .all();
  const matches = rows.filter((r) =>
    phoneMatches(String(r.phone || ""), parsed.digits)
  );
  return matches.length === 1 ? matches[0] : undefined;
}

export function registerUser(input: {
  fullName: string;
  email: string;
  phone?: string | null;
  password: string;
  country: string;
  ipAddress: string;
  userAgent: string;
}): {
  user: UserProfile;
  sessionToken: string;
  expiresAt: string;
  verificationTokenDev: string;
} {
  ensureDemoSeeded();
  const db = getDb();
  const existing = db
    .prepare("SELECT id FROM users WHERE email = ?")
    .get(input.email.toLowerCase());

  if (existing) {
    throw new Error("Já existe uma conta registada com este endereço de e-mail.");
  }

  const normalizedPhone = input.phone?.trim() ? input.phone.trim() : null;
  const verificationTokenDev = generateOpaqueToken(24);

  const user = runInTransaction((tx) => {
    const now = new Date().toISOString();
    const userId = generateId("usr");
    const passwordHash = hashPassword(input.password);

    tx.prepare(`
      INSERT INTO users (
        id, email, password_hash, email_verified, full_name, phone, country,
        display_currency, hide_balances_default, onboarding_step, onboarding_completed,
        verification_status, daily_transfer_limit_minor, travel_mode_country,
        travel_mode_currency, marketing_consent, analytics_consent,
        terms_accepted_at, privacy_accepted_at, is_demo_account, created_at, updated_at
      ) VALUES (?, ?, ?, 0, ?, ?, ?, 'EUR', 0, 1, 0, 'demo_only', 500000, NULL, NULL, 0, 1, ?, ?, 0, ?, ?)
    `).run(
      userId,
      input.email.toLowerCase(),
      passwordHash,
      input.fullName,
      normalizedPhone,
      input.country,
      now,
      now,
      now,
      now
    );

    createDefaultAccountsForUser(tx, userId, "EUR", now);

    // Create email verification token (24h expiry)
    const verifyExpires = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
    tx.prepare(`
      INSERT INTO email_verifications (id, user_id, token_hash, expires_at, used_at, created_at)
      VALUES (?, ?, ?, ?, NULL, ?)
    `).run(generateId("emv"), userId, hashToken(verificationTokenDev), verifyExpires, now);

    // Welcome notification
    tx.prepare(`
      INSERT INTO notifications (id, user_id, category, title, body, read_at, action_href, created_at)
      VALUES (?, ?, 'system', ?, ?, NULL, '/onboarding', ?)
    `).run(
      generateId("ntf"),
      userId,
      "Bem-vindo à WALK",
      "A tua conta em ambiente de demonstração foi criada com saldo inicial 0,00. Conclui o onboarding para configurar moeda e segurança.",
      now
    );

    const row = tx.prepare("SELECT * FROM users WHERE id = ?").get(userId)!;
    return mapUserRow(row);
  });

  const session = createSessionForUser({
    userId: user.id,
    rememberMe: true,
    ipAddress: input.ipAddress,
    userAgent: input.userAgent,
  });

  logSecurityEvent({
    userId: user.id,
    eventType: "user_registered",
    severity: "info",
    summary: "Nova conta criada e sessão iniciada.",
    ipAddress: input.ipAddress,
    userAgent: input.userAgent,
  });

  logAuditEvent({
    userId: user.id,
    action: "auth.register",
    entityType: "user",
    entityId: user.id,
    status: "success",
    details: "Registo de utilizador e abertura de contas multimoeda EUR/USD/GBP/MZN.",
  });

  return {
    user,
    sessionToken: session.rawToken,
    expiresAt: session.expiresAt,
    verificationTokenDev,
  };
}

export function authenticateUser(input: {
  email: string;
  password: string;
  rememberMe: boolean;
  ipAddress: string;
  userAgent: string;
}): { user: UserProfile; sessionToken: string; expiresAt: string } {
  ensureDemoSeeded();
  const row = findUserRowByEmailOrPhone(input.email);

  if (!row || !verifyPassword(input.password, String(row.password_hash))) {
    if (row) {
      logSecurityEvent({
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
    throw new Error(
      "Esta conta foi encerrada e não permite novos inícios de sessão."
    );
  }

  const user = mapUserRow(row);
  const session = createSessionForUser({
    userId: user.id,
    rememberMe: input.rememberMe,
    ipAddress: input.ipAddress,
    userAgent: input.userAgent,
  });

  logSecurityEvent({
    userId: user.id,
    eventType: "login_success",
    severity: "info",
    summary: `Sessão iniciada em ${parseDeviceLabel(input.userAgent)}.`,
    ipAddress: input.ipAddress,
    userAgent: input.userAgent,
  });

  return {
    user,
    sessionToken: session.rawToken,
    expiresAt: session.expiresAt,
  };
}

export function getSessionByRawToken(
  rawToken: string | undefined | null
): { user: UserProfile; sessionId: string } | null {
  if (!rawToken) return null;
  ensureDemoSeeded();
  const db = getDb();
  const tokenHash = hashToken(rawToken);
  const nowIso = new Date().toISOString();

  const row = db
    .prepare(`
      SELECT s.id as session_id, s.expires_at, s.revoked_at, u.*
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ?
    `)
    .get(tokenHash);

  if (row) {
    if (row.revoked_at) return null;
    if (row.closed_at) return null;
    if (Date.parse(String(row.expires_at)) <= Date.now()) return null;

    // Touch last_active_at
    db.prepare("UPDATE sessions SET last_active_at = ? WHERE id = ?").run(
      nowIso,
      String(row.session_id)
    );

    return {
      user: mapUserRow(row),
      sessionId: String(row.session_id),
    };
  }

  // Stateless HMAC-signed session continuity for ephemeral serverless instances
  // (e.g. separate Vercel route containers sharing /tmp SQLite in demo mode).
  const verified = verifySessionToken(rawToken);
  if (!verified) return null;

  const existingById = db
    .prepare("SELECT revoked_at FROM sessions WHERE id = ?")
    .get(verified.sid);
  if (existingById?.revoked_at) return null;

  const userRow =
    db.prepare("SELECT * FROM users WHERE id = ?").get(verified.uid) ||
    (verified.email
      ? db
          .prepare("SELECT * FROM users WHERE email = ?")
          .get(verified.email.toLowerCase())
      : undefined);

  if (!userRow || userRow.closed_at) return null;

  const userId = String(userRow.id);
  const expiresIso = new Date(verified.exp).toISOString();
  db.prepare(`
    INSERT OR IGNORE INTO sessions (
      id, user_id, token_hash, device_label, user_agent, ip_address,
      created_at, last_active_at, expires_at, revoked_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)
  `).run(
    verified.sid,
    userId,
    tokenHash,
    "Sessão Web Verificada",
    "WALK Serverless Session",
    "0.0.0.0",
    nowIso,
    nowIso,
    expiresIso
  );

  return {
    user: mapUserRow(userRow),
    sessionId: verified.sid,
  };
}

export async function getAuthenticatedContext(): Promise<{
  user: UserProfile;
  sessionId: string;
} | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const { resolvePostgresConnectionString } = await import("@/lib/db/postgres");
  if (resolvePostgresConnectionString().url) {
    const { getSessionByRawTokenPg } = await import("@/lib/services/auth-pg.service");
    const pgSession = await getSessionByRawTokenPg(rawToken);
    if (pgSession) {
      const [firstName = "Utilizador", ...restName] = (pgSession.user.fullName || "Utilizador").trim().split(/\s+/);
      return {
        sessionId: pgSession.sessionId,
        user: {
          ...pgSession.user,
          firstName,
          lastName: restName.join(" "),
          role: "user",
          preferredCurrency: pgSession.user.preferredCurrency,
          displayCurrency: pgSession.user.preferredCurrency,
          onboardingCompleted: true,
          onboardingStep: "done",
          kycStatus: "approved",
          pinSet: false,
        } as unknown as UserProfile,
      };
    }
    return null;
  }
  return getSessionByRawToken(rawToken);
}

export function revokeSessionByRawToken(rawToken: string | undefined): void {
  if (!rawToken) return;
  const db = getDb();
  const tokenHash = hashToken(rawToken);
  const nowIso = new Date().toISOString();
  const res = db
    .prepare("UPDATE sessions SET revoked_at = ? WHERE token_hash = ?")
    .run(nowIso, tokenHash);

  if (Number(res.changes) === 0) {
    const verified = verifySessionToken(rawToken);
    if (verified) {
      ensureDemoSeeded();
      const userRow =
        db.prepare("SELECT id FROM users WHERE id = ?").get(verified.uid) ||
        (verified.email
          ? db
              .prepare("SELECT id FROM users WHERE email = ?")
              .get(verified.email.toLowerCase())
          : undefined);
      if (userRow) {
        db.prepare(`
          INSERT OR REPLACE INTO sessions (
            id, user_id, token_hash, device_label, user_agent, ip_address,
            created_at, last_active_at, expires_at, revoked_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          verified.sid,
          String(userRow.id),
          tokenHash,
          "Sessão Encerrada",
          "WALK Revoked Session",
          "0.0.0.0",
          nowIso,
          nowIso,
          new Date(verified.exp).toISOString(),
          nowIso
        );
      }
    }
  }
}

export function listUserSessions(
  userId: string,
  currentSessionId?: string
): SessionRecord[] {
  const db = getDb();
  const rows = db
    .prepare(`
      SELECT * FROM sessions
      WHERE user_id = ? AND revoked_at IS NULL AND expires_at > ?
      ORDER BY last_active_at DESC
    `)
    .all(userId, new Date().toISOString());

  return rows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    deviceLabel: String(r.device_label),
    userAgent: String(r.user_agent),
    ipAddress: String(r.ip_address),
    createdAt: String(r.created_at),
    lastActiveAt: String(r.last_active_at),
    expiresAt: String(r.expires_at),
    revokedAt: r.revoked_at ? String(r.revoked_at) : null,
    isCurrent: currentSessionId ? String(r.id) === currentSessionId : false,
  }));
}

export function revokeUserSession(
  userId: string,
  sessionIdToRevoke: string,
  ipAddress: string,
  userAgent: string
): boolean {
  const db = getDb();
  const result = db
    .prepare("UPDATE sessions SET revoked_at = ? WHERE id = ? AND user_id = ?")
    .run(new Date().toISOString(), sessionIdToRevoke, userId);

  if (Number(result.changes) > 0) {
    logSecurityEvent({
      userId,
      eventType: "session_revoked",
      severity: "info",
      summary: `Sessão ${sessionIdToRevoke} encerrada manualmente pelo utilizador.`,
      ipAddress,
      userAgent,
    });
    return true;
  }
  return false;
}

export function revokeAllOtherSessions(
  userId: string,
  currentSessionId: string,
  ipAddress: string,
  userAgent: string
): number {
  const db = getDb();
  const result = db
    .prepare(
      "UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND id != ? AND revoked_at IS NULL"
    )
    .run(new Date().toISOString(), userId, currentSessionId);

  const count = Number(result.changes);
  logSecurityEvent({
    userId,
    eventType: "sessions_revoked_bulk",
    severity: "warning",
    summary: `Encerradas ${count} outras sessões ativas em dispositivos autorizados.`,
    ipAddress,
    userAgent,
  });
  return count;
}

export function createPasswordReset(
  email: string,
  ipAddress: string,
  userAgent: string
): {
  devResetToken: string | null;
  recipientName: string | null;
  recipientEmail: string | null;
  userId: string | null;
} {
  ensureDemoSeeded();
  const db = getDb();
  const userRow = findUserRowByEmailOrPhone(email);

  // Never disclose whether an account exists in public API responses.
  if (!userRow || userRow.closed_at) {
    return {
      devResetToken: null,
      recipientName: null,
      recipientEmail: null,
      userId: null,
    };
  }

  const userId = String(userRow.id);
  const recipientName = String(userRow.full_name || "Cliente WALK");
  const recipientEmail = String(userRow.email);
  const rawToken = generateOpaqueToken(24);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 30 * 60 * 1000).toISOString();

  // Invalidate any previous unused password reset tokens for this user
  db.prepare(
    "UPDATE password_resets SET used_at = ? WHERE user_id = ? AND used_at IS NULL"
  ).run(now.toISOString(), userId);

  db.prepare(`
    INSERT INTO password_resets (id, user_id, token_hash, expires_at, used_at, created_at)
    VALUES (?, ?, ?, ?, NULL, ?)
  `).run(generateId("pwr"), userId, hashToken(rawToken), expiresAt, now.toISOString());

  logSecurityEvent({
    userId,
    eventType: "password_reset_requested",
    severity: "warning",
    summary: "Pedido de recuperação de palavra-passe registado.",
    ipAddress,
    userAgent,
  });

  return {
    devResetToken: rawToken,
    recipientName,
    recipientEmail,
    userId,
  };
}

export function executePasswordReset(
  rawToken: string,
  newPassword: string,
  ipAddress: string,
  userAgent: string
): {
  userId: string;
  email: string;
  fullName: string;
  changedAt: string;
} {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM password_resets WHERE token_hash = ?")
    .get(hashToken(rawToken));

  if (!row || row.used_at || Date.parse(String(row.expires_at)) <= Date.now()) {
    throw new Error("O link de recuperação é inválido ou já expirou.");
  }

  const userId = String(row.user_id);
  const userRow = db
    .prepare("SELECT email, full_name FROM users WHERE id = ?")
    .get(userId) as { email?: string; full_name?: string } | undefined;
  const now = new Date().toISOString();

  runInTransaction((tx) => {
    tx.prepare("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?").run(
      hashPassword(newPassword),
      now,
      userId
    );
    tx.prepare("UPDATE password_resets SET used_at = ? WHERE id = ?").run(
      now,
      String(row.id)
    );
    // Revoke existing sessions and quick-access PIN credentials on password reset
    tx.prepare("UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL").run(
      now,
      userId
    );
    tx.prepare("UPDATE pin_credentials SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL").run(
      now,
      userId
    );
  });

  logSecurityEvent({
    userId,
    eventType: "password_reset_completed",
    severity: "critical",
    summary: "Palavra-passe redefinida com sucesso; todas as sessões anteriores foram encerradas.",
    ipAddress,
    userAgent,
  });

  return {
    userId,
    email: String(userRow?.email || ""),
    fullName: String(userRow?.full_name || "Cliente WALK"),
    changedAt: now,
  };
}

export function verifyEmailByToken(rawToken: string): {
  verified: boolean;
  userId: string;
  email: string;
  fullName: string;
  wasAlreadyVerified: boolean;
} {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM email_verifications WHERE token_hash = ?")
    .get(hashToken(rawToken));

  if (!row || row.used_at || Date.parse(String(row.expires_at)) <= Date.now()) {
    throw new Error("Código de verificação inválido ou expirado.");
  }

  const now = new Date().toISOString();
  const userId = String(row.user_id);
  const userRow = db
    .prepare("SELECT email, full_name, email_verified FROM users WHERE id = ?")
    .get(userId) as
    | { email?: string; full_name?: string; email_verified?: number }
    | undefined;
  const wasAlreadyVerified = Boolean(userRow?.email_verified);

  runInTransaction((tx) => {
    tx.prepare("UPDATE users SET email_verified = 1, updated_at = ? WHERE id = ?").run(
      now,
      userId
    );
    tx.prepare("UPDATE email_verifications SET used_at = ? WHERE id = ?").run(
      now,
      String(row.id)
    );
    tx.prepare(
      "UPDATE email_otp_codes SET invalidated_at = ? WHERE user_id = ? AND consumed_at IS NULL AND invalidated_at IS NULL"
    ).run(now, userId);

    const existingKyc = tx
      .prepare("SELECT onboarding_stage FROM kyc_profiles WHERE user_id = ?")
      .get(userId) as { onboarding_stage: string } | undefined;

    if (!existingKyc) {
      tx.prepare(
        `INSERT INTO kyc_profiles (user_id, onboarding_stage, kyc_status, created_at, updated_at)
         VALUES (?, 'email_verified', 'not_started', ?, ?)`
      ).run(userId, now, now);
    } else if (existingKyc.onboarding_stage === "account_created") {
      tx.prepare(
        "UPDATE kyc_profiles SET onboarding_stage = 'email_verified', updated_at = ? WHERE user_id = ?"
      ).run(now, userId);
    }
  });

  return {
    verified: true,
    userId,
    email: String(userRow?.email || ""),
    fullName: String(userRow?.full_name || "Cliente WALK"),
    wasAlreadyVerified,
  };
}

export function resendEmailVerificationByEmail(params: {
  email: string;
  ipAddress: string;
  userAgent: string;
}): {
  shouldSend: boolean;
  userId: string | null;
  rawToken: string | null;
  email: string | null;
  fullName: string | null;
} {
  ensureDemoSeeded();
  const db = getDb();
  const normalizedEmail = params.email.trim().toLowerCase();
  const row = db
    .prepare(
      "SELECT id, email, full_name, email_verified, closed_at FROM users WHERE email = ?"
    )
    .get(normalizedEmail);

  // Silent no-op to prevent account enumeration
  if (!row || row.closed_at || Boolean(row.email_verified)) {
    return {
      shouldSend: false,
      userId: null,
      rawToken: null,
      email: null,
      fullName: null,
    };
  }

  const userId = String(row.id);
  const email = String(row.email);
  const fullName = String(row.full_name || "Cliente WALK");
  const rawToken = generateOpaqueToken(24);
  const nowIso = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

  runInTransaction((tx) => {
    tx.prepare(
      "UPDATE email_verifications SET used_at = ? WHERE user_id = ? AND used_at IS NULL"
    ).run(nowIso, userId);

    tx.prepare(
      `INSERT INTO email_verifications (id, user_id, token_hash, expires_at, used_at, created_at)
       VALUES (?, ?, ?, ?, NULL, ?)`
    ).run(generateId("emv"), userId, hashToken(rawToken), expiresAt, nowIso);
  });

  logSecurityEvent({
    userId,
    eventType: "email_verification_resent",
    severity: "info",
    summary: "Novo pedido de verificação de e-mail gerado.",
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
  });

  return {
    shouldSend: true,
    userId,
    rawToken,
    email,
    fullName,
  };
}

export function resendEmailVerification(params: {
  userId: string;
  ipAddress: string;
  userAgent: string;
}): {
  alreadyVerified: boolean;
  rawToken: string | null;
  email: string;
  fullName: string;
} {
  const db = getDb();
  const row = db
    .prepare("SELECT id, email, full_name, email_verified, closed_at FROM users WHERE id = ?")
    .get(params.userId);

  if (!row || row.closed_at) {
    throw new AuthError("user_not_found", "Conta não encontrada.", 404);
  }

  const email = String(row.email);
  const fullName = String(row.full_name);

  if (Boolean(row.email_verified)) {
    return {
      alreadyVerified: true,
      rawToken: null,
      email,
      fullName,
    };
  }

  const rawToken = generateOpaqueToken(24);
  const now = new Date();
  const nowIso = now.toISOString();
  const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();

  runInTransaction((tx) => {
    tx.prepare(
      "UPDATE email_verifications SET used_at = ? WHERE user_id = ? AND used_at IS NULL"
    ).run(nowIso, params.userId);

    tx.prepare(
      `INSERT INTO email_verifications (id, user_id, token_hash, expires_at, used_at, created_at)
       VALUES (?, ?, ?, ?, NULL, ?)`
    ).run(generateId("emv"), params.userId, hashToken(rawToken), expiresAt, nowIso);
  });

  logSecurityEvent({
    userId: params.userId,
    eventType: "email_verification_resent",
    severity: "info",
    summary: "Novo código de verificação de e-mail gerado.",
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
  });

  return {
    alreadyVerified: false,
    rawToken,
    email,
    fullName,
  };
}

export function changeUserPassword(params: {
  userId: string;
  currentPassword: string;
  newPassword: string;
  currentSessionId: string;
  ipAddress: string;
  userAgent: string;
}): {
  userId: string;
  email: string;
  fullName: string;
  changedAt: string;
} {
  const db = getDb();
  const row = db
    .prepare("SELECT password_hash, email, full_name FROM users WHERE id = ?")
    .get(params.userId);

  if (!row || !verifyPassword(params.currentPassword, String(row.password_hash))) {
    throw new Error("A palavra-passe atual está incorreta.");
  }

  const now = new Date().toISOString();
  runInTransaction((tx) => {
    tx.prepare("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?").run(
      hashPassword(params.newPassword),
      now,
      params.userId
    );
    tx.prepare(
      "UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND id != ? AND revoked_at IS NULL"
    ).run(now, params.userId, params.currentSessionId);
    tx.prepare(
      "UPDATE pin_credentials SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL"
    ).run(now, params.userId);
  });

  logSecurityEvent({
    userId: params.userId,
    eventType: "password_changed",
    severity: "critical",
    summary: "Palavra-passe alterada com sucesso; outras sessões foram encerradas.",
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
  });

  return {
    userId: params.userId,
    email: String(row.email || ""),
    fullName: String(row.full_name || "Cliente WALK"),
    changedAt: now,
  };
}

// WebAuthn / Passkey server-side challenge & credential storage
export function issueWebAuthnChallenge(
  userId: string | null,
  kind: "registration" | "authentication"
): { challenge: string; expiresAt: string } {
  const db = getDb();
  const challenge = generateOpaqueToken(32);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 5 * 60 * 1000).toISOString();

  db.prepare(`
    INSERT INTO webauthn_challenges (id, user_id, challenge, kind, expires_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(generateId("wch"), userId, challenge, kind, expiresAt, now.toISOString());

  return { challenge, expiresAt };
}

export function saveWebAuthnCredential(params: {
  userId: string;
  challenge: string;
  credentialId: string;
  publicKeyB64: string;
  label: string;
  ipAddress: string;
  userAgent: string;
}): WebAuthnCredentialRecord {
  const db = getDb();
  const chRow = db
    .prepare(
      "SELECT * FROM webauthn_challenges WHERE challenge = ? AND user_id = ? AND kind = 'registration'"
    )
    .get(params.challenge, params.userId);

  if (!chRow || Date.parse(String(chRow.expires_at)) <= Date.now()) {
    throw new Error("Desafio WebAuthn expirado ou inválido.");
  }

  const id = generateId("wcred");
  const now = new Date().toISOString();

  runInTransaction((tx) => {
    tx.prepare("DELETE FROM webauthn_challenges WHERE id = ?").run(String(chRow.id));
    tx.prepare(`
      INSERT INTO webauthn_credentials (id, user_id, credential_id, public_key_b64, label, created_at, last_used_at)
      VALUES (?, ?, ?, ?, ?, ?, NULL)
    `).run(id, params.userId, params.credentialId, params.publicKeyB64, params.label, now);
  });

  logSecurityEvent({
    userId: params.userId,
    eventType: "passkey_registered",
    severity: "info",
    summary: `Passkey WebAuthn registada: ${params.label}.`,
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
  });

  return {
    id,
    credentialId: params.credentialId,
    label: params.label,
    createdAt: now,
    lastUsedAt: null,
  };
}

export function listWebAuthnCredentials(userId: string): WebAuthnCredentialRecord[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM webauthn_credentials WHERE user_id = ? ORDER BY created_at DESC")
    .all(userId);
  return rows.map((r) => ({
    id: String(r.id),
    credentialId: String(r.credential_id),
    label: String(r.label),
    createdAt: String(r.created_at),
    lastUsedAt: r.last_used_at ? String(r.last_used_at) : null,
  }));
}

export function deleteWebAuthnCredential(
  userId: string,
  id: string,
  ipAddress: string,
  userAgent: string
): boolean {
  const db = getDb();
  const res = db
    .prepare("DELETE FROM webauthn_credentials WHERE id = ? AND user_id = ?")
    .run(id, userId);
  if (Number(res.changes) > 0) {
    logSecurityEvent({
      userId,
      eventType: "passkey_removed",
      severity: "warning",
      summary: "Passkey WebAuthn removida da conta.",
      ipAddress,
      userAgent,
    });
    return true;
  }
  return false;
}

export function getUserProfileById(userId: string): UserProfile | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
  return row ? mapUserRow(row) : null;
}

export function updateOnboardingProgress(
  userId: string,
  input: {
    step: number;
    fullName?: string;
    phone?: string | null;
    country?: string;
    displayCurrency?: CurrencyCode;
    dailyTransferLimitMinor?: number;
    marketingConsent?: boolean;
    analyticsConsent?: boolean;
    complete?: boolean;
  }
): UserProfile {
  const existing = getUserProfileById(userId);
  if (!existing) throw new Error("Utilizador não encontrado.");

  const now = new Date().toISOString();
  const nextCompleted = input.complete ? 1 : existing.onboardingCompleted ? 1 : 0;
  const nextStep = input.complete ? 6 : Math.max(1, Math.min(6, input.step));

  runInTransaction((tx) => {
    tx.prepare(`
      UPDATE users SET
        full_name = ?,
        phone = ?,
        country = ?,
        display_currency = ?,
        daily_transfer_limit_minor = ?,
        marketing_consent = ?,
        analytics_consent = ?,
        onboarding_step = ?,
        onboarding_completed = ?,
        updated_at = ?
      WHERE id = ?
    `).run(
      input.fullName ?? existing.fullName,
      input.phone !== undefined ? input.phone : existing.phone,
      input.country ?? existing.country,
      input.displayCurrency ?? existing.displayCurrency,
      input.dailyTransferLimitMinor ?? existing.dailyTransferLimitMinor,
      input.marketingConsent !== undefined
        ? input.marketingConsent
          ? 1
          : 0
        : existing.marketingConsent
          ? 1
          : 0,
      input.analyticsConsent !== undefined
        ? input.analyticsConsent
          ? 1
          : 0
        : existing.analyticsConsent
          ? 1
          : 0,
      nextStep,
      nextCompleted,
      now,
      userId
    );

    if (input.displayCurrency) {
      tx.prepare("UPDATE accounts SET is_primary = CASE WHEN currency = ? THEN 1 ELSE 0 END WHERE user_id = ?").run(
        input.displayCurrency,
        userId
      );
    }
  });

  if (input.complete) {
    logAuditEvent({
      userId,
      action: "onboarding.completed",
      entityType: "user",
      entityId: userId,
      status: "success",
      details: `Onboarding concluído (moeda principal: ${input.displayCurrency ?? existing.displayCurrency}).`,
    });
  }

  return getUserProfileById(userId)!;
}

export function closeUserAccount(params: {
  userId: string;
  currentPassword: string;
  ipAddress: string;
  userAgent: string;
}): { closedAt: string } {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM users WHERE id = ?")
    .get(params.userId);

  if (!row) {
    throw new Error("Utilizador não encontrado.");
  }
  if (row.closed_at) {
    throw new Error("Esta conta já se encontra encerrada.");
  }
  if (Boolean(row.is_demo_account)) {
    throw new Error(
      "A conta de demonstração partilhada (daniel@walk.demo) não pode ser encerrada permanentemente. Para testar o encerramento de conta, cria uma conta própria em /registar."
    );
  }
  if (!verifyPassword(params.currentPassword, String(row.password_hash))) {
    logSecurityEvent({
      userId: params.userId,
      eventType: "account_closure_failed",
      severity: "warning",
      summary: "Tentativa de encerramento de conta com palavra-passe incorreta.",
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    });
    throw new Error("A palavra-passe atual está incorreta.");
  }

  const now = new Date().toISOString();

  runInTransaction((tx) => {
    tx.prepare(
      "UPDATE users SET closed_at = ?, updated_at = ? WHERE id = ?"
    ).run(now, now, params.userId);
    tx.prepare(
      "UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL"
    ).run(now, params.userId);
    tx.prepare(
      "UPDATE cards SET status = 'cancelled' WHERE user_id = ? AND status != 'cancelled'"
    ).run(params.userId);
    tx.prepare(
      "UPDATE accounts SET status = 'closed' WHERE user_id = ?"
    ).run(params.userId);
  });

  logSecurityEvent({
    userId: params.userId,
    eventType: "account_closed",
    severity: "critical",
    summary: "Conta encerrada pelo titular; sessões revogadas e cartões cancelados.",
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
  });

  logAuditEvent({
    userId: params.userId,
    action: "account.closed",
    entityType: "user",
    entityId: params.userId,
    status: "success",
    details: "Encerramento confirmado de conta de utilizador.",
  });

  return { closedAt: now };
}
