import { NextRequest, NextResponse } from "next/server";
import {
  getClientMeta,
  guardCsrfAndRateLimit,
  isIframeBearerFallbackEnabled,
  jsonError,
  setSessionCookie,
} from "@/lib/api-helpers";
import { registerUser } from "@/lib/services/auth.service";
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

    const allowFallback =
      Boolean(body?.iframeFallback) && isIframeBearerFallbackEnabled();

    const response = NextResponse.json(
      {
        user: result.user,
        // Exposed strictly in isolated demo/dev mode because no real SMTP provider is connected
        devVerificationToken:
          process.env.WALK_MODE !== "production"
            ? result.verificationTokenDev
            : undefined,
        ...(allowFallback ? { fallbackSessionToken: result.sessionToken } : {}),
      },
      { status: 201 }
    );
    setSessionCookie(response, result.sessionToken, result.expiresAt, request);
    return response;
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Não foi possível concluir o registo.";
    return jsonError(message, 400);
  }
}
