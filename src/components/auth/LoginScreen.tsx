"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { ExternalLink, Eye, EyeOff, Link2, Lock } from "lucide-react";
import {
  installIframeAuthFetchPatch,
  isEmbeddedInIframe,
  setIframeFallbackToken,
} from "@/lib/client-auth";
import {
  getSafeNextPath,
  validateEmailClient,
} from "./auth-helpers";
import {
  AuthButton,
  AuthCardTransition,
  AuthFeedback,
  AuthField,
} from "./AuthPrimitives";
import {
  DEFAULT_PROVIDERS_STATUS,
  describeOAuthError,
  OAuthProviderButtons,
  type ClientAuthProvidersStatus,
} from "./OAuthProviderButtons";
import { WalkAuthPhoneMockup } from "./WalkAuthPhoneMockup";

export interface PendingOAuthLinkInfo {
  provider: "google" | "apple";
  maskedEmail: string;
}

export function LoginScreen({
  initialExpired = false,
  initialWantDemo = false,
  initialNext = null,
  initialOAuthError = null,
  initialOAuthProvider = null,
  initialLinkPending = null,
  providers = DEFAULT_PROVIDERS_STATUS,
}: {
  initialExpired?: boolean;
  initialWantDemo?: boolean;
  initialNext?: string | null;
  initialOAuthError?: string | null;
  initialOAuthProvider?: string | null;
  initialLinkPending?: PendingOAuthLinkInfo | null;
  providers?: ClientAuthProvidersStatus;
}) {
  const prefersReducedMotion = useReducedMotion();
  const [email, setEmail] = useState(initialWantDemo ? "daniel@walk.demo" : "");
  const [password, setPassword] = useState(
    initialWantDemo ? "WalkDemo2026!" : ""
  );
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [cookieBlockedInFrame, setCookieBlockedInFrame] = useState(false);
  const submittingRef = useRef(false);

  // Account-linking confirmation state (when OAuth email matches an existing WALK account)
  const [linkPending, setLinkPending] = useState<PendingOAuthLinkInfo | null>(
    initialLinkPending
  );
  const [linkPassword, setLinkPassword] = useState("");
  const [showLinkPassword, setShowLinkPassword] = useState(false);
  const [linkLoading, setLinkLoading] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);
  const linkSubmittingRef = useRef(false);

  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const oauthErrorNotice = describeOAuthError(
    initialOAuthError,
    initialOAuthProvider
  );

  async function submitCredentials(targetEmail: string, targetPassword: string) {
    if (submittingRef.current) return;

    const emailErr = validateEmailClient(targetEmail);
    const passErr =
      targetPassword.length === 0 ? "Introduz a tua palavra-passe." : null;
    setEmailError(emailErr);
    setPasswordError(passErr);

    if (emailErr || passErr) {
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
      const res = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: targetEmail.trim(),
          password: targetPassword,
          rememberMe: true,
          iframeFallback: inIframe,
        }),
      });

      let data: {
        error?: string;
        user?: { onboardingCompleted?: boolean };
        fallbackSessionToken?: string;
      } | null = null;
      try {
        data = await res.json();
      } catch {
        data = null;
      }

      if (!res.ok) {
        setFormError(
          data?.error ||
            "Credenciais inválidas. Verifica o teu e-mail e palavra-passe."
        );
        return;
      }
      if (!data || !data.user) {
        setFormError(
          "Resposta inesperada do servidor durante o início de sessão."
        );
        return;
      }

      const cookieVerifyRes = await fetch("/api/auth/me", {
        credentials: "include",
        cache: "no-store",
      });

      if (!cookieVerifyRes.ok) {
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
              "Não foi possível manter a sessão nesta janela embutida. Abre a WALK num novo separador."
            );
            return;
          }
        } else {
          setCookieBlockedInFrame(true);
          setFormError(
            "O teu navegador bloqueou os cookies de sessão. Abre a WALK num novo separador para continuar."
          );
          return;
        }
      } else {
        setIframeFallbackToken(null);
      }

      setSuccessMessage("Sessão confirmada. A abrir a tua conta WALK...");
      const safeTarget = getSafeNextPath(initialNext);
      const nextPath = data.user.onboardingCompleted
        ? safeTarget || "/app"
        : "/onboarding";
      window.location.assign(nextPath);
    } catch {
      setFormError(
        "Erro de rede ao contactar o servidor WALK. Verifica a ligação e tenta novamente."
      );
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  }

  async function handleConfirmOAuthLink(e: FormEvent) {
    e.preventDefault();
    if (!linkPending || linkSubmittingRef.current) return;

    if (!linkPassword) {
      setLinkError("Introduz a palavra-passe da tua conta WALK existente.");
      return;
    }

    linkSubmittingRef.current = true;
    setLinkLoading(true);
    setLinkError(null);

    try {
      const res = await fetch("/api/auth/oauth/link/confirm", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: linkPassword }),
      });

      let data: {
        error?: string;
        user?: { onboardingCompleted?: boolean };
        message?: string;
      } | null = null;
      try {
        data = await res.json();
      } catch {
        data = null;
      }

      if (!res.ok || !data?.user) {
        setLinkError(
          data?.error ||
            "Não foi possível confirmar a palavra-passe. Tenta novamente."
        );
        return;
      }

      setSuccessMessage(
        data.message || "Conta associada com sucesso. A abrir a WALK..."
      );
      setLinkPending(null);
      const safeTarget = getSafeNextPath(initialNext);
      const nextPath = data.user.onboardingCompleted
        ? safeTarget || "/app"
        : "/onboarding";
      window.location.assign(nextPath);
    } catch {
      setLinkError("Erro de rede ao confirmar a associação de conta.");
    } finally {
      linkSubmittingRef.current = false;
      setLinkLoading(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void submitCredentials(email, password);
  }

  function handleDemoLogin() {
    if (loading || submittingRef.current) return;
    setEmail("daniel@walk.demo");
    setPassword("WalkDemo2026!");
    setEmailError(null);
    setPasswordError(null);
    void submitCredentials("daniel@walk.demo", "WalkDemo2026!");
  }

  const providerDisplayName =
    linkPending?.provider === "google" ? "Google" : "Apple";

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-10 lg:gap-12 w-full">
      {/* Desktop Showcase Column */}
      <div className="hidden lg:flex lg:col-span-6 flex-col items-start space-y-6 pr-4">
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-3"
        >
          <p className="inline-flex items-center gap-2 text-xs font-semibold text-[#21F58A]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#21F58A]" aria-hidden="true" />
            Acesso seguro WALK
          </p>
          <h2 className="text-4xl font-extrabold tracking-tight text-white leading-[1.08]">
            O teu dinheiro.{" "}
            <span className="block text-white/75 mt-1">
              Mais controlo. Mais possibilidades.
            </span>
          </h2>
        </motion.div>

        <WalkAuthPhoneMockup className="mx-0" />
      </div>

      {/* Login Card Column */}
      <div className="lg:col-span-6 w-full max-w-[440px] mx-auto">
        <AuthCardTransition className="space-y-6">
          <div className="space-y-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              {linkPending ? "Confirmar associação" : "Entrar na WALK"}
            </h1>
            <p className="text-sm text-white/65 leading-relaxed">
              {linkPending
                ? `Encontrámos uma conta WALK existente (${linkPending.maskedEmail}). Por segurança, confirma a tua palavra-passe atual para associar ${providerDisplayName}.`
                : "Acede às tuas contas multimoeda, cartões e movimentos com segurança."}
            </p>
          </div>

          {initialExpired && !linkPending && (
            <AuthFeedback
              tone="warning"
              title="Sessão expirada"
              description="Por segurança, inicia sessão novamente para continuar."
            />
          )}

          {oauthErrorNotice && !linkPending && (
            <AuthFeedback
              tone="warning"
              title={oauthErrorNotice.title}
              description={oauthErrorNotice.description}
            />
          )}

          {successMessage && (
            <AuthFeedback tone="success" title={successMessage} />
          )}

          {linkPending ? (
            <form
              onSubmit={handleConfirmOAuthLink}
              noValidate
              className="space-y-4"
            >
              <div className="rounded-2xl border border-[#21F58A]/25 bg-[#008542]/12 p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#21F58A]">
                  <Link2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Proteção contra associação automática</span>
                </div>
                <p className="text-xs text-white/75 leading-relaxed">
                  A WALK nunca associa contas externas apenas por coincidência de
                  e-mail. O teu perfil e histórico financeiro serão preservados
                  integralmente após a confirmação.
                </p>
              </div>

              {linkError && (
                <AuthFeedback
                  tone="error"
                  title="Não foi possível associar"
                  description={linkError}
                />
              )}

              <AuthField
                id="link-existing-password"
                label={`Palavra-passe da conta ${linkPending.maskedEmail}`}
                type={showLinkPassword ? "text" : "password"}
                name="link-password"
                autoComplete="current-password"
                required
                value={linkPassword}
                onChange={(e) => {
                  setLinkPassword(e.target.value);
                  if (linkError) setLinkError(null);
                }}
                placeholder="Introduz a tua palavra-passe WALK"
                rightSlot={
                  <button
                    type="button"
                    onClick={() => setShowLinkPassword((v) => !v)}
                    aria-label={
                      showLinkPassword
                        ? "Ocultar palavra-passe"
                        : "Mostrar palavra-passe"
                    }
                    aria-pressed={showLinkPassword}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-white/60 hover:bg-white/10 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#21F58A]"
                  >
                    {showLinkPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                }
              />

              <div className="space-y-2.5 pt-1">
                <AuthButton type="submit" loading={linkLoading}>
                  Confirmar e associar {providerDisplayName}
                </AuthButton>
                <AuthButton
                  type="button"
                  variant="secondary"
                  size="md"
                  disabled={linkLoading}
                  onClick={() => {
                    setLinkPending(null);
                    setLinkPassword("");
                    setLinkError(null);
                  }}
                >
                  Cancelar e entrar com e-mail
                </AuthButton>
              </div>
            </form>
          ) : (
            <>
              <OAuthProviderButtons
                providers={providers}
                nextPath={initialNext}
                disabled={loading}
                onContinueWithEmail={() => emailInputRef.current?.focus()}
              />

              {formError && (
                <AuthFeedback
                  tone="error"
                  title="Não foi possível iniciar sessão"
                  description={formError}
                >
                  {cookieBlockedInFrame && (
                    <div className="pt-2">
                      <AuthButton
                        type="button"
                        variant="secondary"
                        size="md"
                        onClick={() => {
                          window.open(
                            "/entrar?demo=1",
                            "_blank",
                            "noopener,noreferrer"
                          );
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
                <AuthField
                  ref={emailInputRef}
                  id="login-email"
                  label="E-mail"
                  type="email"
                  name="email"
                  autoComplete="email"
                  inputMode="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (emailError) setEmailError(null);
                    if (formError) setFormError(null);
                  }}
                  error={emailError}
                  placeholder="nome@exemplo.com"
                />

                <AuthField
                  id="login-password"
                  label="Palavra-passe"
                  type={showPassword ? "text" : "password"}
                  name="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (passwordError) setPasswordError(null);
                    if (formError) setFormError(null);
                  }}
                  error={passwordError}
                  placeholder="Introduz a tua palavra-passe"
                  labelRight={
                    <Link
                      href="/recuperar-password"
                      className="text-xs font-medium text-white/65 hover:text-[#21F58A] underline underline-offset-4 transition-colors"
                    >
                      Esqueci a palavra-passe
                    </Link>
                  }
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

                <div className="pt-1">
                  <AuthButton type="submit" loading={loading}>
                    Continuar com email
                  </AuthButton>
                </div>
              </form>

              {/* Honest Demo Access Box */}
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-white/85">
                  <Lock className="h-3.5 w-3.5 text-[#21F58A]" aria-hidden="true" />
                  <span>Ambiente de demonstração isolado</span>
                </div>
                <p className="text-xs text-white/60 leading-relaxed">
                  Sessões protegidas por cookies HttpOnly assinados no servidor.
                  Podes explorar a conta demo sem criar registo.
                </p>
                <AuthButton
                  type="button"
                  variant="secondary"
                  size="md"
                  disabled={loading}
                  onClick={handleDemoLogin}
                >
                  Entrar na conta de demonstração
                </AuthButton>
              </div>
            </>
          )}

          <div className="flex flex-col sm:flex-row items-center justify-between gap-2 pt-1 text-xs sm:text-sm text-white/65">
            <span>
              Ainda não tens conta?{" "}
              <Link
                href="/registar"
                className="font-semibold text-[#21F58A] hover:underline underline-offset-4"
              >
                Criar conta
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

export function LoginScreenFromParams({
  providers = DEFAULT_PROVIDERS_STATUS,
}: {
  providers?: ClientAuthProvidersStatus;
}) {
  const searchParams = useSearchParams();
  const expired = searchParams.get("expired") === "1";
  const wantDemo = searchParams.get("demo") === "1";
  const safeNext = getSafeNextPath(searchParams.get("next"));
  const oauthError = searchParams.get("oauth_error");
  const oauthProvider = searchParams.get("provider");
  const isLink = searchParams.get("link") === "1";
  const linkEmail = searchParams.get("email");
  const linkPending: PendingOAuthLinkInfo | null =
    isLink && (oauthProvider === "google" || oauthProvider === "apple") && linkEmail
      ? { provider: oauthProvider, maskedEmail: linkEmail }
      : null;

  return (
    <LoginScreen
      initialExpired={expired}
      initialWantDemo={wantDemo}
      initialNext={safeNext}
      initialOAuthError={oauthError}
      initialOAuthProvider={oauthProvider}
      initialLinkPending={linkPending}
      providers={providers}
    />
  );
}
