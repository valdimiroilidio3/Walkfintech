import crypto from "node:crypto";
import { cookies } from "next/headers";
import { getDb, runInTransaction } from "../db";
import { ensureDemoSeeded } from "../db/seed";
import {
  generateId,
  generateOpaqueToken,
  hashPassword,
  hashToken,
  parseDeviceLabel,
  verifyPassword,
} from "../security/crypto";
import {
  createSessionForUser,
  logAuditEvent,
  logSecurityEvent,
} from "./auth.service";
import type { UserProfile } from "../types";

export const QUICK_ACCESS_COOKIE_NAME = "walk_quick_access";
export const PIN_MAX_ATTEMPTS = 5;
const QUICK_ACCESS_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days

/**
 * Progressive lockout schedule in seconds applied on the server:
 * - Attempts 1–2: immediate retry allowed (0s lock)
 * - Attempt 3: 30s lockout
 * - Attempt 4: 120s lockout
 * - Attempt 5: permanent device credential revocation (requires full password re-auth)
 */
export function computePinLockoutSeconds(failedAttempts: number): number {
  if (failedAttempts === 3) return 30;
  if (failedAttempts === 4) return 120;
  return 0;
}

export class PinError extends Error {
  constructor(
    public readonly code:
      | "QUICK_ACCESS_UNAVAILABLE"
      | "PIN_INVALID"
      | "PIN_LOCKED"
      | "PIN_REVOKED"
      | "BIOMETRIC_UNAVAILABLE"
      | "BIOMETRIC_INVALID",
    message: string,
    public readonly statusCode: number,
    public readonly meta?: {
      remainingAttempts?: number;
      retryAfterSeconds?: number;
      lockedUntil?: string | null;
      revoked?: boolean;
    }
  ) {
    super(message);
    this.name = "PinError";
  }
}

export interface QuickAccessPublicContext {
  credentialId: string;
  userId: string;
  firstName: string;
  maskedEmail: string;
  avatarUrl: string | null;
  hasBiometricCredential: boolean;
  failedAttempts: number;
  remainingAttempts: number;
  lockedUntil: string | null;
  retryAfterSeconds: number;
}

export function maskEmailForQuickAccess(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "***";
  const prefix = local.slice(0, Math.min(2, local.length));
  return `${prefix}***@${domain}`;
}

function extractFirstName(fullName: string): string {
  const clean = fullName.trim().split(/\s+/)[0];
  return clean || "Cliente";
}

function assertFourDigitPin(pin: string): void {
  if (!/^\d{4}$/.test(pin)) {
    throw new PinError(
      "PIN_INVALID",
      "O PIN deve conter exatamente 4 dígitos numéricos.",
      400
    );
  }
}

