import { NextRequest, NextResponse } from "next/server";
import {
  getClientMeta,
  guardCsrfAndRateLimit,
  jsonError,
  requireAuth,
} from "@/lib/api-helpers";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { issueEmailOtpCode, OtpError } from "@/lib/services/email-otp.service";
import { sendEmailOtpMessage } from "@/lib/services/email.service";

export async function POST(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(
    request,
    "auth_otp_send_ip",
    10,
    15 * 60_000
  );
  if (blocked) return blocked;

  const auth = requireAuth(request);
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
    const issued = issueEmailOtpCode({
      userId: auth.user.id,
      ipAddress,
      userAgent,
    });

    if (issued.alreadyVerified) {
      return NextResponse.json({
        alreadyVerified: true,
        emailDispatched: false,
        message: "O teu endereço de e-mail já está confirmado.",
      });
    }

    const delivery = await sendEmailOtpMessage({
      to: issued.email,
      fullName: issued.fullName,
      otpCode: issued.rawOtpCode!,
    });

    return NextResponse.json({
      alreadyVerified: false,
      emailDispatched: delivery.delivered,
      cooldownSeconds: issued.cooldownSeconds,
      expiresAt: issued.expiresAt,
      message: delivery.delivered
        ? "Enviámos um novo código de 6 dígitos para o teu e-mail."
        : "Novo código de 6 dígitos gerado no servidor. O envio automático por e-mail aguarda configuração de fornecedor neste ambiente.",
      devOtpCode:
        process.env.WALK_MODE !== "production" ? issued.rawOtpCode : undefined,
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
