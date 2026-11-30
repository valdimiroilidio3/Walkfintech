"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Phone,
  User,
} from "lucide-react";
import { WalkLogo } from "@/components/brand/WalkLogo";
import {
  installIframeAuthFetchPatch,
  isEmbeddedInIframe,
  setIframeFallbackToken,
} from "@/lib/client-auth";
import {
  AUTH_COUNTRIES,
  evaluatePasswordStrength,
  validateEmailClient,
  validatePhoneOptionalClient,
} from "./auth-helpers";
import {
  AuthBackButton,
  AuthButton,
  AuthCardTransition,
  AuthFeedback,
  AuthField,
  AuthSelect,
  PasswordStrengthMeter,
} from "./AuthPrimitives";
import {
  DEFAULT_PROVIDERS_STATUS,
  OAuthProviderButtons,
  type ClientAuthProvidersStatus,
} from "./OAuthProviderButtons";

export function RegisterScreen({
  providers = DEFAULT_PROVIDERS_STATUS,
}: {
  providers?: ClientAuthProvidersStatus;
}) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [country, setCountry] = useState<string>("Portugal");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);

  const [loading, setLoading] = useState(false);
  const [fullNameError, setFullNameError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [termsError, setTermsError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [cookieBlockedInFrame, setCookieBlockedInFrame] = useState(false);
  const submittingRef = useRef(false);

  const strength = evaluatePasswordStrength(password);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submittingRef.current) return;

    const trimmedName = fullName.trim();
    const nameErr =
      trimmedName.length < 2 ? "Introduz o teu nome completo." : null;
    const mailErr = validateEmailClient(email);
    const phErr = validatePhoneOptionalClient(phone);
    const passErr = !strength.isValid
      ? "Cumpre todos os requisitos mínimos da palavra-passe."
      : null;
    const confErr =
      confirmPassword !== password
        ? "As palavras-passe não coincidem."
        : null;
    const termErr = !acceptTerms
      ? "Aceita os Termos e a Política de Privacidade para continuar."
      : null;

    setFullNameError(nameErr);
    setEmailError(mailErr);
    setPhoneError(phErr);
    setPasswordError(passErr);
    setConfirmError(confErr);
    setTermsError(termErr);

    if (nameErr || mailErr || phErr || passErr || confErr || termErr) {
      return;
    }

    submittingRef.current = true;
    setLoading(true);
    setFormError(null);
    setSuccessMessage(null);
    setCookieBlockedInFrame(false);
    setIframeFallbackToken(null);

    try {
      const inIframe = isEmbeddedInIframe();
      const res = await fetch("/api/auth/register", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: trimmedName,
          email: email.trim(),
          phone: phone.trim() || null,
          country,
          password,
          acceptTerms: true,
          iframeFallback: inIframe,
        }),
      });

      let data: {
        error?: string;
        user?: { id?: string };
        emailDispatched?: boolean;
        emailDelivery?: {
          status?: "accepted" | "failed" | "unconfigured";
          accepted?: boolean;
          canResend?: boolean;
          message?: string;
        };
        devVerificationToken?: string;
        devOtpCode?: string;
        fallbackSessionToken?: string;
      } | null = null;
      try {
        data = await res.json();
      } catch {
        data = null;
      }

      if (!res.ok || !data?.user) {
        setFormError(
          data?.error ||
            "Não foi possível concluir o registo. Verifica os dados."
        );
        return;
      }

      if (data.devOtpCode) {
        try {
          sessionStorage.setItem("walk_dev_otp_code", String(data.devOtpCode));
        } catch {
          // ignore storage restrictions
        }
      }

      const verifyRes = await fetch("/api/auth/me", {
        credentials: "include",
        cache: "no-store",
      });

      if (!verifyRes.ok) {
        if (inIframe && typeof data.fallbackSessionToken === "string") {
          setIframeFallbackToken(data.fallbackSessionToken);
          installIframeAuthFetchPatch();
          const fallbackVerifyRes = await fetch("/api/auth/me", {
            credentials: "include",
            cache: "no-store",
            headers: {
              Authorization: `Bearer ${data.fallbackSessionToken}`,
            },
          });
          if (!fallbackVerifyRes.ok) {
            setIframeFallbackToken(null);
            setCookieBlockedInFrame(true);
            setFormError(
              "A conta foi criada, mas o navegador bloqueou a sessão na janela embutida. Abre a WALK num novo separador para iniciar sessão."
            );
            return;
          }
        } else {
          setCookieBlockedInFrame(true);
          setFormError(
            "A conta foi criada, mas os cookies de sessão foram bloqueados. Abre a WALK num novo separador para iniciar sessão."
          );
          return;
        }
      } else {
        setIframeFallbackToken(null);
      }

      const deliveryStatus = data.emailDelivery?.status;
      setSuccessMessage(
        deliveryStatus === "failed"
          ? "Conta criada. A abrir verificação de e-mail para poderes reenviar o código..."
          : "Conta criada com sucesso. A preparar confirmação de e-mail..."
      );
      const nextUrl =
        deliveryStatus === "failed" || deliveryStatus === "accepted"
          ? `/verificar-email?from=register&email_status=${deliveryStatus}`
          : "/verificar-email?from=register";
      window.location.assign(nextUrl);
    } catch {
      setFormError(
        "Erro de comunicação ao criar conta. Verifica a ligação e tenta novamente."
      );
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[480px]">
      <AuthCardTransition className="space-y-6">
        <div className="flex items-center justify-between">
          <AuthBackButton href="/entrar" label="Voltar ao início de sessão" />
          <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#075B3C]">
            Criar conta WALK
          </span>
        </div>

        <div className="space-y-3">
          <div className="flex justify-center sm:justify-start">
            <WalkLogo variant="dark" size="sm" />
          </div>
          <div className="space-y-1 text-center sm:text-left">
            <h1 className="text-[1.7rem] font-bold tracking-[-0.025em] text-[#050807] sm:text-[1.85rem]">
              Começa com a WALK.
            </h1>
            <p className="text-sm leading-relaxed text-[#5B6660]">
              Cria o teu acesso com validação no servidor e confirma o teu
              e-mail no passo seguinte.
            </p>
          </div>
        </div>

        {successMessage && (
          <AuthFeedback tone="success" title={successMessage} />
        )}

        {formError && (
          <AuthFeedback
            tone="error"
            title="Verifica os dados"
            description={formError}
          >
            {cookieBlockedInFrame && (
              <div className="pt-2">
                <AuthButton
                  type="button"
                  variant="secondary"
                  size="md"
                  onClick={() => {
                    window.open("/entrar", "_blank", "noopener,noreferrer");
                  }}
                >
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  Abrir WALK num novo separador
                </AuthButton>
              </div>
            )}
          </AuthFeedback>
        )}

        <form
          onSubmit={handleSubmit}
          noValidate
          aria-label="Formulário de criação de conta"
          className="space-y-4"
        >
          <AuthField
            id="reg-fullname"
            label="Nome completo"
            name="fullName"
            required
            autoComplete="name"
            leftIcon={<User className="h-[18px] w-[18px]" />}
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              if (fullNameError) setFullNameError(null);
              if (formError) setFormError(null);
            }}
            error={fullNameError}
            placeholder="Ex. Ana Ferreira"
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <AuthField
              id="reg-email"
              label="E-mail"
              type="email"
              name="email"
              required
              autoComplete="email"
              inputMode="email"
              leftIcon={<Mail className="h-[18px] w-[18px]" />}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (emailError) setEmailError(null);
                if (formError) setFormError(null);
              }}
              error={emailError}
              placeholder="ana@exemplo.com"
            />

            <AuthField
              id="reg-phone"
              label="Número de telefone"
              type="tel"
              name="phone"
              autoComplete="tel"
              inputMode="tel"
              leftIcon={<Phone className="h-[18px] w-[18px]" />}
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                if (phoneError) setPhoneError(null);
                if (formError) setFormError(null);
              }}
              error={phoneError}
              placeholder="+351 912 345 678"
            />
          </div>

          <AuthSelect
            id="reg-country"
            label="País de residência"
            value={country}
            onChange={(e) => setCountry(e.target.value)}
          >
            {AUTH_COUNTRIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </AuthSelect>

          <div className="space-y-2">
            <AuthField
              id="reg-password"
              label="Palavra-passe"
              type={showPassword ? "text" : "password"}
              name="password"
              required
              autoComplete="new-password"
              leftIcon={<Lock className="h-[18px] w-[18px]" />}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (passwordError) setPasswordError(null);
                if (confirmError && confirmPassword === e.target.value) {
                  setConfirmError(null);
                }
              }}
              error={passwordError}
              placeholder="Cria uma palavra-passe segura"
              rightSlot={
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={
                    showPassword
                      ? "Ocultar palavra-passe"
                      : "Mostrar palavra-passe"
                  }
                  aria-pressed={showPassword}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[#6B7670] transition-colors hover:bg-[#F3F6F4] hover:text-[#050807] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#075B3C]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              }
            />

            <PasswordStrengthMeter strength={strength} />
          </div>

          <AuthField
            id="reg-confirm-password"
            label="Confirmar palavra-passe"
            type={showConfirmPassword ? "text" : "password"}
            name="confirmPassword"
            required
            autoComplete="new-password"
            leftIcon={<Lock className="h-[18px] w-[18px]" />}
            value={confirmPassword}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              if (confirmError) setConfirmError(null);
            }}
            error={confirmError}
            placeholder="Repete a tua palavra-passe"
            rightSlot={
              <button
                type="button"
                onClick={() => setShowConfirmPassword((v) => !v)}
                aria-label={
                  showConfirmPassword
                    ? "Ocultar confirmação de palavra-passe"
                    : "Mostrar confirmação de palavra-passe"
                }
                aria-pressed={showConfirmPassword}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[#6B7670] transition-colors hover:bg-[#F3F6F4] hover:text-[#050807] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#075B3C]"
              >
                {showConfirmPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            }
          />

          <div className="space-y-1.5 pt-1">
            <label
              htmlFor="reg-terms"
              className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[#E6ECE9] bg-[#F7F9F8] p-3.5 text-xs leading-relaxed text-[#48524D] transition-colors hover:border-[#C5D0CA]"
            >
              <span className="relative mt-0.5 inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center">
                <input
                  id="reg-terms"
                  type="checkbox"
                  checked={acceptTerms}
                  aria-invalid={termsError ? true : undefined}
                  aria-describedby={termsError ? "reg-terms-error" : undefined}
                  onChange={(e) => {
                    setAcceptTerms(e.target.checked);
                    if (termsError) setTermsError(null);
                  }}
                  className="peer sr-only"
                />
                <span className="flex h-[18px] w-[18px] items-center justify-center rounded-[5px] border border-[#C5D0CA] bg-[#FFFFFF] transition-colors peer-checked:border-[#075B3C] peer-checked:bg-[#075B3C] peer-focus-visible:ring-2 peer-focus-visible:ring-[#075B3C] peer-focus-visible:ring-offset-2">
                  {acceptTerms && (
                    <Check
                      className="h-3 w-3 stroke-[3] text-[#FFFFFF]"
                      aria-hidden="true"
                    />
                  )}
                </span>
              </span>
              <span>
                Li e aceito os{" "}
                <Link
                  href="/legal/termos"
                  className="font-semibold text-[#050807] underline underline-offset-4 hover:text-[#075B3C]"
                >
                  Termos de Utilização
                </Link>{" "}
                e a{" "}
                <Link
                  href="/legal/privacidade"
                  className="font-semibold text-[#050807] underline underline-offset-4 hover:text-[#075B3C]"
                >
                  Política de Privacidade
                </Link>
                , e compreendo que esta conta opera em ambiente de demonstração
                com dados sintéticos.
              </span>
            </label>

            {termsError && (
              <p
                id="reg-terms-error"
                role="alert"
                className="flex items-center gap-1.5 text-xs font-medium text-[#B91C1C]"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{termsError}</span>
              </p>
            )}
          </div>

          <div className="pt-1">
            <AuthButton type="submit" loading={loading}>
              {loading ? "A criar conta..." : "Criar conta"}
            </AuthButton>
          </div>
        </form>

        <OAuthProviderButtons
          providers={providers}
          disabled={loading}
          position="below"
        />

        <p className="pt-1 text-center text-[13px] text-[#5B6660]">
          Já tem uma conta?{" "}
          <Link
            href="/entrar"
            className="font-semibold text-[#075B3C] transition-colors hover:text-[#087A4B] hover:underline underline-offset-4"
          >
            Entrar
          </Link>
        </p>
      </AuthCardTransition>
    </div>
  );
}
