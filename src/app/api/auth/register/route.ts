import { NextRequest, NextResponse } from "next/server";
import {
  getClientMeta,
  guardCsrfAndRateLimit,
  isIframeBearerFallbackEnabled,
  jsonError,
  revokeExistingRequestSession,
  setSessionCookie,
} from "@/lib/api-helpers";
import { assertAccountPersistence } from "@/lib/db/persistence";
import { resolvePostgresConnectionString } from "@/lib/db/postgres";
import { createSessionForUserPg, registerUserPg } from "@/lib/services/auth-pg.service";
import {
  shouldExposeDevAuthTokens,
  type EmailDispatchStatus,
} from "@/lib/email/resend";
import {
  ensureIdentityKycProfile,
  issueIdentityEmailOtp,
  logSecurityIdentity,
  registerIdentity,
} from "@/lib/services/identity.service";
import { sendEmailVerificationMessage } from "@/lib/services/email.service";
import { registerSchema } from "@/lib/validation";

function describeRegistrationEmailStatus(status: EmailDispatchStatus): string {
  if (status === "accepted") {
    return "Pedido de envio de e-mail de confirmação aceite pelo fornecedor. Verifica a tua caixa de entrada.";
  }
  if (status === "failed") {
    return "A tua conta foi criada, mas não foi possível enviar o e-mail de confirmação neste momento. Podes pedir o reenvio na página seguinte.";
  }
  return "Conta criada. O envio automático de e-mail não está configurado neste ambiente.";
}

export async function POST(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(request, "auth_register", 10, 60_000);
  if (blocked) return blocked;

  // A real account must survive the request that created it. On ephemeral
  // storage without PostgreSQL, nothing is created.
  if (!resolvePostgresConnectionString().url) {
    const persistence = assertAccountPersistence();
    if (!persistence.ok) {
      return NextResponse.json(
        { error: persistence.message, code: "PERSISTENCE_NOT_CONFIGURED" },
        { status: 503, headers: { "Cache-Control": "no-store" } }
      );
    }
  }

  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "Dados de registo inválidos.",
        400,
        { issues: parsed.error.issues }
      );
    }

    const { ipAddress, userAgent } = getClientMeta(request);
    const result = await registerIdentity({
      fullName: parsed.data.fullName,
      email: parsed.data.email,
      phone: parsed.data.phone,
      password: parsed.data.password,
      country: parsed.data.country,
      ipAddress,
      userAgent,
    });

    // Strict session rotation on fresh registration
    await revokeExistingRequestSession(request);

    // PostgreSQL writes the KYC profile and the first 6-digit OTP inside the
    // registration transaction, so there is nothing to replay here. On SQLite
    // these two steps stay explicit and keep their previous behaviour.
    if (!result.otp) {
      await ensureIdentityKycProfile(result.user.id);
    }
    const otpIssued =
      result.otp ??
      (await issueIdentityEmailOtp({
        userId: result.user.id,
        ipAddress,
        userAgent,
        skipCooldown: true,
      }));

    // Dispatch a single unified verification email via Resend (verification link + 6-digit OTP).
    // Uses canonical NEXT_PUBLIC_APP_URL origin validation and an idempotency key per account.
    const emailResult = await sendEmailVerificationMessage({
      to: result.user.email,
      fullName: result.user.fullName,
      rawToken: result.verificationTokenDev,
      otpCode: otpIssued.rawOtpCode,
      origin: request.nextUrl.origin,
      idempotencyKey: `walk-register-verify:${result.user.id}`,
    });

    if (emailResult.status === "failed") {
      await logSecurityIdentity({
        userId: result.user.id,
        eventType: "email_verification_dispatch_failed",
        severity: "warning",
        summary: `Falha operacional ao submeter e-mail de verificação (${emailResult.errorCode || "provider_error"}).`,
        ipAddress,
        userAgent,
      });
    }

    const exposeDevTokens = shouldExposeDevAuthTokens();
    const allowFallback =
      Boolean(body?.iframeFallback) && isIframeBearerFallbackEnabled();

    const response = NextResponse.json(
      {
        user: result.user,
        emailDispatched: emailResult.accepted,
        emailDelivery: {
          status: emailResult.status,
          accepted: emailResult.accepted,
          canResend: true,
          message: describeRegistrationEmailStatus(emailResult.status),
        },
        otpCooldownSeconds: otpIssued.cooldownSeconds,
        // Never exposed in production, public Vercel Previews, or when Resend is configured
        devVerificationToken: exposeDevTokens
          ? result.verificationTokenDev
          : undefined,
        devOtpCode: exposeDevTokens ? otpIssued.rawOtpCode : undefined,
        ...(allowFallback ? { fallbackSessionToken: result.sessionToken } : {}),
      },
      { status: 201 }
    );
    setSessionCookie(response, result.sessionToken, result.expiresAt, request);
    return response;
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : "";
    // Neutral anti-enumeration message on duplicate email attempts over HTTP
    if (/já existe/i.test(rawMsg)) {
      return jsonError(
        "Não foi possível concluir o registo com os dados fornecidos. Se já tens conta na WALK, inicia sessão ou recupera a palavra-passe.",
        400
      );
    }
    console.error("[auth/register] Registration failed", {
      errorCode: typeof err === "object" && err && "code" in err ? String((err as { code: unknown }).code) : undefined,
      message: rawMsg,
    });
    return jsonError(
      rawMsg
        ? `Não foi possível concluir o registo: ${rawMsg}`
        : "Não foi possível concluir o registo neste momento. Tenta novamente.",
      500
    );
  }
}
