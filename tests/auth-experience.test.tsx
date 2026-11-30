import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import AuthLayout from "@/app/(auth)/layout";
import WelcomeLayout from "@/app/(welcome)/layout";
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
import {
  WALK_WELCOME_PALETTE,
  WELCOME_STAGES,
  clampWelcomeStep,
  computeNextWelcomeStep,
  getWelcomeStageAnnouncement,
  resolveWelcomeKeyboardStep,
} from "@/components/auth/welcome-stages";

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

  it("uses official light editorial palette tokens for pre-login onboarding", () => {
    expect(WALK_WELCOME_PALETTE.background).toBe("#F7F8F7");
    expect(WALK_WELCOME_PALETTE.ink).toBe("#141716");
    expect(WALK_WELCOME_PALETTE.green).toBe("#008542");
    expect(WALK_WELCOME_PALETTE.luminousGreen).toBe("#21F58A");
    expect(WALK_WELCOME_PALETTE.deepForest).toBe("#003328");
    expect(WALK_WELCOME_PALETTE.border).toBe("#DCE2DF");
    expect(WELCOME_STAGES).toHaveLength(3);
  });

  it("renders WelcomeScreen in isolated light WelcomeLayout across all 3 editorial stages with accessible semantics", () => {
    const stage1Html = renderToStaticMarkup(
      <WelcomeLayout>
        <WelcomeScreen initialStep={0} />
      </WelcomeLayout>
    );

    expect(stage1Html).toContain("bg-[#F7F8F7]");
    expect(stage1Html).toContain("text-[#141716]");
    expect(stage1Html).toContain('role="region"');
    expect(stage1Html).toContain('aria-roledescription="carrossel"');
    expect(stage1Html).toContain('aria-live="polite"');
    expect(stage1Html).toContain("Dinheiro sem fronteiras");
    expect(stage1Html).toContain("O teu dinheiro. O teu mundo.");
    expect(stage1Html).toContain(
      "Descobre uma forma mais simples de gerir o teu dinheiro e acompanhar as tuas moedas num só lugar."
    );
    expect(stage1Html).toContain("/images/onboarding/stage-1-globe.webp");
    expect(stage1Html).toContain("Continuar");
    expect(stage1Html).toContain("Saltar");
    expect(stage1Html).toContain('href="/entrar?demo=1"');
    expect(stage1Html).toContain('href="/entrar"');
    expect(stage1Html).toContain("Saltar para o conteúdo principal");
    expect(stage1Html).toContain('href="/legal/privacidade"');
    expect(stage1Html).toContain('href="/legal/termos"');
    // Stage 1 should not expose final-stage CTA yet or third-party text
    expect(stage1Html).not.toContain("Criar conta");
    expect(stage1Html).not.toContain("NovaPay");
    expect(stage1Html).not.toContain("#07130F");

    const stage2Html = renderToStaticMarkup(
      <WelcomeLayout>
        <WelcomeScreen initialStep={1} />
      </WelcomeLayout>
    );

    expect(stage2Html).toContain("Envia. Converte. Vive.");
    expect(stage2Html).toContain("O mundo financeiro, nas tuas mãos.");
    expect(stage2Html).toContain(
      "Explora a experiência WALK para gerir cartões e acompanhar as tuas operações."
    );
    expect(stage2Html).toContain("/images/onboarding/stage-2-card.webp");
    expect(stage2Html).toContain("Continuar");
    expect(stage2Html).toContain("Anterior");

    const stage3Html = renderToStaticMarkup(
      <WelcomeLayout>
        <WelcomeScreen initialStep={2} />
      </WelcomeLayout>
    );

    expect(stage3Html).toContain("Segurança em cada passo");
    expect(stage3Html).toContain("Controlo que te acompanha.");
    expect(stage3Html).toContain(
      "Consulta a tua atividade e gere as definições de segurança disponíveis na tua conta."
    );
    expect(stage3Html).toContain("/images/onboarding/stage-3-shield.webp");
    expect(stage3Html).toContain("Anterior");
    expect(stage3Html).toContain("Criar conta");
    expect(stage3Html).toContain("Já tenho conta");
    expect(stage3Html).toContain("Explorar conta demo");
    expect(stage3Html).toContain('href="/registar"');
    expect(stage3Html).toContain('href="/entrar"');
    expect(stage3Html).toContain('href="/entrar?demo=1"');
  });

  it("handles bidirectional carousel transitions, bounds clamping, keyboard navigation, and live announcements", () => {
    expect(clampWelcomeStep(-5)).toBe(0);
    expect(clampWelcomeStep(99)).toBe(2);
    expect(clampWelcomeStep(Number.NaN)).toBe(0);
    expect(clampWelcomeStep(1.8)).toBe(1);

    expect(computeNextWelcomeStep(0, 1)).toEqual({ nextIndex: 1, direction: 1 });
    expect(computeNextWelcomeStep(1, 2)).toEqual({ nextIndex: 2, direction: 1 });
    expect(computeNextWelcomeStep(2, 1)).toEqual({ nextIndex: 1, direction: -1 });
    expect(computeNextWelcomeStep(0, 2)).toEqual({ nextIndex: 2, direction: 1 });
    expect(computeNextWelcomeStep(0, 0)).toBeNull();
    expect(computeNextWelcomeStep(2, 5)).toBeNull();

    expect(resolveWelcomeKeyboardStep("ArrowRight", 0)).toBe(1);
    expect(resolveWelcomeKeyboardStep("ArrowRight", 2)).toBeNull();
    expect(resolveWelcomeKeyboardStep("ArrowLeft", 0)).toBeNull();
    expect(resolveWelcomeKeyboardStep("ArrowLeft", 2)).toBe(1);
    expect(resolveWelcomeKeyboardStep("Home", 2)).toBe(0);
    expect(resolveWelcomeKeyboardStep("Home", 0)).toBeNull();
    expect(resolveWelcomeKeyboardStep("End", 0)).toBe(2);
    expect(resolveWelcomeKeyboardStep("End", 2)).toBeNull();
    expect(resolveWelcomeKeyboardStep("Enter", 0)).toBeNull();

    expect(getWelcomeStageAnnouncement(0)).toContain("Etapa 1 de 3");
    expect(getWelcomeStageAnnouncement(1)).toContain("Etapa 2 de 3");
    expect(getWelcomeStageAnnouncement(2)).toContain("Etapa 3 de 3");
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
