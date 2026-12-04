import { NextRequest, NextResponse } from "next/server";
import {
  getClientMeta,
  guardCsrfAndRateLimit,
  jsonError,
  requireIdentityAuth,
} from "@/lib/api-helpers";
import { shouldExposeDevAuthTokens } from "@/lib/email/resend";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { OtpError } from "@/lib/services/email-otp.service";
import {
  issueIdentityEmailOtp,
  logSecurityIdentity,
} from "@/lib/services/identity.service";
import { sendEmailOtpMessage } from "@/lib/services/email.service";

export async function POST(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(
    request,
    "auth_otp_send_ip",
    10,
    15 * 60_000
  );
  if (blocked) return blocked;

  const auth = await requireIdentityAuth(request);
  if (!auth.ok) return auth.response;

  const userLimit = checkRateLimit(
    `auth_otp_send_user:${auth.user.id}`,
    5,
    15 * 60_000
  );
  if (!userLimit.allowed) {
    return NextResponse.json(
      {
        error: `Atingiste o limite de reenvios. Tenta novamente dentro de ${userLimit.retryAfterSeconds} segundos.`,
        retryAfterSeconds: userLimit.retryAfterSeconds,
      },
      {
        status: 429,
        headers: { "Retry-After": String(userLimit.retryAfterSeconds) },
      }
    );
  }

  try {
    const { ipAddress, userAgent } = getClientMeta(request);
    const issued = await issueIdentityEmailOtp({
      userId: auth.user.id,
      ipAddress,
      userAgent,
    });

    if (issued.alreadyVerified) {
      return NextResponse.json({
        alreadyVerified: true,
        emailDispatched: false,
        emailDelivery: {
          status: "unconfigured",
          accepted: false,
        },
        message: "O teu endereço de e-mail já está confirmado.",
      });
    }

    const delivery = await sendEmailOtpMessage({
      to: issued.email,
      fullName: issued.fullName,
      otpCode: issued.rawOtpCode!,
      idempotencyKey: `walk-otp-send:${auth.user.id}:${issued.expiresAt}`,
    });

    if (delivery.status === "failed") {
      await logSecurityIdentity({
        userId: auth.user.id,
        eventType: "otp_email_dispatch_failed",
        severity: "warning",
        summary: `Falha operacional ao reenviar código OTP (${delivery.errorCode || "provider_error"}).`,
        ipAddress,
        userAgent,
      });
    }

    const exposeDev = shouldExposeDevAuthTokens();
    const message =
      delivery.status === "accepted"
        ? "Pedido de envio de novo código de 6 dígitos aceite. Verifica o teu e-mail."
        : delivery.status === "failed"
          ? "Novo código gerado, mas o fornecedor de e-mail não conseguiu aceitar o envio agora. Tenta reenviar após a contagem."
          : "Novo código de 6 dígitos gerado no servidor. O envio automático por e-mail aguarda configuração de fornecedor neste ambiente.";

    return NextResponse.json({
      alreadyVerified: false,
      emailDispatched: delivery.accepted,
      emailDelivery: {
        status: delivery.status,
        accepted: delivery.accepted,
      },
      cooldownSeconds: issued.cooldownSeconds,
      expiresAt: issued.expiresAt,
      message,
      devOtpCode: exposeDev ? issued.rawOtpCode : undefined,
    });
  } catch (err) {
    if (err instanceof OtpError) {
      const retry =
        typeof err.extra?.retryAfterSeconds === "number"
          ? String(err.extra.retryAfterSeconds)
          : undefined;
      return NextResponse.json(
        {
          error: err.message,
          code: err.code,
          ...(err.extra ?? {}),
        },
        {
          status: err.statusCode,
          headers: retry ? { "Retry-After": retry } : undefined,
        }
      );
    }
    return jsonError("Não foi possível emitir um novo código agora.", 400);
  }
}
