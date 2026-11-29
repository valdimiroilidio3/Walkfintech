import { beforeEach, describe, expect, it } from "vitest";
import { NextRequest, NextResponse } from "next/server";
import { resetDbConnectionForTests } from "@/lib/db";
import {
  clearSessionCookie,
  extractSessionToken,
  isHttpsRequest,
  setSessionCookie,
} from "@/lib/api-helpers";
import {
  authenticateUser,
  createPasswordReset,
  executePasswordReset,
  getSessionByRawToken,
  listUserSessions,
  registerUser,
  revokeAllOtherSessions,
  revokeSessionByRawToken,
  updateOnboardingProgress,
  verifyEmailByToken,
} from "@/lib/services/auth.service";
import {
  creditSyntheticDemoFunds,
  getTransactionDetailWithLedger,
  getUserAccounts,
} from "@/lib/services/ledger.service";
import { createPersistedFxQuote, executeFxQuote } from "@/lib/services/fx.service";
import { createUserCard, updateUserCard } from "@/lib/services/card.service";
import { checkRateLimit, resetRateLimitsForTests } from "@/lib/security/rate-limit";
import { registerSchema, transferCreateSchema } from "@/lib/validation";

describe("Authentication, Sessions, Multi-User Isolation, Validation & Rate Limiting", () => {
  beforeEach(() => {
    process.env.WALK_DB_PATH = ":memory:";
    resetDbConnectionForTests();
    resetRateLimitsForTests();
  });

  it("registers a new user, persists resumable onboarding, verifies email, and manages sessions", () => {
    const reg = registerUser({
      fullName: "Ana Ferreira",
      email: "ana@walk.test",
      password: "StrongPassword2026!",
      country: "Portugal",
      ipAddress: "10.0.0.1",
      userAgent: "Chrome/130 Macintosh",
    });

    expect(reg.user.emailVerified).toBe(false);
    expect(reg.user.onboardingCompleted).toBe(false);
    expect(reg.user.onboardingStep).toBe(1);

    // New user starts at exactly 0 across all 4 currencies
    const accounts = getUserAccounts(reg.user.id);
    expect(accounts).toHaveLength(4);
    expect(accounts.every((a) => a.balanceMinor === 0)).toBe(true);

    // Verify email token works once
    const ver = verifyEmailByToken(reg.verificationTokenDev);
    expect(ver.verified).toBe(true);
    expect(() => verifyEmailByToken(reg.verificationTokenDev)).toThrow();

    // Resume onboarding mid-way
    const step3 = updateOnboardingProgress(reg.user.id, {
      step: 3,
      displayCurrency: "MZN",
      country: "Moçambique",
    });
    expect(step3.onboardingStep).toBe(3);
    expect(step3.onboardingCompleted).toBe(false);
    expect(step3.displayCurrency).toBe("MZN");

    // Second login creates a second active session
    const secondLogin = authenticateUser({
      email: "ana@walk.test",
      password: "StrongPassword2026!",
      rememberMe: true,
      ipAddress: "10.0.0.2",
      userAgent: "Safari iPhone",
    });
    expect(listUserSessions(reg.user.id)).toHaveLength(2);

    // Revoke all other sessions from second device
    const ctx2 = getSessionByRawToken(secondLogin.sessionToken)!;
    const revoked = revokeAllOtherSessions(
      reg.user.id,
      ctx2.sessionId,
      "10.0.0.2",
      "Safari iPhone"
    );
    expect(revoked).toBe(1);
    expect(getSessionByRawToken(reg.sessionToken)).toBeNull();
    expect(getSessionByRawToken(secondLogin.sessionToken)).not.toBeNull();

    // Password reset revokes all sessions and updates password
    const resetReq = createPasswordReset("ana@walk.test", "10.0.0.2", "Safari");
    expect(resetReq.devResetToken).toBeTruthy();
    executePasswordReset(
      resetReq.devResetToken!,
      "NewUltraStrong2026!",
      "10.0.0.2",
      "Safari"
    );
    expect(getSessionByRawToken(secondLogin.sessionToken)).toBeNull();
    expect(() =>
      authenticateUser({
        email: "ana@walk.test",
        password: "StrongPassword2026!",
        rememberMe: false,
        ipAddress: "10.0.0.2",
        userAgent: "Safari",
      })
    ).toThrow();

    const relogin = authenticateUser({
      email: "ana@walk.test",
      password: "NewUltraStrong2026!",
      rememberMe: false,
      ipAddress: "10.0.0.2",
      userAgent: "Safari",
    });
    revokeSessionByRawToken(relogin.sessionToken);
    expect(getSessionByRawToken(relogin.sessionToken)).toBeNull();
  });

  it("enforces strict server-side multi-user data isolation", () => {
    const userA = registerUser({
      fullName: "Utilizador A",
      email: "a@walk.test",
      password: "PasswordA2026!",
      country: "Portugal",
      ipAddress: "127.0.0.1",
      userAgent: "Test",
    });
    const userB = registerUser({
      fullName: "Utilizador B",
      email: "b@walk.test",
      password: "PasswordB2026!",
      country: "Portugal",
      ipAddress: "127.0.0.1",
      userAgent: "Test",
    });

    const txA = creditSyntheticDemoFunds({
      userId: userA.user.id,
      currency: "EUR",
      amountMinor: 100000,
    });
    const accA = getUserAccounts(userA.user.id)[0];
    const cardA = createUserCard({
      userId: userA.user.id,
      accountId: accA.id,
      label: "Cartão A",
      tier: "walk_dark",
      kind: "virtual",
      material: "carbon",
      accent: "emerald",
      monthlyLimitMinor: 100000,
      dailyLimitMinor: 50000,
    });
    const quoteA = createPersistedFxQuote({
      userId: userA.user.id,
      fromCurrency: "EUR",
      toCurrency: "USD",
      sourceAmountMinor: 10000,
    });

    // User B cannot view User A's transaction
    expect(getTransactionDetailWithLedger(userB.user.id, txA.id)).toBeNull();
    // User B cannot modify User A's card
    expect(() =>
      updateUserCard(userB.user.id, cardA.id, { status: "frozen" })
    ).toThrow();
    // User B cannot execute User A's FX quote
    expect(() =>
      executeFxQuote({ userId: userB.user.id, quoteId: quoteA.id })
    ).toThrow();
  });

  it("enforces sliding-window rate limiting and Zod input schemas", () => {
    const now = 1_700_000_000_000;
    expect(checkRateLimit("login:1.2.3.4", 2, 60_000, now).allowed).toBe(true);
    expect(checkRateLimit("login:1.2.3.4", 2, 60_000, now + 1000).allowed).toBe(true);
    const blocked = checkRateLimit("login:1.2.3.4", 2, 60_000, now + 2000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    // Zod schema checks
    const badReg = registerSchema.safeParse({
      fullName: "A",
      email: "invalid",
      password: "weak",
      acceptTerms: false,
    });
    expect(badReg.success).toBe(false);

    const badTransfer = transferCreateSchema.safeParse({
      kind: "beneficiary",
      fromAccountId: "acc_1",
      amountMinor: -500,
    });
    expect(badTransfer.success).toBe(false);
  });

  it("sets Partitioned SameSite=None Secure cookies over HTTPS previews and SameSite=Lax over local HTTP", () => {
    const httpsReq = new NextRequest("http://0.0.0.0:3000/api/auth/login", {
      method: "POST",
      headers: {
        "x-forwarded-proto": "https",
        origin: "https://3000-sandbox.e2b.app",
      },
    });
    expect(isHttpsRequest(httpsReq)).toBe(true);

    const httpsRes = NextResponse.json({ ok: true });
    setSessionCookie(
      httpsRes,
      "tok_test_123",
      new Date(Date.now() + 3600_000).toISOString(),
      httpsReq
    );
    const setCookieHttps = httpsRes.headers.get("set-cookie") || "";
    expect(setCookieHttps).toContain("HttpOnly");
    expect(setCookieHttps).toContain("Secure");
    expect(setCookieHttps.toLowerCase()).toContain("samesite=none");
    expect(setCookieHttps).toContain("Partitioned");

    const clearHttpsRes = NextResponse.json({ ok: true });
    clearSessionCookie(clearHttpsRes, httpsReq);
    const clearHeader = clearHttpsRes.headers.get("set-cookie") || "";
    expect(clearHeader).toContain("Max-Age=0");
    expect(clearHeader).toContain("Partitioned");

    const httpReq = new NextRequest("http://127.0.0.1:3000/api/auth/login", {
      method: "POST",
      headers: {
        origin: "http://127.0.0.1:3000",
      },
    });
    expect(isHttpsRequest(httpReq)).toBe(false);

    const httpRes = NextResponse.json({ ok: true });
    setSessionCookie(
      httpRes,
      "tok_test_456",
      new Date(Date.now() + 3600_000).toISOString(),
      httpReq
    );
    const setCookieHttp = httpRes.headers.get("set-cookie") || "";
    expect(setCookieHttp).toContain("HttpOnly");
    expect(setCookieHttp.toLowerCase()).toContain("samesite=lax");
    expect(setCookieHttp).not.toContain("Secure");
  });

  it("extracts session tokens from HttpOnly cookies first and allows iframe Bearer fallback only outside WALK_MODE=production", () => {
    const prevMode = process.env.WALK_MODE;
    try {
      delete process.env.WALK_MODE;
      const bearerReq = new NextRequest("http://127.0.0.1:3000/api/auth/me", {
        headers: {
          authorization: "Bearer tok_iframe_fallback_1234567890",
        },
      });
      expect(extractSessionToken(bearerReq)).toBe(
        "tok_iframe_fallback_1234567890"
      );

      // Cookie takes precedence over Bearer header
      const bothReq = new NextRequest("http://127.0.0.1:3000/api/auth/me", {
        headers: {
          cookie: "walk_session=tok_cookie_primary_1234567890",
          authorization: "Bearer tok_iframe_fallback_1234567890",
        },
      });
      expect(extractSessionToken(bothReq)).toBe(
        "tok_cookie_primary_1234567890"
      );

      // In production mode, Bearer fallback is strictly disabled
      process.env.WALK_MODE = "production";
      expect(extractSessionToken(bearerReq)).toBeUndefined();
      expect(extractSessionToken(bothReq)).toBe(
        "tok_cookie_primary_1234567890"
      );
    } finally {
      if (prevMode === undefined) {
        delete process.env.WALK_MODE;
      } else {
        process.env.WALK_MODE = prevMode;
      }
    }
  });

  it("maintains HMAC-signed session validity across cold serverless instances while rejecting tampering and revocations", () => {
    const login = authenticateUser({
      email: "daniel@walk.demo",
      password: "WalkDemo2026!",
      rememberMe: true,
      ipAddress: "127.0.0.1",
      userAgent: "Chrome/130 macOS",
    });

    // Simulate a separate serverless container with a fresh ephemeral DB
    resetDbConnectionForTests();

    const recovered = getSessionByRawToken(login.sessionToken);
    expect(recovered).not.toBeNull();
    expect(recovered?.user.email).toBe("daniel@walk.demo");

    // Tampered token must always be rejected
    const tampered = `${login.sessionToken.slice(0, -2)}AA`;
    expect(getSessionByRawToken(tampered)).toBeNull();

    // Explicit revocation must immediately invalidate the session
    revokeSessionByRawToken(login.sessionToken);
    expect(getSessionByRawToken(login.sessionToken)).toBeNull();
  });
});
