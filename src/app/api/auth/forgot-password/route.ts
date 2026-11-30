import { NextRequest, NextResponse } from "next/server";
import {
  getClientMeta,
  guardCsrfAndRateLimit,
  jsonError,
} from "@/lib/api-helpers";
import { shouldExposeDevAuthTokens } from "@/lib/email/resend";
import { hashToken } from "@/lib/security/crypto";
import { checkRateLimit } from "@/lib/security/rate-limit";
import {
  createPasswordReset,
  logSecurityEvent,
} from "@/lib/services/auth.service";
import { sendPasswordResetMessage } from "@/lib/services/email.service";
import { forgotPasswordSchema } from "@/lib/validation";

const GENERIC_RECOVERY_MESSAGE =
  "Se existir uma conta associada a estes dados, enviámos instruções de recuperação.";

export async function POST(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(request, "auth_forgot", 8, 60_000);
  if (blocked) return blocked;

  try {
    const body = await request.json();
    const parsed = forgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message ||
          "Introduz um e-mail ou número de telefone válido.",
        400
      );
    }

    // Per-identifier rate limiting evaluated BEFORE account lookup so account existence cannot be enumerated
    const emailBucket = hashToken(parsed.data.identifier).slice(0, 24);
    const perEmailLimit = checkRateLimit(
      `auth_forgot_email:${emailBucket}`,
      4,
      15 * 60_000
    );
    if (!perEmailLimit.allowed) {
      return NextResponse.json(
        {
          error: `Demasiados pedidos de recuperação. Tenta novamente dentro de ${perEmailLimit.retryAfterSeconds} segundos.`,
          retryAfterSeconds: perEmailLimit.retryAfterSeconds,
        },
        {
          status: 429,
          headers: { "Retry-After": String(perEmailLimit.retryAfterSeconds) },
        }
      );
    }

    const { ipAddress, userAgent } = getClientMeta(request);
    const { devResetToken, recipientName, recipientEmail, userId } =
      createPasswordReset(parsed.data.identifier, ipAddress, userAgent);

    if (devResetToken && recipientEmail) {
      const dispatch = await sendPasswordResetMessage({
        to: recipientEmail,
        fullName: recipientName || "Cliente WALK",
        rawToken: devResetToken,
        origin: request.nextUrl.origin,
        idempotencyKey: `walk-pw-reset:${hashToken(devResetToken).slice(0, 24)}`,
      });

      if (dispatch.status === "failed" && userId) {
        logSecurityEvent({
          userId,
          eventType: "password_reset_email_failed",
          severity: "warning",
          summary: `Falha operacional ao submeter e-mail de recuperação de palavra-passe (${dispatch.errorCode || "provider_error"}).`,
          ipAddress,
          userAgent,
        });
      }
    }

    // Never expose devResetToken in production, public Vercel Previews, or when Resend is configured
    const exposeDev = shouldExposeDevAuthTokens();
    return NextResponse.json({
      message: GENERIC_RECOVERY_MESSAGE,
      devResetToken: exposeDev ? devResetToken : undefined,
    });
  } catch {
    return jsonError("Erro ao processar pedido de recuperação.", 500);
  }
}
