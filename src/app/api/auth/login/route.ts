import { NextRequest, NextResponse } from "next/server";
import {
  extractQuickAccessToken,
  getClientMeta,
  guardCsrfAndRateLimit,
  isIframeBearerFallbackEnabled,
  jsonError,
  revokeExistingRequestSession,
  setSessionCookie,
} from "@/lib/api-helpers";
import { resolvePostgresConnectionString } from "@/lib/db/postgres";
import { authenticateUser } from "@/lib/services/auth.service";
import { authenticateUserPg, createSessionForUserPg } from "@/lib/services/auth-pg.service";
import { authenticateIdentity } from "@/lib/services/identity.service";
import { getQuickAccessContext } from "@/lib/services/pin.service";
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
    const isDemoWalkAccount = parsed.data.identifier.trim().toLowerCase().endsWith("@walk.demo");
    if (resolvePostgresConnectionString().url && !isDemoWalkAccount) {
      try {
        const pgAuth = await authenticateUserPg({
          identifier: parsed.data.identifier,
          password: parsed.data.password,
        });
        if (!pgAuth) {
          return jsonError("Credenciais inválidas.", 401);
        }
        const session = await createSessionForUserPg(pgAuth.user.id);
        const response = NextResponse.json(
          { user: pgAuth.user, hasQuickPin: false, persistence: "postgres" },
          { status: 200, headers: { "Cache-Control": "no-store" } },
        );
        setSessionCookie(response, session.rawToken, session.expiresAt);
        return response;
      } catch {
        // Fall back to local/demo store if PostgreSQL is unreachable
      }
    }

    const result = isDemoWalkAccount
      ? authenticateUser({
          email: parsed.data.identifier,
          password: parsed.data.password,
          rememberMe: parsed.data.rememberMe,
          ipAddress,
          userAgent,
        })
      : await authenticateIdentity({
          email: parsed.data.identifier,
          password: parsed.data.password,
          rememberMe: parsed.data.rememberMe,
          ipAddress,
          userAgent,
        });

    // Strict session rotation: revoke any prior session cookie carried by the browser
    await revokeExistingRequestSession(request);

    const existingQuick = getQuickAccessContext(extractQuickAccessToken(request));
    const hasQuickPin = Boolean(
      existingQuick && existingQuick.userId === result.user.id
    );

    const allowFallback =
      Boolean(body?.iframeFallback) && isIframeBearerFallbackEnabled();

    const response = NextResponse.json({
      user: result.user,
      hasQuickPin,
      ...(allowFallback ? { fallbackSessionToken: result.sessionToken } : {}),
    });
    setSessionCookie(response, result.sessionToken, result.expiresAt, request);
    return response;
  } catch (err) {
    const message =
      err instanceof Error && err.message.trim()
        ? err.message
        : "Não foi possível iniciar sessão neste momento.";
    return jsonError(message, 401);
  }
}
