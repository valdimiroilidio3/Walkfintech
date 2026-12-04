import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getClientMeta,
  guardCsrfAndRateLimit,
  jsonError,
  requireAuth,
  requireIdentityAuth,
} from "@/lib/api-helpers";
import { shouldExposeDevAuthTokens } from "@/lib/email/resend";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { logSecurityEvent } from "@/lib/services/auth.service";
import {
  OtpError,
  updateUnverifiedEmailAndIssueOtp,
} from "@/lib/services/email-otp.service";
import {
  emailOtpCooldownIdentity,
  logSecurityIdentity,
  verifyIdentityEmailOtp,
} from "@/lib/services/identity.service";
import {
  isTransactionalEmailConfigured,
  sendEmailOtpMessage,
  sendWelcomeEmailMessage,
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
  const auth = await requireIdentityAuth(request);
  if (!auth.ok) return auth.response;

  const status = await emailOtpCooldownIdentity(auth.user.id);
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

  const auth = await requireIdentityAuth(request);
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
    const wasAlreadyVerified = auth.user.emailVerified;
    const result = await verifyIdentityEmailOtp({
      userId: auth.user.id,
      code: parsed.data.code,
      ipAddress,
      userAgent,
    });

    if (!wasAlreadyVerified && result.user.email) {
      const welcomeDispatch = await sendWelcomeEmailMessage({
        to: result.user.email,
        fullName: result.user.fullName,
        origin: request.nextUrl.origin,
        idempotencyKey: `walk-welcome:${result.user.id}`,
      });
      if (welcomeDispatch.status === "failed") {
        await logSecurityIdentity({
          userId: result.user.id,
          eventType: "welcome_email_dispatch_failed",
          severity: "warning",
          summary: `Falha operacional ao submeter e-mail de boas-vindas (${welcomeDispatch.errorCode || "provider_error"}).`,
          ipAddress,
          userAgent,
        });
      }
    }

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
      idempotencyKey: `walk-otp-email-update:${updated.user.id}:${updated.expiresAt}`,
    });

    if (delivery.status === "failed") {
      logSecurityEvent({
        userId: updated.user.id,
        eventType: "otp_email_dispatch_failed",
        severity: "warning",
        summary: `Falha operacional ao enviar código OTP após correção de e-mail (${delivery.errorCode || "provider_error"}).`,
        ipAddress,
        userAgent,
      });
    }

    const exposeDev = shouldExposeDevAuthTokens();
    const message =
      delivery.status === "accepted"
        ? "Endereço atualizado. Pedido de envio do novo código de 6 dígitos aceite."
        : delivery.status === "failed"
          ? "Endereço atualizado, mas não foi possível submeter o e-mail do código agora. Tenta reenviar dentro de instantes."
          : "Endereço atualizado e novo código de 6 dígitos gerado no servidor.";

    return NextResponse.json({
      user: updated.user,
      emailDispatched: delivery.accepted,
      emailDelivery: {
        status: delivery.status,
        accepted: delivery.accepted,
      },
      cooldownSeconds: updated.cooldownSeconds,
      expiresAt: updated.expiresAt,
      message,
      devOtpCode: exposeDev ? updated.rawOtpCode : undefined,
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
