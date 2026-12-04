import crypto from "node:crypto";
import {
  EMAIL_OTP_MAX_ATTEMPTS,
  EMAIL_OTP_RESEND_COOLDOWN_SECONDS,
  EMAIL_OTP_TTL_MS,
  OtpError,
  hashEmailOtpCode,
} from "../services/email-otp.service";
import { generateId, generateOpaqueToken } from "../security/crypto";
import type { UserProfile } from "../types";
import { mapUserRow, pgLogSecurityEvent } from "./identity.repository";
import { queryPostgres, withPostgresTransaction } from "./postgres";

/**
 * PostgreSQL side of e-mail verification and KYC onboarding.
 *
 * Mirrors `email-otp.service` / `kyc.service` semantics (same HMAC scheme, same
 * error codes, same cooldown) but writes to the same store as the identity, so
 * a user registered in PostgreSQL never has an OTP or a KYC profile stranded in
 * SQLite — and never trips a foreign key against a row that only exists there.
 */

type Row = Record<string, unknown>;

function iso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  return value === null || value === undefined ? "" : String(value);
}

function timingSafeHexEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "hex");
  const bufB = Buffer.from(b, "hex");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function generateSixDigitOtp(): string {
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");
}

export type EmailOtpIssueResult = {
  alreadyVerified: boolean;
  email: string;
  fullName: string;
  rawOtpCode: string | null;
  expiresAt: string | null;
  cooldownSeconds: number;
};

/**
 * Seeds the onboarding row for a user. Idempotent: the registration transaction
 * already creates it, and this keeps the call safe if repeated.
 */
export async function pgEnsureKycProfile(userId: string): Promise<void> {
  const user = await queryPostgres<Row>(
    "SELECT id, email_verified, country FROM users WHERE id = $1",
    [userId]
  );
  if (!user.rows[0]) {
    throw new OtpError("user_not_found", "Utilizador não encontrado.", 404);
  }

  const emailVerified = Boolean(user.rows[0].email_verified);
  const country = String(user.rows[0].country || "Portugal");

  await queryPostgres(
    `INSERT INTO kyc_profiles (user_id, onboarding_stage, kyc_status, residence_country, created_at, updated_at)
     VALUES ($1, $2, 'not_started', $3, NOW(), NOW())
     ON CONFLICT (user_id) DO UPDATE
       SET onboarding_stage = 'email_verified', updated_at = NOW()
       WHERE kyc_profiles.onboarding_stage = 'account_created' AND $4::boolean`,
    [userId, emailVerified ? "email_verified" : "account_created", country, emailVerified]
  );
}

export async function pgEmailOtpCooldown(userId: string): Promise<{
  cooldownRemainingSeconds: number;
  hasActiveOtp: boolean;
  expiresAt: string | null;
}> {
  const result = await queryPostgres<Row>(
    `SELECT created_at, expires_at, consumed_at, invalidated_at, attempts, max_attempts
       FROM email_otp_codes
      WHERE user_id = $1
      ORDER BY created_at DESC
      LIMIT 1`,
    [userId]
  );

  const row = result.rows[0];
  if (!row) {
    return { cooldownRemainingSeconds: 0, hasActiveOtp: false, expiresAt: null };
  }

  const elapsedSec = Math.floor((Date.now() - Date.parse(iso(row.created_at))) / 1000);
  const cooldownRemainingSeconds = Math.max(
    0,
    EMAIL_OTP_RESEND_COOLDOWN_SECONDS - elapsedSec
  );
  const hasActiveOtp =
    !row.consumed_at &&
    !row.invalidated_at &&
    Number(row.attempts) < Number(row.max_attempts) &&
    Date.parse(iso(row.expires_at)) > Date.now();

  return {
    cooldownRemainingSeconds,
    hasActiveOtp,
    expiresAt: hasActiveOtp ? iso(row.expires_at) : null,
  };
}

