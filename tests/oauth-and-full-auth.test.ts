import crypto from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { getDb, resetDbConnectionForTests } from "@/lib/db";
import { resetRateLimitsForTests } from "@/lib/security/rate-limit";
import {
  base64UrlEncode,
  clearJwksCacheForTests,
  generateAppleClientSecret,
  generatePkcePair,
  OidcVerificationError,
  sealOAuthTransaction,
  unsealOAuthTransaction,
  verifyOidcIdToken,
  type JsonWebKeyWithKid,
} from "@/lib/security/oidc";
import {
  authenticateUser,
  createPasswordReset,
  executePasswordReset,
  getSessionByRawToken,
  registerUser,
  resendEmailVerification,
  revokeSessionByRawToken,
  SESSION_COOKIE_NAME,
  verifyEmailByToken,
} from "@/lib/services/auth.service";
import {
  creditSyntheticDemoFunds,
  getUserAccounts,
} from "@/lib/services/ledger.service";
import {
  confirmPendingOAuthLink,
  exchangeAndVerifyAppleCode,
  exchangeAndVerifyGoogleCode,
  getAuthProvidersStatus,
  GOOGLE_JWKS_URI,
  GOOGLE_TOKEN_ENDPOINT,
  APPLE_JWKS_URI,
  APPLE_TOKEN_ENDPOINT,
  listLinkedOAuthProviders,
  OAUTH_LINK_COOKIE_NAME,
  OAUTH_TX_COOKIE_NAME,
  resolveVerifiedOAuthIdentity,
} from "@/lib/services/oauth.service";
import { GET as googleStartRoute } from "@/app/api/auth/oauth/google/start/route";
import { GET as googleCallbackRoute } from "@/app/api/auth/oauth/google/callback/route";
import { GET as appleStartRoute } from "@/app/api/auth/oauth/apple/start/route";
import { POST as appleCallbackPostRoute } from "@/app/api/auth/oauth/apple/callback/route";
import { POST as confirmLinkRoute } from "@/app/api/auth/oauth/link/confirm/route";
import { POST as loginRoute } from "@/app/api/auth/login/route";
import { POST as logoutRoute } from "@/app/api/auth/logout/route";
import { GET as meRoute } from "@/app/api/auth/me/route";
import { POST as resendVerifyRoute } from "@/app/api/auth/verify-email/resend/route";
import { GET as providersRoute } from "@/app/api/auth/providers/route";
import { registerSchema } from "@/lib/validation";

// Generate real RSA-2048 and EC P-256 test key pairs once for cryptographic OIDC testing
const rsaKeyPair = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const rsaPublicJwk: JsonWebKeyWithKid = {
  ...(rsaKeyPair.publicKey.export({ format: "jwk" }) as crypto.JsonWebKey),
  kty: "RSA",
  kid: "test-rsa-kid-1",
  use: "sig",
  alg: "RS256",
};

const appleClientSecretKeyPair = crypto.generateKeyPairSync("ec", {
  namedCurve: "prime256v1",
});
const applePrivateKeyPem = appleClientSecretKeyPair.privateKey
  .export({ type: "pkcs8", format: "pem" })
  .toString();

const appleIdTokenKeyPair = crypto.generateKeyPairSync("ec", {
  namedCurve: "prime256v1",
});
const appleIdTokenPublicJwk: JsonWebKeyWithKid = {
  ...(appleIdTokenKeyPair.publicKey.export({ format: "jwk" }) as crypto.JsonWebKey),
  kty: "EC",
  kid: "apple-ec-kid-1",
  use: "sig",
  alg: "ES256",
};

function signTestJwt(
  claims: Record<string, unknown>,
  options: { alg: "RS256" | "ES256"; kid: string; privateKey: crypto.KeyObject }
): string {
  const headerB64 = base64UrlEncode(
    JSON.stringify({ alg: options.alg, kid: options.kid, typ: "JWT" })
  );
  const payloadB64 = base64UrlEncode(JSON.stringify(claims));
  const signingInput = `${headerB64}.${payloadB64}`;

  const sig =
    options.alg === "RS256"
      ? crypto.sign("sha256", Buffer.from(signingInput, "utf8"), options.privateKey)
      : crypto.sign("sha256", Buffer.from(signingInput, "utf8"), {
          key: options.privateKey,
          dsaEncoding: "ieee-p1363",
        });

  return `${signingInput}.${base64UrlEncode(sig)}`;
}

function extractCookieValueFromResponse(
  response: Response,
  cookieName: string
): string | null {
  const setCookies = response.headers.getSetCookie
    ? response.headers.getSetCookie()
    : [response.headers.get("set-cookie") ?? ""];
  for (const header of setCookies) {
    const first = header.split(";")[0]?.trim();
    if (first && first.startsWith(`${cookieName}=`)) {
      return decodeURIComponent(first.slice(cookieName.length + 1));
    }
  }
  return null;
}

const ENV_KEYS = [
  "WALK_DB_PATH",
  "WALK_MODE",
  "WALK_SESSION_SECRET",
  "WALK_APP_URL",
  "NEXT_PUBLIC_APP_URL",
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "APPLE_CLIENT_ID",
  "APPLE_TEAM_ID",
  "APPLE_KEY_ID",
  "APPLE_PRIVATE_KEY",
  "RESEND_API_KEY",
  "EMAIL_FROM",
] as const;

let savedEnv: Record<string, string | undefined> = {};

