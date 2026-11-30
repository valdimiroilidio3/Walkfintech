import { NextRequest, NextResponse } from "next/server";
import {
  getClientMeta,
  guardCsrfAndRateLimit,
  isIframeBearerFallbackEnabled,
  jsonError,
  revokeExistingRequestSession,
  setSessionCookie,
} from "@/lib/api-helpers";
import { authenticateUser } from "@/lib/services/auth.service";
import { loginSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  const blocked = guardCsrfAndRateLimit(request, "auth_login", 15, 60_000);
  if (blocked) return blocked;

  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "Credenciais inválidas.",
        400
      );
    }

    const { ipAddress, userAgent } = getClientMeta(request);
    const result = authenticateUser({
      email: parsed.data.email,
      password: parsed.data.password,
      rememberMe: parsed.data.rememberMe,
      ipAddress,
      userAgent,
    });

    // Strict session rotation: revoke any prior session cookie carried by the browser
    revokeExistingRequestSession(request);

    const allowFallback =
      Boolean(body?.iframeFallback) && isIframeBearerFallbackEnabled();

    const response = NextResponse.json({
      user: result.user,
      ...(allowFallback ? { fallbackSessionToken: result.sessionToken } : {}),
    });
    setSessionCookie(response, result.sessionToken, result.expiresAt, request);
    return response;
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Erro ao iniciar sessão.";
    return jsonError(message, 401);
  }
}
