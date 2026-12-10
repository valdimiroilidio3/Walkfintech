"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  Lock,
  PlayCircle,
  User,
} from "lucide-react";
import { WalkLogo } from "@/components/brand/WalkLogo";
import {
  installIframeAuthFetchPatch,
  isEmbeddedInIframe,
  setIframeFallbackToken,
} from "@/lib/client-auth";
import {
  getSafeNextPath,
  validateIdentifierClient,
} from "./auth-helpers";
import {
  AuthBackButton,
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

/**
 * Switches the on-screen keyboard to a numeric pad the moment the value looks
 * like a phone number, so the field is usable for both kinds of identifier on
 * a phone without a separate "login with phone" screen.
 */
function isPhoneLikeIdentifier(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed.includes("@")) return false;
  return /^[+\d][\d\s\-.()]*$/.test(trimmed);
}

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
  initialHasQuickPin = false,
  initialResetPin = false,
  providers = DEFAULT_PROVIDERS_STATUS,
}: {
  initialExpired?: boolean;
  initialWantDemo?: boolean;
  initialNext?: string | null;
  initialOAuthError?: string | null;
  initialOAuthProvider?: string | null;
  initialLinkPending?: PendingOAuthLinkInfo | null;
  initialHasQuickPin?: boolean;
  initialResetPin?: boolean;
  providers?: ClientAuthProvidersStatus;
}) {
  const [identifier, setIdentifier] = useState(
    initialWantDemo ? "daniel@walk.demo" : ""
  );
  const [password, setPassword] = useState(
    initialWantDemo ? "WalkDemo2026!" : ""
  );
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [identifierError, setIdentifierError] = useState<string | null>(null);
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

  const identifierInputRef = useRef<HTMLInputElement | null>(null);
  const passwordInputRef = useRef<HTMLInputElement | null>(null);
  const oauthErrorNotice = describeOAuthError(
    initialOAuthError,
    initialOAuthProvider
  );

  async function submitCredentials(
    targetIdentifier: string,
    targetPassword: string,
    targetRemember: boolean
  ) {
    if (submittingRef.current) return;

    const idErr = validateIdentifierClient(targetIdentifier);
    const passErr =
      targetPassword.length === 0 ? "Introduz a tua palavra-passe." : null;
    setIdentifierError(idErr);
    setPasswordError(passErr);

    if (idErr || passErr) {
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
          identifier: targetIdentifier.trim(),
          email: targetIdentifier.trim(),
          password: targetPassword,
          rememberMe: targetRemember,
          iframeFallback: inIframe,
        }),
      });

      let data: {
        error?: string;
        user?: { onboardingCompleted?: boolean };
        hasQuickPin?: boolean;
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
            "Credenciais inválidas. Verifica o teu e-mail/telefone e palavra-passe."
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
      const nextPath = initialResetPin
        ? "/configurar-pin"
        : data.user.onboardingCompleted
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
    void submitCredentials(identifier, password, rememberMe);
  }

  function handleDemoLogin() {
    if (loading || submittingRef.current) return;
    setIdentifier("daniel@walk.demo");
    setPassword("WalkDemo2026!");
    setIdentifierError(null);
    setPasswordError(null);
    void submitCredentials("daniel@walk.demo", "WalkDemo2026!", true);
  }

  const providerDisplayName =
    linkPending?.provider === "google" ? "Google" : "Apple";

  return (
    <div className="mx-auto w-full max-w-[430px]">
      <AuthCardTransition className="space-y-6">
        {/* Top back navigation */}
        <div className="flex items-center justify-between">
          <AuthBackButton
            href="/boas-vindas?replay=1"
            label="Voltar às boas-vindas"
          />
          {initialHasQuickPin && !linkPending && (
            <Link
              href="/pin"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#DCE2DF] bg-[#F5F7F6] px-3.5 text-xs font-semibold text-[#075B3C] transition-colors hover:border-[#075B3C]/35 hover:bg-[#EBF2EE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#075B3C]"
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Entrar com PIN</span>
            </Link>
          )}
        </div>

        {/* Official WALK Logo + Clean Centered Header */}
        <div className="space-y-4">
          <div className="flex justify-center">
            <WalkLogo variant="dark" size="md" />
          </div>

          <div className="space-y-1 text-center sm:text-left">
            <h1 className="text-[1.75rem] font-bold tracking-[-0.025em] text-[#050807] sm:text-[1.9rem]">
              {linkPending ? "Confirmar associação" : "Bem-vindo de volta"}
            </h1>
            <p className="text-sm text-[#5B6660] leading-relaxed">
              {linkPending
                ? `Encontrámos uma conta WALK existente (${linkPending.maskedEmail}). Por segurança, confirma a tua palavra-passe atual para associar ${providerDisplayName}.`
                : initialResetPin
                  ? "Inicia sessão com a tua palavra-passe para definir um novo PIN de 4 dígitos."
                  : "Entre para continuar"}
            </p>
            <span className="sr-only">Entrar na WALK</span>
          </div>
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
            <div className="space-y-1.5 rounded-2xl border border-[#CBE7D7] bg-[#F2FBF6] p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#075B3C]">
                <Link2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Proteção contra associação automática</span>
              </div>
              <p className="text-xs leading-relaxed text-[#38433E]">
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
              leftIcon={<Lock className="h-[18px] w-[18px]" />}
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
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[#6B7670] transition-colors hover:bg-[#F3F6F4] hover:text-[#050807] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#075B3C]"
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

            <form
              onSubmit={handleSubmit}
              noValidate
              aria-label="Formulário de início de sessão"
              className="space-y-4"
            >
              <AuthField
                ref={identifierInputRef}
                id="login-email"
                label="E-mail ou número de telefone"
                hideLabel
                type="text"
                name="identifier"
                autoComplete="username"
                inputMode={
                  isPhoneLikeIdentifier(identifier) ? "tel" : "email"
                }
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="next"
                required
                leftIcon={<User className="h-[18px] w-[18px]" />}
                value={identifier}
                onChange={(e) => {
                  setIdentifier(e.target.value);
                  if (identifierError) setIdentifierError(null);
                  if (formError) setFormError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    passwordInputRef.current?.focus();
                  }
                }}
                error={identifierError}
                placeholder="E-mail ou número de telefone"
              />

              <AuthField
                ref={passwordInputRef}
                id="login-password"
                label="Palavra-passe"
                hideLabel
                type={showPassword ? "text" : "password"}
                name="password"
                autoComplete="current-password"
                enterKeyHint="go"
                required
                leftIcon={<Lock className="h-[18px] w-[18px]" />}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (passwordError) setPasswordError(null);
                  if (formError) setFormError(null);
                }}
                error={passwordError}
                placeholder="Palavra-passe"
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

              {/* Remember session + Forgot password row matching Reference Image */}
              <div className="flex items-center justify-between gap-3 pt-0.5">
                <label
                  htmlFor="login-remember"
                  className="inline-flex min-h-[36px] cursor-pointer select-none items-center gap-2.5 text-[13px] font-medium text-[#38433E]"
                >
                  <span className="relative inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center">
                    <input
                      id="login-remember"
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="peer sr-only"
                    />
                    <span className="flex h-[18px] w-[18px] items-center justify-center rounded-[5px] border border-[#C5D0CA] bg-[#FFFFFF] transition-colors peer-checked:border-[#075B3C] peer-checked:bg-[#075B3C] peer-focus-visible:ring-2 peer-focus-visible:ring-[#075B3C] peer-focus-visible:ring-offset-2">
                      {rememberMe && (
                        <Check
                          className="h-3 w-3 stroke-[3] text-[#FFFFFF]"
                          aria-hidden="true"
                        />
                      )}
                    </span>
                  </span>
                  <span>Manter sessão</span>
                </label>

                <Link
                  href="/recuperar-password"
                  className="rounded-md px-1 py-1 text-[13px] font-semibold text-[#075B3C] transition-colors hover:text-[#087A4B] hover:underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#075B3C]"
                >
                  Esqueceu a senha?
                </Link>
              </div>

              <div className="pt-2">
                <AuthButton type="submit" loading={loading}>
                  {loading ? "A entrar..." : "Entrar"}
                </AuthButton>
              </div>
            </form>

            {/* Social OAuth — rendered ONLY for providers truly configured on the server */}
            <OAuthProviderButtons
              providers={providers}
              nextPath={initialNext}
              disabled={loading}
              position="below"
              onContinueWithEmail={() => identifierInputRef.current?.focus()}
            />

            {/* Discreet Demo Account Access */}
            <div className="pt-1">
              <button
                type="button"
                disabled={loading}
                onClick={handleDemoLogin}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-[#E6ECE9] bg-[#F7F9F8] px-4 text-xs font-semibold text-[#38433E] transition-colors hover:border-[#C5D0CA] hover:bg-[#EFF3F1] hover:text-[#050807] disabled:opacity-55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#075B3C]"
              >
                <PlayCircle
                  className="h-4 w-4 text-[#075B3C]"
                  aria-hidden="true"
                />
                <span>Explorar conta de demonstração</span>
              </button>

              <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-[#5C6661]">
                <span>Testar como:</span>
                {[
                  { label: "Daniel", email: "daniel@walk.demo" },
                  { label: "Sofia", email: "sofia@walk.demo" },
                  { label: "Lucas", email: "lucas@walk.demo" },
                  { label: "Chelton", email: "chelton@walk.demo" },
                ].map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setIdentifier(acc.email);
                      setPassword("WalkDemo2026!");
                      void submitCredentials(acc.email, "WalkDemo2026!", true);
                    }}
                    className="rounded-full border border-[#E6ECE9] bg-white px-2.5 py-1 font-medium text-[#075B3C] transition-colors hover:border-[#075B3C]/40 hover:bg-[#F7F9F8] disabled:opacity-55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#075B3C]"
                  >
                    {acc.label}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {/* Footer create-account prompt matching Reference Image */}
        <p className="pt-2 text-center text-[13px] text-[#5B6660]">
          Não tem uma conta?{" "}
          <Link
            href="/registar"
            className="font-semibold text-[#075B3C] transition-colors hover:text-[#087A4B] hover:underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#075B3C] rounded"
          >
            Criar conta
          </Link>
        </p>
      </AuthCardTransition>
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
  const resetPin = searchParams.get("reset_pin") === "1";
  const safeNext = getSafeNextPath(searchParams.get("next"));
  const oauthError = searchParams.get("oauth_error");
  const oauthProvider = searchParams.get("provider");
  const isLink = searchParams.get("link") === "1";
  const linkEmail = searchParams.get("email");
  const linkPending: PendingOAuthLinkInfo | null =
    isLink &&
    (oauthProvider === "google" || oauthProvider === "apple") &&
    linkEmail
      ? { provider: oauthProvider, maskedEmail: linkEmail }
      : null;

  return (
    <LoginScreen
      initialExpired={expired}
      initialWantDemo={wantDemo}
      initialResetPin={resetPin}
      initialNext={safeNext}
      initialOAuthError={oauthError}
      initialOAuthProvider={oauthProvider}
      initialLinkPending={linkPending}
      providers={providers}
    />
  );
}
