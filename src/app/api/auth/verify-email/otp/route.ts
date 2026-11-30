import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getClientMeta,
  guardCsrfAndRateLimit,
  jsonError,
  requireAuth,
} from "@/lib/api-helpers";
import { checkRateLimit } from "@/lib/security/rate-limit";
import {
  getEmailOtpCooldownStatus,
  OtpError,
  updateUnverifiedEmailAndIssueOtp,
  verifyEmailOtpCode,
} from "@/lib/services/email-otp.service";
import {
  isTransactionalEmailConfigured,
  sendEmailOtpMessage,
} from "@/lib/services/email.service";

const verifyOtpSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Introduz um código numérico de 6 dígitos."),
});

const correctEmailSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Introduz um endereço de e-mail válido."),
});

export async function GET(request: NextRequest) {
  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  const status = getEmailOtpCooldownStatus(auth.user.id);
  return NextResponse.json(
    {
      email: auth.user.email,
      emailVerified: auth.user.emailVerified,
      cooldownRemainingSeconds: status.cooldownRemainingSeconds,
      hasActiveOtp: status.hasActiveOtp,
      expiresAt: status.expiresAt,
      transactionalEmailConfigured: isTransactionalEmailConfigured(),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(
    request,
    "auth_verify_otp_ip",
    15,
    5 * 60_000
  );
  if (blocked) return blocked;

  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  const userLimit = checkRateLimit(
    `auth_verify_otp_user:${auth.user.id}`,
    10,
    5 * 60_000
  );
  if (!userLimit.allowed) {
    return NextResponse.json(
      {
        error: `Demasiadas tentativas. Tenta novamente dentro de ${userLimit.retryAfterSeconds} segundos.`,
        retryAfterSeconds: userLimit.retryAfterSeconds,
      },
      {
        status: 429,
        headers: { "Retry-After": String(userLimit.retryAfterSeconds) },
      }
    );
  }

  try {
    const body = await request.json();
    const parsed = verifyOtpSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "Código de verificação inválido.",
        400
      );
    }

    const { ipAddress, userAgent } = getClientMeta(request);
    const result = verifyEmailOtpCode({
      userId: auth.user.id,
      code: parsed.data.code,
      ipAddress,
      userAgent,
    });

    return NextResponse.json({
      verified: true,
      user: result.user,
      message: "O teu endereço de e-mail foi confirmado com sucesso.",
    });
  } catch (err) {
    if (err instanceof OtpError) {
      return jsonError(err.message, err.statusCode, {
        code: err.code,
        ...(err.extra ?? {}),
      });
    }
    return jsonError("Não foi possível validar o código de verificação.", 400);
  }
}

export async function PATCH(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(
    request,
    "auth_otp_change_email_ip",
    8,
    15 * 60_000
  );
  if (blocked) return blocked;

  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  const userLimit = checkRateLimit(
    `auth_otp_change_email_user:${auth.user.id}`,
    4,
    15 * 60_000
  );
  if (!userLimit.allowed) {
    return NextResponse.json(
      {
        error: `Aguarda ${userLimit.retryAfterSeconds} segundos antes de alterar novamente o e-mail.`,
        retryAfterSeconds: userLimit.retryAfterSeconds,
      },
      {
        status: 429,
        headers: { "Retry-After": String(userLimit.retryAfterSeconds) },
      }
    );
  }

  try {
    const body = await request.json();
    const parsed = correctEmailSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "Introduz um endereço de e-mail válido.",
        400
      );
    }

    const { ipAddress, userAgent } = getClientMeta(request);
    const updated = updateUnverifiedEmailAndIssueOtp({
      userId: auth.user.id,
      newEmail: parsed.data.email,
      ipAddress,
      userAgent,
    });

    const delivery = await sendEmailOtpMessage({
      to: updated.user.email,
      fullName: updated.user.fullName,
      otpCode: updated.rawOtpCode,
    });

    return NextResponse.json({
      user: updated.user,
      emailDispatched: delivery.delivered,
      cooldownSeconds: updated.cooldownSeconds,
      expiresAt: updated.expiresAt,
      message: delivery.delivered
        ? "Endereço atualizado. Enviámos um novo código de 6 dígitos para o teu e-mail."
        : "Endereço atualizado e novo código de 6 dígitos gerado no servidor.",
      devOtpCode:
        process.env.WALK_MODE !== "production" ? updated.rawOtpCode : undefined,
    });
  } catch (err) {
    if (err instanceof OtpError) {
      return jsonError(err.message, err.statusCode, {
        code: err.code,
        ...(err.extra ?? {}),
      });
    }
    return jsonError("Não foi possível atualizar o endereço de e-mail.", 400);
  }
}
