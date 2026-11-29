import { NextRequest, NextResponse } from "next/server";
import { validateCsrfOrigin } from "./security/csrf";
import { sanitizeIp } from "./security/crypto";
import { checkRateLimit } from "./security/rate-limit";
import {
  SESSION_COOKIE_NAME,
  getSessionByRawToken,
} from "./services/auth.service";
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

export function isIframeBearerFallbackEnabled(): boolean {
  return process.env.WALK_MODE !== "production";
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