export function setupDevicePin(params: {
  userId: string;
  pin: string;
  existingDeviceToken?: string | null;
  ipAddress: string;
  userAgent: string;
}): {
  credentialId: string;
  rawDeviceToken: string;
  expiresAt: string;
} {
  assertFourDigitPin(params.pin);
  ensureDemoSeeded();
  const db = getDb();

  const userRow = db
    .prepare("SELECT id, closed_at FROM users WHERE id = ?")
    .get(params.userId);
  if (!userRow || userRow.closed_at) {
    throw new PinError(
      "QUICK_ACCESS_UNAVAILABLE",
      "Conta indisponível para configuração de PIN.",
      403
    );
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const expiresAt = new Date(now.getTime() + QUICK_ACCESS_TTL_MS).toISOString();
  const credentialId = generateId("pin");
  const rawDeviceToken = generateOpaqueToken(32);
  const deviceTokenHash = hashToken(rawDeviceToken);
  const pinHash = hashPassword(params.pin);
  const deviceLabel = parseDeviceLabel(params.userAgent);

  runInTransaction((tx) => {
    // Rotate any existing quick-access binding on this exact browser/device
    if (params.existingDeviceToken) {
      tx.prepare(
        "UPDATE pin_credentials SET revoked_at = ? WHERE device_token_hash = ? AND revoked_at IS NULL"
      ).run(nowIso, hashToken(params.existingDeviceToken));
    }

    tx.prepare(`
      INSERT INTO pin_credentials (
        id, user_id, device_token_hash, pin_hash, device_label,
        failed_attempts, locked_until, created_at, last_used_at, expires_at, revoked_at
      ) VALUES (?, ?, ?, ?, ?, 0, NULL, ?, NULL, ?, NULL)
    `).run(
      credentialId,
      params.userId,
      deviceTokenHash,
      pinHash,
      deviceLabel,
      nowIso,
      expiresAt
    );
  });

  logSecurityEvent({
    userId: params.userId,
    eventType: "pin_configured",
    severity: "info",
    summary: `PIN de acesso rápido configurado em ${deviceLabel}.`,
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
  });

  logAuditEvent({
    userId: params.userId,
    action: "auth.pin.setup",
    entityType: "pin_credential",
    entityId: credentialId,
    status: "success",
    details: "Credencial de acesso rápido por PIN criada com hash scrypt e vinculação ao dispositivo.",
  });

  return { credentialId, rawDeviceToken, expiresAt };
}

export function getQuickAccessContext(
  rawDeviceToken: string | undefined | null,
  nowMs: number = Date.now()
): QuickAccessPublicContext | null {
  if (!rawDeviceToken || rawDeviceToken.length < 16) return null;
  ensureDemoSeeded();
  const db = getDb();
  const tokenHash = hashToken(rawDeviceToken);

  const row = db
    .prepare(`
      SELECT
        p.id as credential_id,
        p.user_id,
        p.failed_attempts,
        p.locked_until,
        p.expires_at,
        p.revoked_at,
        u.email,
        u.full_name,
        u.avatar_url,
        u.closed_at
      FROM pin_credentials p
      JOIN users u ON u.id = p.user_id
      WHERE p.device_token_hash = ?
    `)
    .get(tokenHash);

  if (!row) return null;
  if (row.revoked_at || row.closed_at) return null;
  if (Date.parse(String(row.expires_at)) <= nowMs) return null;

  const userId = String(row.user_id);
  const failedAttempts = Number(row.failed_attempts || 0);
  const remainingAttempts = Math.max(0, PIN_MAX_ATTEMPTS - failedAttempts);
  const lockedUntil = row.locked_until ? String(row.locked_until) : null;
  const lockedUntilMs = lockedUntil ? Date.parse(lockedUntil) : 0;
  const retryAfterSeconds =
    lockedUntilMs > nowMs ? Math.ceil((lockedUntilMs - nowMs) / 1000) : 0;

  const bioRow = db
    .prepare("SELECT COUNT(*) as count FROM webauthn_credentials WHERE user_id = ?")
    .get(userId) as { count?: number } | undefined;

  return {
    credentialId: String(row.credential_id),
    userId,
    firstName: extractFirstName(String(row.full_name || "")),
    maskedEmail: maskEmailForQuickAccess(String(row.email || "")),
    avatarUrl: row.avatar_url ? String(row.avatar_url) : null,
    hasBiometricCredential: Number(bioRow?.count || 0) > 0,
    failedAttempts,
    remainingAttempts,
    lockedUntil: retryAfterSeconds > 0 ? lockedUntil : null,
    retryAfterSeconds,
  };
}

export async function getServerQuickAccessContext(): Promise<QuickAccessPublicContext | null> {
  const cookieStore = await cookies();
  const rawDeviceToken = cookieStore.get(QUICK_ACCESS_COOKIE_NAME)?.value;
  return getQuickAccessContext(rawDeviceToken);
}

export function verifyDevicePin(params: {
  rawDeviceToken: string | undefined | null;
  pin: string;
  ipAddress: string;
  userAgent: string;
  nowMs?: number;
}): {
  user: UserProfile;
  sessionToken: string;
  expiresAt: string;
} {
  const nowMs = params.nowMs ?? Date.now();
  if (!params.rawDeviceToken || params.rawDeviceToken.length < 16) {
    throw new PinError(
      "QUICK_ACCESS_UNAVAILABLE",
      "Acesso rápido por PIN indisponível neste dispositivo. Inicia sessão com e-mail e palavra-passe.",
      401,
      { revoked: true }
    );
  }

  assertFourDigitPin(params.pin);
  ensureDemoSeeded();
  const db = getDb();
  const tokenHash = hashToken(params.rawDeviceToken);

  const row = db
    .prepare(`
      SELECT
        p.id as credential_id,
        p.user_id,
        p.pin_hash,
        p.failed_attempts,
        p.locked_until,
        p.expires_at,
        p.revoked_at,
        u.*
      FROM pin_credentials p
      JOIN users u ON u.id = p.user_id
      WHERE p.device_token_hash = ?
    `)
    .get(tokenHash);

  if (!row || row.revoked_at || row.closed_at || Date.parse(String(row.expires_at)) <= nowMs) {
    throw new PinError(
      "QUICK_ACCESS_UNAVAILABLE",
      "A credencial de acesso rápido expirou ou foi revogada. Inicia sessão com a tua palavra-passe.",
      401,
      { revoked: true }
    );
  }

  const credentialId = String(row.credential_id);
  const userId = String(row.user_id);
  const currentFailed = Number(row.failed_attempts || 0);
  const lockedUntilStr = row.locked_until ? String(row.locked_until) : null;
  const lockedUntilMs = lockedUntilStr ? Date.parse(lockedUntilStr) : 0;

  if (lockedUntilMs > nowMs) {
    const retryAfterSeconds = Math.max(1, Math.ceil((lockedUntilMs - nowMs) / 1000));
    throw new PinError(
      "PIN_LOCKED",
      `Demasiadas tentativas incorretas. Aguarda ${retryAfterSeconds} segundos antes de tentar novamente.`,
      429,
      {
        remainingAttempts: Math.max(0, PIN_MAX_ATTEMPTS - currentFailed),
        retryAfterSeconds,
        lockedUntil: lockedUntilStr,
      }
    );
  }

  const validPin = verifyPassword(params.pin, String(row.pin_hash));
  const nowIso = new Date(nowMs).toISOString();

  if (!validPin) {
    const nextFailed = currentFailed + 1;
    const remainingAttempts = Math.max(0, PIN_MAX_ATTEMPTS - nextFailed);

    if (nextFailed >= PIN_MAX_ATTEMPTS) {
      db.prepare(
        "UPDATE pin_credentials SET failed_attempts = ?, locked_until = NULL, revoked_at = ? WHERE id = ?"
      ).run(nextFailed, nowIso, credentialId);

      logSecurityEvent({
        userId,
        eventType: "pin_revoked_max_attempts",
        severity: "critical",
        summary:
          "Acesso rápido por PIN revogado neste dispositivo após 5 tentativas falhadas.",
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
      });

      throw new PinError(
        "PIN_REVOKED",
        "Limite de tentativas excedido. Por segurança, o acesso rápido por PIN foi desativado neste dispositivo — inicia sessão com a tua palavra-passe.",
        423,
        { remainingAttempts: 0, revoked: true }
      );
    }

    const lockoutSeconds = computePinLockoutSeconds(nextFailed);
    const nextLockedUntil =
      lockoutSeconds > 0
        ? new Date(nowMs + lockoutSeconds * 1000).toISOString()
        : null;

    db.prepare(
      "UPDATE pin_credentials SET failed_attempts = ?, locked_until = ? WHERE id = ?"
    ).run(nextFailed, nextLockedUntil, credentialId);

    logSecurityEvent({
      userId,
      eventType: "pin_verify_failed",
      severity: "warning",
      summary: `Tentativa de desbloqueio por PIN falhada (${nextFailed}/${PIN_MAX_ATTEMPTS}).`,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    });

    if (lockoutSeconds > 0) {
      throw new PinError(
        "PIN_LOCKED",
        `PIN incorreto. Por segurança, aguarda ${lockoutSeconds} segundos antes de tentar novamente (${remainingAttempts} tentativa${remainingAttempts === 1 ? "" : "s"} restante${remainingAttempts === 1 ? "" : "s"}).`,
        429,
        {
          remainingAttempts,
          retryAfterSeconds: lockoutSeconds,
          lockedUntil: nextLockedUntil,
        }
      );
    }

    throw new PinError(
      "PIN_INVALID",
      `PIN incorreto. Tens mais ${remainingAttempts} tentativa${remainingAttempts === 1 ? "" : "s"} antes de bloqueio temporário.`,
      401,
      { remainingAttempts, retryAfterSeconds: 0, lockedUntil: null }
    );
  }

  // Successful PIN verification: reset counters and issue real server session
  db.prepare(
    "UPDATE pin_credentials SET failed_attempts = 0, locked_until = NULL, last_used_at = ? WHERE id = ?"
  ).run(nowIso, credentialId);

  const session = createSessionForUser({
    userId,
    rememberMe: true,
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
  });

  logSecurityEvent({
    userId,
    eventType: "pin_login_success",
    severity: "info",
    summary: `Acesso rápido por PIN validado em ${parseDeviceLabel(params.userAgent)}.`,
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
  });

  const user: UserProfile = {
    id: String(row.id),
    email: String(row.email),
    emailVerified: Boolean(row.email_verified),
    fullName: String(row.full_name),
    avatarUrl: row.avatar_url ? String(row.avatar_url) : null,
    phone: row.phone ? String(row.phone) : null,
    country: String(row.country),
    preferredLanguage: String(row.preferred_language || "pt-PT") as UserProfile["preferredLanguage"],
    timezone: String(row.timezone || "Europe/Lisbon"),
    displayCurrency: String(row.display_currency) as UserProfile["displayCurrency"],
    hideBalancesDefault: Boolean(row.hide_balances_default),
    notifyTransactions:
      row.notify_transactions === undefined ? true : Boolean(row.notify_transactions),
    notifySecurity:
      row.notify_security === undefined ? true : Boolean(row.notify_security),
    notifyFxAlerts: Boolean(row.notify_fx_alerts),
    compactMode: Boolean(row.compact_mode),
    onboardingStep: Number(row.onboarding_step),
    onboardingCompleted: Boolean(row.onboarding_completed),
    verificationStatus: String(row.verification_status) as UserProfile["verificationStatus"],
    dailyTransferLimitMinor: Number(row.daily_transfer_limit_minor),
    travelModeCountry: row.travel_mode_country ? String(row.travel_mode_country) : null,
    travelModeCurrency: row.travel_mode_currency
      ? (String(row.travel_mode_currency) as UserProfile["displayCurrency"])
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

  return {
    user,
    sessionToken: session.rawToken,
    expiresAt: session.expiresAt,
  };
}

export function revokeQuickAccessByToken(
  rawDeviceToken: string | undefined | null,
  ipAddress: string,
  userAgent: string
): boolean {
  if (!rawDeviceToken) return false;
  const db = getDb();
  const tokenHash = hashToken(rawDeviceToken);
  const existing = db
    .prepare("SELECT id, user_id FROM pin_credentials WHERE device_token_hash = ? AND revoked_at IS NULL")
    .get(tokenHash);
  if (!existing) return false;

  const nowIso = new Date().toISOString();
  db.prepare("UPDATE pin_credentials SET revoked_at = ? WHERE id = ?").run(
    nowIso,
    String(existing.id)
  );

  logSecurityEvent({
    userId: String(existing.user_id),
    eventType: "pin_device_revoked",
    severity: "info",
    summary: "Acesso rápido por PIN desligado neste dispositivo.",
    ipAddress,
    userAgent,
  });

  return true;
}

export function revokeAllUserPins(
  userId: string,
  ipAddress: string,
  userAgent: string,
  reason = "Acesso rápido por PIN revogado em todos os dispositivos."
): number {
  const db = getDb();
  const nowIso = new Date().toISOString();
  const res = db
    .prepare("UPDATE pin_credentials SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL")
    .run(nowIso, userId);
  const count = Number(res.changes);
  if (count > 0) {
    logSecurityEvent({
      userId,
      eventType: "pin_revoked_all",
      severity: "warning",
      summary: reason,
      ipAddress,
      userAgent,
    });
  }
  return count;
}

export function getUserPinSummary(userId: string): {
  activeDeviceCount: number;
  lastUsedAt: string | null;
} {
  const db = getDb();
  const nowIso = new Date().toISOString();
  const row = db
    .prepare(`
      SELECT COUNT(*) as cnt, MAX(last_used_at) as last_used
      FROM pin_credentials
      WHERE user_id = ? AND revoked_at IS NULL AND expires_at > ?
    `)
    .get(userId, nowIso) as { cnt?: number; last_used?: string | null } | undefined;

  return {
    activeDeviceCount: Number(row?.cnt || 0),
    lastUsedAt: row?.last_used ? String(row.last_used) : null,
  };
}

/* ============================================================================
 * Real WebAuthn / Biometric Assertion Verification for Quick Unlock
 * ========================================================================== */

function fromBase64Url(input: string): Buffer {
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (normalized.length % 4)) % 4;
  return Buffer.from(normalized + "=".repeat(padLen), "base64");
}

export function issueBiometricAuthChallenge(
  rawDeviceToken: string | undefined | null
): {
  challenge: string;
  expiresAt: string;
  allowCredentialIds: string[];
} {
  const ctx = getQuickAccessContext(rawDeviceToken);
  if (!ctx) {
    throw new PinError(
      "QUICK_ACCESS_UNAVAILABLE",
      "Acesso rápido indisponível neste dispositivo.",
      401
    );
  }

  const db = getDb();
  const creds = db
    .prepare("SELECT credential_id FROM webauthn_credentials WHERE user_id = ?")
    .all(ctx.userId);

  if (creds.length === 0) {
    throw new PinError(
      "BIOMETRIC_UNAVAILABLE",
      "Nenhuma credencial biométrica (Passkey) configurada nesta conta.",
      400
    );
  }

  const challenge = generateOpaqueToken(32);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 5 * 60 * 1000).toISOString();

  db.prepare(`
    INSERT INTO webauthn_challenges (id, user_id, challenge, kind, expires_at, created_at)
    VALUES (?, ?, ?, 'authentication', ?, ?)
  `).run(generateId("wch"), ctx.userId, challenge, expiresAt, now.toISOString());

  return {
    challenge,
    expiresAt,
    allowCredentialIds: creds.map((c) => String(c.credential_id)),
  };
}

