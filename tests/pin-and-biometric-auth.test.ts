import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "walk-pin-auth-test-"));
process.env.WALK_DB_PATH = path.join(tmpDir, "walk-pin-test.sqlite");
process.env.WALK_SESSION_SECRET =
  "test-pin-secret-key-for-walk-fintech-vitest-2026";
process.env.WALK_EXPOSE_DEMO_LINKS = "true";

import { getDb, resetDbConnectionForTests } from "@/lib/db";
import { hashToken } from "@/lib/security/crypto";
import { resetRateLimitsForTests } from "@/lib/security/rate-limit";
import { POST as registerRoute } from "@/app/api/auth/register/route";
import { POST as loginRoute } from "@/app/api/auth/login/route";
import { GET as meRoute } from "@/app/api/auth/me/route";
import { POST as forgotRoute } from "@/app/api/auth/forgot-password/route";
import { POST as resetRoute } from "@/app/api/auth/reset-password/route";
import { POST as pinSetupRoute } from "@/app/api/auth/pin/setup/route";
import { POST as pinVerifyRoute } from "@/app/api/auth/pin/verify/route";
import { GET as pinStatusRoute } from "@/app/api/auth/pin/status/route";
import { POST as pinLockRoute } from "@/app/api/auth/pin/lock/route";
import { DELETE as pinDeleteRoute } from "@/app/api/auth/pin/route";
import {
  GET as webauthnRegGetRoute,
  POST as webauthnRegPostRoute,
} from "@/app/api/auth/webauthn/route";
import {
  GET as webauthnAuthGetRoute,
  POST as webauthnAuthPostRoute,
} from "@/app/api/auth/webauthn/authenticate/route";

function extractCookieValue(res: Response, cookieName: string): string | null {
  const headers = res.headers as Headers & { getSetCookie?: () => string[] };
  const list =
    typeof headers.getSetCookie === "function"
      ? headers.getSetCookie()
      : res.headers.get("set-cookie")
        ? [res.headers.get("set-cookie")!]
        : [];

  for (const entry of list) {
    const match = entry.match(new RegExp(`(?:^|;\\s*)${cookieName}=([^;]+)`));
    if (match?.[1]) return match[1];
  }
  return null;
}

