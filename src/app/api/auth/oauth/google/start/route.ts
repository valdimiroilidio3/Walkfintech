import { NextRequest, NextResponse } from "next/server";
import { guardRateLimitOnly, setOAuthTxCookie } from "@/lib/api-helpers";
import {
  generateOAuthNonceOrState,
  generatePkcePair,
  sealOAuthTransaction,
} from "@/lib/security/oidc";
import {
  buildGoogleAuthorizationUrl,
  getGoogleCallbackUrl,
  getGoogleConfig,
  resolveOAuthOrigin,
  sanitizeInternalNextPath,
} from "@/lib/services/oauth.service";

export async function GET(request: NextRequest) {
  const limited = guardRateLimitOnly(request, "oauth_google_start", 20, 60_000);
  if (limited) return limited;

  const origin = resolveOAuthOrigin(request);
  const cfg = getGoogleConfig();
  if (!cfg) {
    return NextResponse.redirect(
      new URL(
        "/entrar?oauth_error=provider_not_configured&provider=google",
        origin
      ),
      302
    );
  }

  const nextPath = sanitizeInternalNextPath(
    request.nextUrl.searchParams.get("next")
  );
  const state = generateOAuthNonceOrState();
  const nonce = generateOAuthNonceOrState();
  const { codeVerifier, codeChallenge } = generatePkcePair();

  const sealedTx = sealOAuthTransaction({
    provider: "google",
    state,
    nonce,
    codeVerifier,
    nextPath,
    exp: Date.now() + 10 * 60 * 1000,
  });

  const redirectUri = getGoogleCallbackUrl(origin);
  const authUrl = buildGoogleAuthorizationUrl({
    clientId: cfg.clientId,
    redirectUri,
    state,
    nonce,
    codeChallenge,
  });

  const response = NextResponse.redirect(authUrl, 302);
  response.headers.set("Cache-Control", "no-store");
  setOAuthTxCookie(response, sealedTx, request);
  return response;
}
