import { NextRequest, NextResponse } from "next/server";
import { validateCsrfOrigin } from "./security/csrf";
import { sanitizeIp } from "./security/crypto";
import { checkRateLimit } from "./security/rate-limit";
import {
  SESSION_COOKIE_NAME,
  getSessionByRawToken,
  revokeSessionByRawToken,
} from "./services/auth.service";
import {
  OAUTH_LINK_COOKIE_NAME,
  OAUTH_TX_COOKIE_NAME,
} from "./services/oauth.service";
import { QUICK_ACCESS_COOKIE_NAME } from "./services/pin.service";
import { sessionIdentity } from "./services/identity.service";
import type { UserProfile } from "./types";

export function getClientMeta(request: NextRequest): {
  ipAddress: string;
  userAgent: string;
} {
  return {
    ipAddress: sanitizeIp(
      request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip")
    ),
    userAgent: request.headers.get("user-agent") || "Unknown Client",
  };
}

export function jsonError(
  message: string,
  status = 400,
  extra?: Record<string, unknown>
): NextResponse {
  return NextResponse.json(
    {
      error: message,
      ...(extra ?? {}),
    },
    { status }
  );
}

export function guardCsrfAndRateLimit(
  request: NextRequest,
  scope: string,
  maxRequests = 30,
  windowMs = 60_000
): NextResponse | null {
  const csrf = validateCsrfOrigin(request);
  if (!csrf.valid) {
    return jsonError(csrf.reason || "Pedido bloqueado por proteção CSRF.", 403);
  }

  const { ipAddress } = getClientMeta(request);
  const rl = checkRateLimit(`${scope}:${ipAddress}`, maxRequests, windowMs);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        error: `Demasiados pedidos. Tenta novamente dentro de ${rl.retryAfterSeconds} segundos.`,
        retryAfterSeconds: rl.retryAfterSeconds,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rl.retryAfterSeconds) },
      }
    );
  }

  return null;
}

export function guardRateLimitOnly(
  request: NextRequest,
  scope: string,
  maxRequests = 30,
  windowMs = 60_000
): NextResponse | null {
  const { ipAddress } = getClientMeta(request);
  const rl = checkRateLimit(`${scope}:${ipAddress}`, maxRequests, windowMs);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        error: `Demasiados pedidos. Tenta novamente dentro de ${rl.retryAfterSeconds} segundos.`,
        retryAfterSeconds: rl.retryAfterSeconds,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rl.retryAfterSeconds) },
      }
    );
  }
  return null;
}

export async function revokeExistingRequestSession(request: NextRequest): Promise<void> {
  const existingToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (existingToken) {
    const { revokeIdentitySession } = await import("./services/identity.service");
    await revokeIdentitySession(existingToken);
  }
}

export function isIframeBearerFallbackEnabled(): boolean {
  return process.env.WALK_MODE !== "production";
}

/**
 * Only render the client-side iframe fallback gate when the incoming request
 * actually originates from an embedded iframe (or RSC navigation within one)
 * in non-production demo mode. Direct top-level browser requests without a
 * valid session cookie MUST receive an immediate server redirect to /entrar.
 */
export function shouldUseIframeAuthGate(requestHeaders: {
  get(name: string): string | null;
}): boolean {
  if (!isIframeBearerFallbackEnabled()) return false;
  const fetchDest = requestHeaders.get("sec-fetch-dest")?.toLowerCase() ?? "";
  if (fetchDest === "iframe") return true;
  const isRsc = requestHeaders.get("rsc") === "1";
  if (isRsc && fetchDest !== "document") return true;
  return false;
}

export function extractSessionToken(request: NextRequest): string | undefined {
  const cookieToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (cookieToken) return cookieToken;

  if (isIframeBearerFallbackEnabled()) {
    const authHeader = request.headers.get("authorization");
    if (authHeader && authHeader.startsWith("Bearer ")) {
      const bearer = authHeader.slice(7).trim();
      if (bearer.length >= 16) return bearer;
    }
  }

  return undefined;
}

