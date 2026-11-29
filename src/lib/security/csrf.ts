import type { NextRequest } from "next/server";

/**
 * Validates same-origin state-changing HTTP requests to mitigate CSRF.
 * Supports reverse proxies (X-Forwarded-Host) such as Vercel and Arena live preview.
 */
export function validateCsrfOrigin(request: NextRequest): {
  valid: boolean;
  reason?: string;
} {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return { valid: true };
  }

  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");
  const rawHost =
    request.headers.get("x-forwarded-host") || request.headers.get("host");
  const host = rawHost ? rawHost.split(",")[0].trim() : null;

  // Non-browser API tests without Origin/Referer headers are permitted only
  // when Sec-Fetch-Site is absent or same-origin.
  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite && !["same-origin", "same-site", "none"].includes(secFetchSite)) {
    return { valid: false, reason: "Pedido cross-site bloqueado (Sec-Fetch-Site)." };
  }

  if (!host) {
    return { valid: true };
  }

  const expectedHost = host.toLowerCase();

  if (origin) {
    try {
      const originUrl = new URL(origin);
      if (originUrl.host.toLowerCase() !== expectedHost) {
        return { valid: false, reason: "Origem do pedido não autorizada (CSRF)." };
      }
      return { valid: true };
    } catch {
      return { valid: false, reason: "Cabeçalho Origin inválido." };
    }
  }

  if (referer) {
    try {
      const refUrl = new URL(referer);
      if (refUrl.host.toLowerCase() !== expectedHost) {
        return { valid: false, reason: "Referer não autorizado (CSRF)." };
      }
      return { valid: true };
    } catch {
      return { valid: false, reason: "Cabeçalho Referer inválido." };
    }
  }

  return { valid: true };
}
