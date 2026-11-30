import { NextRequest, NextResponse } from "next/server";
import { guardRateLimitOnly, setOAuthTxCookie } from "@/lib/api-helpers";
import {
  generateOAuthNonceOrState,
  sealOAuthTransaction,
} from "@/lib/security/oidc";
import {
  buildAppleAuthorizationUrl,
  getAppleCallbackUrl,
  getAppleConfig,
  resolveOAuthOrigin,
  sanitizeInternalNextPath,
} from "@/lib/services/oauth.service";

export async function GET(request: NextRequest) {
  const limited = guardRateLimitOnly(request, "oauth_apple_start", 20, 60_000);
  if (limited) return limited;

  const origin = resolveOAuthOrigin(request);
  const cfg = getAppleConfig();
  if (!cfg) {
    return NextResponse.redirect(
      new URL(
        "/entrar?oauth_error=provider_not_configured&provider=apple",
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

  const sealedTx = sealOAuthTransaction({
    provider: "apple",
    state,
    nonce,
    nextPath,
    exp: Date.now() + 10 * 60 * 1000,
  });

  const redirectUri = getAppleCallbackUrl(origin);
  const authUrl = buildAppleAuthorizationUrl({
    clientId: cfg.clientId,
    redirectUri,
    state,
    nonce,
  });

  const response = NextResponse.redirect(authUrl, 302);
  response.headers.set("Cache-Control", "no-store");
  setOAuthTxCookie(response, sealedTx, request);
  return response;
}
