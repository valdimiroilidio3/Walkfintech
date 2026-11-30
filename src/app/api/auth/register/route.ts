import { NextRequest, NextResponse } from "next/server";
import {
  getClientMeta,
  guardCsrfAndRateLimit,
  isIframeBearerFallbackEnabled,
  jsonError,
  revokeExistingRequestSession,
  setSessionCookie,
} from "@/lib/api-helpers";
import { registerUser } from "@/lib/services/auth.service";
import { issueEmailOtpCode } from "@/lib/services/email-otp.service";
import {
  sendEmailOtpMessage,
  sendEmailVerificationMessage,
} from "@/lib/services/email.service";
import { ensureKycProfile } from "@/lib/services/kyc.service";
import { resolveOAuthOrigin } from "@/lib/services/oauth.service";
import { registerSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(request, "auth_register", 10, 60_000);
  if (blocked) return blocked;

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
    const result = registerUser({
      fullName: parsed.data.fullName,
      email: parsed.data.email,
      password: parsed.data.password,
      country: parsed.data.country,
      ipAddress,
      userAgent,
    });

    // Strict session rotation on fresh registration
    revokeExistingRequestSession(request);

    // Initialize KYC / Identity onboarding state cleanly at 'account_created'
    ensureKycProfile(result.user.id);

    // Issue initial 6-digit email verification OTP hashed on the server
    const otpIssued = issueEmailOtpCode({
      userId: result.user.id,
      ipAddress,
      userAgent,
      skipCooldown: true,
    });

    // Send transactional OTP + verification email when provider (Resend) is configured
    const [otpDelivery] = await Promise.all([
      otpIssued.rawOtpCode
        ? sendEmailOtpMessage({
            to: result.user.email,
            fullName: result.user.fullName,
            otpCode: otpIssued.rawOtpCode,
          })
        : Promise.resolve({ delivered: false, provider: "unconfigured" as const }),
      sendEmailVerificationMessage({
        to: result.user.email,
        fullName: result.user.fullName,
        rawToken: result.verificationTokenDev,
        origin: resolveOAuthOrigin(request),
      }),
    ]);

    const allowFallback =
      Boolean(body?.iframeFallback) && isIframeBearerFallbackEnabled();

    const response = NextResponse.json(
      {
        user: result.user,
        emailDispatched: otpDelivery.delivered,
        otpCooldownSeconds: otpIssued.cooldownSeconds,
        // Exposed strictly in isolated demo/dev mode when no real email provider is configured
        devVerificationToken:
          process.env.WALK_MODE !== "production"
            ? result.verificationTokenDev
            : undefined,
        devOtpCode:
          process.env.WALK_MODE !== "production"
            ? otpIssued.rawOtpCode
            : undefined,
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
    return jsonError(
      rawMsg || "Não foi possível concluir o registo.",
      400
    );
  }
}