export function verifyBiometricAssertion(params: {
  rawDeviceToken: string | undefined | null;
  credentialId: string;
  clientDataJSONB64: string;
  authenticatorDataB64: string;
  signatureB64: string;
  expectedOrigins: string[];
  ipAddress: string;
  userAgent: string;
}): {
  user: UserProfile;
  sessionToken: string;
  expiresAt: string;
} {
  const ctx = getQuickAccessContext(params.rawDeviceToken);
  if (!ctx) {
    throw new PinError(
      "QUICK_ACCESS_UNAVAILABLE",
      "Acesso rápido indisponível neste dispositivo.",
      401
    );
  }

  const db = getDb();
  const credRow = db
    .prepare(
      "SELECT * FROM webauthn_credentials WHERE user_id = ? AND credential_id = ?"
    )
    .get(ctx.userId, params.credentialId);

  if (!credRow) {
    throw new PinError(
      "BIOMETRIC_INVALID",
      "Credencial biométrica não reconhecida para esta conta.",
      401
    );
  }

  let clientDataBuf: Buffer;
  let clientData: { type?: string; challenge?: string; origin?: string };
  try {
    clientDataBuf = fromBase64Url(params.clientDataJSONB64);
    clientData = JSON.parse(clientDataBuf.toString("utf8")) as {
      type?: string;
      challenge?: string;
      origin?: string;
    };
  } catch {
    throw new PinError("BIOMETRIC_INVALID", "Dados WebAuthn malformados.", 400);
  }

  if (clientData.type !== "webauthn.get" || !clientData.challenge || !clientData.origin) {
    throw new PinError(
      "BIOMETRIC_INVALID",
      "Tipo de resposta WebAuthn inválido.",
      400
    );
  }

  if (!params.expectedOrigins.includes(clientData.origin)) {
    throw new PinError(
      "BIOMETRIC_INVALID",
      "Origem da autenticação biométrica não autorizada.",
      403
    );
  }

  const challengeRow = db
    .prepare(
      "SELECT * FROM webauthn_challenges WHERE challenge = ? AND user_id = ? AND kind = 'authentication'"
    )
    .get(clientData.challenge, ctx.userId);

  if (!challengeRow || Date.parse(String(challengeRow.expires_at)) <= Date.now()) {
    throw new PinError(
      "BIOMETRIC_INVALID",
      "Desafio biométrico expirado ou já utilizado.",
      401
    );
  }

  // Consume single-use challenge immediately to prevent replay attacks
  db.prepare("DELETE FROM webauthn_challenges WHERE id = ?").run(
    String(challengeRow.id)
  );

  const authDataBuf = fromBase64Url(params.authenticatorDataB64);
  if (authDataBuf.length < 37) {
    throw new PinError("BIOMETRIC_INVALID", "AuthenticatorData inválido.", 400);
  }
  const flags = authDataBuf[32];
  const userPresent = Boolean(flags & 0x01);
  if (!userPresent) {
    throw new PinError(
      "BIOMETRIC_INVALID",
      "Presença do utilizador não confirmada pelo autenticador.",
      401
    );
  }

  const signatureBuf = fromBase64Url(params.signatureB64);
  const clientDataHash = crypto.createHash("sha256").update(clientDataBuf).digest();
  const signedPayload = Buffer.concat([authDataBuf, clientDataHash]);

  let verified = false;
  try {
    const publicKeyDer = fromBase64Url(String(credRow.public_key_b64));
    const publicKey = crypto.createPublicKey({
      key: publicKeyDer,
      format: "der",
      type: "spki",
    });
    verified = crypto.verify("sha256", signedPayload, publicKey, signatureBuf);
  } catch {
    verified = false;
  }

  if (!verified) {
    logSecurityEvent({
      userId: ctx.userId,
      eventType: "webauthn_login_failed",
      severity: "warning",
      summary: "Assinatura WebAuthn/biométrica recusada durante desbloqueio.",
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    });
    throw new PinError(
      "BIOMETRIC_INVALID",
      "Não foi possível validar a assinatura biométrica. Utiliza o teu PIN ou palavra-passe.",
      401
    );
  }

  const nowIso = new Date().toISOString();
  db.prepare("UPDATE webauthn_credentials SET last_used_at = ? WHERE id = ?").run(
    nowIso,
    String(credRow.id)
  );
  db.prepare(
    "UPDATE pin_credentials SET failed_attempts = 0, locked_until = NULL, last_used_at = ? WHERE id = ?"
  ).run(nowIso, ctx.credentialId);

  const session = createSessionForUser({
    userId: ctx.userId,
    rememberMe: true,
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
  });

  logSecurityEvent({
    userId: ctx.userId,
    eventType: "webauthn_login_success",
    severity: "info",
    summary: `Desbloqueio biométrico WebAuthn validado em ${parseDeviceLabel(params.userAgent)}.`,
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
  });

  const userRow = db.prepare("SELECT * FROM users WHERE id = ?").get(ctx.userId)!;
  const user: UserProfile = {
    id: String(userRow.id),
    email: String(userRow.email),
    emailVerified: Boolean(userRow.email_verified),
    fullName: String(userRow.full_name),
    avatarUrl: userRow.avatar_url ? String(userRow.avatar_url) : null,
    phone: userRow.phone ? String(userRow.phone) : null,
    country: String(userRow.country),
    preferredLanguage: String(userRow.preferred_language || "pt-PT") as UserProfile["preferredLanguage"],
    timezone: String(userRow.timezone || "Europe/Lisbon"),
    displayCurrency: String(userRow.display_currency) as UserProfile["displayCurrency"],
    hideBalancesDefault: Boolean(userRow.hide_balances_default),
    notifyTransactions:
      userRow.notify_transactions === undefined ? true : Boolean(userRow.notify_transactions),
    notifySecurity:
      userRow.notify_security === undefined ? true : Boolean(userRow.notify_security),
    notifyFxAlerts: Boolean(userRow.notify_fx_alerts),
    compactMode: Boolean(userRow.compact_mode),
    onboardingStep: Number(userRow.onboarding_step),
    onboardingCompleted: Boolean(userRow.onboarding_completed),
    verificationStatus: String(userRow.verification_status) as UserProfile["verificationStatus"],
    dailyTransferLimitMinor: Number(userRow.daily_transfer_limit_minor),
    travelModeCountry: userRow.travel_mode_country ? String(userRow.travel_mode_country) : null,
    travelModeCurrency: userRow.travel_mode_currency
      ? (String(userRow.travel_mode_currency) as UserProfile["displayCurrency"])
      : null,
    marketingConsent: Boolean(userRow.marketing_consent),
    analyticsConsent: Boolean(userRow.analytics_consent),
    termsAcceptedAt: userRow.terms_accepted_at ? String(userRow.terms_accepted_at) : null,
    privacyAcceptedAt: userRow.privacy_accepted_at ? String(userRow.privacy_accepted_at) : null,
    isDemoAccount: Boolean(userRow.is_demo_account),
    closedAt: userRow.closed_at ? String(userRow.closed_at) : null,
    createdAt: String(userRow.created_at),
    updatedAt: userRow.updated_at ? String(userRow.updated_at) : String(userRow.created_at),
  };

  return {
    user,
    sessionToken: session.rawToken,
    expiresAt: session.expiresAt,
  };
}
