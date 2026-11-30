import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { getDb, resetDbConnectionForTests } from "@/lib/db";
import { resetRateLimitsForTests } from "@/lib/security/rate-limit";
import {
  registerUser,
  SESSION_COOKIE_NAME,
} from "@/lib/services/auth.service";
import {
  issueEmailOtpCode,
  OtpError,
  updateUnverifiedEmailAndIssueOtp,
  verifyEmailOtpCode,
} from "@/lib/services/email-otp.service";
import {
  computeKycWebhookSignature,
  KycProviderError,
} from "@/lib/services/kyc-provider.service";
import {
  getKycStatusForUser,
  saveKycPersonalInfo,
  storePrivateKycDocument,
  submitKycForReview,
} from "@/lib/services/kyc.service";
import { POST as registerRoute } from "@/app/api/auth/register/route";
import {
  GET as otpStatusRoute,
  PATCH as otpCorrectEmailRoute,
  POST as otpVerifyRoute,
} from "@/app/api/auth/verify-email/otp/route";
import { POST as otpSendRoute } from "@/app/api/auth/verify-email/otp/send/route";
import { GET as kycStatusRoute } from "@/app/api/kyc/status/route";
import { PUT as kycPersonalInfoRoute } from "@/app/api/kyc/personal-info/route";
import { POST as kycDocumentsRoute } from "@/app/api/kyc/documents/route";
import {
  DELETE as kycDocDeleteRoute,
  GET as kycDocGetRoute,
} from "@/app/api/kyc/documents/[id]/route";
import { POST as kycSubmitRoute } from "@/app/api/kyc/submit/route";
import { POST as kycWebhookRoute } from "@/app/api/kyc/webhook/route";
import AuthLayout from "@/app/(auth)/layout";
import { RegisterScreen } from "@/components/auth/RegisterScreen";
import { VerifyEmailScreen } from "@/components/auth/VerifyEmailScreen";
import { IdentityOnboardingFlow } from "@/components/onboarding/IdentityOnboardingFlow";

// Minimal valid PNG buffer (> 100 bytes) with authentic PNG signature
function makeValidPngBuffer(): Buffer {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const pad = Buffer.alloc(256, 0x20);
  return Buffer.concat([sig, pad]);
}

// Minimal valid PDF buffer (> 100 bytes) without active JavaScript
function makeValidPdfBuffer(): Buffer {
  return Buffer.from(
    `%PDF-1.7\n1 0 obj << /Type /Catalog >> endobj\n% ${"A".repeat(160)}\n%%EOF\n`,
    "utf8"
  );
}

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => "/onboarding",
  useSearchParams: () => new URLSearchParams(),
}));

const ENV_KEYS = [
  "WALK_DB_PATH",
  "WALK_MODE",
  "WALK_SESSION_SECRET",
  "WALK_KYC_STORAGE_DIR",
  "WALK_KYC_PROVIDER",
  "WALK_KYC_API_BASE_URL",
  "WALK_KYC_API_KEY",
  "WALK_KYC_WEBHOOK_SECRET",
  "WALK_KYC_BIOMETRICS_ENABLED",
] as const;

let savedEnv: Record<string, string | undefined> = {};
let tempKycDir = "";

