import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AuthLayout from "@/app/(auth)/layout";
import {
  WALK_AUTH_PALETTE,
  getSafeNextPath,
  validateIdentifierClient,
  validatePhoneOptionalClient,
  validatePinDigits,
} from "@/components/auth/auth-helpers";
import { AuthButton, AuthField } from "@/components/auth/AuthPrimitives";
import { LoginScreen } from "@/components/auth/LoginScreen";
import { PinAccessScreen } from "@/components/auth/PinAccessScreen";
import { PinDotsIndicator, PinKeypad } from "@/components/auth/PinKeypad";
import { PinSetupScreen } from "@/components/auth/PinSetupScreen";
import { RecoverPasswordScreen } from "@/components/auth/RecoverPasswordScreen";
import { RegisterScreen } from "@/components/auth/RegisterScreen";

const redirectMock = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`);
});

const getAuthenticatedContextMock = vi.fn();
const listWebAuthnCredentialsMock = vi.fn();

vi.mock("next/navigation", () => ({
  redirect: (url: string) => redirectMock(url),
}));

vi.mock("@/lib/services/auth.service", () => ({
  getAuthenticatedContext: () => getAuthenticatedContextMock(),
  listWebAuthnCredentials: (userId: string) =>
    listWebAuthnCredentialsMock(userId),
}));

import ConfigurarPinPage from "@/app/(auth)/configurar-pin/page";

describe("WALK Auth & PIN UI, Validation, Accessibility & Private Route Gating", () => {
  beforeEach(() => {
    redirectMock.mockClear();
    getAuthenticatedContextMock.mockReset();
    listWebAuthnCredentialsMock.mockReset();
  });

  it("exposes official WALK white minimalist palette and validates email/phone/PIN fields accurately", () => {
    expect(WALK_AUTH_PALETTE).toMatchObject({
      darkGreen: "#075B3C",
      primaryGreen: "#087A4B",
      limeAccent: "#B9FF00",
      deepBlack: "#050807",
      white: "#FFFFFF",
    });

    // Required identifier validation (email or phone)
    expect(validateIdentifierClient("")).toBeTruthy();
    expect(validateIdentifierClient("abc")).toBeTruthy();
    expect(validateIdentifierClient("ana@walk.pt")).toBeNull();
    expect(validateIdentifierClient("+351 912 345 678")).toBeNull();

    // Optional phone validation
    expect(validatePhoneOptionalClient("")).toBeNull();
    expect(validatePhoneOptionalClient("123")).toBeTruthy();
    expect(validatePhoneOptionalClient("+351 912 345 678")).toBeNull();

    // Strict 4-digit PIN validation
    expect(validatePinDigits("")).toBeTruthy();
    expect(validatePinDigits("123")).toBeTruthy();
    expect(validatePinDigits("12ab")).toBeTruthy();
    expect(validatePinDigits("4917")).toBeNull();

    // /configurar-pin allowed as safe internal next path
    expect(getSafeNextPath("/configurar-pin")).toBe("/configurar-pin");
  });

  it("renders minimalist white Login screen matching reference with remember-me, forgot-password, show/hide toggle, and quick-PIN link when bound", () => {
    const html = renderToStaticMarkup(
      <AuthLayout>
        <LoginScreen initialHasQuickPin={true} />
      </AuthLayout>
    );

    expect(html).toContain("bg-[#FFFFFF]");
    expect(html).toContain("env(safe-area-inset-top");
    expect(html).toContain("Bem-vindo de volta");
    expect(html).toContain("Entre para continuar");
    expect(html).toContain("E-mail ou número de telefone");
    expect(html).toContain("Manter sessão");
    expect(html).toContain("Esqueceu a senha?");
    expect(html).toContain("Não tem uma conta?");
    expect(html).toContain("Criar conta");
    expect(html).toContain('href="/pin"');
    expect(html).toContain("Entrar com PIN");
    expect(html).toContain('aria-label="Mostrar palavra-passe"');
    expect(html).not.toContain("Continuar com Google");
    expect(html).not.toContain("Continuar com Apple");

    const resetPinHtml = renderToStaticMarkup(
      <AuthLayout>
        <LoginScreen initialResetPin={true} />
      </AuthLayout>
    );
    expect(resetPinHtml).toContain(
      "Inicia sessão com a tua palavra-passe para definir um novo PIN de 4 dígitos."
    );
  });

  it("renders PinAccessScreen securely: refuses keypad without valid credential, never displays raw PIN digits, and hides biometric button when unsupported", () => {
    // No valid quick-access credential -> refuses PIN pad honestly
    const unauthPinHtml = renderToStaticMarkup(
      <AuthLayout>
        <PinAccessScreen initialQuickAccess={null} />
      </AuthLayout>
    );
    expect(unauthPinHtml).toContain("Entrar com PIN");
    expect(unauthPinHtml).toContain("Entrar com palavra-passe");
    expect(unauthPinHtml).not.toContain("Teclado numérico do PIN");

    // Valid bound credential -> renders 4 dots, custom 0-9 keypad, NO fake biometrics on SSR
    const validPinHtml = renderToStaticMarkup(
      <AuthLayout>
        <PinAccessScreen
          initialQuickAccess={{
            credentialId: "pin-cred-1",
            userId: "u-1",
            firstName: "Daniel",
            maskedEmail: "da***@walk.demo",
            avatarUrl: null,
            failedAttempts: 0,
            remainingAttempts: 5,
            lockedUntil: null,
            retryAfterSeconds: 0,
            hasBiometricCredential: false,
          }}
        />
      </AuthLayout>
    );
    expect(validPinHtml).toContain("Entrar com PIN");
    expect(validPinHtml).toContain(
      "Digite o seu PIN de 4 dígitos para aceder à sua conta."
    );
    expect(validPinHtml).toContain("da***@walk.demo");
    expect(validPinHtml).toContain("Teclado numérico do PIN");
    expect(validPinHtml).toContain("Dígito 1");
    expect(validPinHtml).toContain("Dígito 0");
    expect(validPinHtml).toContain("Apagar último dígito");
    expect(validPinHtml).toContain("Esqueceu o PIN?");
    expect(validPinHtml).toContain("Não é você?");
    // Biometric key MUST NOT be clickable when unsupported / unregistered
    expect(validPinHtml).not.toContain("Autenticar com biometria");

    // PinDotsIndicator NEVER exposes PIN digits in HTML markup
    const dotsHtml = renderToStaticMarkup(
      <PinDotsIndicator filledCount={3} label="PIN de teste" />
    );
    expect(dotsHtml).toContain("3 de 4 dígitos introduzidos");
    expect(dotsHtml).not.toContain("4917");

    // PinKeypad renders biometric key ONLY when biometricAvailable=true + handler provided
    const keypadWithBioHtml = renderToStaticMarkup(
      <PinKeypad
        onDigit={() => {}}
        onDelete={() => {}}
        onBiometric={() => {}}
        biometricAvailable={true}
      />
    );
    expect(keypadWithBioHtml).toContain("Autenticar com biometria");
  });

  it("renders PinSetupScreen Step A (create) and Step B (confirm) and protects /configurar-pin from unauthenticated access", async () => {
    const createHtml = renderToStaticMarkup(
      <AuthLayout>
        <PinSetupScreen initialStep="create" userFirstName="Sofia" />
      </AuthLayout>
    );
    expect(createHtml).toContain("Crie o seu PIN de 4 dígitos");
    expect(createHtml).toContain("Continuar");
    expect(createHtml).toContain("Teclado numérico do PIN");

    const confirmHtml = renderToStaticMarkup(
      <AuthLayout>
        <PinSetupScreen initialStep="confirm" userFirstName="Sofia" />
      </AuthLayout>
    );
    expect(confirmHtml).toContain("Confirme o seu PIN");
    expect(confirmHtml).toContain("Confirmar PIN");

    // Private route gating on /configurar-pin server page
    getAuthenticatedContextMock.mockResolvedValue(null);
    await expect(
      ConfigurarPinPage({ searchParams: Promise.resolve({}) })
    ).rejects.toThrow("NEXT_REDIRECT:/entrar?next=/configurar-pin");

    // Authenticated user renders PinSetupScreen cleanly
    redirectMock.mockClear();
    getAuthenticatedContextMock.mockResolvedValue({
      user: {
        id: "u-pin-1",
        fullName: "Sofia Mendes",
        onboardingCompleted: true,
      },
    });
    listWebAuthnCredentialsMock.mockReturnValue([]);
    const pageEl = await ConfigurarPinPage({
      searchParams: Promise.resolve({ from: "seguranca" }),
    });
    const pageHtml = renderToStaticMarkup(pageEl);
    expect(pageHtml).toContain("Crie o seu PIN de 4 dígitos");
    expect(pageHtml).toContain("Sofia");
  });

  it("enforces loading/disabled submission state, field ARIA error linkage, phone input on Register, and email/phone on RecoverPassword", () => {
    const loadingBtnHtml = renderToStaticMarkup(
      <AuthButton loading={true}>Entrar</AuthButton>
    );
    expect(loadingBtnHtml).toContain("disabled");
    expect(loadingBtnHtml).toContain('aria-busy="true"');

    const errorFieldHtml = renderToStaticMarkup(
      <AuthField
        id="test-field"
        label="E-mail"
        value=""
        onChange={() => {}}
        error="Campo obrigatório."
        required
      />
    );
    expect(errorFieldHtml).toContain('for="test-field"');
    expect(errorFieldHtml).toContain('aria-invalid="true"');
    expect(errorFieldHtml).toContain('aria-describedby="test-field-error"');
    expect(errorFieldHtml).toContain('role="alert"');
    expect(errorFieldHtml).toContain("Campo obrigatório.");

    const loginPwHtml = renderToStaticMarkup(
      <AuthLayout>
        <LoginScreen />
      </AuthLayout>
    );
    expect(loginPwHtml).toContain('type="password"');
    expect(loginPwHtml).toContain('aria-label="Mostrar palavra-passe"');
    expect(loginPwHtml).toContain('aria-pressed="false"');

    const registerHtml = renderToStaticMarkup(
      <AuthLayout>
        <RegisterScreen />
      </AuthLayout>
    );
    expect(registerHtml).toContain('id="reg-phone"');
    expect(registerHtml).toContain("Número de telefone");

    const recoverHtml = renderToStaticMarkup(
      <AuthLayout>
        <RecoverPasswordScreen />
      </AuthLayout>
    );
    expect(recoverHtml).toContain("E-mail ou número de telefone");
    expect(recoverHtml).toContain('id="recover-email"');
  });
});