describe("WALK Real Multi-Method Auth (Email, Google OAuth/OIDC, Sign in with Apple & Safe Account Linking)", () => {
  beforeEach(() => {
    savedEnv = {};
    for (const k of ENV_KEYS) {
      savedEnv[k] = process.env[k];
    }
    process.env.WALK_DB_PATH = ":memory:";
    process.env.WALK_MODE = "demo";
    process.env.WALK_SESSION_SECRET = "test-walk-secret-key-32-chars-minimum-0123456789";
    process.env.WALK_APP_URL = "http://localhost:3000";
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
    delete process.env.APPLE_CLIENT_ID;
    delete process.env.APPLE_TEAM_ID;
    delete process.env.APPLE_KEY_ID;
    delete process.env.APPLE_PRIVATE_KEY;
    delete process.env.RESEND_API_KEY;
    delete process.env.EMAIL_FROM;

    resetDbConnectionForTests();
    resetRateLimitsForTests();
    clearJwksCacheForTests();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    for (const k of ENV_KEYS) {
      if (savedEnv[k] === undefined) delete process.env[k];
      else process.env[k] = savedEnv[k];
    }
  });

  /* ==========================================================================
   * 1. EMAIL AUTHENTICATION TESTS
   * ======================================================================== */
  describe("1. Autenticação por E-mail e Palavra-passe", () => {
    it("rejects invalid email and weak password via server Zod schema", () => {
      const badEmail = registerSchema.safeParse({
        fullName: "Ana Silva",
        email: "email-sem-arroba",
        password: "StrongPassword2026!",
        country: "Portugal",
        acceptTerms: true,
      });
      expect(badEmail.success).toBe(false);

      const weakPass = registerSchema.safeParse({
        fullName: "Ana Silva",
        email: "ana@walk.test",
        password: "short",
        country: "Portugal",
        acceptTerms: true,
      });
      expect(weakPass.success).toBe(false);
    });

    it("supports valid registration, duplicate email rejection, invalid password/login rejection, password recovery, and single-use/expired tokens", () => {
      // Valid registration
      const reg = registerUser({
        fullName: "Inês Cardoso",
        email: "INES.Cardoso@Walk.Test",
        password: "StrongPassword2026!",
        country: "Portugal",
        ipAddress: "10.1.0.1",
        userAgent: "Vitest/1.0",
      });
      expect(reg.user.email).toBe("ines.cardoso@walk.test");
      expect(reg.user.emailVerified).toBe(false);

      // Duplicate account (case-insensitive)
      expect(() =>
        registerUser({
          fullName: "Outra Inês",
          email: "ines.cardoso@walk.test",
          password: "AnotherStrongPassword2026!",
          country: "Portugal",
          ipAddress: "10.1.0.1",
          userAgent: "Vitest/1.0",
        })
      ).toThrow(/já existe/i);

      // Invalid login (neutral anti-enumeration message)
      expect(() =>
        authenticateUser({
          email: "ines.cardoso@walk.test",
          password: "WrongPassword99!",
          rememberMe: false,
          ipAddress: "10.1.0.1",
          userAgent: "Vitest/1.0",
        })
      ).toThrow(/incorretos/i);

      // Valid login
      const login = authenticateUser({
        email: "INES.CARDOSO@WALK.TEST",
        password: "StrongPassword2026!",
        rememberMe: true,
        ipAddress: "10.1.0.1",
        userAgent: "Vitest/1.0",
      });
      expect(login.user.id).toBe(reg.user.id);
      expect(getSessionByRawToken(login.sessionToken)?.user.id).toBe(reg.user.id);

      // Email verification token works once and rejects reuse
      const verify = verifyEmailByToken(reg.verificationTokenDev);
      expect(verify.verified).toBe(true);
      expect(() => verifyEmailByToken(reg.verificationTokenDev)).toThrow(/inválido|expirado/i);

      // Password recovery: invalidates old sessions, single-use token, expired token rejected
      const reset = createPasswordReset(
        "ines.cardoso@walk.test",
        "10.1.0.1",
        "Vitest/1.0"
      );
      expect(reset.devResetToken).toBeTruthy();

      executePasswordReset(
        reset.devResetToken!,
        "RotatedStrongPass2027!",
        "10.1.0.1",
        "Vitest/1.0"
      );

      // Token reuse fails
      expect(() =>
        executePasswordReset(
          reset.devResetToken!,
          "AnotherStrongPass2028!",
          "10.1.0.1",
          "Vitest/1.0"
        )
      ).toThrow(/inválido|expirou/i);

      // Old session revoked after password reset
      expect(getSessionByRawToken(login.sessionToken)).toBeNull();

      // Expired password reset token fails
      const reset2 = createPasswordReset(
        "ines.cardoso@walk.test",
        "10.1.0.1",
        "Vitest/1.0"
      );
      getDb()
        .prepare("UPDATE password_resets SET expires_at = ?")
        .run(new Date(Date.now() - 60_000).toISOString());
      expect(() =>
        executePasswordReset(
          reset2.devResetToken!,
          "ExpiredAttemptPass2029!",
          "10.1.0.1",
          "Vitest/1.0"
        )
      ).toThrow(/inválido|expirou/i);

      // Neutral non-existent email recovery returns null token without error
      const unknownReset = createPasswordReset(
        "nao-existe@walk.test",
        "10.1.0.1",
        "Vitest/1.0"
      );
      expect(unknownReset.devResetToken).toBeNull();
    });

    it("supports email verification resend with old-token invalidation and strict rate limiting", async () => {
      const reg = registerUser({
        fullName: "Tiago Melo",
        email: "tiago@walk.test",
        password: "StrongPassword2026!",
        country: "Portugal",
        ipAddress: "10.2.0.1",
        userAgent: "Vitest/1.0",
      });

      const resend1 = resendEmailVerification({
        userId: reg.user.id,
        ipAddress: "10.2.0.1",
        userAgent: "Vitest/1.0",
      });
      expect(resend1.alreadyVerified).toBe(false);
      expect(resend1.rawToken).toBeTruthy();

      // Original registration token was invalidated when a fresh one was issued
      expect(() => verifyEmailByToken(reg.verificationTokenDev)).toThrow(/inválido|expirado/i);

      // HTTP endpoint enforces rate limiting (max 3 per 10 min per user)
      const makeResendRequest = () =>
        new NextRequest("http://localhost:3000/api/auth/verify-email/resend", {
          method: "POST",
          headers: {
            origin: "http://localhost:3000",
            cookie: `${SESSION_COOKIE_NAME}=${reg.sessionToken}`,
            "x-forwarded-for": "10.2.0.99",
          },
        });

      const r1 = await resendVerifyRoute(makeResendRequest());
      const r2 = await resendVerifyRoute(makeResendRequest());
      const r3 = await resendVerifyRoute(makeResendRequest());
      const r4 = await resendVerifyRoute(makeResendRequest());

      expect(r1.status).toBe(200);
      expect(r2.status).toBe(200);
      expect(r3.status).toBe(200);
      expect(r4.status).toBe(429);

      // Latest token issued by r3 succeeds
      const r3Json = (await r3.json()) as { devVerificationToken: string };
      expect(verifyEmailByToken(r3Json.devVerificationToken).verified).toBe(true);
    });
  });

  /* ==========================================================================
   * 2. PROVIDER CONFIGURATION HONESTY & OIDC CRYPTO PRIMITIVES
   * ======================================================================== */
  describe("2. Configuração Honesta de Fornecedores e Primitivas OIDC", () => {
    it("reports unconfigured social providers honestly and never treats placeholders as configured", async () => {
      process.env.GOOGLE_CLIENT_ID = "your-google-oauth-client-id.apps.googleusercontent.com";
      process.env.GOOGLE_CLIENT_SECRET = "replace-with-google-client-secret";
      process.env.APPLE_CLIENT_ID = "com.walkfintech.web";
      process.env.APPLE_TEAM_ID = "YOUR_APPLE_TEAM_ID";

      const status = getAuthProvidersStatus();
      expect(status.google.configured).toBe(false);
      expect(status.apple.configured).toBe(false);
      expect(status.email.configured).toBe(true);

      const res = await providersRoute();
      const body = (await res.json()) as { providers: typeof status };
      expect(body.providers.google.configured).toBe(false);
      expect(body.providers.apple.configured).toBe(false);

      // Calling start without config redirects safely to /entrar with provider_not_configured
      const startRes = await googleStartRoute(
        new NextRequest("http://localhost:3000/api/auth/oauth/google/start")
      );
      expect(startRes.status).toBe(302);
      expect(startRes.headers.get("location")).toContain(
        "/entrar?oauth_error=provider_not_configured&provider=google"
      );
    });

    it("generates PKCE S256, seals/unseals AES-256-GCM transactions, and rejects tampered/expired tokens", async () => {
      const pkce = generatePkcePair();
      const expectedChallenge = crypto
        .createHash("sha256")
        .update(pkce.codeVerifier)
        .digest("base64url");
      expect(pkce.codeChallenge).toBe(expectedChallenge);

      const sealed = sealOAuthTransaction({
        provider: "google",
        state: "state-123",
        nonce: "nonce-456",
        codeVerifier: pkce.codeVerifier,
        nextPath: "/app",
        exp: Date.now() + 60_000,
      });
      const unsealed = unsealOAuthTransaction(sealed);
      expect(unsealed?.state).toBe("state-123");
      expect(unsealed?.codeVerifier).toBe(pkce.codeVerifier);

      // Tampering breaks AES-GCM authentication tag
      expect(unsealOAuthTransaction(`${sealed}x`)).toBeNull();
      // Expired transaction rejected
      expect(unsealOAuthTransaction(sealed, Date.now() + 120_000)).toBeNull();

      // OIDC token verification catches invalid nonce, wrong audience, expired token, and tampered signature
      const nowSec = Math.floor(Date.now() / 1000);
      const validJwt = signTestJwt(
        {
          iss: "https://accounts.google.com",
          sub: "google-sub-001",
          aud: "real-google-client-id",
          exp: nowSec + 300,
          iat: nowSec,
          nonce: "nonce-456",
          email: "user@google.test",
          email_verified: true,
        },
        { alg: "RS256", kid: "test-rsa-kid-1", privateKey: rsaKeyPair.privateKey }
      );

      const verified = await verifyOidcIdToken({
        idToken: validJwt,
        expectedIssuers: ["https://accounts.google.com"],
        expectedAudience: "real-google-client-id",
        expectedNonce: "nonce-456",
        jwksUri: GOOGLE_JWKS_URI,
        jwksOverride: [rsaPublicJwk],
      });
      expect(verified.sub).toBe("google-sub-001");

      // Wrong nonce
      await expect(
        verifyOidcIdToken({
          idToken: validJwt,
          expectedIssuers: ["https://accounts.google.com"],
          expectedAudience: "real-google-client-id",
          expectedNonce: "wrong-nonce",
          jwksUri: GOOGLE_JWKS_URI,
          jwksOverride: [rsaPublicJwk],
        })
      ).rejects.toThrow(OidcVerificationError);

      // Wrong audience
      await expect(
        verifyOidcIdToken({
          idToken: validJwt,
          expectedIssuers: ["https://accounts.google.com"],
          expectedAudience: "other-client",
          expectedNonce: "nonce-456",
          jwksUri: GOOGLE_JWKS_URI,
          jwksOverride: [rsaPublicJwk],
        })
      ).rejects.toThrow(/Audiência/i);

      // Expired token
      const expiredJwt = signTestJwt(
        {
          iss: "https://accounts.google.com",
          sub: "google-sub-001",
          aud: "real-google-client-id",
          exp: nowSec - 300,
          iat: nowSec - 600,
          nonce: "nonce-456",
        },
        { alg: "RS256", kid: "test-rsa-kid-1", privateKey: rsaKeyPair.privateKey }
      );
      await expect(
        verifyOidcIdToken({
          idToken: expiredJwt,
          expectedIssuers: ["https://accounts.google.com"],
          expectedAudience: "real-google-client-id",
          expectedNonce: "nonce-456",
          jwksUri: GOOGLE_JWKS_URI,
          jwksOverride: [rsaPublicJwk],
        })
      ).rejects.toThrow(/expirou/i);

      // Tampered payload fails RSA signature verification
      const parts = validJwt.split(".");
      const tampered = `${parts[0]}.${base64UrlEncode(
        JSON.stringify({ iss: "https://accounts.google.com", sub: "attacker", aud: "real-google-client-id", exp: nowSec + 300, nonce: "nonce-456" })
      )}.${parts[2]}`;
      await expect(
        verifyOidcIdToken({
          idToken: tampered,
          expectedIssuers: ["https://accounts.google.com"],
          expectedAudience: "real-google-client-id",
          expectedNonce: "nonce-456",
          jwksUri: GOOGLE_JWKS_URI,
          jwksOverride: [rsaPublicJwk],
        })
      ).rejects.toThrow(/Assinatura/i);
    });
  });

  /* ==========================================================================
   * 3. GOOGLE OAUTH 2.0 / OIDC END-TO-END FLOW TESTS (MOCKED PROVIDER)
   * ======================================================================== */
  describe("3. Google OAuth 2.0 / OIDC (Start, Callback, Replay, Cancel & Failure)", () => {
    beforeEach(() => {
      process.env.GOOGLE_CLIENT_ID = "123456-walk-google.apps.googleusercontent.com";
      process.env.GOOGLE_CLIENT_SECRET = "GOCSPX-walk-real-test-secret";
    });

    it("completes full Google start -> callback flow for new user and reuses stable (iss, sub) on second login without duplicating users", async () => {
      // Step 1: Start OAuth -> verify PKCE, state, nonce, explicit redirect_uri, and HttpOnly tx cookie
      const startRes = await googleStartRoute(
        new NextRequest("http://localhost:3000/api/auth/oauth/google/start?next=/app/cards")
      );
      expect(startRes.status).toBe(302);
      const authLocation = new URL(startRes.headers.get("location")!);
      expect(authLocation.origin).toBe("https://accounts.google.com");
      expect(authLocation.searchParams.get("code_challenge_method")).toBe("S256");
      expect(authLocation.searchParams.get("redirect_uri")).toBe(
        "http://localhost:3000/api/auth/oauth/google/callback"
      );

      const state = authLocation.searchParams.get("state")!;
      const nonce = authLocation.searchParams.get("nonce")!;
      const txCookie = extractCookieValueFromResponse(startRes, OAUTH_TX_COOKIE_NAME)!;
      expect(txCookie).toBeTruthy();

      const nowSec = Math.floor(Date.now() / 1000);
      const googleIdToken = signTestJwt(
        {
          iss: "https://accounts.google.com",
          sub: "google-stable-sub-999",
          aud: process.env.GOOGLE_CLIENT_ID!,
          exp: nowSec + 300,
          iat: nowSec,
          nonce,
          email: "mariana.silva@gmail.com",
          email_verified: true,
          name: "Mariana Silva",
        },
        { alg: "RS256", kid: "test-rsa-kid-1", privateKey: rsaKeyPair.privateKey }
      );

      vi.stubGlobal(
        "fetch",
        vi.fn(async (input: string | URL) => {
          const url = String(input);
          if (url === GOOGLE_TOKEN_ENDPOINT) {
            return new Response(JSON.stringify({ id_token: googleIdToken, access_token: "unused" }), {
              status: 200,
              headers: { "Content-Type": "application/json" },
            });
          }
          if (url === GOOGLE_JWKS_URI) {
            return new Response(JSON.stringify({ keys: [rsaPublicJwk] }), {
              status: 200,
              headers: { "Content-Type": "application/json" },
            });
          }
          throw new Error(`Unexpected fetch URL: ${url}`);
        })
      );

      // Step 2: Callback with valid code + state + cookie
      const cbReq = new NextRequest(
        `http://localhost:3000/api/auth/oauth/google/callback?code=auth-code-1&state=${encodeURIComponent(state)}`,
        {
          headers: { cookie: `${OAUTH_TX_COOKIE_NAME}=${txCookie}` },
        }
      );
      const cbRes = await googleCallbackRoute(cbReq);
      expect(cbRes.status).toBe(302);
      expect(cbRes.headers.get("location")).toBe("http://localhost:3000/onboarding");

      const sessionToken1 = extractCookieValueFromResponse(cbRes, SESSION_COOKIE_NAME)!;
      expect(sessionToken1).toBeTruthy();
      const ctx1 = getSessionByRawToken(sessionToken1);
      expect(ctx1?.user.email).toBe("mariana.silva@gmail.com");
      expect(ctx1?.user.fullName).toBe("Mariana Silva");
      expect(ctx1?.user.emailVerified).toBe(true);
      expect(getUserAccounts(ctx1!.user.id)).toHaveLength(4);

      // Step 3: Replaying the exact same callback state is rejected (anti-replay)
      const replayRes = await googleCallbackRoute(cbReq);
      expect(replayRes.status).toBe(302);
      expect(replayRes.headers.get("location")).toContain("oauth_error=replayed_state");

      // Step 4: Second login with same (iss, sub) authenticates the SAME user (no duplicate) and rotates session
      const startRes2 = await googleStartRoute(
        new NextRequest("http://localhost:3000/api/auth/oauth/google/start")
      );
      const authLoc2 = new URL(startRes2.headers.get("location")!);
      const state2 = authLoc2.searchParams.get("state")!;
      const nonce2 = authLoc2.searchParams.get("nonce")!;
      const txCookie2 = extractCookieValueFromResponse(startRes2, OAUTH_TX_COOKIE_NAME)!;

      const googleIdToken2 = signTestJwt(
        {
          iss: "https://accounts.google.com",
          sub: "google-stable-sub-999",
          aud: process.env.GOOGLE_CLIENT_ID!,
          exp: nowSec + 300,
          iat: nowSec,
          nonce: nonce2,
          email: "mariana.silva@gmail.com",
          email_verified: true,
          name: "Mariana Silva",
        },
        { alg: "RS256", kid: "test-rsa-kid-1", privateKey: rsaKeyPair.privateKey }
      );

      vi.stubGlobal(
        "fetch",
        vi.fn(async (input: string | URL) => {
          const url = String(input);
          if (url === GOOGLE_TOKEN_ENDPOINT) {
            return new Response(JSON.stringify({ id_token: googleIdToken2 }), { status: 200 });
          }
          if (url === GOOGLE_JWKS_URI) {
            return new Response(JSON.stringify({ keys: [rsaPublicJwk] }), { status: 200 });
          }
          throw new Error(`Unexpected fetch URL: ${url}`);
        })
      );

      const cbRes2 = await googleCallbackRoute(
        new NextRequest(
          `http://localhost:3000/api/auth/oauth/google/callback?code=auth-code-2&state=${encodeURIComponent(state2)}`,
          {
            headers: {
              cookie: `${OAUTH_TX_COOKIE_NAME}=${txCookie2}; ${SESSION_COOKIE_NAME}=${sessionToken1}`,
            },
          }
        )
      );
      expect(cbRes2.status).toBe(302);
      const sessionToken2 = extractCookieValueFromResponse(cbRes2, SESSION_COOKIE_NAME)!;
      expect(sessionToken2).not.toBe(sessionToken1);
      // Old session rotated & revoked
      expect(getSessionByRawToken(sessionToken1)).toBeNull();
      // Same user ID, zero duplicates
      const ctx2 = getSessionByRawToken(sessionToken2);
      expect(ctx2?.user.id).toBe(ctx1?.user.id);
      const userCount = getDb()
        .prepare("SELECT COUNT(*) as c FROM users WHERE email = ?")
        .get("mariana.silva@gmail.com") as { c: number };
      expect(Number(userCount.c)).toBe(1);
    });

    it("handles Google invalid state (login CSRF), user cancellation, and provider token exchange failure", async () => {
      // Invalid state
      const badStateRes = await googleCallbackRoute(
        new NextRequest(
          "http://localhost:3000/api/auth/oauth/google/callback?code=abc&state=forged-state"
        )
      );
      expect(badStateRes.status).toBe(302);
      expect(badStateRes.headers.get("location")).toContain("oauth_error=invalid_state");

      // Cancellation (access_denied)
      const cancelRes = await googleCallbackRoute(
        new NextRequest(
          "http://localhost:3000/api/auth/oauth/google/callback?error=access_denied"
        )
      );
      expect(cancelRes.status).toBe(302);
      expect(cancelRes.headers.get("location")).toContain("oauth_error=cancelled");

      // Provider HTTP 500 failure during code exchange
      await expect(
        exchangeAndVerifyGoogleCode({
          code: "bad-code",
          codeVerifier: "verifier",
          redirectUri: "http://localhost:3000/api/auth/oauth/google/callback",
          expectedNonce: "nonce-x",
          fetchImpl: (async () => new Response("error", { status: 500 })) as typeof fetch,
        })
      ).rejects.toThrow(/Google/i);
    });
  });

  /* ==========================================================================
   * 4. SIGN IN WITH APPLE TESTS (form_post, ES256 client_secret, Private Relay, Repeat Login)
   * ======================================================================== */
  describe("4. Sign in with Apple (form_post, ES256, Private Relay, Nome 1.ª vez & Ausente depois)", () => {
    beforeEach(() => {
      process.env.APPLE_CLIENT_ID = "com.walkfintech.web";
      process.env.APPLE_TEAM_ID = "ABC1234567";
      process.env.APPLE_KEY_ID = "KEY9876543";
      process.env.APPLE_PRIVATE_KEY = applePrivateKeyPem.replace(/\n/g, "\\n");
    });

    it("generates a cryptographically valid ES256 Apple client_secret JWT", () => {
      const secretJwt = generateAppleClientSecret({
        teamId: "ABC1234567",
        clientId: "com.walkfintech.web",
        keyId: "KEY9876543",
        privateKeyPem: process.env.APPLE_PRIVATE_KEY!,
      });
      const [h, p, s] = secretJwt.split(".");
      const header = JSON.parse(Buffer.from(h, "base64url").toString("utf8"));
      const payload = JSON.parse(Buffer.from(p, "base64url").toString("utf8"));

      expect(header).toMatchObject({ alg: "ES256", kid: "KEY9876543" });
      expect(payload).toMatchObject({
        iss: "ABC1234567",
        sub: "com.walkfintech.web",
        aud: "https://appleid.apple.com",
      });

      const ok = crypto.verify(
        "sha256",
        Buffer.from(`${h}.${p}`, "utf8"),
        { key: appleClientSecretKeyPair.publicKey, dsaEncoding: "ieee-p1363" },
        Buffer.from(s, "base64url")
      );
      expect(ok).toBe(true);
    });

    it("handles Apple form_post first login with private relay email + name, and subsequent login with missing name", async () => {
      // 1. Start Apple OAuth
      const startRes = await appleStartRoute(
        new NextRequest("http://localhost:3000/api/auth/oauth/apple/start")
      );
      expect(startRes.status).toBe(302);
      const authUrl = new URL(startRes.headers.get("location")!);
      expect(authUrl.origin).toBe("https://appleid.apple.com");
      expect(authUrl.searchParams.get("response_mode")).toBe("form_post");
      expect(authUrl.searchParams.get("scope")).toBe("name email");

      const state1 = authUrl.searchParams.get("state")!;
      const nonce1 = authUrl.searchParams.get("nonce")!;
      const txCookie1 = extractCookieValueFromResponse(startRes, OAUTH_TX_COOKIE_NAME)!;

      const nowSec = Math.floor(Date.now() / 1000);
      const appleIdToken1 = signTestJwt(
        {
          iss: "https://appleid.apple.com",
          sub: "001234.apple-private-sub.9999",
          aud: "com.walkfintech.web",
          exp: nowSec + 300,
          iat: nowSec,
          nonce: nonce1,
          email: "xyz987@privaterelay.appleid.com",
          email_verified: "true",
          is_private_email: "true",
        },
        { alg: "ES256", kid: "apple-ec-kid-1", privateKey: appleIdTokenKeyPair.privateKey }
      );

      vi.stubGlobal(
        "fetch",
        vi.fn(async (input: string | URL) => {
          const url = String(input);
          if (url === APPLE_TOKEN_ENDPOINT) {
            return new Response(JSON.stringify({ id_token: appleIdToken1 }), { status: 200 });
          }
          if (url === APPLE_JWKS_URI) {
            return new Response(JSON.stringify({ keys: [appleIdTokenPublicJwk] }), { status: 200 });
          }
          throw new Error(`Unexpected fetch URL: ${url}`);
        })
      );

      // 2. First login POST form_post WITH `user` JSON containing name
      const firstForm = new URLSearchParams({
        code: "apple-code-1",
        state: state1,
        user: JSON.stringify({
          name: { firstName: "Beatriz", lastName: "Nogueira" },
          email: "xyz987@privaterelay.appleid.com",
        }),
      });
      const cbRes1 = await appleCallbackPostRoute(
        new NextRequest("http://localhost:3000/api/auth/oauth/apple/callback", {
          method: "POST",
          headers: {
            "content-type": "application/x-www-form-urlencoded",
            cookie: `${OAUTH_TX_COOKIE_NAME}=${txCookie1}`,
          },
          body: firstForm.toString(),
        })
      );
      expect(cbRes1.status).toBe(303);
      const session1 = extractCookieValueFromResponse(cbRes1, SESSION_COOKIE_NAME)!;
      const ctx1 = getSessionByRawToken(session1)!;
      expect(ctx1.user.fullName).toBe("Beatriz Nogueira");
      expect(ctx1.user.email).toBe("xyz987@privaterelay.appleid.com");
      expect(ctx1.user.emailVerified).toBe(true);

      const linkedProviders = listLinkedOAuthProviders(ctx1.user.id);
      expect(linkedProviders).toHaveLength(1);
      expect(linkedProviders[0].provider).toBe("apple");
      expect(linkedProviders[0].isPrivateEmail).toBe(true);

      // 3. Subsequent Apple login: NO `user` JSON and NO name claim -> preserves stored fullName cleanly!
      const startRes2 = await appleStartRoute(
        new NextRequest("http://localhost:3000/api/auth/oauth/apple/start")
      );
      const authUrl2 = new URL(startRes2.headers.get("location")!);
      const state2 = authUrl2.searchParams.get("state")!;
      const nonce2 = authUrl2.searchParams.get("nonce")!;
      const txCookie2 = extractCookieValueFromResponse(startRes2, OAUTH_TX_COOKIE_NAME)!;

      const appleIdToken2 = signTestJwt(
        {
          iss: "https://appleid.apple.com",
          sub: "001234.apple-private-sub.9999",
          aud: "com.walkfintech.web",
          exp: nowSec + 300,
          iat: nowSec,
          nonce: nonce2,
          // Apple may even omit email or keep relay email; never sends name again
          email: "xyz987@privaterelay.appleid.com",
          email_verified: "true",
          is_private_email: "true",
        },
        { alg: "ES256", kid: "apple-ec-kid-1", privateKey: appleIdTokenKeyPair.privateKey }
      );

      vi.stubGlobal(
        "fetch",
        vi.fn(async (input: string | URL) => {
          const url = String(input);
          if (url === APPLE_TOKEN_ENDPOINT) {
            return new Response(JSON.stringify({ id_token: appleIdToken2 }), { status: 200 });
          }
          if (url === APPLE_JWKS_URI) {
            return new Response(JSON.stringify({ keys: [appleIdTokenPublicJwk] }), { status: 200 });
          }
          throw new Error(`Unexpected fetch URL: ${url}`);
        })
      );

      const secondForm = new URLSearchParams({
        code: "apple-code-2",
        state: state2,
      });
      const cbRes2 = await appleCallbackPostRoute(
        new NextRequest("http://localhost:3000/api/auth/oauth/apple/callback", {
          method: "POST",
          headers: {
            "content-type": "application/x-www-form-urlencoded",
            cookie: `${OAUTH_TX_COOKIE_NAME}=${txCookie2}`,
          },
          body: secondForm.toString(),
        })
      );
      expect(cbRes2.status).toBe(303);
      const session2 = extractCookieValueFromResponse(cbRes2, SESSION_COOKIE_NAME)!;
      const ctx2 = getSessionByRawToken(session2)!;
      expect(ctx2.user.id).toBe(ctx1.user.id);
      expect(ctx2.user.fullName).toBe("Beatriz Nogueira");
    });

    it("handles Apple invalid state, invalid token, cancellation (user_cancelled_authorize), and provider failure", async () => {
      // Cancellation
      const cancelRes = await appleCallbackPostRoute(
        new NextRequest("http://localhost:3000/api/auth/oauth/apple/callback", {
          method: "POST",
          headers: { "content-type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ error: "user_cancelled_authorize" }).toString(),
        })
      );
      expect(cancelRes.status).toBe(303);
      expect(cancelRes.headers.get("location")).toContain("oauth_error=cancelled&provider=apple");

      // Invalid state
      const badStateRes = await appleCallbackPostRoute(
        new NextRequest("http://localhost:3000/api/auth/oauth/apple/callback", {
          method: "POST",
          headers: { "content-type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ code: "abc", state: "forged" }).toString(),
        })
      );
      expect(badStateRes.status).toBe(303);
      expect(badStateRes.headers.get("location")).toContain("oauth_error=invalid_state&provider=apple");

      // Provider token error
      await expect(
        exchangeAndVerifyAppleCode({
          code: "invalid-code",
          redirectUri: "http://localhost:3000/api/auth/oauth/apple/callback",
          expectedNonce: "nonce-1",
          fetchImpl: (async () => new Response("bad", { status: 400 })) as typeof fetch,
        })
      ).rejects.toThrow(/Apple/i);

      // Apple invalid ID token (tampered / wrong nonce) rejected cryptographically
      const nowSec = Math.floor(Date.now() / 1000);
      const wrongNonceAppleToken = signTestJwt(
        {
          iss: "https://appleid.apple.com",
          sub: "apple-sub-bad",
          aud: "com.walkfintech.web",
          exp: nowSec + 300,
          iat: nowSec,
          nonce: "wrong-nonce",
          email: "bad@privaterelay.appleid.com",
        },
        { alg: "ES256", kid: "apple-ec-kid-1", privateKey: appleIdTokenKeyPair.privateKey }
      );
      await expect(
        exchangeAndVerifyAppleCode({
          code: "code-with-bad-nonce",
          redirectUri: "http://localhost:3000/api/auth/oauth/apple/callback",
          expectedNonce: "expected-nonce",
          jwksOverride: [appleIdTokenPublicJwk],
          fetchImpl: (async () =>
            new Response(JSON.stringify({ id_token: wrongNonceAppleToken }), {
              status: 200,
            })) as typeof fetch,
        })
      ).rejects.toThrow(/Nonce/i);
    });
  });

  /* ==========================================================================
   * 5. SAFE ACCOUNT LINKING & UNIFIED SESSION LIFECYCLE TESTS
   * ======================================================================== */
  describe("5. Associação Segura de Contas e Ciclo de Vida de Sessões", () => {
    it("NEVER auto-links by email alone; requires existing password proof, preserves balance/history, prevents reuse, and allows subsequent OAuth logins", async () => {
      // 1. Existing WALK account created with email + password and real ledger balance
      const existing = registerUser({
        fullName: "Diogo Monteiro",
        email: "diogo@walk.test",
        password: "ExistingWalkPassword2026!",
        country: "Portugal",
        ipAddress: "10.9.0.1",
        userAgent: "Vitest/1.0",
      });
      creditSyntheticDemoFunds({
        userId: existing.user.id,
        currency: "EUR",
        amountMinor: 250000, // EUR 2,500.00
        note: "Depósito inicial de teste",
      });

      // 2. Google OAuth returns verified identity with matching email -> MUST NOT auto-link!
      const resolution = resolveVerifiedOAuthIdentity({
        identity: {
          provider: "google",
          issuer: "https://accounts.google.com",
          subject: "google-sub-diogo-777",
          email: "diogo@walk.test",
          emailVerified: true,
          isPrivateEmail: false,
          fullName: "Diogo Monteiro",
          avatarUrl: null,
        },
        ipAddress: "10.9.0.2",
        userAgent: "Vitest/1.0",
      });

      expect(resolution.outcome).toBe("link_required");
      if (resolution.outcome !== "link_required") return;
      expect(resolution.maskedEmail).toBe("di***@walk.test");
      // Confirm NOT linked yet
      expect(listLinkedOAuthProviders(existing.user.id)).toHaveLength(0);

      // 3. Attempting link confirmation with WRONG password is rejected (401)
      const wrongPassRes = await confirmLinkRoute(
        new NextRequest("http://localhost:3000/api/auth/oauth/link/confirm", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: "http://localhost:3000",
            cookie: `${OAUTH_LINK_COOKIE_NAME}=${resolution.sealedLinkToken}`,
          },
          body: JSON.stringify({ password: "WrongPassword999!" }),
        })
      );
      expect(wrongPassRes.status).toBe(401);
      expect(listLinkedOAuthProviders(existing.user.id)).toHaveLength(0);

      // 4. Confirming with the REAL password links Google safely, sets unified walk_session, and preserves balance!
      const okLinkRes = await confirmLinkRoute(
        new NextRequest("http://localhost:3000/api/auth/oauth/link/confirm", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: "http://localhost:3000",
            cookie: `${OAUTH_LINK_COOKIE_NAME}=${resolution.sealedLinkToken}`,
          },
          body: JSON.stringify({ password: "ExistingWalkPassword2026!" }),
        })
      );
      expect(okLinkRes.status).toBe(200);
      const linkedSessionToken = extractCookieValueFromResponse(okLinkRes, SESSION_COOKIE_NAME)!;
      expect(linkedSessionToken).toBeTruthy();

      // Verify existing financial balance was 100% preserved
      const eurAfter = getUserAccounts(existing.user.id).find((a) => a.currency === "EUR")!;
      expect(eurAfter.balanceMinor).toBe(250000);

      // Verify identity is now linked
      expect(listLinkedOAuthProviders(existing.user.id)).toHaveLength(1);

      // 5. Reusing the same link challenge token is blocked!
      expect(() =>
        confirmPendingOAuthLink({
          sealedLinkToken: resolution.sealedLinkToken,
          password: "ExistingWalkPassword2026!",
          ipAddress: "10.9.0.2",
          userAgent: "Vitest/1.0",
        })
      ).toThrow(/expirou|utilizado/i);

      // 6. Subsequent Google login with same (iss, sub) authenticates directly without re-linking
      const secondLogin = resolveVerifiedOAuthIdentity({
        identity: {
          provider: "google",
          issuer: "https://accounts.google.com",
          subject: "google-sub-diogo-777",
          email: "diogo@walk.test",
          emailVerified: true,
          isPrivateEmail: false,
          fullName: "Diogo Monteiro",
          avatarUrl: null,
        },
        ipAddress: "10.9.0.2",
        userAgent: "Vitest/1.0",
      });
      expect(secondLogin.outcome).toBe("authenticated");
      if (secondLogin.outcome === "authenticated") {
        expect(secondLogin.user.id).toBe(existing.user.id);
        expect(secondLogin.isNewUser).toBe(false);
      }
    });

    it("enforces protected routes (/api/auth/me), session rotation on re-login, expiry, and real server logout", async () => {
      const reg = registerUser({
        fullName: "Rafael Costa",
        email: "rafael@walk.test",
        password: "StrongPassword2026!",
        country: "Portugal",
        ipAddress: "10.8.0.1",
        userAgent: "Vitest/1.0",
      });

      // Unauthenticated request to protected route returns 401
      const unauthMe = await meRoute(new NextRequest("http://localhost:3000/api/auth/me"));
      expect(unauthMe.status).toBe(401);

      // Authenticated request succeeds
      const authMe = await meRoute(
        new NextRequest("http://localhost:3000/api/auth/me", {
          headers: { cookie: `${SESSION_COOKIE_NAME}=${reg.sessionToken}` },
        })
      );
      expect(authMe.status).toBe(200);

      // Login rotates session ID and revokes previous session cookie
      const loginRes = await loginRoute(
        new NextRequest("http://localhost:3000/api/auth/login", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: "http://localhost:3000",
            cookie: `${SESSION_COOKIE_NAME}=${reg.sessionToken}`,
          },
          body: JSON.stringify({
            email: "rafael@walk.test",
            password: "StrongPassword2026!",
          }),
        })
      );
      expect(loginRes.status).toBe(200);
      const rotatedToken = extractCookieValueFromResponse(loginRes, SESSION_COOKIE_NAME)!;
      expect(rotatedToken).not.toBe(reg.sessionToken);
      expect(getSessionByRawToken(reg.sessionToken)).toBeNull();
      expect(getSessionByRawToken(rotatedToken)?.user.id).toBe(reg.user.id);

      // Server logout invalidates session completely
      const logoutRes = await logoutRoute(
        new NextRequest("http://localhost:3000/api/auth/logout", {
          method: "POST",
          headers: {
            origin: "http://localhost:3000",
            cookie: `${SESSION_COOKIE_NAME}=${rotatedToken}`,
          },
        })
      );
      expect(logoutRes.status).toBe(200);
      expect(getSessionByRawToken(rotatedToken)).toBeNull();

      // Calling protected route with logged-out token returns 401
      const afterLogoutMe = await meRoute(
        new NextRequest("http://localhost:3000/api/auth/me", {
          headers: { cookie: `${SESSION_COOKIE_NAME}=${rotatedToken}` },
        })
      );
      expect(afterLogoutMe.status).toBe(401);

      // Expired session rejected
      const fresh = authenticateUser({
        email: "rafael@walk.test",
        password: "StrongPassword2026!",
        rememberMe: false,
        ipAddress: "10.8.0.1",
        userAgent: "Vitest/1.0",
      });
      const freshCtx = getSessionByRawToken(fresh.sessionToken)!;
      getDb()
        .prepare("UPDATE sessions SET expires_at = ? WHERE id = ?")
        .run(new Date(Date.now() - 60_000).toISOString(), freshCtx.sessionId);
      expect(getSessionByRawToken(fresh.sessionToken)).toBeNull();
      revokeSessionByRawToken(fresh.sessionToken);
    });
  });
});
