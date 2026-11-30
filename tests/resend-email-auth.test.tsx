import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { getDb, resetDbConnectionForTests } from "@/lib/db";
import {
  assertResendConfig,
  buildAuthorizedAppLink,
  getAuthorizedAppUrl,
  isResendConfigured,
  ResendConfigError,
  sendEmailViaResend,
  setResendClientFactoryForTests,
  shouldExposeDevAuthTokens,
  type ResendClientLike,
} from "@/lib/email/resend";
import {
  buildEmailOtpTemplate,
  buildEmailVerificationTemplate,
  buildPasswordChangedTemplate,
  buildPasswordResetTemplate,
  buildWelcomeEmailTemplate,
} from "@/lib/email/templates";
import { resetRateLimitsForTests } from "@/lib/security/rate-limit";
import {
  authenticateUser,
  registerUser,
  SESSION_COOKIE_NAME,
} from "@/lib/services/auth.service";
import { POST as registerRoute } from "@/app/api/auth/register/route";
import { POST as verifyEmailRoute } from "@/app/api/auth/verify-email/route";
import { POST as resendVerifyRoute } from "@/app/api/auth/verify-email/resend/route";
import { POST as forgotPasswordRoute } from "@/app/api/auth/forgot-password/route";
import { POST as resetPasswordRoute } from "@/app/api/auth/reset-password/route";
import { POST as changePasswordRoute } from "@/app/api/auth/change-password/route";
import AuthLayout from "@/app/(auth)/layout";
import { RecoverPasswordScreen } from "@/components/auth/RecoverPasswordScreen";
import { RegisterScreen } from "@/components/auth/RegisterScreen";
import { VerifyEmailScreen } from "@/components/auth/VerifyEmailScreen";

interface CapturedEmail {
  payload: {
    from: string;
    to: string | string[];
    subject: string;
    html: string;
    text: string;
    tags?: Array<{ name: string; value: string }>;
  };
  options?: { idempotencyKey?: string };
}

const ENV_KEYS = [
  "WALK_DB_PATH",
  "WALK_MODE",
  "WALK_SESSION_SECRET",
  "NEXT_PUBLIC_APP_URL",
  "WALK_APP_URL",
  "RESEND_API_KEY",
  "RESEND_FROM_EMAIL",
  "EMAIL_FROM",
  "VERCEL",
  "VERCEL_ENV",
  "VERCEL_URL",
  "VERCEL_PROJECT_PRODUCTION_URL",
] as const;

let savedEnv: Record<string, string | undefined> = {};

function createMockResend(
  handler?: (
    payload: CapturedEmail["payload"],
    options?: CapturedEmail["options"]
  ) => Promise<{
    data: { id: string } | null;
    error: { name?: string; message?: string; statusCode?: number | null } | null;
  }>
) {
  const sent: CapturedEmail[] = [];
  const sendMock = vi.fn(
    async (
      payload: CapturedEmail["payload"],
      options?: CapturedEmail["options"]
    ) => {
      sent.push({ payload, options });
      if (handler) {
        return handler(payload, options);
      }
      return {
        data: { id: `re_msg_${sent.length}` },
        error: null,
      };
    }
  );

  const client: ResendClientLike = {
    emails: { send: sendMock },
  };

  setResendClientFactoryForTests(() => client);
  return { sent, sendMock };
}

function enableResendEnv() {
  process.env.RESEND_API_KEY = "re_test_mock_key_walk_fintech_99999";
  process.env.RESEND_FROM_EMAIL = "WALK Fintech <no-reply@walkfintech.com>";
  process.env.NEXT_PUBLIC_APP_URL = "https://walkfintech.vercel.app";
}

