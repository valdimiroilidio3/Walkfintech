import { NextRequest, NextResponse } from "next/server";
import {
  getClientMeta,
  guardCsrfAndRateLimit,
  jsonError,
} from "@/lib/api-helpers";
import {
  logSecurityEvent,
  verifyEmailByToken,
} from "@/lib/services/auth.service";
import { sendWelcomeEmailMessage } from "@/lib/services/email.service";

export async function POST(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(request, "auth_verify_email", 15, 60_000);
  if (blocked) return blocked;

  try {
    const body = (await request.json()) as { token?: string };
    if (!body.token || typeof body.token !== "string") {
      return jsonError("Token de verificação em falta.", 400);
    }
    const res = verifyEmailByToken(body.token.trim());

    if (res.verified && !res.wasAlreadyVerified && res.email) {
      const welcomeDispatch = await sendWelcomeEmailMessage({
        to: res.email,
        fullName: res.fullName,
        origin: request.nextUrl.origin,
        idempotencyKey: `walk-welcome:${res.userId}`,
      });
      if (welcomeDispatch.status === "failed") {
        const { ipAddress, userAgent } = getClientMeta(request);
        logSecurityEvent({
          userId: res.userId,
          eventType: "welcome_email_dispatch_failed",
          severity: "warning",
          summary: `Falha operacional ao submeter e-mail de boas-vindas (${welcomeDispatch.errorCode || "provider_error"}).`,
          ipAddress,
          userAgent,
        });
      }
    }

    return NextResponse.json({
      verified: res.verified,
      userId: res.userId,
    });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Falha na verificação de e-mail.",
      400
    );
  }
}
