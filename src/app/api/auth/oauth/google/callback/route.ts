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
  exchangeAndVerifyGoogleCode,
  getGoogleCallbackUrl,
  mapOAuthErrorToCode,
  OAUTH_TX_COOKIE_NAME,
  resolveOAuthOrigin,
  resolveVerifiedOAuthIdentity,
  sanitizeInternalNextPath,
} from "@/lib/services/oauth.service";

function redirectWithError(
  origin: string,
  errorCode: string,
  request: NextRequest
): NextResponse {
  const url = new URL("/entrar", origin);
  url.searchParams.set("oauth_error", errorCode);
  url.searchParams.set("provider", "google");
  const response = NextResponse.redirect(url, 302);
  response.headers.set("Cache-Control", "no-store");
  clearOAuthTxCookie(response, request);
  return response;
}

export async function GET(request: NextRequest) {
  const limited = guardRateLimitOnly(request, "oauth_google_cb", 20, 60_000);
  if (limited) return limited;

  const origin = resolveOAuthOrigin(request);
  const params = request.nextUrl.searchParams;

  // Handle provider cancellation or error
  const providerError = params.get("error");
  if (providerError) {
    const mapped =
      providerError === "access_denied" ? "cancelled" : "provider_error";
    return redirectWithError(origin, mapped, request);
  }

  const code = params.get("code");
  const state = params.get("state");
  if (!code || !state) {
    return redirectWithError(origin, "invalid_callback", request);
  }

  // Validate server-sealed HttpOnly OAuth transaction cookie (anti login-CSRF)
  const sealedTx = request.cookies.get(OAUTH_TX_COOKIE_NAME)?.value;
  const tx = unsealOAuthTransaction(sealedTx);
  if (
    !tx ||
    tx.provider !== "google" ||
    !tx.codeVerifier ||
    !timingSafeStringEqual(tx.state, state)
  ) {
    return redirectWithError(origin, "invalid_state", request);
  }

  // Enforce single-use callback state (anti-replay)
  if (!consumeOAuthStateOnce("google", state)) {
    return redirectWithError(origin, "replayed_state", request);
  }

  try {
    const redirectUri = getGoogleCallbackUrl(origin);
    const identity = await exchangeAndVerifyGoogleCode({
      code,
      codeVerifier: tx.codeVerifier,
      redirectUri,
      expectedNonce: tx.nonce,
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
      linkUrl.searchParams.set("provider", "google");
      linkUrl.searchParams.set("email", resolution.maskedEmail);
      const safeNext = sanitizeInternalNextPath(tx.nextPath);
      if (safeNext !== "/app") {
        linkUrl.searchParams.set("next", safeNext);
      }

      const response = NextResponse.redirect(linkUrl, 302);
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

    const response = NextResponse.redirect(new URL(destination, origin), 302);
    response.headers.set("Cache-Control", "no-store");
    clearOAuthTxCookie(response, request);
    setSessionCookie(response, session.rawToken, session.expiresAt, request);
    return response;
  } catch (err) {
    const codeName = mapOAuthErrorToCode(err);
    return redirectWithError(origin, codeName, request);
  }
}
