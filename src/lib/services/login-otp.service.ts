import crypto from "node:crypto";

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

const challengesById = new Map<string, LoginOtpChallenge>();
const activeChallengeByUser = new Map<string, string>();

function hashCode(code: string): string {
  return crypto.createHash("sha256").update(code).digest("hex");
}

export async function issueLoginOtpChallenge(
  userId: string,
  email: string,
): Promise<{ challengeId: string; expiresAt: number; emailSent: boolean }> {
  // Invalidate any previous active challenge for this user
  const prevId = activeChallengeByUser.get(userId);
  if (prevId) {
    const prev = challengesById.get(prevId);
    if (prev) prev.used = true;
  }

  const code = String(crypto.randomInt(100000, 1000000));
  const now = Date.now();
  const challenge: LoginOtpChallenge = {
    id: `otp_${crypto.randomUUID()}`,
    userId,
    email,
    codeHash: hashCode(code),
    attempts: 0,
    used: false,
    createdAt: now,
    expiresAt: now + LOGIN_OTP_TTL_MS,
  };

  challengesById.set(challenge.id, challenge);
  activeChallengeByUser.set(userId, challenge.id);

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
          from: process.env.RESEND_FROM_EMAIL || "WALK Fintech <no-reply@walkfintech.app>",
          to: [email],
          subject: "O teu código de segurança WALK",
          text: `Confirma que és tu. O teu código de verificação WALK é: ${code}. Válido por 5 minutos.`,
        }),
      });
      emailSent = res.ok;
    } catch {
      emailSent = false;
    }
  }

  return {
    challengeId: challenge.id,
    expiresAt: challenge.expiresAt,
    emailSent,
  };
}

export function verifyLoginOtpChallenge(
  challengeId: string,
  rawCode: string,
): { ok: true; userId: string } | { ok: false; error: string } {
  const challenge = challengesById.get(challengeId);
  if (!challenge || challenge.used) {
    return { ok: false, error: "Código inválido ou já utilizado." };
  }
  if (Date.now() > challenge.expiresAt) {
    challenge.used = true;
    return { ok: false, error: "O código expirou. Solicita um novo código." };
  }
  if (challenge.attempts >= LOGIN_OTP_MAX_ATTEMPTS) {
    return {
      ok: false,
      error: "Demasiadas tentativas falhadas. Solicita um novo código.",
    };
  }

  const clean = rawCode.replace(/\D/g, "");
  if (clean.length !== 6) {
    challenge.attempts += 1;
    return { ok: false, error: "Introduz um código numérico de 6 dígitos." };
  }

  const candidateBuf = Buffer.from(hashCode(clean), "hex");
  const expectedBuf = Buffer.from(challenge.codeHash, "hex");
  const match =
    candidateBuf.length === expectedBuf.length &&
    crypto.timingSafeEqual(candidateBuf, expectedBuf);

  if (!match) {
    challenge.attempts += 1;
    return { ok: false, error: "Código de verificação incorreto." };
  }

  challenge.used = true;
  return { ok: true, userId: challenge.userId };
}
