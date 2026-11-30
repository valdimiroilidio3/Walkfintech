"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { AlertCircle, ExternalLink, Eye, EyeOff } from "lucide-react";
import {
  installIframeAuthFetchPatch,
  isEmbeddedInIframe,
  setIframeFallbackToken,
} from "@/lib/client-auth";
import {
  AUTH_COUNTRIES,
  evaluatePasswordStrength,
  validateEmailClient,
} from "./auth-helpers";
import {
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
import { WalkAuthPhoneMockup } from "./WalkAuthPhoneMockup";

export function RegisterScreen({
  providers = DEFAULT_PROVIDERS_STATUS,
}: {
  providers?: ClientAuthProvidersStatus;
}) {
  const prefersReducedMotion = useReducedMotion();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [country, setCountry] = useState<string>("Portugal");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);

  const [loading, setLoading] = useState(false);
  const [fullNameError, setFullNameError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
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
    setPasswordError(passErr);
    setConfirmError(confErr);
    setTermsError(termErr);

    if (nameErr || mailErr || passErr || confErr || termErr) {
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
          data?.error || "Não foi possível concluir o registo. Verifica os dados."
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
    <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-10 lg:gap-12 w-full">
      {/* Desktop Showcase Column */}
      <div className="hidden lg:flex lg:col-span-5 flex-col items-start space-y-6 pr-2">
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-3"
        >
          <p className="inline-flex items-center gap-2 text-xs font-semibold text-[#21F58A]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#21F58A]" aria-hidden="true" />
            Registo em menos de 2 minutos
          </p>
          <h2 className="text-4xl font-extrabold tracking-tight text-white leading-[1.08]">
            Começa com{" "}
            <span className="block text-[#21F58A] mt-1">quatro moedas.</span>
          </h2>
          <p className="text-sm text-white/70 leading-relaxed max-w-md">
            Contas em EUR, USD, GBP e MZN iniciadas a saldo zero num ledger real
            de dupla entrada, prontas a configurar no onboarding.
          </p>
        </motion.div>

        <WalkAuthPhoneMockup compact className="mx-0" />
      </div>

      {/* Registration Card Column */}
      <div className="lg:col-span-7 w-full max-w-[500px] mx-auto">
        <AuthCardTransition className="space-y-6">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#21F58A]">
              Criar conta WALK
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Começa com a WALK.
            </h1>
            <p className="text-sm text-[#A7B0AA] leading-relaxed">
              Cria o teu acesso com proteção de sessão no servidor e confirma o
              teu e-mail no passo seguinte.
            </p>
          </div>

          {successMessage && (
            <AuthFeedback tone="success" title={successMessage} />
          )}

          <OAuthProviderButtons providers={providers} disabled={loading} />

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

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <AuthField
                id="reg-fullname"
                label="Nome completo"
                name="fullName"
                required
                autoComplete="name"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (fullNameError) setFullNameError(null);
                  if (formError) setFormError(null);
                }}
                error={fullNameError}
                placeholder="Ex. Ana Ferreira"
              />

              <AuthSelect
                id="reg-country"
                label="País de residência"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
              >
                {AUTH_COUNTRIES.map((c) => (
                  <option key={c} value={c} className="bg-[#0F0F0F] text-white">
                    {c}
                  </option>
                ))}
              </AuthSelect>
            </div>

            <AuthField
              id="reg-email"
              label="E-mail"
              type="email"
              name="email"
              required
              autoComplete="email"
              inputMode="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (emailError) setEmailError(null);
                if (formError) setFormError(null);
              }}
              error={emailError}
              placeholder="ana@exemplo.com"
            />

            <div className="space-y-2">
              <AuthField
                id="reg-password"
                label="Palavra-passe"
                type={showPassword ? "text" : "password"}
                name="password"
                required
                autoComplete="new-password"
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
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-white/60 hover:bg-white/10 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#21F58A]"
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
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-white/60 hover:bg-white/10 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#21F58A]"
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
                className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3.5 text-xs text-white/75 leading-relaxed cursor-pointer hover:border-white/20 transition-colors"
              >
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
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-white/30 bg-transparent accent-[#008542]"
                />
                <span>
                  Li e aceito os{" "}
                  <Link
                    href="/legal/termos"
                    className="font-semibold text-white underline underline-offset-4 hover:text-[#21F58A]"
                  >
                    Termos de Utilização
                  </Link>{" "}
                  e a{" "}
                  <Link
                    href="/legal/privacidade"
                    className="font-semibold text-white underline underline-offset-4 hover:text-[#21F58A]"
                  >
                    Política de Privacidade
                  </Link>
                  , e compreendo que esta conta opera em ambiente de
                  demonstração com dados sintéticos.
                </span>
              </label>

              {termsError && (
                <p
                  id="reg-terms-error"
                  role="alert"
                  className="flex items-center gap-1.5 text-xs font-medium text-[#FCA5A5]"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{termsError}</span>
                </p>
              )}
            </div>

            <div className="pt-1">
              <AuthButton type="submit" loading={loading}>
                Criar conta e continuar
              </AuthButton>
            </div>
          </form>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-2 pt-1 text-xs sm:text-sm text-white/65">
            <span>
              Já tens conta?{" "}
              <Link
                href="/entrar"
                className="font-semibold text-[#21F58A] hover:underline underline-offset-4"
              >
                Já tenho conta
              </Link>
            </span>
            <Link
              href="/boas-vindas"
              className="text-xs font-medium text-white/55 hover:text-white underline underline-offset-4"
            >
              Boas-vindas
            </Link>
          </div>
        </AuthCardTransition>
      </div>
    </div>
  );
}