describe("WALK Fintech — Identity & Onboarding 2.0 (OTP, KYC, Private Storage, Webhooks & Accessible UI)", () => {
  beforeEach(() => {
    savedEnv = {};
    for (const k of ENV_KEYS) savedEnv[k] = process.env[k];

    tempKycDir = fs.mkdtempSync(path.join(os.tmpdir(), "walk-kyc-test-"));
    process.env.WALK_DB_PATH = ":memory:";
    process.env.WALK_MODE = "demo";
    process.env.WALK_SESSION_SECRET =
      "walk-identity-2-test-secret-key-minimum-32-chars";
    process.env.WALK_KYC_STORAGE_DIR = tempKycDir;
    delete process.env.WALK_KYC_PROVIDER;
    delete process.env.WALK_KYC_API_BASE_URL;
    delete process.env.WALK_KYC_API_KEY;
    delete process.env.WALK_KYC_WEBHOOK_SECRET;
    delete process.env.WALK_KYC_BIOMETRICS_ENABLED;

    resetDbConnectionForTests();
    resetRateLimitsForTests();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    fs.rmSync(tempKycDir, { recursive: true, force: true });
    for (const k of ENV_KEYS) {
      if (savedEnv[k] === undefined) delete process.env[k];
      else process.env[k] = savedEnv[k];
    }
  });

  /* ==========================================================================
   * 1. REGISTRATION & ANTI-ENUMERATION
   * ======================================================================== */
  describe("1. Registo válido, inválido e proteção anti-enumeração", () => {
    it("creates account + initial hashed OTP, rejects invalid inputs, and avoids email enumeration on duplicate HTTP register", async () => {
      // Invalid email & weak password
      const badRes = await registerRoute(
        new NextRequest("http://localhost:3000/api/auth/register", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: "http://localhost:3000",
          },
          body: JSON.stringify({
            fullName: "Joana",
            email: "invalido",
            password: "123",
            country: "Portugal",
            acceptTerms: true,
          }),
        })
      );
      expect(badRes.status).toBe(400);

      // Valid registration issues 6-digit OTP & initializes kyc_profile at 'account_created'
      const okRes = await registerRoute(
        new NextRequest("http://localhost:3000/api/auth/register", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: "http://localhost:3000",
          },
          body: JSON.stringify({
            fullName: "Joana Mendes",
            email: "joana.mendes@walk.test",
            password: "StrongPassword2026!",
            country: "Portugal",
            acceptTerms: true,
          }),
        })
      );
      expect(okRes.status).toBe(201);
      const okJson = (await okRes.json()) as {
        user: { id: string; emailVerified: boolean };
        devOtpCode: string;
      };
      expect(okJson.user.emailVerified).toBe(false);
      expect(okJson.devOtpCode).toMatch(/^\d{6}$/);

      // Ensure OTP code is NEVER stored in plaintext in SQLite
      const otpRow = getDb()
        .prepare("SELECT code_hash FROM email_otp_codes WHERE user_id = ?")
        .get(okJson.user.id) as { code_hash: string };
      expect(otpRow.code_hash).not.toBe(okJson.devOtpCode);
      expect(otpRow.code_hash.length).toBe(64);

      // Duplicate email over HTTP returns neutral non-enumerating error
      const dupRes = await registerRoute(
        new NextRequest("http://localhost:3000/api/auth/register", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: "http://localhost:3000",
          },
          body: JSON.stringify({
            fullName: "Outra Pessoa",
            email: "joana.mendes@walk.test",
            password: "AnotherStrongPassword2026!",
            country: "Portugal",
            acceptTerms: true,
          }),
        })
      );
      expect(dupRes.status).toBe(400);
      const dupJson = (await dupRes.json()) as { error: string };
      expect(dupJson.error).not.toMatch(/já existe uma conta registada com este/i);
      expect(dupJson.error).toMatch(/Não foi possível concluir o registo/i);
    });
  });

  /* ==========================================================================
   * 2. EMAIL OTP VERIFICATION (VALID, INVALID, EXPIRED, ATTEMPT LIMIT, COOLDOWN, EMAIL CORRECTION)
   * ======================================================================== */
  describe("2. Verificação de Email por OTP de 6 dígitos", () => {
    it("enforces valid/invalid/expired OTP, 5-attempt lockout, 60s resend cooldown, single-use consumption, and pre-verification email correction", async () => {
      const reg = registerUser({
        fullName: "Pedro Tavares",
        email: "pedro.typo@walk.test",
        password: "StrongPassword2026!",
        country: "Portugal",
        ipAddress: "10.3.0.1",
        userAgent: "Vitest/1.0",
      });

      const issued1 = issueEmailOtpCode({
        userId: reg.user.id,
        ipAddress: "10.3.0.1",
        userAgent: "Vitest/1.0",
      });
      expect(issued1.rawOtpCode).toMatch(/^\d{6}$/);

      // Immediate resend blocked by 60s server cooldown (429)
      const cooldownRes = await otpSendRoute(
        new NextRequest("http://localhost:3000/api/auth/verify-email/otp/send", {
          method: "POST",
          headers: {
            origin: "http://localhost:3000",
            cookie: `${SESSION_COOKIE_NAME}=${reg.sessionToken}`,
          },
        })
      );
      expect(cooldownRes.status).toBe(429);

      // Correcting email BEFORE verification invalidates old OTP and issues a fresh one
      const patchRes = await otpCorrectEmailRoute(
        new NextRequest("http://localhost:3000/api/auth/verify-email/otp", {
          method: "PATCH",
          headers: {
            "content-type": "application/json",
            origin: "http://localhost:3000",
            cookie: `${SESSION_COOKIE_NAME}=${reg.sessionToken}`,
          },
          body: JSON.stringify({ email: "pedro.correto@walk.test" }),
        })
      );
      expect(patchRes.status).toBe(200);
      const patchJson = (await patchRes.json()) as {
        user: { email: string };
        devOtpCode: string;
      };
      expect(patchJson.user.email).toBe("pedro.correto@walk.test");
      expect(patchJson.devOtpCode).toMatch(/^\d{6}$/);

      // 5 wrong attempts invalidate the OTP and return 429 on the 5th failure
      const wrongCode = patchJson.devOtpCode === "000000" ? "111111" : "000000";
      for (let i = 0; i < 4; i++) {
        expect(() =>
          verifyEmailOtpCode({
            userId: reg.user.id,
            code: wrongCode,
            ipAddress: "10.3.0.1",
            userAgent: "Vitest/1.0",
          })
        ).toThrow(OtpError);
      }
      // 5th attempt exhausts attempts & invalidates the code
      try {
        verifyEmailOtpCode({
          userId: reg.user.id,
          code: wrongCode,
          ipAddress: "10.3.0.1",
          userAgent: "Vitest/1.0",
        });
        expect.unreachable();
      } catch (err) {
        expect(err).toBeInstanceOf(OtpError);
        expect((err as OtpError).code).toBe("otp_max_attempts");
        expect((err as OtpError).statusCode).toBe(429);
      }

      // Even submitting the previously right code now fails because it was invalidated
      expect(() =>
        verifyEmailOtpCode({
          userId: reg.user.id,
          code: patchJson.devOtpCode,
          ipAddress: "10.3.0.1",
          userAgent: "Vitest/1.0",
        })
      ).toThrow(/deixou de ser válido/i);

      // Expired OTP rejected cleanly
      const issued2 = issueEmailOtpCode({
        userId: reg.user.id,
        ipAddress: "10.3.0.1",
        userAgent: "Vitest/1.0",
        skipCooldown: true,
      });
      getDb()
        .prepare("UPDATE email_otp_codes SET expires_at = ? WHERE user_id = ?")
        .run(new Date(Date.now() - 10_000).toISOString(), reg.user.id);
      expect(() =>
        verifyEmailOtpCode({
          userId: reg.user.id,
          code: issued2.rawOtpCode!,
          ipAddress: "10.3.0.1",
          userAgent: "Vitest/1.0",
        })
      ).toThrow(/expirou/i);

      // Valid OTP succeeds via HTTP POST, verifies email, advances onboarding stage, and blocks email change afterwards
      const issued3 = issueEmailOtpCode({
        userId: reg.user.id,
        ipAddress: "10.3.0.1",
        userAgent: "Vitest/1.0",
        skipCooldown: true,
      });
      const verifyHttp = await otpVerifyRoute(
        new NextRequest("http://localhost:3000/api/auth/verify-email/otp", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: "http://localhost:3000",
            cookie: `${SESSION_COOKIE_NAME}=${reg.sessionToken}`,
          },
          body: JSON.stringify({ code: issued3.rawOtpCode }),
        })
      );
      expect(verifyHttp.status).toBe(200);
      const statusAfter = getKycStatusForUser(reg.user.id);
      expect(statusAfter.user.emailVerified).toBe(true);
      expect(statusAfter.kycProfile.onboardingStage).toBe("email_verified");

      // Cannot correct email once already verified
      expect(() =>
        updateUnverifiedEmailAndIssueOtp({
          userId: reg.user.id,
          newEmail: "outro@walk.test",
          ipAddress: "10.3.0.1",
          userAgent: "Vitest/1.0",
        })
      ).toThrow(/já foi confirmado/i);

      // Status GET never exposes any OTP code
      const statusGet = await otpStatusRoute(
        new NextRequest("http://localhost:3000/api/auth/verify-email/otp", {
          headers: { cookie: `${SESSION_COOKIE_NAME}=${reg.sessionToken}` },
        })
      );
      const statusText = await statusGet.text();
      expect(statusText).not.toContain(issued3.rawOtpCode!);
    });
  });

  /* ==========================================================================
   * 3. KYC STATE MACHINE, DOCUMENT SECURITY, IDEMPOTENCY, PROVIDER FAILURE & WEBHOOKS
   * ======================================================================== */
  describe("3. KYC, Ficheiros Privados, Idempotência, Falha de Fornecedor, Webhooks & Retoma", () => {
    function createVerifiedUser(email: string, name: string) {
      const reg = registerUser({
        fullName: name,
        email,
        password: "StrongPassword2026!",
        country: "Portugal",
        ipAddress: "10.4.0.1",
        userAgent: "Vitest/1.0",
      });
      const otp = issueEmailOtpCode({
        userId: reg.user.id,
        ipAddress: "10.4.0.1",
        userAgent: "Vitest/1.0",
        skipCooldown: true,
      });
      verifyEmailOtpCode({
        userId: reg.user.id,
        code: otp.rawOtpCode!,
        ipAddress: "10.4.0.1",
        userAgent: "Vitest/1.0",
      });
      return reg;
    }

    it("rejects expired/missing sessions, blocks client KYC status forgery, rejects malicious/oversized uploads, and blocks cross-user document access (403)", async () => {
      // Unauthenticated / expired session -> 401
      const unauth = await kycStatusRoute(
        new NextRequest("http://localhost:3000/api/kyc/status")
      );
      expect(unauth.status).toBe(401);

      const userA = createVerifiedUser("alice@walk.test", "Alice Pereira");
      const userB = createVerifiedUser("bruno@walk.test", "Bruno Lopes");

      // Client tries to forge `kycStatus: "verified"` in PUT /api/kyc/personal-info -> stripped & ignored!
      const piRes = await kycPersonalInfoRoute(
        new NextRequest("http://localhost:3000/api/kyc/personal-info", {
          method: "PUT",
          headers: {
            "content-type": "application/json",
            origin: "http://localhost:3000",
            cookie: `${SESSION_COOKIE_NAME}=${userA.sessionToken}`,
          },
          body: JSON.stringify({
            legalFullName: "Alice Sofia Pereira",
            dateOfBirth: "1994-05-12",
            residenceCountry: "Portugal",
            nationality: "Portuguesa",
            addressLine1: "Rua das Flores, 42",
            postalCode: "1000-001",
            city: "Lisboa",
            addressCountry: "Portugal",
            kycStatus: "verified",
            verificationStatus: "verified",
          }),
        })
      );
      expect(piRes.status).toBe(200);
      const piJson = (await piRes.json()) as {
        kycProfile: { kycStatus: string; onboardingStage: string };
      };
      expect(piJson.kycProfile.kycStatus).toBe("in_progress");
      expect(piJson.kycProfile.onboardingStage).toBe("personal_info_submitted");

      // Malicious file disguised as .jpg (HTML/SVG script payload) rejected by magic-bytes inspector
      const maliciousForm = new FormData();
      maliciousForm.append("kind", "identity_document");
      maliciousForm.append("documentType", "national_id");
      maliciousForm.append(
        "file",
        new File(
          [new Uint8Array(Buffer.from(`<svg onload="alert(1)">${"x".repeat(150)}</svg>`))],
          "fake-id.jpg",
          { type: "image/jpeg" }
        )
      );
      const badFileRes = await kycDocumentsRoute(
        new NextRequest("http://localhost:3000/api/kyc/documents", {
          method: "POST",
          headers: {
            origin: "http://localhost:3000",
            cookie: `${SESSION_COOKIE_NAME}=${userA.sessionToken}`,
          },
          body: maliciousForm,
        })
      );
      expect(badFileRes.status).toBe(400);

      // Oversized file (> 8 MB) rejected with 413
      const hugeBuf = Buffer.concat([
        makeValidPngBuffer(),
        Buffer.alloc(8 * 1024 * 1024 + 512, 0),
      ]);
      const hugeForm = new FormData();
      hugeForm.append("kind", "identity_document");
      hugeForm.append("documentType", "national_id");
      hugeForm.append(
        "file",
        new File([new Uint8Array(hugeBuf)], "huge.png", { type: "image/png" })
      );
      const hugeRes = await kycDocumentsRoute(
        new NextRequest("http://localhost:3000/api/kyc/documents", {
          method: "POST",
          headers: {
            origin: "http://localhost:3000",
            cookie: `${SESSION_COOKIE_NAME}=${userA.sessionToken}`,
          },
          body: hugeForm,
        })
      );
      expect(hugeRes.status).toBe(413);

      // Valid PNG upload succeeds, encrypts at rest outside public/, and does not expose bytes in JSON
      const validForm = new FormData();
      validForm.append("kind", "identity_document");
      validForm.append("documentType", "national_id");
      validForm.append(
        "file",
        new File([new Uint8Array(makeValidPngBuffer())], "cc-alice.png", {
          type: "image/png",
        })
      );
      const uploadRes = await kycDocumentsRoute(
        new NextRequest("http://localhost:3000/api/kyc/documents", {
          method: "POST",
          headers: {
            origin: "http://localhost:3000",
            cookie: `${SESSION_COOKIE_NAME}=${userA.sessionToken}`,
          },
          body: validForm,
        })
      );
      expect(uploadRes.status).toBe(201);
      const uploadJson = (await uploadRes.json()) as {
        document: { id: string; originalFilename: string; storedFilename?: string };
      };
      expect(uploadJson.document.originalFilename).toBe("cc-alice.png");
      expect(uploadJson.document.storedFilename).toBeUndefined();

      // User B attempting to READ or DELETE User A's private document -> 403 Forbidden!
      const stealRead = await kycDocGetRoute(
        new NextRequest(
          `http://localhost:3000/api/kyc/documents/${uploadJson.document.id}`,
          { headers: { cookie: `${SESSION_COOKIE_NAME}=${userB.sessionToken}` } }
        ),
        { params: Promise.resolve({ id: uploadJson.document.id }) }
      );
      expect(stealRead.status).toBe(403);

      const stealDelete = await kycDocDeleteRoute(
        new NextRequest(
          `http://localhost:3000/api/kyc/documents/${uploadJson.document.id}`,
          {
            method: "DELETE",
            headers: {
              origin: "http://localhost:3000",
              cookie: `${SESSION_COOKIE_NAME}=${userB.sessionToken}`,
            },
          }
        ),
        { params: Promise.resolve({ id: uploadJson.document.id }) }
      );
      expect(stealDelete.status).toBe(403);

      // Owner User A CAN read their own decrypted private file
      const ownerRead = await kycDocGetRoute(
        new NextRequest(
          `http://localhost:3000/api/kyc/documents/${uploadJson.document.id}`,
          { headers: { cookie: `${SESSION_COOKIE_NAME}=${userA.sessionToken}` } }
        ),
        { params: Promise.resolve({ id: uploadJson.document.id }) }
      );
      expect(ownerRead.status).toBe(200);
      expect(ownerRead.headers.get("content-type")).toBe("image/png");
    });

    it("supports resumability across refresh/return, idempotent KYC submission, provider failure handling, and HMAC-signed anti-replay webhooks (correction -> verified)", async () => {
      const user = createVerifiedUser("carla@walk.test", "Carla Neves");

      // Step 1: Initial resume recommendation after email verification
      expect(getKycStatusForUser(user.user.id).recommendedStep).toBe("intro");

      // Step 2: Save personal info -> resume jumps straight to identity_document!
      saveKycPersonalInfo({
        userId: user.user.id,
        input: {
          legalFullName: "Carla Sofia Neves",
          dateOfBirth: "1991-09-22",
          residenceCountry: "Portugal",
          nationality: "Portuguesa",
          addressLine1: "Av. da Boavista, 900",
          postalCode: "4100-112",
          city: "Porto",
          addressCountry: "Portugal",
        },
        ipAddress: "10.5.0.1",
        userAgent: "Vitest/1.0",
      });
      expect(getKycStatusForUser(user.user.id).recommendedStep).toBe(
        "identity_document"
      );

      // Step 3: Upload valid PDF identity document -> resume jumps to review!
      storePrivateKycDocument({
        userId: user.user.id,
        kind: "identity_document",
        documentType: "passport",
        originalFilename: "passaporte-carla.pdf",
        buffer: makeValidPdfBuffer(),
        ipAddress: "10.5.0.1",
        userAgent: "Vitest/1.0",
      });
      expect(getKycStatusForUser(user.user.id).recommendedStep).toBe("review");

      // Step 4: Configure mocked external provider and test provider HTTP 500 failure
      process.env.WALK_KYC_PROVIDER = "sumsub-mock";
      process.env.WALK_KYC_API_BASE_URL = "https://kyc-provider.example/v1";
      process.env.WALK_KYC_API_KEY = "sk_live_mock_kyc_key_123456";
      process.env.WALK_KYC_WEBHOOK_SECRET = "whsec_walk_kyc_secret_987654321";

      await expect(
        submitKycForReview({
          userId: user.user.id,
          idempotencyKey: "kyc-fail-1",
          ipAddress: "10.5.0.1",
          userAgent: "Vitest/1.0",
          fetchImpl: (async () => new Response("down", { status: 500 })) as typeof fetch,
        })
      ).rejects.toThrow(KycProviderError);

      // Step 5: Successful external submission + repeated submission with SAME Idempotency-Key calls provider ONLY ONCE!
      const providerFetchMock = vi.fn(async () =>
        new Response(JSON.stringify({ caseId: "case_ext_001" }), { status: 201 })
      );
      vi.stubGlobal("fetch", providerFetchMock);

      const sub1 = await kycSubmitRoute(
        new NextRequest("http://localhost:3000/api/kyc/submit", {
          method: "POST",
          headers: {
            origin: "http://localhost:3000",
            cookie: `${SESSION_COOKIE_NAME}=${user.sessionToken}`,
            "idempotency-key": "idem-carla-submit-1",
          },
        })
      );
      const sub2 = await kycSubmitRoute(
        new NextRequest("http://localhost:3000/api/kyc/submit", {
          method: "POST",
          headers: {
            origin: "http://localhost:3000",
            cookie: `${SESSION_COOKIE_NAME}=${user.sessionToken}`,
            "idempotency-key": "idem-carla-submit-1",
          },
        })
      );
      expect(sub1.status).toBe(200);
      expect(sub2.status).toBe(200);
      expect(providerFetchMock).toHaveBeenCalledTimes(1);
      const sub2Json = (await sub2.json()) as { replayedIdempotency?: boolean };
      expect(sub2Json.replayedIdempotency).toBe(true);
      expect(getKycStatusForUser(user.user.id).kycProfile.kycStatus).toBe(
        "pending_review"
      );

      // Step 6: Webhook with INVALID signature rejected (401)
      const nowSec = String(Math.floor(Date.now() / 1000));
      const correctionPayload = JSON.stringify({
        eventId: "evt_corr_001",
        provider: "sumsub-mock",
        userId: user.user.id,
        providerCaseId: "case_ext_001",
        decision: "requires_correction",
        correctionReason: "A fotografia do passaporte apresenta reflexo. Envia nova cópia e comprovativo de morada.",
        correctionFields: ["identity_document", "proof_of_address"],
        requireProofOfAddress: true,
      });

      const badSigRes = await kycWebhookRoute(
        new NextRequest("http://localhost:3000/api/kyc/webhook", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-walk-kyc-timestamp": nowSec,
            "x-walk-kyc-signature": "v1=deadbeef",
          },
          body: correctionPayload,
        })
      );
      expect(badSigRes.status).toBe(401);

      // Step 7: Signed webhook transitions state to `requires_correction` and activates proof_of_address requirement
      const validSig = computeKycWebhookSignature(
        nowSec,
        correctionPayload,
        process.env.WALK_KYC_WEBHOOK_SECRET!
      );
      const corrRes = await kycWebhookRoute(
        new NextRequest("http://localhost:3000/api/kyc/webhook", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-walk-kyc-timestamp": nowSec,
            "x-walk-kyc-signature": validSig,
          },
          body: correctionPayload,
        })
      );
      expect(corrRes.status).toBe(200);
      const afterCorr = getKycStatusForUser(user.user.id);
      expect(afterCorr.kycProfile.kycStatus).toBe("requires_correction");
      expect(afterCorr.kycProfile.onboardingStage).toBe("needs_correction");
      expect(afterCorr.requirements.requiresProofOfAddress).toBe(true);

      // Step 8: Replaying the exact same webhook eventId is blocked (409)
      const replayWebhook = await kycWebhookRoute(
        new NextRequest("http://localhost:3000/api/kyc/webhook", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-walk-kyc-timestamp": nowSec,
            "x-walk-kyc-signature": validSig,
          },
          body: correctionPayload,
        })
      );
      expect(replayWebhook.status).toBe(409);

      // Step 9: Authorized verified webhook finally marks identity `verified`
      const verifiedPayload = JSON.stringify({
        eventId: "evt_ver_002",
        provider: "sumsub-mock",
        userId: user.user.id,
        providerCaseId: "case_ext_001",
        decision: "verified",
      });
      const verifiedSig = computeKycWebhookSignature(
        nowSec,
        verifiedPayload,
        process.env.WALK_KYC_WEBHOOK_SECRET!
      );
      const verRes = await kycWebhookRoute(
        new NextRequest("http://localhost:3000/api/kyc/webhook", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-walk-kyc-timestamp": nowSec,
            "x-walk-kyc-signature": verifiedSig,
          },
          body: verifiedPayload,
        })
      );
      expect(verRes.status).toBe(200);
      const finalState = getKycStatusForUser(user.user.id);
      expect(finalState.kycProfile.kycStatus).toBe("verified");
      expect(finalState.kycProfile.onboardingStage).toBe("verified");
      expect(finalState.user.verificationStatus).toBe("verified");
    });
  });

  /* ==========================================================================
   * 4. ACCESSIBILITY, KEYBOARD NAVIGATION & RESPONSIVE UI RENDERING
   * ======================================================================== */
  describe("4. Acessibilidade, Teclado, Leitores de Ecrã e Responsividade (Etapas 1–8)", () => {
    it("renders Etapa 1 (Começa com a WALK.), Etapa 2 (6-digit accessible OTP), and Etapas 3–8 (IdentityOnboardingFlow) with ARIA landmarks and review states", () => {
      const regHtml = renderToStaticMarkup(
        <AuthLayout>
          <RegisterScreen />
        </AuthLayout>
      );
      expect(regHtml).toContain("Começa com a WALK.");
      expect(regHtml).toContain("Criar conta WALK");

      const otpHtml = renderToStaticMarkup(
        <AuthLayout>
          <VerifyEmailScreen
            mode="otp"
            initialEmail="utilizador@walk.test"
            initialEmailVerified={false}
            initialCooldownSeconds={45}
            transactionalEmailConfigured={false}
          />
        </AuthLayout>
      );
      expect(otpHtml).toContain("Confirma o teu email.");
      expect(otpHtml).toContain('role="group"');
      expect(otpHtml).toContain('aria-label="Código de verificação de 6 dígitos"');
      expect(otpHtml).toContain('aria-label="Dígito 1 de 6"');
      expect(otpHtml).toContain('aria-label="Dígito 6 de 6"');
      expect(otpHtml).toMatch(/autocomplete="one-time-code"/i);
      expect(otpHtml).toContain("Reenviar código em 45s");
      expect(otpHtml).toContain("Corrigir endereço de e-mail");

      // Render Onboarding Intro (Etapa 3)
      const reg = registerUser({
        fullName: "Sofia Marques",
        email: "sofia.ui@walk.test",
        password: "StrongPassword2026!",
        country: "Portugal",
        ipAddress: "10.6.0.1",
        userAgent: "Vitest/1.0",
      });
      const otp = issueEmailOtpCode({
        userId: reg.user.id,
        ipAddress: "10.6.0.1",
        userAgent: "Vitest/1.0",
        skipCooldown: true,
      });
      verifyEmailOtpCode({
        userId: reg.user.id,
        code: otp.rawOtpCode!,
        ipAddress: "10.6.0.1",
        userAgent: "Vitest/1.0",
      });

      const introStatus = getKycStatusForUser(reg.user.id);
      const introHtml = renderToStaticMarkup(
        <IdentityOnboardingFlow initialData={introStatus} />
      );
      expect(introHtml).toContain("Vamos confirmar a tua identidade.");
      expect(introHtml).toContain(
        "Precisamos de validar algumas informações para ajudar a proteger a tua conta e disponibilizar as funcionalidades elegíveis."
      );
      expect(introHtml).toContain('href="/legal/privacidade"');
      expect(introHtml).toContain("overflow-x-clip");
      expect(introHtml).toContain('aria-label="Etapas de verificação de identidade"');

      // Render Review state when `requires_correction`
      const corrStatus = {
        ...introStatus,
        recommendedStep: "review" as const,
        kycProfile: {
          ...introStatus.kycProfile,
          kycStatus: "requires_correction" as const,
          onboardingStage: "needs_correction" as const,
          correctionReason: "Por favor, envia uma imagem mais nítida do documento.",
        },
      };
      const reviewHtml = renderToStaticMarkup(
        <IdentityOnboardingFlow initialData={corrStatus} />
      );
      expect(reviewHtml).toContain("Requer correção");
      expect(reviewHtml).toContain("Por favor, envia uma imagem mais nítida do documento.");
      expect(reviewHtml).toContain("Rever dados pessoais");
      expect(reviewHtml).toContain("Substituir documento");
    });
  });
});