function makeRequest(
  urlPath: string,
  options: {
    method?: string;
    body?: unknown;
    cookies?: Record<string, string>;
    origin?: string;
    ip?: string;
  } = {}
): NextRequest {
  const headers: Record<string, string> = {
    host: "localhost:3000",
    origin: options.origin ?? "http://localhost:3000",
    "x-forwarded-for": options.ip ?? "198.51.100.42",
  };
  if (options.body !== undefined) {
    headers["content-type"] = "application/json";
  }
  if (options.cookies && Object.keys(options.cookies).length > 0) {
    headers.cookie = Object.entries(options.cookies)
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
  }
  return new NextRequest(`http://localhost:3000${urlPath}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
}

describe("WALK Authentication, Quick PIN Access & Cryptographic WebAuthn Integration", () => {
  beforeAll(() => {
    getDb();
    resetRateLimitsForTests();
  });

  afterAll(() => {
    resetDbConnectionForTests();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("registers a new account with phone number, persists it, and logs in with both email and phone number", async () => {
    const regRes = await registerRoute(
      makeRequest("/api/auth/register", {
        method: "POST",
        body: {
          fullName: "Mariana Ferreira",
          email: "mariana.pin@walk.test",
          phone: "+351 912 345 678",
          country: "Portugal",
          password: "WalkSecure2026!",
          confirmPassword: "WalkSecure2026!",
          acceptTerms: true,
          acceptPrivacy: true,
        },
        ip: "198.51.100.10",
      })
    );
    expect(regRes.status).toBe(201);
    const regBody = (await regRes.json()) as {
      user: { id: string; email: string; phone: string | null };
    };
    expect(regBody.user.email).toBe("mariana.pin@walk.test");
    expect(regBody.user.phone).toBe("+351 912 345 678");

    // Login by email succeeds
    const emailLoginRes = await loginRoute(
      makeRequest("/api/auth/login", {
        method: "POST",
        body: {
          identifier: "mariana.pin@walk.test",
          password: "WalkSecure2026!",
          rememberMe: true,
        },
        ip: "198.51.100.11",
      })
    );
    expect(emailLoginRes.status).toBe(200);
    const sessionToken = extractCookieValue(emailLoginRes, "walk_session");
    expect(sessionToken).toBeTruthy();

    // Login by phone number also succeeds
    const phoneLoginRes = await loginRoute(
      makeRequest("/api/auth/login", {
        method: "POST",
        body: {
          identifier: "+351 912 345 678",
          password: "WalkSecure2026!",
          rememberMe: false,
        },
        ip: "198.51.100.12",
      })
    );
    expect(phoneLoginRes.status).toBe(200);
    const phoneBody = (await phoneLoginRes.json()) as {
      user: { email: string };
      hasQuickPin: boolean;
    };
    expect(phoneBody.user.email).toBe("mariana.pin@walk.test");
    expect(phoneBody.hasQuickPin).toBe(false);

    // Invalid credentials rejected cleanly with 401
    const badLoginRes = await loginRoute(
      makeRequest("/api/auth/login", {
        method: "POST",
        body: {
          identifier: "+351 912 345 678",
          password: "WrongPassword999!",
        },
        ip: "198.51.100.13",
      })
    );
    expect(badLoginRes.status).toBe(401);
    expect(extractCookieValue(badLoginRes, "walk_session")).toBeNull();
  });

  it("blocks private endpoints without valid session and rejects expired sessions", async () => {
    // Unauthenticated /api/auth/me -> 401
    const unauthMe = await meRoute(makeRequest("/api/auth/me"));
    expect(unauthMe.status).toBe(401);

    // Unauthenticated PIN setup -> 401
    const unauthPinSetup = await pinSetupRoute(
      makeRequest("/api/auth/pin/setup", {
        method: "POST",
        body: { pin: "2580", confirmPin: "2580" },
      })
    );
    expect(unauthPinSetup.status).toBe(401);

    // Expired session -> 401
    const loginRes = await loginRoute(
      makeRequest("/api/auth/login", {
        method: "POST",
        body: {
          identifier: "mariana.pin@walk.test",
          password: "WalkSecure2026!",
        },
        ip: "198.51.100.14",
      })
    );
    const sessionToken = extractCookieValue(loginRes, "walk_session")!;
    const db = getDb();
    db.prepare(
      `UPDATE sessions SET expires_at = ? WHERE token_hash = ?`
    ).run(new Date(Date.now() - 60_000).toISOString(), hashToken(sessionToken));

    const expiredMe = await meRoute(
      makeRequest("/api/auth/me", {
        cookies: { walk_session: sessionToken },
      })
    );
    expect(expiredMe.status).toBe(401);
  });

  it("enforces secure PIN setup (never plaintext), rejects quick PIN without valid device binding, locks session, and unlocks via verified PIN", async () => {
    resetRateLimitsForTests();

    // Quick PIN verification without a bound device cookie MUST fail (401)
    const noBindingRes = await pinVerifyRoute(
      makeRequest("/api/auth/pin/verify", {
        method: "POST",
        body: { pin: "4917" },
        ip: "198.51.100.20",
      })
    );
    expect(noBindingRes.status).toBe(401);
    const noBindingData = (await noBindingRes.json()) as { code: string };
    expect(noBindingData.code).toBe("QUICK_ACCESS_UNAVAILABLE");

    // Forged/tampered quick-access cookie MUST also fail
    const forgedRes = await pinVerifyRoute(
      makeRequest("/api/auth/pin/verify", {
        method: "POST",
        body: { pin: "4917" },
        cookies: { walk_quick_access: "forged-token-that-never-existed" },
        ip: "198.51.100.21",
      })
    );
    expect(forgedRes.status).toBe(401);

    // Login first to obtain a real authenticated session
    const loginRes = await loginRoute(
      makeRequest("/api/auth/login", {
        method: "POST",
        body: {
          identifier: "mariana.pin@walk.test",
          password: "WalkSecure2026!",
        },
        ip: "198.51.100.22",
      })
    );
    const sessionToken = extractCookieValue(loginRes, "walk_session")!;

    // Mismatched PIN setup rejected (400)
    const mismatchRes = await pinSetupRoute(
      makeRequest("/api/auth/pin/setup", {
        method: "POST",
        body: { pin: "4917", confirmPin: "4918" },
        cookies: { walk_session: sessionToken },
        ip: "198.51.100.22",
      })
    );
    expect(mismatchRes.status).toBe(400);

    // Valid PIN setup succeeds (201 Created) and issues HttpOnly walk_quick_access cookie
    const setupRes = await pinSetupRoute(
      makeRequest("/api/auth/pin/setup", {
        method: "POST",
        body: { pin: "4917", confirmPin: "4917" },
        cookies: { walk_session: sessionToken },
        ip: "198.51.100.22",
      })
    );
    expect(setupRes.status).toBe(201);
    const quickCookie = extractCookieValue(setupRes, "walk_quick_access");
    expect(quickCookie).toBeTruthy();

    // Verify PIN is NEVER stored in plaintext in SQLite
    const db = getDb();
    const row = db
      .prepare(
        `SELECT pin_hash, device_token_hash FROM pin_credentials WHERE device_token_hash = ?`
      )
      .get(hashToken(quickCookie!)) as
      | { pin_hash: string; device_token_hash: string }
      | undefined;
    expect(row).toBeDefined();
    expect(row!.pin_hash).not.toContain("4917");
    expect(row!.pin_hash).toMatch(/^scrypt\$/); // scrypt$salt$derivedKey

    // Lock active session -> revokes walk_session while preserving walk_quick_access
    const lockRes = await pinLockRoute(
      makeRequest("/api/auth/pin/lock", {
        method: "POST",
        cookies: {
          walk_session: sessionToken,
          walk_quick_access: quickCookie!,
        },
        ip: "198.51.100.22",
      })
    );
    expect(lockRes.status).toBe(200);

    // Old session is now genuinely revoked -> private /api/auth/me returns 401!
    const lockedMeRes = await meRoute(
      makeRequest("/api/auth/me", {
        cookies: { walk_session: sessionToken },
      })
    );
    expect(lockedMeRes.status).toBe(401);

    // Status endpoint returns masked quick-access context (never full email or PIN)
    const statusRes = await pinStatusRoute(
      makeRequest("/api/auth/pin/status", {
        cookies: { walk_quick_access: quickCookie! },
      })
    );
    expect(statusRes.status).toBe(200);
    const statusBody = (await statusRes.json()) as {
      available: boolean;
      firstName: string | null;
      maskedEmail: string | null;
    };
    expect(statusBody.available).toBe(true);
    expect(statusBody.firstName).toBe("Mariana");
    expect(statusBody.maskedEmail).toContain("***");
    expect(statusBody.maskedEmail).not.toBe("mariana.pin@walk.test");

    // Unlock with correct 4-digit PIN issues a brand new authenticated session
    const unlockRes = await pinVerifyRoute(
      makeRequest("/api/auth/pin/verify", {
        method: "POST",
        body: { pin: "4917" },
        cookies: { walk_quick_access: quickCookie! },
        ip: "198.51.100.22",
      })
    );
    expect(unlockRes.status).toBe(200);
    const unlockedSession = extractCookieValue(unlockRes, "walk_session");
    expect(unlockedSession).toBeTruthy();
    expect(unlockedSession).not.toBe(sessionToken);

    const unlockedMe = await meRoute(
      makeRequest("/api/auth/me", {
        cookies: { walk_session: unlockedSession! },
      })
    );
    expect(unlockedMe.status).toBe(200);
  });

  it("enforces server-side progressive PIN lockout (30s -> 120s -> permanent revocation on 5th failure)", async () => {
    resetRateLimitsForTests();

    const loginRes = await loginRoute(
      makeRequest("/api/auth/login", {
        method: "POST",
        body: {
          identifier: "mariana.pin@walk.test",
          password: "WalkSecure2026!",
        },
        ip: "198.51.100.30",
      })
    );
    const sessionToken = extractCookieValue(loginRes, "walk_session")!;
    const setupRes = await pinSetupRoute(
      makeRequest("/api/auth/pin/setup", {
        method: "POST",
        body: { pin: "7391", confirmPin: "7391" },
        cookies: { walk_session: sessionToken },
        ip: "198.51.100.30",
      })
    );
    const quickCookie = extractCookieValue(setupRes, "walk_quick_access")!;

    // Wrong attempt 1 -> 401 (4 remaining)
    const a1 = await pinVerifyRoute(
      makeRequest("/api/auth/pin/verify", {
        method: "POST",
        body: { pin: "0001" },
        cookies: { walk_quick_access: quickCookie },
        ip: "198.51.100.31",
      })
    );
    expect(a1.status).toBe(401);
    expect(((await a1.json()) as { remainingAttempts: number }).remainingAttempts).toBe(4);

    // Wrong attempt 2 -> 401 (3 remaining)
    const a2 = await pinVerifyRoute(
      makeRequest("/api/auth/pin/verify", {
        method: "POST",
        body: { pin: "0002" },
        cookies: { walk_quick_access: quickCookie },
        ip: "198.51.100.32",
      })
    );
    expect(a2.status).toBe(401);

    // Wrong attempt 3 -> 429 + 30s lockout + Retry-After header
    const a3 = await pinVerifyRoute(
      makeRequest("/api/auth/pin/verify", {
        method: "POST",
        body: { pin: "0003" },
        cookies: { walk_quick_access: quickCookie },
        ip: "198.51.100.33",
      })
    );
    expect(a3.status).toBe(429);
    expect(Number(a3.headers.get("retry-after"))).toBeGreaterThanOrEqual(25);

    // Even the CORRECT PIN is blocked while server lockout timer is active!
    const duringLock = await pinVerifyRoute(
      makeRequest("/api/auth/pin/verify", {
        method: "POST",
        body: { pin: "7391" },
        cookies: { walk_quick_access: quickCookie },
        ip: "198.51.100.34",
      })
    );
    expect(duringLock.status).toBe(429);

    // Expire lockout window in DB to simulate waiting 30s, then fail 4th time -> 120s lockout
    const db = getDb();
    db.prepare(
      `UPDATE pin_credentials SET locked_until = ? WHERE device_token_hash = ?`
    ).run(new Date(Date.now() - 1000).toISOString(), hashToken(quickCookie));

    const a4 = await pinVerifyRoute(
      makeRequest("/api/auth/pin/verify", {
        method: "POST",
        body: { pin: "0004" },
        cookies: { walk_quick_access: quickCookie },
        ip: "198.51.100.35",
      })
    );
    expect(a4.status).toBe(429);
    expect(Number(a4.headers.get("retry-after"))).toBeGreaterThanOrEqual(110);

    // Expire 120s window, then fail 5th time -> 423 + permanent revocation!
    db.prepare(
      `UPDATE pin_credentials SET locked_until = ? WHERE device_token_hash = ?`
    ).run(new Date(Date.now() - 1000).toISOString(), hashToken(quickCookie));

    const a5 = await pinVerifyRoute(
      makeRequest("/api/auth/pin/verify", {
        method: "POST",
        body: { pin: "0005" },
        cookies: { walk_quick_access: quickCookie },
        ip: "198.51.100.36",
      })
    );
    expect(a5.status).toBe(423);
    const a5Body = (await a5.json()) as { revoked: boolean; code: string };
    expect(a5Body.revoked).toBe(true);
    expect(a5Body.code).toBe("PIN_REVOKED");

    // Subsequent attempt with correct PIN is permanently rejected
    const afterRevoke = await pinVerifyRoute(
      makeRequest("/api/auth/pin/verify", {
        method: "POST",
        body: { pin: "7391" },
        cookies: { walk_quick_access: quickCookie },
        ip: "198.51.100.37",
      })
    );
    expect(afterRevoke.status).toBe(401);
  });

  it("supports password recovery by phone/email with anti-enumeration, single-use token, and automatic PIN revocation", async () => {
    resetRateLimitsForTests();

    const loginRes = await loginRoute(
      makeRequest("/api/auth/login", {
        method: "POST",
        body: {
          identifier: "mariana.pin@walk.test",
          password: "WalkSecure2026!",
        },
        ip: "198.51.100.40",
      })
    );
    const sessionToken = extractCookieValue(loginRes, "walk_session")!;
    const setupRes = await pinSetupRoute(
      makeRequest("/api/auth/pin/setup", {
        method: "POST",
        body: { pin: "6182", confirmPin: "6182" },
        cookies: { walk_session: sessionToken },
        ip: "198.51.100.40",
      })
    );
    const quickCookie = extractCookieValue(setupRes, "walk_quick_access")!;

    // Unknown identifier returns identical generic 200 (no account enumeration)
    const unknownRes = await forgotRoute(
      makeRequest("/api/auth/forgot-password", {
        method: "POST",
        body: { identifier: "naoexiste@walk.test" },
        ip: "198.51.100.41",
      })
    );
    expect(unknownRes.status).toBe(200);
    const unknownData = (await unknownRes.json()) as {
      message: string;
      devResetToken?: string | null;
    };
    expect(unknownData.message).toBeTruthy();
    expect(unknownData.devResetToken).toBeFalsy();

    // Known phone number returns generic 200 and issues reset token
    const knownRes = await forgotRoute(
      makeRequest("/api/auth/forgot-password", {
        method: "POST",
        body: { identifier: "+351 912 345 678" },
        ip: "198.51.100.42",
      })
    );
    expect(knownRes.status).toBe(200);
    const knownData = (await knownRes.json()) as {
      message: string;
      devResetToken?: string;
    };
    expect(knownData.message).toBe(unknownData.message);
    expect(knownData.devResetToken).toBeTruthy();

    // Execute password reset with single-use token
    const resetRes = await resetRoute(
      makeRequest("/api/auth/reset-password", {
        method: "POST",
        body: {
          token: knownData.devResetToken,
          newPassword: "WalkNewPassword2026!",
        },
        ip: "198.51.100.43",
      })
    );
    expect(resetRes.status).toBe(200);

    // Replaying the same reset token MUST fail (single-use enforcement)
    const replayRes = await resetRoute(
      makeRequest("/api/auth/reset-password", {
        method: "POST",
        body: {
          token: knownData.devResetToken,
          newPassword: "WalkAnotherPass2026!",
        },
        ip: "198.51.100.44",
      })
    );
    expect(replayRes.status).toBe(400);

    // Old device PIN was AUTOMATICALLY revoked on password reset!
    const oldPinRes = await pinVerifyRoute(
      makeRequest("/api/auth/pin/verify", {
        method: "POST",
        body: { pin: "6182" },
        cookies: { walk_quick_access: quickCookie },
        ip: "198.51.100.45",
      })
    );
    expect(oldPinRes.status).toBe(401);

    // Login with new password succeeds
    const newLoginRes = await loginRoute(
      makeRequest("/api/auth/login", {
        method: "POST",
        body: {
          identifier: "mariana.pin@walk.test",
          password: "WalkNewPassword2026!",
        },
        ip: "198.51.100.46",
      })
    );
    expect(newLoginRes.status).toBe(200);
  });

  it("verifies real cryptographic WebAuthn ECDSA P-256 assertions and rejects tampered signatures & cross-origin requests", async () => {
    resetRateLimitsForTests();

    // Cross-origin CSRF protection rejects forged origin on PIN routes
    const csrfRes = await pinVerifyRoute(
      makeRequest("/api/auth/pin/verify", {
        method: "POST",
        body: { pin: "1234" },
        origin: "https://evil.example",
        ip: "198.51.100.50",
      })
    );
    expect(csrfRes.status).toBe(403);

    // Login + setup PIN + register a real ECDSA P-256 SPKI passkey
    const loginRes = await loginRoute(
      makeRequest("/api/auth/login", {
        method: "POST",
        body: {
          identifier: "mariana.pin@walk.test",
          password: "WalkNewPassword2026!",
        },
        ip: "198.51.100.51",
      })
    );
    const sessionToken = extractCookieValue(loginRes, "walk_session")!;
    const setupRes = await pinSetupRoute(
      makeRequest("/api/auth/pin/setup", {
        method: "POST",
        body: { pin: "8042", confirmPin: "8042" },
        cookies: { walk_session: sessionToken },
        ip: "198.51.100.51",
      })
    );
    const quickCookie = extractCookieValue(setupRes, "walk_quick_access")!;

    const { publicKey, privateKey } = crypto.generateKeyPairSync("ec", {
      namedCurve: "prime256v1",
    });
    const spkiDer = publicKey.export({ format: "der", type: "spki" });
    const credentialId = crypto.randomBytes(24).toString("base64url");

    const regChRes = await webauthnRegGetRoute(
      makeRequest("/api/auth/webauthn?action=challenge", {
        cookies: { walk_session: sessionToken },
      })
    );
    expect(regChRes.status).toBe(200);
    const regCh = (await regChRes.json()) as { challenge: string };

    const regSaveRes = await webauthnRegPostRoute(
      makeRequest("/api/auth/webauthn", {
        method: "POST",
        cookies: { walk_session: sessionToken },
        body: {
          challenge: regCh.challenge,
          credentialId,
          publicKeyB64: spkiDer.toString("base64url"),
          label: "Face ID iPhone Test",
        },
      })
    );
    expect(regSaveRes.status).toBe(201);

    // Request real WebAuthn auth challenge bound to quick-access cookie
    const authChRes = await webauthnAuthGetRoute(
      makeRequest("/api/auth/webauthn/authenticate", {
        cookies: { walk_quick_access: quickCookie },
        ip: "198.51.100.52",
      })
    );
    expect(authChRes.status).toBe(200);
    const authCh = (await authChRes.json()) as {
      challenge: string;
      allowCredentialIds: string[];
    };
    expect(authCh.allowCredentialIds).toContain(credentialId);

    // Construct real WebAuthn clientDataJSON + authenticatorData + ECDSA-SHA256 signature
    const clientDataBuf = Buffer.from(
      JSON.stringify({
        type: "webauthn.get",
        challenge: authCh.challenge,
        origin: "http://localhost:3000",
      }),
      "utf8"
    );
    const rpIdHash = crypto
      .createHash("sha256")
      .update("localhost")
      .digest();
    const flags = Buffer.from([0x05]); // UP (0x01) + UV (0x04)
    const signCount = Buffer.alloc(4);
    signCount.writeUInt32BE(1, 0);
    const authDataBuf = Buffer.concat([rpIdHash, flags, signCount]);
    const clientDataHash = crypto
      .createHash("sha256")
      .update(clientDataBuf)
      .digest();
    const signedPayload = Buffer.concat([authDataBuf, clientDataHash]);
    const validSignature = crypto.sign("sha256", signedPayload, privateKey);

    // Tampered signature MUST be rejected (401)
    const tamperedSig = Buffer.from(validSignature);
    tamperedSig[tamperedSig.length - 1] ^= 0xff;
    const badBioRes = await webauthnAuthPostRoute(
      makeRequest("/api/auth/webauthn/authenticate", {
        method: "POST",
        cookies: { walk_quick_access: quickCookie },
        body: {
          credentialId,
          clientDataJSON: clientDataBuf.toString("base64url"),
          authenticatorData: authDataBuf.toString("base64url"),
          signature: tamperedSig.toString("base64url"),
        },
        ip: "198.51.100.53",
      })
    );
    expect(badBioRes.status).toBe(401);

    // Re-issue fresh challenge (previous challenge was single-use) and verify VALID signature
    const authChRes2 = await webauthnAuthGetRoute(
      makeRequest("/api/auth/webauthn/authenticate", {
        cookies: { walk_quick_access: quickCookie },
        ip: "198.51.100.54",
      })
    );
    const authCh2 = (await authChRes2.json()) as { challenge: string };
    const clientDataBuf2 = Buffer.from(
      JSON.stringify({
        type: "webauthn.get",
        challenge: authCh2.challenge,
        origin: "http://localhost:3000",
      }),
      "utf8"
    );
    const clientDataHash2 = crypto
      .createHash("sha256")
      .update(clientDataBuf2)
      .digest();
    const validSignature2 = crypto.sign(
      "sha256",
      Buffer.concat([authDataBuf, clientDataHash2]),
      privateKey
    );

    const goodBioRes = await webauthnAuthPostRoute(
      makeRequest("/api/auth/webauthn/authenticate", {
        method: "POST",
        cookies: { walk_quick_access: quickCookie },
        body: {
          credentialId,
          clientDataJSON: clientDataBuf2.toString("base64url"),
          authenticatorData: authDataBuf.toString("base64url"),
          signature: validSignature2.toString("base64url"),
        },
        ip: "198.51.100.55",
      })
    );
    expect(goodBioRes.status).toBe(200);
    expect(extractCookieValue(goodBioRes, "walk_session")).toBeTruthy();

    // DELETE /api/auth/pin revokes the device binding cleanly
    const delRes = await pinDeleteRoute(
      makeRequest("/api/auth/pin", {
        method: "DELETE",
        cookies: { walk_quick_access: quickCookie },
        ip: "198.51.100.56",
      })
    );
    expect(delRes.status).toBe(200);
  });
});