export function requireAuth(request: NextRequest):
  | { ok: true; user: UserProfile; sessionId: string }
  | { ok: false; response: NextResponse } {
  const rawToken = extractSessionToken(request);
  const ctx = getSessionByRawToken(rawToken);
  if (!ctx) {
    return {
      ok: false,
      response: jsonError(
        "Sessão expirada ou inexistente. Inicia sessão novamente.",
        401,
        { code: "SESSION_EXPIRED" }
      ),
    };
  }
  return { ok: true, user: ctx.user, sessionId: ctx.sessionId };
}

/**
 * Same contract as `requireAuth`, but resolves the session through the identity
 * dispatcher, so it also sees sessions stored in PostgreSQL.
 */
export async function requireIdentityAuth(request: NextRequest): Promise<
  | { ok: true; user: UserProfile; sessionId: string }
  | { ok: false; response: NextResponse }
> {
  const rawToken = extractSessionToken(request);
  const { resolvePostgresConnectionString } = await import("@/lib/db/postgres");
  if (resolvePostgresConnectionString().url) {
    const { getSessionByRawTokenPg } = await import("@/lib/services/auth-pg.service");
    const pgSession = await getSessionByRawTokenPg(rawToken);
    if (pgSession) {
      const [firstName = "Utilizador", ...restName] = (pgSession.user.fullName || "Utilizador").trim().split(/\s+/);
      return {
        ok: true,
        sessionId: pgSession.sessionId,
        user: {
          ...pgSession.user,
          firstName,
          lastName: restName.join(" "),
          role: "user",
          preferredCurrency: pgSession.user.preferredCurrency,
          displayCurrency: pgSession.user.preferredCurrency,
          onboardingCompleted: true,
          onboardingStep: "done",
          kycStatus: "approved",
          pinSet: false,
        } as unknown as UserProfile,
      };
    }
    return {
      ok: false,
      response: jsonError(
        "Sessão expirada ou inexistente. Inicia sessão novamente.",
        401,
        { code: "SESSION_EXPIRED" }
      ),
    };
  }
  const ctx = await sessionIdentity(rawToken);
  if (!ctx) {
    return {
      ok: false,
      response: jsonError(
        "Sessão expirada ou inexistente. Inicia sessão novamente.",
        401,
        { code: "SESSION_EXPIRED" }
      ),
    };
  }
  return { ok: true, user: ctx.user, sessionId: ctx.sessionId };
}

export function isHttpsRequest(request?: NextRequest): boolean {
  if (
    process.env.WALK_SECURE_COOKIE === "true" ||
    process.env.SESSION_COOKIE_SECURE === "true"
  ) {
    return true;
  }
  if (!request) return false;

  const forwardedProto = request.headers.get("x-forwarded-proto");
  if (forwardedProto?.split(",")[0]?.trim().toLowerCase() === "https") {
    return true;
  }

  const origin = request.headers.get("origin");
  if (origin?.toLowerCase().startsWith("https://")) {
    return true;
  }

  const referer = request.headers.get("referer");
  if (referer?.toLowerCase().startsWith("https://")) {
    return true;
  }

  return request.nextUrl.protocol === "https:";
}

export function setSessionCookie(
  response: NextResponse,
  rawToken: string,
  expiresAtIso: string,
  request?: NextRequest
): void {
  const secureContext = isHttpsRequest(request);
  if (secureContext) {
    // Use CHIPS (Partitioned) + SameSite=None + Secure over HTTPS so HttpOnly
    // session cookies work reliably both in top-level tabs and inside
    // cross-site HTTPS preview iframes while remaining partition-isolated.
    // All state-changing endpoints enforce server-side CSRF Origin checks.
    response.cookies.set(SESSION_COOKIE_NAME, rawToken, {
      httpOnly: true,
      sameSite: "none",
      secure: true,
      partitioned: true,
      path: "/",
      expires: new Date(expiresAtIso),
    });
    return;
  }

  response.cookies.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: false,
    path: "/",
    expires: new Date(expiresAtIso),
  });
}

