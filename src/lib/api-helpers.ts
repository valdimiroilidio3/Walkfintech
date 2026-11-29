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

export function requireAuth(request: NextRequest):
  | { ok: true; user: UserProfile; sessionId: string }
  | { ok: false; response: NextResponse } {
  const rawToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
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

export function setSessionCookie(
  response: NextResponse,
  rawToken: string,
  expiresAtIso: string
): void {
  const isProd = process.env.NODE_ENV === "production" && process.env.WALK_SECURE_COOKIE === "true";
  response.cookies.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    expires: new Date(expiresAtIso),
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}
