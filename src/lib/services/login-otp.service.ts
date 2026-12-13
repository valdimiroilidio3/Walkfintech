import crypto from "node:crypto";
import { getDb } from "@/lib/db";
import { queryPostgres, resolvePostgresConnectionString } from "@/lib/db/postgres";

export const LOGIN_OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
export const LOGIN_OTP_MAX_ATTEMPTS = 5;

export interface LoginOtpChallenge {
  id: string;
  userId: string;
  email: string;
  codeHash: string;
  attempts: number;
  used: boolean;
  createdAt: number;
  expiresAt: number;
}

function ensureOtpTable() {
  const db = getDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS login_otp_challenges (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      email TEXT NOT NULL,
      code_hash TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      used INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_login_otp_user ON login_otp_challenges(user_id, used);
  `);
  return db;
}

function hashCode(code: string): string {
  return crypto.createHash("sha256").update(code).digest("hex");
}

export async function issueLoginOtpChallenge(
  userId: string,
  email: string,
): Promise<{ challengeId: string; expiresAt: number; emailSent: boolean }> {
  const db = ensureOtpTable();

  // Invalidate any previous active challenge for this user
  db.prepare("UPDATE login_otp_challenges SET used = 1 WHERE user_id = ? AND used = 0").run(
    userId,
  );

  const code = String(crypto.randomInt(100000, 1000000));
  const now = Date.now();
  const challengeId = `otp_${crypto.randomUUID()}`;
  const expiresAt = now + LOGIN_OTP_TTL_MS;

  db.prepare(
    `INSERT INTO login_otp_challenges (id, user_id, email, code_hash, attempts, used, created_at, expires_at)
     VALUES (?, ?, ?, ?, 0, 0, ?, ?)`,
  ).run(challengeId, userId, email, hashCode(code), now, expiresAt);

  let emailSent = false;
  const resendKey = process.env.RESEND_API_KEY;
  if (resendKey) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from:
            process.env.RESEND_FROM_EMAIL ||
            "WALK Fintech <no-reply@walkfintech.app>",
          to: [email],
          subject: "O teu código de segurança WALK",
          text: `Confirma que és tu. O teu código de verificação WALK é: ${code}. Válido por 5 minutos. Não partilhes este código.`,
        }),
      });
      emailSent = res.ok;
    } catch {
      emailSent = false;
    }
  }

  return {
    challengeId,
    expiresAt,
    emailSent,
  };
}

export function verifyLoginOtpChallenge(
  challengeId: string,
  rawCode: string,
): { ok: true; userId: string } | { ok: false; error: string } {
  const db = ensureOtpTable();
  const row = db
    .prepare(
      "SELECT id, user_id, code_hash, attempts, used, expires_at FROM login_otp_challenges WHERE id = ? LIMIT 1",
    )
    .get(challengeId) as
    | {
        id: string;
        user_id: string;
        code_hash: string;
        attempts: number;
        used: number;
        expires_at: number;
      }
    | undefined;

  if (!row || row.used === 1) {
    return { ok: false, error: "Código inválido ou já utilizado." };
  }
  if (Date.now() > row.expires_at) {
    db.prepare("UPDATE login_otp_challenges SET used = 1 WHERE id = ?").run(
      challengeId,
    );
    return { ok: false, error: "O código expirou. Solicita um novo código." };
  }
  if (row.attempts >= LOGIN_OTP_MAX_ATTEMPTS) {
    return {
      ok: false,
      error: "Demasiadas tentativas falhadas. Solicita um novo código.",
    };
  }

  const clean = rawCode.replace(/\D/g, "");
  if (clean.length !== 6) {
    db.prepare(
      "UPDATE login_otp_challenges SET attempts = attempts + 1 WHERE id = ?",
    ).run(challengeId);
    return { ok: false, error: "Introduz um código numérico de 6 dígitos." };
  }

  const candidateBuf = Buffer.from(hashCode(clean), "hex");
  const expectedBuf = Buffer.from(row.code_hash, "hex");
  const match =
    candidateBuf.length === expectedBuf.length &&
    crypto.timingSafeEqual(candidateBuf, expectedBuf);

  if (!match) {
    db.prepare(
      "UPDATE login_otp_challenges SET attempts = attempts + 1 WHERE id = ?",
    ).run(challengeId);
    return { ok: false, error: "Código de verificação incorreto." };
  }

  db.prepare("UPDATE login_otp_challenges SET used = 1 WHERE id = ?").run(
    challengeId,
  );
  return { ok: true, userId: row.user_id };
}
