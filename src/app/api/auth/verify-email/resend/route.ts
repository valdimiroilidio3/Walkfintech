import { NextRequest, NextResponse } from "next/server";
import {
  getClientMeta,
  guardCsrfAndRateLimit,
  jsonError,
  requireAuth,
} from "@/lib/api-helpers";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { resendEmailVerification } from "@/lib/services/auth.service";
import { sendEmailVerificationMessage } from "@/lib/services/email.service";
import { resolveOAuthOrigin } from "@/lib/services/oauth.service";

export async function POST(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(
    request,
    "auth_verify_resend_ip",
    6,
    10 * 60_000
  );
  if (blocked) return blocked;

  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  const perUserLimit = checkRateLimit(
    `auth_verify_resend_user:${auth.user.id}`,
    3,
    10 * 60_000
  );
  if (!perUserLimit.allowed) {
    return NextResponse.json(
      {
        error: `Aguarda ${perUserLimit.retryAfterSeconds} segundos antes de pedir novo código de verificação.`,
        retryAfterSeconds: perUserLimit.retryAfterSeconds,
      },
      {
        status: 429,
        headers: { "Retry-After": String(perUserLimit.retryAfterSeconds) },
      }
    );
  }

  try {
    const { ipAddress, userAgent } = getClientMeta(request);
    const result = resendEmailVerification({
      userId: auth.user.id,
      ipAddress,
      userAgent,
    });

    if (result.alreadyVerified) {
      return NextResponse.json({
        alreadyVerified: true,
        emailDispatched: false,
        message: "O teu endereço de e-mail já está confirmado.",
      });
    }

    const emailDelivery = await sendEmailVerificationMessage({
      to: result.email,
      fullName: result.fullName,
      rawToken: result.rawToken!,
      origin: resolveOAuthOrigin(request),
    });

    return NextResponse.json({
      alreadyVerified: false,
      emailDispatched: emailDelivery.delivered,
      message: emailDelivery.delivered
        ? "Enviámos um novo link de confirmação para o teu e-mail."
        : "Novo código de confirmação gerado. O serviço de envio automático de e-mail ainda não está configurado neste ambiente.",
      devVerificationToken:
        process.env.WALK_MODE !== "production" ? result.rawToken : undefined,
    });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Não foi possível reenviar o e-mail de verificação.";
    return jsonError(message, 400);
  }
}