/** Issues a single-use 6-digit code, invalidating any previous active one. */
export async function pgIssueEmailOtp(params: {
  userId: string;
  ipAddress: string;
  userAgent: string;
  skipCooldown?: boolean;
}): Promise<EmailOtpIssueResult> {
  const users = await queryPostgres<Row>(
    "SELECT id, email, full_name, email_verified, closed_at FROM users WHERE id = $1",
    [params.userId]
  );
  const user = users.rows[0];
  if (!user || user.closed_at) {
    throw new OtpError("user_not_found", "Conta não encontrada.", 404);
  }

  const email = String(user.email);
  if (Boolean(user.email_verified)) {
    return {
      alreadyVerified: true,
      email,
      fullName: String(user.full_name),
      rawOtpCode: null,
      expiresAt: null,
      cooldownSeconds: 0,
    };
  }

  if (!params.skipCooldown) {
    const cooldown = await pgEmailOtpCooldown(params.userId);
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
  const expiresAt = new Date(Date.now() + EMAIL_OTP_TTL_MS).toISOString();

  await withPostgresTransaction(async (client) => {
    await client.query(
      `UPDATE email_otp_codes
          SET invalidated_at = NOW()
        WHERE user_id = $1 AND consumed_at IS NULL AND invalidated_at IS NULL`,
      [params.userId]
    );
    await client.query(
      `INSERT INTO email_otp_codes (
         id, user_id, email, code_salt, code_hash, attempts, max_attempts,
         expires_at, consumed_at, invalidated_at, created_at
       ) VALUES ($1,$2,$3,$4,$5,0,$6,$7,NULL,NULL,NOW())`,
      [
        generateId("otp"),
        params.userId,
        email.toLowerCase(),
        salt,
        hashEmailOtpCode(params.userId, email, salt, rawOtpCode),
        EMAIL_OTP_MAX_ATTEMPTS,
        expiresAt,
      ]
    );
  });

  await pgLogSecurityEvent({
    userId: params.userId,
    eventType: "email_otp_issued",
    severity: "info",
    summary: "Código OTP de verificação de e-mail emitido com validade de 10 minutos.",
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
  });

  return {
    alreadyVerified: false,
    email,
    fullName: String(user.full_name),
    rawOtpCode,
    expiresAt,
    cooldownSeconds: EMAIL_OTP_RESEND_COOLDOWN_SECONDS,
  };
}

/**
 * Verifies a 6-digit code against the hashed row in PostgreSQL. On success it
 * consumes the code, marks the address verified, retires unused verification
 * links and advances the KYC stage — all in one transaction.
 */
export async function pgVerifyEmailOtp(params: {
  userId: string;
  code: string;
  ipAddress: string;
  userAgent: string;
}): Promise<{ verified: true; user: UserProfile }> {
  const normalizedCode = params.code.replace(/\s+/g, "").trim();
  if (!/^\d{6}$/.test(normalizedCode)) {
    throw new OtpError(
      "otp_format_invalid",
      "Introduz um código numérico de 6 dígitos.",
      400
    );
  }

  const users = await queryPostgres<Row>(
    "SELECT * FROM users WHERE id = $1",
    [params.userId]
  );
  const user = users.rows[0];
  if (!user || user.closed_at) {
    throw new OtpError("user_not_found", "Conta não encontrada.", 404);
  }
  if (Boolean(user.email_verified)) {
    return { verified: true, user: mapUserRow(user) };
  }

  const otpResult = await queryPostgres<Row>(
    `SELECT id, email, code_salt, code_hash, attempts, max_attempts,
            expires_at, consumed_at, invalidated_at
       FROM email_otp_codes
      WHERE user_id = $1
      ORDER BY created_at DESC
      LIMIT 1`,
    [params.userId]
  );
  const otp = otpResult.rows[0];

  if (!otp) {
    throw new OtpError(
      "otp_missing",
      "Nenhum código ativo encontrado. Solicita um novo código de 6 dígitos.",
      400
    );
  }
  if (otp.consumed_at) {
    throw new OtpError(
      "otp_already_used",
      "Este código já foi utilizado. Solicita um novo código se necessário.",
      400
    );
  }
  if (otp.invalidated_at) {
    throw new OtpError(
      "otp_invalidated",
      "Este código deixou de ser válido. Solicita um novo código.",
      400
    );
  }
  if (Date.parse(iso(otp.expires_at)) <= Date.now()) {
    await queryPostgres(
      "UPDATE email_otp_codes SET invalidated_at = NOW() WHERE id = $1",
      [String(otp.id)]
    );
    throw new OtpError(
      "otp_expired",
      "O código de verificação expirou. Pede um novo código de 6 dígitos.",
      400
    );
  }
  if (Number(otp.attempts) >= Number(otp.max_attempts)) {
    await queryPostgres(
      "UPDATE email_otp_codes SET invalidated_at = NOW() WHERE id = $1",
      [String(otp.id)]
    );
    throw new OtpError(
      "otp_max_attempts",
      "Excedeste o limite de tentativas para este código. Solicita um novo código.",
      429
    );
  }

  const candidate = hashEmailOtpCode(
    params.userId,
    String(user.email),
    String(otp.code_salt),
    normalizedCode
  );
  if (!timingSafeHexEqual(candidate, String(otp.code_hash))) {
    const nextAttempts = Number(otp.attempts) + 1;
    const exhausted = nextAttempts >= Number(otp.max_attempts);

    await queryPostgres(
      `UPDATE email_otp_codes
          SET attempts = $1,
              invalidated_at = CASE WHEN $2::boolean THEN NOW() ELSE invalidated_at END
        WHERE id = $3`,
      [nextAttempts, exhausted, String(otp.id)]
    );

    await pgLogSecurityEvent({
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

    const remaining = Number(otp.max_attempts) - nextAttempts;
    throw new OtpError(
      "otp_invalid",
      `Código incorreto. Tens ainda ${remaining} ${remaining === 1 ? "tentativa" : "tentativas"}.`,
      400,
      { remainingAttempts: remaining }
    );
  }

  await withPostgresTransaction(async (client) => {
    const consumed = await client.query(
      `UPDATE email_otp_codes
          SET consumed_at = NOW()
        WHERE id = $1 AND consumed_at IS NULL AND invalidated_at IS NULL`,
      [String(otp.id)]
    );
    if (!consumed.rowCount) {
      throw new OtpError("otp_already_used", "Este código já foi utilizado.", 400);
    }

    await client.query(
      "UPDATE users SET email_verified = true, updated_at = NOW() WHERE id = $1",
      [params.userId]
    );

    await client.query(
      "UPDATE email_verifications SET used_at = NOW() WHERE user_id = $1 AND used_at IS NULL",
      [params.userId]
    );

    await client.query(
      `INSERT INTO kyc_profiles (user_id, onboarding_stage, kyc_status, residence_country, created_at, updated_at)
       VALUES ($1, 'email_verified', 'not_started', $2, NOW(), NOW())
       ON CONFLICT (user_id) DO UPDATE
         SET onboarding_stage = 'email_verified', updated_at = NOW()
         WHERE kyc_profiles.onboarding_stage = 'account_created'`,
      [params.userId, String(user.country || "Portugal")]
    );

    await client.query(
      `INSERT INTO security_events (id, user_id, event_type, severity, summary, ip_address, user_agent, created_at)
       VALUES ($1,$2,'email_verified','info',$3,$4,$5,NOW())`,
      [
        generateId("sec"),
        params.userId,
        "Endereço de e-mail confirmado através de código OTP.",
        params.ipAddress,
        params.userAgent.slice(0, 200),
      ]
    );
  });

  const fresh = await queryPostgres<Row>("SELECT * FROM users WHERE id = $1", [
    params.userId,
  ]);
  return { verified: true, user: mapUserRow(fresh.rows[0]) };
}
