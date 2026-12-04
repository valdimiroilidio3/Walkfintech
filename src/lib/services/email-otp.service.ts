import crypto from "node:crypto";
import { getDb, runInTransaction } from "../db";
import {
  generateId,
  generateOpaqueToken,
  getSessionSigningSecret,
} from "../security/crypto";
import {
  AuthError,
  getUserProfileById,
  logSecurityEvent,
} from "./auth.service";
import type { UserProfile } from "../types";

export const EMAIL_OTP_LENGTH = 6;
export const EMAIL_OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
export const EMAIL_OTP_MAX_ATTEMPTS = 5;
export const EMAIL_OTP_RESEND_COOLDOWN_SECONDS = 60;

export class OtpError extends AuthError {
  constructor(
    code: string,
    message: string,
    statusCode = 400,
    public readonly extra?: Record<string, unknown>
  ) {
    super(code, message, statusCode);
    this.name = "OtpError";
  }
}

function generateSixDigitOtp(): string {
  return crypto.randomInt(0, 1_000_000).toString().padStart(EMAIL_OTP_LENGTH, "0");
}

export function hashEmailOtpCode(
  userId: string,
  email: string,
  salt: string,
  code: string
): string {
  return crypto
    .createHmac("sha256", getSessionSigningSecret())
    .update(`walk-email-otp-v1:${userId}:${email.toLowerCase()}:${salt}:${code}`)
    .digest("hex");
}

function timingSafeHexEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "hex");
  const bufB = Buffer.from(b, "hex");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function getEmailOtpCooldownStatus(userId: string): {
  cooldownRemainingSeconds: number;
  hasActiveOtp: boolean;
  expiresAt: string | null;
} {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT created_at, expires_at, consumed_at, invalidated_at, attempts, max_attempts
       FROM email_otp_codes
       WHERE user_id = ?
       ORDER BY created_at DESC, rowid DESC
       LIMIT 1`
    )
    .get(userId) as
    | {
        created_at: string;
        expires_at: string;
        consumed_at: string | null;
        invalidated_at: string | null;
        attempts: number;
        max_attempts: number;
      }
    | undefined;

  if (!row) {
    return { cooldownRemainingSeconds: 0, hasActiveOtp: false, expiresAt: null };
  }

  const elapsedSec = Math.floor((Date.now() - Date.parse(row.created_at)) / 1000);
  const cooldownRemainingSeconds = Math.max(
    0,
    EMAIL_OTP_RESEND_COOLDOWN_SECONDS - elapsedSec
  );
  const nowMs = Date.now();
  const hasActiveOtp =
    !row.consumed_at &&
    !row.invalidated_at &&
    row.attempts < row.max_attempts &&
    Date.parse(row.expires_at) > nowMs;

  return {
    cooldownRemainingSeconds,
    hasActiveOtp,
    expiresAt: hasActiveOtp ? row.expires_at : null,
  };
}

/**
 * Generates and stores a single-use 6-digit email verification OTP hashed on the server.
 * Enforces cooldown between sends and invalidates any prior active OTPs for the account.
 * NEVER logs the plaintext OTP code.
 */
export function issueEmailOtpCode(params: {
  userId: string;
  ipAddress: string;
  userAgent: string;
  skipCooldown?: boolean;
}): {
  alreadyVerified: boolean;
  email: string;
  fullName: string;
  rawOtpCode: string | null;
  expiresAt: string | null;
  cooldownSeconds: number;
} {
  const db = getDb();
  const userRow = db
    .prepare("SELECT id, email, full_name, email_verified, closed_at FROM users WHERE id = ?")
    .get(params.userId) as
    | {
        id: string;
        email: string;
        full_name: string;
        email_verified: number;
        closed_at: string | null;
      }
    | undefined;

  if (!userRow || userRow.closed_at) {
    throw new OtpError("user_not_found", "Conta não encontrada.", 404);
  }

  if (Boolean(userRow.email_verified)) {
    return {
      alreadyVerified: true,
      email: userRow.email,
      fullName: userRow.full_name,
      rawOtpCode: null,
      expiresAt: null,
      cooldownSeconds: 0,
    };
  }

  if (!params.skipCooldown) {
    const cooldown = getEmailOtpCooldownStatus(params.userId);
    if (cooldown.cooldownRemainingSeconds > 0) {
      throw new OtpError(
        "otp_cooldown",
        `Aguarda ${cooldown.cooldownRemainingSeconds} segundos antes de pedir um novo código.`,
        429,
        { retryAfterSeconds: cooldown.cooldownRemainingSeconds }
      );
    }
  }

  const rawOtpCode = generateSixDigitOtp();
  const salt = generateOpaqueToken(16);
  const codeHash = hashEmailOtpCode(params.userId, userRow.email, salt, rawOtpCode);
  const now = new Date();
  const nowIso = now.toISOString();
  const expiresAt = new Date(now.getTime() + EMAIL_OTP_TTL_MS).toISOString();

  runInTransaction((tx) => {
    tx.prepare(
      `UPDATE email_otp_codes
       SET invalidated_at = ?
       WHERE user_id = ? AND consumed_at IS NULL AND invalidated_at IS NULL`
    ).run(nowIso, params.userId);

    tx.prepare(
      `INSERT INTO email_otp_codes (
        id, user_id, email, code_salt, code_hash, attempts, max_attempts,
        expires_at, consumed_at, invalidated_at, created_at
      ) VALUES (?, ?, ?, ?, ?, 0, ?, ?, NULL, NULL, ?)`
    ).run(
      generateId("otp"),
      params.userId,
      userRow.email.toLowerCase(),
      salt,
      codeHash,
      EMAIL_OTP_MAX_ATTEMPTS,
      expiresAt,
      nowIso
    );
  });

  logSecurityEvent({
    userId: params.userId,
    eventType: "email_otp_issued",
    severity: "info",
    summary: "Código OTP de verificação de e-mail emitido com validade de 10 minutos.",
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
  });

  return {
    alreadyVerified: false,
    email: userRow.email,
    fullName: userRow.full_name,
    rawOtpCode,
    expiresAt,
    cooldownSeconds: EMAIL_OTP_RESEND_COOLDOWN_SECONDS,
  };
}

/**
 * Verifies a 6-digit OTP exclusively on the server using salted HMAC-SHA256 + timing-safe equality.
 * Increments attempt counter on failure, invalidates on max attempts or expiry, and consumes on success.
 */
export function verifyEmailOtpCode(params: {
  userId: string;
  code: string;
  ipAddress: string;
  userAgent: string;
}): { verified: true; user: UserProfile } {
  const normalizedCode = params.code.replace(/\s+/g, "").trim();
  if (!/^\d{6}$/.test(normalizedCode)) {
    throw new OtpError(
      "otp_format_invalid",
      "Introduz um código numérico de 6 dígitos.",
      400
    );
  }

  const db = getDb();
  const userRow = db
    .prepare("SELECT id, email, email_verified, closed_at FROM users WHERE id = ?")
    .get(params.userId) as
    | { id: string; email: string; email_verified: number; closed_at: string | null }
    | undefined;

  if (!userRow || userRow.closed_at) {
    throw new OtpError("user_not_found", "Conta não encontrada.", 404);
  }

  if (Boolean(userRow.email_verified)) {
    const profile = getUserProfileById(params.userId)!;
    return { verified: true, user: profile };
  }

  const nowIso = new Date().toISOString();
  const otpRow = db
    .prepare(
      `SELECT id, email, code_salt, code_hash, attempts, max_attempts,
              expires_at, consumed_at, invalidated_at
       FROM email_otp_codes
       WHERE user_id = ?
       ORDER BY created_at DESC, rowid DESC
       LIMIT 1`
    )
    .get(params.userId) as
    | {
        id: string;
        email: string;
        code_salt: string;
        code_hash: string;
        attempts: number;
        max_attempts: number;
        expires_at: string;
        consumed_at: string | null;
        invalidated_at: string | null;
      }
    | undefined;

  if (!otpRow) {
    throw new OtpError(
      "otp_missing",
      "Nenhum código ativo encontrado. Solicita um novo código de 6 dígitos.",
      400
    );
  }

  if (otpRow.consumed_at) {
    throw new OtpError(
      "otp_already_used",
      "Este código já foi utilizado. Solicita um novo código se necessário.",
      400
    );
  }

  if (otpRow.invalidated_at || otpRow.email.toLowerCase() !== userRow.email.toLowerCase()) {
    throw new OtpError(
      "otp_invalidated",
      "Este código deixou de ser válido. Solicita um novo código.",
      400
    );
  }

  if (Date.parse(otpRow.expires_at) <= Date.now()) {
    db.prepare("UPDATE email_otp_codes SET invalidated_at = ? WHERE id = ?").run(
      nowIso,
      otpRow.id
    );
    throw new OtpError(
      "otp_expired",
      "O código de verificação expirou. Pede um novo código de 6 dígitos.",
      400
    );
  }

  if (otpRow.attempts >= otpRow.max_attempts) {
    db.prepare("UPDATE email_otp_codes SET invalidated_at = ? WHERE id = ?").run(
      nowIso,
      otpRow.id
    );
    throw new OtpError(
      "otp_max_attempts",
      "Excedeste o limite de tentativas para este código. Solicita um novo código.",
      429
    );
  }

  const candidateHash = hashEmailOtpCode(
    params.userId,
    userRow.email,
    otpRow.code_salt,
    normalizedCode
  );
  const matches = timingSafeHexEqual(candidateHash, otpRow.code_hash);

  if (!matches) {
    const nextAttempts = otpRow.attempts + 1;
    const exhausted = nextAttempts >= otpRow.max_attempts;

    db.prepare(
      `UPDATE email_otp_codes
       SET attempts = ?,
           invalidated_at = CASE WHEN ? = 1 THEN ? ELSE invalidated_at END
       WHERE id = ?`
    ).run(nextAttempts, exhausted ? 1 : 0, nowIso, otpRow.id);

    logSecurityEvent({
      userId: params.userId,
      eventType: "email_otp_failed_attempt",
      severity: exhausted ? "warning" : "info",
      summary: exhausted
        ? "Código OTP invalidado após exceder o limite máximo de tentativas."
        : "Tentativa incorreta de validação de código OTP de e-mail.",
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    });

    if (exhausted) {
      throw new OtpError(
        "otp_max_attempts",
        "Código incorreto. Atingiste o limite máximo de tentativas — pede um novo código.",
        429,
        { remainingAttempts: 0 }
      );
    }

    const remaining = otpRow.max_attempts - nextAttempts;
    throw new OtpError(
      "otp_invalid",
      `Código incorreto. Tens ainda ${remaining} ${remaining === 1 ? "tentativa" : "tentativas"}.`,
      400,
      { remainingAttempts: remaining }
    );
  }

  // Atomic consumption + verification + onboarding stage sync
  runInTransaction((tx) => {
    const consumeRes = tx
      .prepare(
        `UPDATE email_otp_codes
         SET consumed_at = ?
         WHERE id = ? AND consumed_at IS NULL AND invalidated_at IS NULL`
      )
      .run(nowIso, otpRow.id);

    if (Number(consumeRes.changes) === 0) {
      throw new OtpError(
        "otp_already_used",
        "Este código já foi utilizado.",
        400
      );
    }

    tx.prepare(
      "UPDATE users SET email_verified = 1, updated_at = ? WHERE id = ?"
    ).run(nowIso, params.userId);

    // Invalidate any unused legacy email verification link tokens too
    tx.prepare(
      "UPDATE email_verifications SET used_at = ? WHERE user_id = ? AND used_at IS NULL"
    ).run(nowIso, params.userId);

    // Advance kyc_profiles onboarding_stage cleanly if it exists or seed it
    const existingKyc = tx
      .prepare("SELECT onboarding_stage FROM kyc_profiles WHERE user_id = ?")
      .get(params.userId) as { onboarding_stage: string } | undefined;

    if (!existingKyc) {
      tx.prepare(
        `INSERT INTO kyc_profiles (user_id, onboarding_stage, kyc_status, created_at, updated_at)
         VALUES (?, 'email_verified', 'not_started', ?, ?)`
      ).run(params.userId, nowIso, nowIso);
    } else if (existingKyc.onboarding_stage === "account_created") {
      tx.prepare(
        "UPDATE kyc_profiles SET onboarding_stage = 'email_verified', updated_at = ? WHERE user_id = ?"
      ).run(nowIso, params.userId);
    }
  });

  logSecurityEvent({
    userId: params.userId,
    eventType: "email_verified_otp",
    severity: "info",
    summary: "Endereço de e-mail confirmado no servidor com código OTP de 6 dígitos.",
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
  });

  const updatedUser = getUserProfileById(params.userId)!;
  return { verified: true, user: updatedUser };
}

/**
 * Allows correcting the account's email address BEFORE confirmation,
 * invalidating prior OTPs and issuing a fresh code for the updated address.
 * Does not disclose whether another account already owns the requested email.
 */
export function updateUnverifiedEmailAndIssueOtp(params: {
  userId: string;
  newEmail: string;
  ipAddress: string;
  userAgent: string;
}): {
  user: UserProfile;
  rawOtpCode: string;
  expiresAt: string;
  cooldownSeconds: number;
} {
  const normalized = params.newEmail.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized) || normalized.length > 160) {
    throw new OtpError("invalid_email", "Introduz um endereço de e-mail válido.", 400);
  }

  const db = getDb();
  const userRow = db
    .prepare("SELECT id, email, email_verified, closed_at FROM users WHERE id = ?")
    .get(params.userId) as
    | { id: string; email: string; email_verified: number; closed_at: string | null }
    | undefined;

  if (!userRow || userRow.closed_at) {
    throw new OtpError("user_not_found", "Conta não encontrada.", 404);
  }

  if (Boolean(userRow.email_verified)) {
    throw new OtpError(
      "already_verified",
      "O endereço de e-mail desta conta já foi confirmado e não pode ser corrigido neste passo.",
      400
    );
  }

  if (userRow.email.toLowerCase() !== normalized) {
    const taken = db
      .prepare("SELECT id FROM users WHERE email = ? AND id != ?")
      .get(normalized, params.userId);
    if (taken) {
      // Neutral anti-enumeration message
      throw new OtpError(
        "email_update_unavailable",
        "Não foi possível utilizar este endereço de e-mail. Verifica os dados ou inicia sessão.",
        400
      );
    }

    const nowIso = new Date().toISOString();
    runInTransaction((tx) => {
      tx.prepare("UPDATE users SET email = ?, updated_at = ? WHERE id = ?").run(
        normalized,
        nowIso,
        params.userId
      );
      tx.prepare(
        "UPDATE email_otp_codes SET invalidated_at = ? WHERE user_id = ? AND consumed_at IS NULL AND invalidated_at IS NULL"
      ).run(nowIso, params.userId);
      tx.prepare(
        "UPDATE email_verifications SET used_at = ? WHERE user_id = ? AND used_at IS NULL"
      ).run(nowIso, params.userId);
    });

    logSecurityEvent({
      userId: params.userId,
      eventType: "email_corrected_before_verification",
      severity: "info",
      summary: "Endereço de e-mail corrigido antes da confirmação de conta.",
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    });
  }

  const issued = issueEmailOtpCode({
    userId: params.userId,
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
    skipCooldown: true,
  });

  return {
    user: getUserProfileById(params.userId)!,
    rawOtpCode: issued.rawOtpCode!,
    expiresAt: issued.expiresAt!,
    cooldownSeconds: issued.cooldownSeconds,
  };
}
