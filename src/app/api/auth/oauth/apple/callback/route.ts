import { NextRequest, NextResponse } from "next/server";
import {
  clearOAuthTxCookie,
  getClientMeta,
  guardRateLimitOnly,
  revokeExistingRequestSession,
  setOAuthLinkCookie,
  setSessionCookie,
} from "@/lib/api-helpers";
import {
  timingSafeStringEqual,
  unsealOAuthTransaction,
} from "@/lib/security/oidc";
import { createSessionForUser } from "@/lib/services/auth.service";
import {
  consumeOAuthStateOnce,
  exchangeAndVerifyAppleCode,
  getAppleCallbackUrl,
  mapOAuthErrorToCode,
  OAUTH_TX_COOKIE_NAME,
  resolveOAuthOrigin,
  resolveVerifiedOAuthIdentity,
  sanitizeInternalNextPath,
} from "@/lib/services/oauth.service";

function redirectWithError(
  origin: string,
  errorCode: string,
  request: NextRequest,
  status: 302 | 303 = 303
): NextResponse {
  const url = new URL("/entrar", origin);
  url.searchParams.set("oauth_error", errorCode);
  url.searchParams.set("provider", "apple");
  const response = NextResponse.redirect(url, status);
  response.headers.set("Cache-Control", "no-store");
  clearOAuthTxCookie(response, request);
  return response;
}

async function handleAppleCallback(
  request: NextRequest,
  fields: {
    code: string | null;
    state: string | null;
    error: string | null;
    user: string | null;
  },
  redirectStatus: 302 | 303
): Promise<NextResponse> {
  const limited = guardRateLimitOnly(request, "oauth_apple_cb", 20, 60_000);
  if (limited) return limited;

  const origin = resolveOAuthOrigin(request);

  if (fields.error) {
    const mapped =
      fields.error === "user_cancelled_authorize" ||
      fields.error === "access_denied"
        ? "cancelled"
        : "provider_error";
    return redirectWithError(origin, mapped, request, redirectStatus);
  }

  if (!fields.code || !fields.state) {
    return redirectWithError(origin, "invalid_callback", request, redirectStatus);
  }

  // Validate server-sealed HttpOnly OAuth transaction cookie (anti login-CSRF)
  const sealedTx = request.cookies.get(OAUTH_TX_COOKIE_NAME)?.value;
  const tx = unsealOAuthTransaction(sealedTx);
  if (
    !tx ||
    tx.provider !== "apple" ||
    !timingSafeStringEqual(tx.state, fields.state)
  ) {
    return redirectWithError(origin, "invalid_state", request, redirectStatus);
  }

  // Enforce single-use callback state (anti-replay)
  if (!consumeOAuthStateOnce("apple", fields.state)) {
    return redirectWithError(origin, "replayed_state", request, redirectStatus);
  }

  try {
    const redirectUri = getAppleCallbackUrl(origin);
    const identity = await exchangeAndVerifyAppleCode({
      code: fields.code,
      redirectUri,
      expectedNonce: tx.nonce,
      rawUserJson: fields.user,
    });

    const { ipAddress, userAgent } = getClientMeta(request);
    const resolution = resolveVerifiedOAuthIdentity({
      identity,
      ipAddress,
      userAgent,
    });

    if (resolution.outcome === "link_required") {
      const linkUrl = new URL("/entrar", origin);
      linkUrl.searchParams.set("link", "1");
      linkUrl.searchParams.set("provider", "apple");
      linkUrl.searchParams.set("email", resolution.maskedEmail);
      const safeNext = sanitizeInternalNextPath(tx.nextPath);
      if (safeNext !== "/app") {
        linkUrl.searchParams.set("next", safeNext);
      }

      const response = NextResponse.redirect(linkUrl, redirectStatus);
      response.headers.set("Cache-Control", "no-store");
      clearOAuthTxCookie(response, request);
      setOAuthLinkCookie(response, resolution.sealedLinkToken, request);
      return response;
    }

    // Strict session ID rotation on authentication
    await revokeExistingRequestSession(request);

    const session = createSessionForUser({
      userId: resolution.user.id,
      rememberMe: true,
      ipAddress,
      userAgent,
    });

    const safeNext = sanitizeInternalNextPath(tx.nextPath);
    const destination = resolution.user.onboardingCompleted
      ? safeNext
      : "/onboarding";

    const response = NextResponse.redirect(
      new URL(destination, origin),
      redirectStatus
    );
    response.headers.set("Cache-Control", "no-store");
    clearOAuthTxCookie(response, request);
    setSessionCookie(response, session.rawToken, session.expiresAt, request);
    return response;
  } catch (err) {
    const codeName = mapOAuthErrorToCode(err);
    return redirectWithError(origin, codeName, request, redirectStatus);
  }
}

/**
 * Apple Sign in on Web delivers authorization responses via HTTP POST
 * with `application/x-www-form-urlencoded` (`response_mode=form_post`).
 */
export async function POST(request: NextRequest) {
  let code: string | null = null;
  let state: string | null = null;
  let error: string | null = null;
  let user: string | null = null;

  try {
    const contentType = request.headers.get("content-type") || "";
    if (contentType.includes("application/x-www-form-urlencoded")) {
      const rawBody = await request.text();
      const params = new URLSearchParams(rawBody);
      code = params.get("code");
      state = params.get("state");
      error = params.get("error");
      user = params.get("user");
    } else {
      const formData = await request.formData();
      code = formData.get("code")?.toString() ?? null;
      state = formData.get("state")?.toString() ?? null;
      error = formData.get("error")?.toString() ?? null;
      user = formData.get("user")?.toString() ?? null;
    }
  } catch {
    const origin = resolveOAuthOrigin(request);
    return redirectWithError(origin, "invalid_callback", request, 303);
  }

  return handleAppleCallback(request, { code, state, error, user }, 303);
}

/**
 * Graceful fallback if Apple or a browser redirects to the callback URL via GET
 * (for example, on error or direct navigation).
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  return handleAppleCallback(
    request,
    {
      code: params.get("code"),
      state: params.get("state"),
      error: params.get("error"),
      user: params.get("user"),
    },
    302
  );
}
