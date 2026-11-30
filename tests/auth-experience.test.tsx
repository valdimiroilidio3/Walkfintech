import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import AuthLayout from "@/app/(auth)/layout";
import {
  WALK_AUTH_TOKENS,
  evaluatePasswordStrength,
  getSafeNextPath,
  validateEmailClient,
} from "@/components/auth/auth-helpers";
import { LoginScreen } from "@/components/auth/LoginScreen";
import { RecoverPasswordScreen } from "@/components/auth/RecoverPasswordScreen";
import { RegisterScreen } from "@/components/auth/RegisterScreen";
import { VerifyEmailScreen } from "@/components/auth/VerifyEmailScreen";
import { WelcomeScreen } from "@/components/auth/WelcomeScreen";

describe("WALK Premium Authentication Experience", () => {
  it("uses official WALK auth design tokens", () => {
    expect(WALK_AUTH_TOKENS).toEqual({
      green: "#008542",
      forest: "#003328",
      black: "#0F0F0F",
      white: "#FFFFFF",
      luminous: "#21F58A",
      darkCanvas: "#07130F",
    });
  });

  it("renders WelcomeScreen with smartphone mockup, expressive headline, and stacked actions", () => {
    const html = renderToStaticMarkup(
      <AuthLayout>
        <WelcomeScreen />
      </AuthLayout>
    );

    expect(html).toContain("Bem-vindo à");
    expect(html).toContain("WALK.");
    expect(html).toContain("O teu dinheiro. Mais controlo. Mais possibilidades.");
    expect(html).toContain("Criar conta");
    expect(html).toContain("Já tenho conta");
    expect(html).toContain('href="/registar"');
    expect(html).toContain('href="/entrar"');
    expect(html).toContain('aria-label="Pré-visualização da aplicação WALK no smartphone"');
    expect(html).toContain("Saltar para o conteúdo principal");
    expect(html).toContain('href="/legal/privacidade"');
    expect(html).toContain('href="/legal/termos"');
  });

  it("renders LoginScreen with accessible email/password fields, show/hide toggle, expired state, and no fake OAuth providers", () => {
    const html = renderToStaticMarkup(
      <AuthLayout>
        <LoginScreen initialExpired={true} />
      </AuthLayout>
    );

    expect(html).toContain("Entrar na WALK");
    expect(html).toContain("Sessão expirada");
    expect(html).toContain('for="login-email"');
    expect(html).toContain('for="login-password"');
    expect(html).toContain('aria-label="Mostrar palavra-passe"');
    expect(html).toContain('href="/recuperar-password"');
    expect(html).toContain('href="/registar"');
    expect(html).toContain('href="/boas-vindas"');

    // No simulated social OAuth buttons without backend providers
    expect(html).not.toContain("Continuar com Apple");
    expect(html).not.toContain("Continuar com Google");
  });

  it("renders RegisterScreen with required fields, password strength meter, and legal links", () => {
    const html = renderToStaticMarkup(
      <AuthLayout>
        <RegisterScreen />
      </AuthLayout>
    );

    expect(html).toContain("Criar conta WALK");
    expect(html).toContain('for="reg-fullname"');
    expect(html).toContain('for="reg-country"');
    expect(html).toContain('for="reg-email"');
    expect(html).toContain('for="reg-password"');
    expect(html).toContain('for="reg-confirm-password"');
    expect(html).toContain("Força da palavra-passe");
    expect(html).toContain("Mínimo 10 caracteres");
    expect(html).toContain("Uma letra maiúscula");
    expect(html).toContain("Uma letra minúscula");
    expect(html).toContain("Pelo menos um número");
    expect(html).toContain('href="/legal/termos"');
    expect(html).toContain('href="/legal/privacidade"');
  });

  it("renders RecoverPasswordScreen in request and token-reset modes", () => {
    const requestHtml = renderToStaticMarkup(
      <AuthLayout>
        <RecoverPasswordScreen />
      </AuthLayout>
    );
    expect(requestHtml).toContain("Recuperar palavra-passe");
    expect(requestHtml).toContain("Solicitar recuperação");
    expect(requestHtml).toContain('for="recover-email"');

    const resetHtml = renderToStaticMarkup(
      <AuthLayout>
        <RecoverPasswordScreen initialToken="abc12345678901234567890" />
      </AuthLayout>
    );
    expect(resetHtml).toContain("Redefinir palavra-passe");
    expect(resetHtml).toContain('for="recover-token"');
    expect(resetHtml).toContain('for="recover-new-password"');
    expect(resetHtml).toContain("Força da palavra-passe");
  });

  it("renders VerifyEmailScreen loading and missing-token error states", () => {
    const loadingHtml = renderToStaticMarkup(
      <AuthLayout>
        <VerifyEmailScreen initialToken="valid-token-value-123456" />
      </AuthLayout>
    );
    expect(loadingHtml).toContain("A validar verificação de e-mail...");

    const errorHtml = renderToStaticMarkup(
      <AuthLayout>
        <VerifyEmailScreen initialToken={null} />
      </AuthLayout>
    );
    expect(errorHtml).toContain("Verificação inválida");
    expect(errorHtml).toContain("Token de verificação em falta");
  });

  it("validates email, evaluates password strength accurately, and blocks open redirects", () => {
    expect(validateEmailClient("")).toBeTruthy();
    expect(validateEmailClient("invalido")).toBeTruthy();
    expect(validateEmailClient("ana@walk.pt")).toBeNull();

    expect(evaluatePasswordStrength("").score).toBe(0);
    expect(evaluatePasswordStrength("abc").isValid).toBe(false);
    expect(evaluatePasswordStrength("lowercase1234").isValid).toBe(false);
    expect(evaluatePasswordStrength("WalkPass12").isValid).toBe(true);
    expect(evaluatePasswordStrength("WalkPass12").score).toBe(3);
    expect(evaluatePasswordStrength("WalkUltraStrong2026!").score).toBe(4);

    // Safe internal paths allowed
    expect(getSafeNextPath("/app")).toBe("/app");
    expect(getSafeNextPath("/app/cartoes")).toBe("/app/cartoes");
    expect(getSafeNextPath("/onboarding")).toBe("/onboarding");

    // Open redirect vectors strictly blocked
    expect(getSafeNextPath("https://evil.example/phish")).toBeNull();
    expect(getSafeNextPath("//evil.example/phish")).toBeNull();
    expect(getSafeNextPath("/app\\evil")).toBeNull();
    expect(getSafeNextPath("/entrar")).toBeNull();
    expect(getSafeNextPath("javascript:alert(1)")).toBeNull();
  });

  it("renders official Google and Apple buttons ONLY when configured on the server, plus safe account-linking and cancellation feedback", () => {
    const configuredHtml = renderToStaticMarkup(
      <AuthLayout>
        <LoginScreen
          providers={{
            google: { configured: true },
            apple: { configured: true },
            email: { configured: true, transactionalEmailConfigured: true },
          }}
        />
      </AuthLayout>
    );
    expect(configuredHtml).toContain("Continuar com Google");
    expect(configuredHtml).toContain("Iniciar sessão com Apple");
    expect(configuredHtml).toContain("Continuar com email");

    const linkHtml = renderToStaticMarkup(
      <AuthLayout>
        <LoginScreen
          initialLinkPending={{
            provider: "google",
            maskedEmail: "di***@walk.test",
          }}
        />
      </AuthLayout>
    );
    expect(linkHtml).toContain("Confirmar associação");
    expect(linkHtml).toContain("Proteção contra associação automática");
    expect(linkHtml).toContain("di***@walk.test");
    expect(linkHtml).toContain("Confirmar e associar Google");

    const cancelledHtml = renderToStaticMarkup(
      <AuthLayout>
        <LoginScreen
          initialOAuthError="cancelled"
          initialOAuthProvider="apple"
        />
      </AuthLayout>
    );
    expect(cancelledHtml).toContain("Autenticação cancelada");
    expect(cancelledHtml).toContain("Apple");
  });
});
