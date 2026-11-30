import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  extractSessionToken,
  getClientMeta,
  guardCsrfAndRateLimit,
  jsonError,
} from "@/lib/api-helpers";
import { shouldExposeDevAuthTokens } from "@/lib/email/resend";
import { hashToken } from "@/lib/security/crypto";
import { checkRateLimit } from "@/lib/security/rate-limit";
import {
  getSessionByRawToken,
  logSecurityEvent,
  resendEmailVerification,
  resendEmailVerificationByEmail,
} from "@/lib/services/auth.service";
import { sendEmailVerificationMessage } from "@/lib/services/email.service";

const publicResendSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Introduz um endereço de e-mail válido."),
});

const PUBLIC_RESEND_GENERIC_MESSAGE =
  "Se existir uma conta pendente de confirmação associada a este endereço, processámos o pedido de reenvio.";

export async function POST(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(
    request,
    "auth_verify_resend_ip",
    6,
    10 * 60_000
  );
  if (blocked) return blocked;

  const { ipAddress, userAgent } = getClientMeta(request);
  const rawSessionToken = extractSessionToken(request);
  const sessionCtx = getSessionByRawToken(rawSessionToken);

  // Path 1: Authenticated user resend (preserves existing session-scoped resend flow)
  if (sessionCtx) {
    const perUserLimit = checkRateLimit(
      `auth_verify_resend_user:${sessionCtx.user.id}`,
      3,
      10 * 60_000
    );
    if (!perUserLimit.allowed) {
      return NextResponse.json(
        {
          error: `Aguarda ${perUserLimit.retryAfterSeconds} segundos antes de pedir novo link de verificação.`,
          retryAfterSeconds: perUserLimit.retryAfterSeconds,
        },
        {
          status: 429,
          headers: { "Retry-After": String(perUserLimit.retryAfterSeconds) },
        }
      );
    }

    try {
      const result = resendEmailVerification({
        userId: sessionCtx.user.id,
        ipAddress,
        userAgent,
      });

      if (result.alreadyVerified) {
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

      const emailDelivery = await sendEmailVerificationMessage({
        to: result.email,
        fullName: result.fullName,
        rawToken: result.rawToken!,
        origin: request.nextUrl.origin,
        idempotencyKey: `walk-verify-resend:${hashToken(result.rawToken!).slice(0, 24)}`,
      });

      if (emailDelivery.status === "failed") {
        logSecurityEvent({
          userId: sessionCtx.user.id,
          eventType: "email_verification_dispatch_failed",
          severity: "warning",
          summary: `Falha operacional ao reenviar e-mail de verificação (${emailDelivery.errorCode || "provider_error"}).`,
          ipAddress,
          userAgent,
        });
      }

      const exposeDev = shouldExposeDevAuthTokens();
      const message =
        emailDelivery.status === "accepted"
          ? "Pedido de envio de novo link de confirmação aceite. Verifica o teu e-mail."
          : emailDelivery.status === "failed"
            ? "Gerámos um novo pedido, mas o fornecedor de e-mail não conseguiu aceitar o envio neste momento. Tenta novamente em breve."
            : "Novo link de confirmação gerado. O serviço de envio automático de e-mail não está configurado neste ambiente.";

      return NextResponse.json({
        alreadyVerified: false,
        emailDispatched: emailDelivery.accepted,
        emailDelivery: {
          status: emailDelivery.status,
          accepted: emailDelivery.accepted,
        },
        message,
        devVerificationToken: exposeDev ? result.rawToken : undefined,
      });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Não foi possível reenviar o e-mail de verificação.";
      return jsonError(message, 400);
    }
  }

  // Path 2: Public non-enumerating resend by email (e.g. from expired link in another browser)
  let rawBody: unknown = null;
  try {
    rawBody = await request.json();
  } catch {
    rawBody = null;
  }

  if (!rawBody || typeof rawBody !== "object" || !("email" in rawBody)) {
    return jsonError(
      "Sessão expirada ou inexistente. Inicia sessão ou indica o endereço de e-mail.",
      401,
      { code: "SESSION_EXPIRED" }
    );
  }

  const parsed = publicResendSchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonError(
      parsed.error.issues[0]?.message || "Introduz um endereço de e-mail válido.",
      400
    );
  }

  const emailHashKey = hashToken(parsed.data.email).slice(0, 24);
  const perEmailLimit = checkRateLimit(
    `auth_verify_resend_email:${emailHashKey}`,
    3,
    10 * 60_000
  );
  if (!perEmailLimit.allowed) {
    return NextResponse.json(
      {
        error: `Aguarda ${perEmailLimit.retryAfterSeconds} segundos antes de pedir novo reenvio.`,
        retryAfterSeconds: perEmailLimit.retryAfterSeconds,
      },
      {
        status: 429,
        headers: { "Retry-After": String(perEmailLimit.retryAfterSeconds) },
      }
    );
  }

  const pending = resendEmailVerificationByEmail({
    email: parsed.data.email,
    ipAddress,
    userAgent,
  });

  if (pending.shouldSend && pending.rawToken && pending.email && pending.userId) {
    const dispatch = await sendEmailVerificationMessage({
      to: pending.email,
      fullName: pending.fullName || "Cliente WALK",
      rawToken: pending.rawToken,
      origin: request.nextUrl.origin,
      idempotencyKey: `walk-verify-public:${hashToken(pending.rawToken).slice(0, 24)}`,
    });

    if (dispatch.status === "failed") {
      logSecurityEvent({
        userId: pending.userId,
        eventType: "email_verification_dispatch_failed",
        severity: "warning",
        summary: `Falha operacional ao reenviar verificação pública (${dispatch.errorCode || "provider_error"}).`,
        ipAddress,
        userAgent,
      });
    }
  }

  // Always return the exact same neutral response without leaking existence or tokens
  return NextResponse.json({
    message: PUBLIC_RESEND_GENERIC_MESSAGE,
  });
}