describe("WALK Fintech — Integração Real da Resend na Autenticação", () => {
  beforeEach(() => {
    savedEnv = {};
    for (const k of ENV_KEYS) savedEnv[k] = process.env[k];

    process.env.WALK_DB_PATH = ":memory:";
    process.env.WALK_MODE = "demo";
    process.env.WALK_SESSION_SECRET =
      "walk-resend-auth-test-secret-key-min-32-chars";
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
    delete process.env.WALK_APP_URL;
    delete process.env.RESEND_API_KEY;
    delete process.env.RESEND_FROM_EMAIL;
    delete process.env.EMAIL_FROM;
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
    delete process.env.VERCEL_URL;
    delete process.env.VERCEL_PROJECT_PRODUCTION_URL;

    setResendClientFactoryForTests(null);
    resetDbConnectionForTests();
    resetRateLimitsForTests();
  });

  afterEach(() => {
    setResendClientFactoryForTests(null);
    vi.restoreAllMocks();
    for (const k of ENV_KEYS) {
      if (savedEnv[k] === undefined) delete process.env[k];
      else process.env[k] = savedEnv[k];
    }
  });

  /* ==========================================================================
   * 1. CONFIGURAÇÃO, VALIDAÇÃO HTTPS & SEGURANÇA DO MÓDULO RESEND
   * ======================================================================== */
  describe("1. Configuração ausente, validação de origem HTTPS e tratamento de erros", () => {
    it("detects missing or placeholder configuration without throwing during safe dispatch", async () => {
      expect(isResendConfigured()).toBe(false);
      expect(() => assertResendConfig()).toThrow(ResendConfigError);

      process.env.RESEND_API_KEY = "re_your_resend_api_key";
      process.env.RESEND_FROM_EMAIL = "WALK <no-reply@your-verified-domain.com>";
      expect(isResendConfigured()).toBe(false);

      const unconfigured = await sendEmailViaResend({
        to: "ana@walk.test",
        subject: "Teste",
        html: "<p>Olá</p>",
        text: "Olá",
      });
      expect(unconfigured).toMatchObject({
        status: "unconfigured",
        accepted: false,
        delivered: false,
        provider: "unconfigured",
        errorCode: "not_configured",
      });
    });

    it("enforces authorized HTTPS NEXT_PUBLIC_APP_URL in production and rejects arbitrary origins", () => {
      process.env.WALK_MODE = "production";
      process.env.NEXT_PUBLIC_APP_URL = "http://walkfintech.vercel.app";
      expect(() => getAuthorizedAppUrl()).toThrow(ResendConfigError);

      process.env.NEXT_PUBLIC_APP_URL = "https://localhost:3000";
      expect(() => getAuthorizedAppUrl()).toThrow(ResendConfigError);

      process.env.NEXT_PUBLIC_APP_URL = "https://walkfintech.vercel.app/";
      expect(getAuthorizedAppUrl("https://evil-phishing.example")).toBe(
        "https://walkfintech.vercel.app"
      );

      const link = buildAuthorizedAppLink(
        "/recuperar-password",
        { token: "tok_abc123" },
        "https://evil-phishing.example"
      );
      expect(link).toBe(
        "https://walkfintech.vercel.app/recuperar-password?token=tok_abc123"
      );
    });

    it("handles Resend success, provider rejection, rate limit (429), and network failure safely", async () => {
      enableResendEnv();

      // Accepted send
      const okMock = createMockResend();
      const okRes = await sendEmailViaResend({
        to: "cliente@walk.test",
        subject: "Assunto WALK",
        html: "<p>Corpo</p>",
        text: "Corpo",
        idempotencyKey: "idem-key-1",
      });
      expect(okRes).toMatchObject({
        status: "accepted",
        accepted: true,
        provider: "resend",
        messageId: "re_msg_1",
      });
      expect(okMock.sent[0]?.payload.from).toBe(
        "WALK Fintech <no-reply@walkfintech.com>"
      );
      expect(okMock.sent[0]?.options?.idempotencyKey).toBe("idem-key-1");

      // Provider 429 rate limit
      createMockResend(async () => ({
        data: null,
        error: { name: "rate_limit_exceeded", message: "Too many requests", statusCode: 429 },
      }));
      const rlRes = await sendEmailViaResend({
        to: "cliente@walk.test",
        subject: "Assunto",
        html: "<p>Corpo</p>",
        text: "Corpo",
      });
      expect(rlRes).toMatchObject({
        status: "failed",
        accepted: false,
        errorCode: "rate_limited",
      });

      // Network exception
      createMockResend(async () => {
        throw new Error("ECONNRESET internal upstream socket");
      });
      const netRes = await sendEmailViaResend({
        to: "cliente@walk.test",
        subject: "Assunto",
        html: "<p>Corpo</p>",
        text: "Corpo",
      });
      expect(netRes).toMatchObject({
        status: "failed",
        accepted: false,
        errorCode: "network_error",
      });
    });
  });

  /* ==========================================================================
   * 2. TEMPLATES RESPONSIVOS E ACESSÍVEIS COM PALETA WALK
   * ======================================================================== */
  describe("2. Templates de e-mail WALK (HTML + texto simples + sanitização XSS)", () => {
    it("renders all 4 core WALK templates + OTP with official palette and escapes user HTML", () => {
      const verify = buildEmailVerificationTemplate({
        fullName: 'Ana <script>alert("xss")</script>',
        verifyUrl: "https://walkfintech.vercel.app/verificar-email?token=abc",
        otpCode: "123456",
      });
      expect(verify.subject).toContain("WALK");
      expect(verify.html).toContain("#008542");
      expect(verify.html).toContain("#003328");
      expect(verify.html).toContain("#FFFFFF");
      expect(verify.html).toContain("#0F0F0F");
      expect(verify.html).not.toContain("<script>");
      expect(verify.html).toContain("&lt;script&gt;");
      expect(verify.text).toContain("123456");
      expect(verify.text).toContain(
        "https://walkfintech.vercel.app/verificar-email?token=abc"
      );

      const otp = buildEmailOtpTemplate({
        fullName: "Ana Ferreira",
        otpCode: "654321",
      });
      expect(otp.html).toContain("654321");
      expect(otp.text).toContain("654321");

      const reset = buildPasswordResetTemplate({
        fullName: "Ana Ferreira",
        resetUrl: "https://walkfintech.vercel.app/recuperar-password?token=xyz",
      });
      expect(reset.subject).toContain("Recuperação");
      expect(reset.html).toContain("30 minutos");
      expect(reset.text).toContain(
        "https://walkfintech.vercel.app/recuperar-password?token=xyz"
      );

      const welcome = buildWelcomeEmailTemplate({
        fullName: "Ana Ferreira",
        appUrl: "https://walkfintech.vercel.app/onboarding",
      });
      expect(welcome.subject).toContain("Bem-vindo à WALK");
      expect(welcome.html).toContain("https://walkfintech.vercel.app/onboarding");
      expect(welcome.text).toContain("Bem-vindo à WALK");

      const changed = buildPasswordChangedTemplate({
        fullName: "Ana Ferreira",
        recoverUrl: "https://walkfintech.vercel.app/recuperar-password",
        changedAtIso: "2026-11-30T00:00:00.000Z",
        source: "password_reset",
      });
      expect(changed.subject).toContain("palavra-passe");
      expect(changed.html).toContain("Palavra-passe alterada");
      expect(changed.text).toContain(
        "https://walkfintech.vercel.app/recuperar-password"
      );
    });
  });

  /* ==========================================================================
   * 3. REGISTO (SUCESSO, FALHA RESEND, SEM DUPLICADOS, SEM TOKENS EM PUBLIC)
   * ======================================================================== */
  describe("3. Registo integrado com Resend (sucesso, falha sem duplicação, proteção de tokens)", () => {
    it("sends verification email on registration via Resend without exposing raw tokens to the browser", async () => {
      enableResendEnv();
      const mock = createMockResend();

      const res = await registerRoute(
        new NextRequest("https://walkfintech.vercel.app/api/auth/register", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: "https://walkfintech.vercel.app",
          },
          body: JSON.stringify({
            fullName: "Beatriz Costa",
            email: "beatriz.resend@walk.test",
            password: "StrongPassword2026!",
            country: "Portugal",
            acceptTerms: true,
          }),
        })
      );

      expect(res.status).toBe(201);
      const body = (await res.json()) as {
        user: { id: string; email: string; emailVerified: boolean };
        emailDispatched: boolean;
        emailDelivery: { status: string; accepted: boolean; canResend: boolean };
        devVerificationToken?: string;
        devOtpCode?: string;
      };

      expect(body.user.emailVerified).toBe(false);
      expect(body.emailDispatched).toBe(true);
      expect(body.emailDelivery).toMatchObject({
        status: "accepted",
        accepted: true,
        canResend: true,
      });

      // Tokens MUST NOT leak in HTTP responses when Resend is configured
      expect(body.devVerificationToken).toBeUndefined();
      expect(body.devOtpCode).toBeUndefined();

      // Exactly 1 unified email sent via Resend containing the authorized HTTPS verify URL
      expect(mock.sent).toHaveLength(1);
      expect(mock.sent[0]?.payload.to).toEqual(["beatriz.resend@walk.test"]);
      const urlMatch = mock.sent[0]?.payload.text.match(
        /https:\/\/walkfintech\.vercel\.app\/verificar-email\?token=([A-Za-z0-9_-]+)/
      );
      expect(urlMatch?.[1]).toBeTruthy();

      // Token in SQLite is stored strictly as SHA-256 hash, never plaintext
      const dbRow = getDb()
        .prepare("SELECT token_hash FROM email_verifications WHERE user_id = ?")
        .get(body.user.id) as { token_hash: string };
      expect(dbRow.token_hash).not.toBe(urlMatch![1]);
      expect(dbRow.token_hash).toHaveLength(64);
    });

    it("handles Resend failure honestly after registration, prevents duplicate accounts, and never logs raw tokens", async () => {
      enableResendEnv();
      createMockResend(async () => ({
        data: null,
        error: {
          name: "application_error",
          message: "Internal Resend secret diagnostic message",
          statusCode: 500,
        },
      }));

      const makeReq = () =>
        new NextRequest("https://walkfintech.vercel.app/api/auth/register", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: "https://walkfintech.vercel.app",
          },
          body: JSON.stringify({
            fullName: "Diogo Rocha",
            email: "diogo.fail@walk.test",
            password: "StrongPassword2026!",
            country: "Portugal",
            acceptTerms: true,
          }),
        });

      const res1 = await registerRoute(makeReq());
      expect(res1.status).toBe(201);
      const json1 = (await res1.json()) as {
        user: { id: string };
        emailDispatched: boolean;
        emailDelivery: { status: string; accepted: boolean; canResend: boolean; message: string };
        devVerificationToken?: string;
      };

      // Does NOT simulate success and never leaks raw Resend error text
      expect(json1.emailDispatched).toBe(false);
      expect(json1.emailDelivery.status).toBe("failed");
      expect(json1.emailDelivery.accepted).toBe(false);
      expect(json1.emailDelivery.canResend).toBe(true);
      expect(json1.emailDelivery.message).not.toContain(
        "Internal Resend secret diagnostic"
      );
      expect(json1.devVerificationToken).toBeUndefined();

      // Operational security event recorded cleanly without secrets
      const events = getDb()
        .prepare(
          "SELECT event_type, summary FROM security_events WHERE user_id = ? AND event_type = 'email_verification_dispatch_failed'"
        )
        .all(json1.user.id) as Array<{ event_type: string; summary: string }>;
      expect(events).toHaveLength(1);
      expect(events[0]?.summary).not.toContain("Internal Resend secret");

      // Retrying registration with same email NEVER creates a duplicate account
      const res2 = await registerRoute(makeReq());
      expect(res2.status).toBe(400);
      const countRow = getDb()
        .prepare("SELECT COUNT(*) as c FROM users WHERE email = ?")
        .get("diogo.fail@walk.test") as { c: number };
      expect(countRow.c).toBe(1);
    });
  });

  /* ==========================================================================
   * 4. VERIFICAÇÃO DE E-MAIL (VÁLIDA + BOAS-VINDAS, INVÁLIDA, EXPIRADA, REUTILIZADA, REENVIO PÚBLICO)
   * ======================================================================== */
  describe("4. Verificação de e-mail, e-mail de boas-vindas e reenvio anti-enumeração", () => {
    it("verifies valid token once, sends Welcome email, and rejects invalid, expired, and reused tokens", async () => {
      enableResendEnv();
      const mock = createMockResend();

      const reg = registerUser({
        fullName: "Inês Alves",
        email: "ines.verify@walk.test",
        password: "StrongPassword2026!",
        country: "Portugal",
        ipAddress: "10.10.0.1",
        userAgent: "Vitest",
      });

      // Invalid token rejected
      const badRes = await verifyEmailRoute(
        new NextRequest("https://walkfintech.vercel.app/api/auth/verify-email", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: "https://walkfintech.vercel.app",
          },
          body: JSON.stringify({ token: "token_que_nao_existe_12345" }),
        })
      );
      expect(badRes.status).toBe(400);

      // Valid token succeeds and dispatches Welcome email via Resend
      const okRes = await verifyEmailRoute(
        new NextRequest("https://walkfintech.vercel.app/api/auth/verify-email", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: "https://walkfintech.vercel.app",
          },
          body: JSON.stringify({ token: reg.verificationTokenDev }),
        })
      );
      expect(okRes.status).toBe(200);
      expect(mock.sent).toHaveLength(1);
      expect(mock.sent[0]?.payload.subject).toContain("Bem-vindo à WALK");

      // Reusing same token fails
      const reuseRes = await verifyEmailRoute(
        new NextRequest("https://walkfintech.vercel.app/api/auth/verify-email", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: "https://walkfintech.vercel.app",
          },
          body: JSON.stringify({ token: reg.verificationTokenDev }),
        })
      );
      expect(reuseRes.status).toBe(400);

      // Expired token fails cleanly
      const reg2 = registerUser({
        fullName: "Nuno Expirado",
        email: "nuno.exp@walk.test",
        password: "StrongPassword2026!",
        country: "Portugal",
        ipAddress: "10.10.0.2",
        userAgent: "Vitest",
      });
      getDb()
        .prepare("UPDATE email_verifications SET expires_at = ? WHERE user_id = ?")
        .run(new Date(Date.now() - 60_000).toISOString(), reg2.user.id);

      const expRes = await verifyEmailRoute(
        new NextRequest("https://walkfintech.vercel.app/api/auth/verify-email", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: "https://walkfintech.vercel.app",
          },
          body: JSON.stringify({ token: reg2.verificationTokenDev }),
        })
      );
      expect(expRes.status).toBe(400);
    });

    it("supports public non-enumerating verification resend with strict rate limiting", async () => {
      enableResendEnv();
      const mock = createMockResend();

      registerUser({
        fullName: "Marta Pendente",
        email: "marta.pendente@walk.test",
        password: "StrongPassword2026!",
        country: "Portugal",
        ipAddress: "10.11.0.1",
        userAgent: "Vitest",
      });

      const sendPublicResend = (email: string, ip = "10.11.0.5") =>
        resendVerifyRoute(
          new NextRequest(
            "https://walkfintech.vercel.app/api/auth/verify-email/resend",
            {
              method: "POST",
              headers: {
                "content-type": "application/json",
                origin: "https://walkfintech.vercel.app",
                "x-forwarded-for": ip,
              },
              body: JSON.stringify({ email }),
            }
          )
        );

      const existingRes = await sendPublicResend("marta.pendente@walk.test");
      const unknownRes = await sendPublicResend("desconhecido@walk.test");

      expect(existingRes.status).toBe(200);
      expect(unknownRes.status).toBe(200);

      const existingBody = (await existingRes.json()) as Record<string, unknown>;
      const unknownBody = (await unknownRes.json()) as Record<string, unknown>;

      // Exact same anti-enumeration payload and zero token leakage
      expect(existingBody).toEqual(unknownBody);
      expect(existingBody.devVerificationToken).toBeUndefined();

      // Only the real pending account triggered Resend
      expect(mock.sent).toHaveLength(1);
      expect(mock.sent[0]?.payload.to).toEqual(["marta.pendente@walk.test"]);

      // Rate limit per email blocks after 3 attempts
      expect((await sendPublicResend("marta.pendente@walk.test", "10.11.0.6")).status).toBe(200);
      expect((await sendPublicResend("marta.pendente@walk.test", "10.11.0.7")).status).toBe(200);
      expect((await sendPublicResend("marta.pendente@walk.test", "10.11.0.8")).status).toBe(429);
    });
  });

  /* ==========================================================================
   * 5. RECUPERAÇÃO, REDEFINIÇÃO E ALTERAÇÃO DE PALAVRA-PASSE
   * ======================================================================== */
  describe("5. Recuperação e redefinição de palavra-passe com Resend", () => {
    it("sends reset link for existing email, stays silent for unknown email, enforces single-use reset, and sends password-changed notification", async () => {
      enableResendEnv();
      const mock = createMockResend();

      registerUser({
        fullName: "Rui Sousa",
        email: "rui.reset@walk.test",
        password: "OldPassword2026!",
        country: "Portugal",
        ipAddress: "10.12.0.1",
        userAgent: "Vitest",
      });

      const forgotExisting = await forgotPasswordRoute(
        new NextRequest(
          "https://walkfintech.vercel.app/api/auth/forgot-password",
          {
            method: "POST",
            headers: {
              "content-type": "application/json",
              origin: "https://walkfintech.vercel.app",
              "x-forwarded-for": "10.12.0.10",
            },
            body: JSON.stringify({ email: "rui.reset@walk.test" }),
          }
        )
      );
      const forgotUnknown = await forgotPasswordRoute(
        new NextRequest(
          "https://walkfintech.vercel.app/api/auth/forgot-password",
          {
            method: "POST",
            headers: {
              "content-type": "application/json",
              origin: "https://walkfintech.vercel.app",
              "x-forwarded-for": "10.12.0.11",
            },
            body: JSON.stringify({ email: "naoexiste@walk.test" }),
          }
        )
      );

      expect(forgotExisting.status).toBe(200);
      expect(forgotUnknown.status).toBe(200);

      const exJson = (await forgotExisting.json()) as {
        message: string;
        devResetToken?: string;
      };
      const unkJson = (await forgotUnknown.json()) as {
        message: string;
        devResetToken?: string;
      };
      expect(exJson).toEqual(unkJson);
      expect(exJson.devResetToken).toBeUndefined();

      // Resend called ONLY for the existing user
      expect(mock.sent).toHaveLength(1);
      expect(mock.sent[0]?.payload.to).toEqual(["rui.reset@walk.test"]);
      const tokenMatch = mock.sent[0]?.payload.text.match(
        /https:\/\/walkfintech\.vercel\.app\/recuperar-password\?token=([A-Za-z0-9_-]+)/
      );
      const resetToken = tokenMatch?.[1];
      expect(resetToken).toBeTruthy();

      // Invalid token fails
      const badReset = await resetPasswordRoute(
        new NextRequest(
          "https://walkfintech.vercel.app/api/auth/reset-password",
          {
            method: "POST",
            headers: {
              "content-type": "application/json",
              origin: "https://walkfintech.vercel.app",
            },
            body: JSON.stringify({
              token: "invalid-token-1234567890",
              newPassword: "NewStrongPassword2027!",
            }),
          }
        )
      );
      expect(badReset.status).toBe(400);

      // Valid reset updates password & sends password-changed security notification
      const okReset = await resetPasswordRoute(
        new NextRequest(
          "https://walkfintech.vercel.app/api/auth/reset-password",
          {
            method: "POST",
            headers: {
              "content-type": "application/json",
              origin: "https://walkfintech.vercel.app",
            },
            body: JSON.stringify({
              token: resetToken,
              newPassword: "NewStrongPassword2027!",
            }),
          }
        )
      );
      expect(okReset.status).toBe(200);
      expect(mock.sent).toHaveLength(2);
      expect(mock.sent[1]?.payload.subject).toContain("alterada");
      expect(mock.sent[1]?.payload.text).not.toContain("NewStrongPassword2027!");

      // Reusing same token fails
      const reuseReset = await resetPasswordRoute(
        new NextRequest(
          "https://walkfintech.vercel.app/api/auth/reset-password",
          {
            method: "POST",
            headers: {
              "content-type": "application/json",
              origin: "https://walkfintech.vercel.app",
            },
            body: JSON.stringify({
              token: resetToken,
              newPassword: "ThirdPassword2028!",
            }),
          }
        )
      );
      expect(reuseReset.status).toBe(400);

      // Authenticated password change also sends security notification
      const login = authenticateUser({
        email: "rui.reset@walk.test",
        password: "NewStrongPassword2027!",
        rememberMe: false,
        ipAddress: "10.12.0.10",
        userAgent: "Vitest",
      });

      const changeRes = await changePasswordRoute(
        new NextRequest(
          "https://walkfintech.vercel.app/api/auth/change-password",
          {
            method: "POST",
            headers: {
              "content-type": "application/json",
              origin: "https://walkfintech.vercel.app",
              cookie: `${SESSION_COOKIE_NAME}=${login.sessionToken}`,
            },
            body: JSON.stringify({
              currentPassword: "NewStrongPassword2027!",
              newPassword: "FourthStrongPassword2029!",
            }),
          }
        )
      );
      expect(changeRes.status).toBe(200);
      expect(mock.sent).toHaveLength(3);
      expect(mock.sent[2]?.payload.subject).toContain("alterada");
      expect(mock.sent[2]?.payload.text).not.toContain("FourthStrongPassword2029!");
    });

    it("enforces rate limiting on repeated forgot-password requests", async () => {
      const sendForgot = (ip: string) =>
        forgotPasswordRoute(
          new NextRequest(
            "https://walkfintech.vercel.app/api/auth/forgot-password",
            {
              method: "POST",
              headers: {
                "content-type": "application/json",
                origin: "https://walkfintech.vercel.app",
                "x-forwarded-for": ip,
              },
              body: JSON.stringify({ email: "flood@walk.test" }),
            }
          )
        );

      expect((await sendForgot("10.13.0.1")).status).toBe(200);
      expect((await sendForgot("10.13.0.2")).status).toBe(200);
      expect((await sendForgot("10.13.0.3")).status).toBe(200);
      expect((await sendForgot("10.13.0.4")).status).toBe(200);
      expect((await sendForgot("10.13.0.5")).status).toBe(429);
    });
  });

  /* ==========================================================================
   * 6. AUSÊNCIA DE TOKENS EM PRODUÇÃO/PREVIEW E COMPATIBILIDADE FRONTEND
   * ======================================================================== */
  describe("6. Bloqueio de tokens em Preview/Produção e compatibilidade de componentes", () => {
    it("never exposes dev auth tokens on Vercel Preview, Vercel Production, WALK_MODE=production, or when Resend is active", async () => {
      // Isolated local test mode without Resend -> allowed
      expect(shouldExposeDevAuthTokens()).toBe(true);

      // Vercel Preview (public environment!) -> strictly blocked
      process.env.VERCEL = "1";
      process.env.VERCEL_ENV = "preview";
      expect(shouldExposeDevAuthTokens()).toBe(false);

      const previewForgot = await forgotPasswordRoute(
        new NextRequest("https://preview.vercel.app/api/auth/forgot-password", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: "https://preview.vercel.app",
          },
          body: JSON.stringify({ email: "daniel@walk.demo" }),
        })
      );
      const previewJson = (await previewForgot.json()) as {
        devResetToken?: string;
      };
      expect(previewJson.devResetToken).toBeUndefined();

      // Vercel Production -> strictly blocked
      process.env.VERCEL_ENV = "production";
      expect(shouldExposeDevAuthTokens()).toBe(false);

      // Local with Resend configured -> strictly blocked
      delete process.env.VERCEL;
      delete process.env.VERCEL_ENV;
      enableResendEnv();
      expect(shouldExposeDevAuthTokens()).toBe(false);
    });

    it("renders auth components cleanly with failed/accepted Resend delivery statuses", () => {
      const regHtml = renderToStaticMarkup(
        <AuthLayout>
          <RegisterScreen />
        </AuthLayout>
      );
      expect(regHtml).toContain("Começa com a WALK.");

      const failedVerifyHtml = renderToStaticMarkup(
        <AuthLayout>
          <VerifyEmailScreen
            mode="otp"
            initialEmail="teste@walk.test"
            transactionalEmailConfigured={true}
            initialEmailDispatchStatus="failed"
          />
        </AuthLayout>
      );
      expect(failedVerifyHtml).toContain(
        "A tua conta foi criada, mas não foi possível submeter o e-mail de confirmação agora."
      );
      expect(failedVerifyHtml).toContain("Tentar reenviar e-mail de confirmação");

      const acceptedVerifyHtml = renderToStaticMarkup(
        <AuthLayout>
          <VerifyEmailScreen
            mode="otp"
            initialEmail="teste@walk.test"
            transactionalEmailConfigured={true}
            initialEmailDispatchStatus="accepted"
          />
        </AuthLayout>
      );
      expect(acceptedVerifyHtml).toContain(
        "Pedido de envio de e-mail aceite pelo fornecedor."
      );

      const recoverHtml = renderToStaticMarkup(
        <AuthLayout>
          <RecoverPasswordScreen />
        </AuthLayout>
      );
      expect(recoverHtml).toContain("Recuperar palavra-passe");
      expect(recoverHtml).toContain("Voltar ao início de sessão");
    });
  });
});