export function clearSessionCookie(
  response: NextResponse,
  request?: NextRequest
): void {
  const secureContext = isHttpsRequest(request);
  if (secureContext) {
    response.cookies.set(SESSION_COOKIE_NAME, "", {
      httpOnly: true,
      sameSite: "none",
      secure: true,
      partitioned: true,
      path: "/",
      maxAge: 0,
    });
    response.headers.append(
      "Set-Cookie",
      `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; SameSite=None; Secure`
    );
    response.headers.append(
      "Set-Cookie",
      `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`
    );
    return;
  }

  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: false,
    path: "/",
    maxAge: 0,
  });
}

/**
 * Sets the encrypted short-lived OAuth transaction cookie (`walk_oauth_tx`).
 * Over HTTPS uses SameSite=None + Secure so Apple's cross-site POST `form_post`
 * callback delivers the cookie reliably alongside the `state` parameter.
 */
export function setOAuthTxCookie(
  response: NextResponse,
  sealedValue: string,
  request?: NextRequest
): void {
  const secureContext = isHttpsRequest(request);
  response.cookies.set(OAUTH_TX_COOKIE_NAME, sealedValue, {
    httpOnly: true,
    sameSite: secureContext ? "none" : "lax",
    secure: secureContext,
    path: "/api/auth/oauth",
    maxAge: 600,
  });
}

export function clearOAuthTxCookie(
  response: NextResponse,
  request?: NextRequest
): void {
  const secureContext = isHttpsRequest(request);
  response.cookies.set(OAUTH_TX_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: secureContext ? "none" : "lax",
    secure: secureContext,
    path: "/api/auth/oauth",
    maxAge: 0,
  });
}

/**
 * Sets the encrypted short-lived pending account-link cookie (`walk_oauth_link`).
 * Stored exclusively in an HttpOnly cookie so the link challenge never leaks in URLs or JS.
 */
export function setOAuthLinkCookie(
  response: NextResponse,
  sealedValue: string,
  request?: NextRequest
): void {
  const secureContext = isHttpsRequest(request);
  response.cookies.set(OAUTH_LINK_COOKIE_NAME, sealedValue, {
    httpOnly: true,
    sameSite: secureContext ? "none" : "lax",
    secure: secureContext,
    path: "/api/auth/oauth",
    maxAge: 600,
  });
}

export function clearOAuthLinkCookie(
  response: NextResponse,
  request?: NextRequest
): void {
  const secureContext = isHttpsRequest(request);
  response.cookies.set(OAUTH_LINK_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: secureContext ? "none" : "lax",
    secure: secureContext,
    path: "/api/auth/oauth",
    maxAge: 0,
  });
}

export function extractQuickAccessToken(request: NextRequest): string | undefined {
  return request.cookies.get(QUICK_ACCESS_COOKIE_NAME)?.value;
}

export function setQuickAccessCookie(
  response: NextResponse,
  rawDeviceToken: string,
  expiresAtIso: string,
  request?: NextRequest
): void {
  const secureContext = isHttpsRequest(request);
  if (secureContext) {
    response.cookies.set(QUICK_ACCESS_COOKIE_NAME, rawDeviceToken, {
      httpOnly: true,
      sameSite: "none",
      secure: true,
      partitioned: true,
      path: "/",
      expires: new Date(expiresAtIso),
    });
    return;
  }

  response.cookies.set(QUICK_ACCESS_COOKIE_NAME, rawDeviceToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: false,
    path: "/",
    expires: new Date(expiresAtIso),
  });
}

export function clearQuickAccessCookie(
  response: NextResponse,
  request?: NextRequest
): void {
  const secureContext = isHttpsRequest(request);
  if (secureContext) {
    response.cookies.set(QUICK_ACCESS_COOKIE_NAME, "", {
      httpOnly: true,
      sameSite: "none",
      secure: true,
      partitioned: true,
      path: "/",
      maxAge: 0,
    });
    return;
  }

  response.cookies.set(QUICK_ACCESS_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: false,
    path: "/",
    maxAge: 0,
  });
}
