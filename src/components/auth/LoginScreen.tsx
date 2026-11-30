"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ExternalLink, Eye, EyeOff } from "lucide-react";
import { WalkLoginArtwork } from "@/components/brand/WalkMascot";
import { AlertBanner, Button, Input } from "@/components/ui/primitives";
import {
  installIframeAuthFetchPatch,
  isEmbeddedInIframe,
  setIframeFallbackToken,
} from "@/lib/client-auth";

export type LastAuthMethod = "apple" | "google" | "email";
export const LAST_AUTH_METHOD_KEY = "walk_last_auth_method";

function readStoredAuthMethod(): LastAuthMethod {
  if (typeof window === "undefined") return "apple";
  try {
    const raw = window.localStorage.getItem(LAST_AUTH_METHOD_KEY);
    if (raw === "apple" || raw === "google" || raw === "email") return raw;
  } catch {
    // ignore storage errors
  }
  return "apple";
}

function saveLastAuthMethod(method: LastAuthMethod) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LAST_AUTH_METHOD_KEY, method);
  } catch {
    // ignore storage errors
  }
}

function getSafeNextPath(raw: string | null): string | null {
  if (!raw) return null;
  if (!raw.startsWith("/app") && raw !== "/onboarding") return null;
  if (raw.startsWith("//") || raw.includes("://")) return null;
  return raw;
}

function AppleGlyph() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-[18px] w-[18px] shrink-0 fill-current"
      aria-hidden="true"
    >
      <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
    </svg>
  );
}

function GoogleGlyph() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-[18px] w-[18px] shrink-0"
      aria-hidden="true"
    >
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.88-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.96H1.29v3.09A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.28a7.2 7.2 0 0 1 0-4.56V6.63H1.29a12 12 0 0 0 0 10.74l3.99-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.63l3.99 3.09C6.23 6.86 8.88 4.75 12 4.75z"
      />
    </svg>
  );
}

export function LastUsedBadge({ dark = false }: { dark?: boolean }) {
  return (
    <span
      className={
        dark
          ? "rounded-full bg-[#EEF1EF]/16 px-2.5 py-0.5 text-[10px] font-semibold tracking-wide text-[#EEF1EF]"
          : "rounded-full bg-walk-muted px-2.5 py-0.5 text-[10px] font-semibold tracking-wide text-walk-ink-secondary"
      }
    >
      Último usado
    </span>
  );
}

export function LoginScreen({
  initialExpired = false,
  initialWantDemo = false,
  initialNext = null,
}: {
  initialExpired?: boolean;
  initialWantDemo?: boolean;
  initialNext?: string | null;
}) {
  const [lastUsed, setLastUsed] = useState<LastAuthMethod>("apple");
  const [showEmailForm, setShowEmailForm] = useState(initialWantDemo);
  const [oauthNotice, setOauthNotice] = useState<"apple" | "google" | null>(
    null
  );

  const [email, setEmail] = useState(initialWantDemo ? "daniel@walk.demo" : "");
  const [password, setPassword] = useState(
    initialWantDemo ? "WalkDemo2026!" : ""
  );
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cookieBlockedInFrame, setCookieBlockedInFrame] = useState(false);
  const submittingRef = useRef(false);

  useEffect(() => {
    setLastUsed(readStoredAuthMethod());
  }, []);

  async function submitCredentials(targetEmail: string, targetPassword: string) {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setLoading(true);
    setError(null);
    setCookieBlockedInFrame(false);
    setIframeFallbackToken(null);

    try {
      const inIframe = isEmbeddedInIframe();
      const res = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: targetEmail,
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
        setError(data?.error || "Não foi possível iniciar sessão.");
        return;
      }
      if (!data || !data.user) {
        setError("Resposta inválida do servidor durante o início de sessão.");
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
            setError(
              "Não foi possível manter a sessão nesta janela embutida. Abre a WALK num novo separador."
            );
            return;
          }
        } else {
          setCookieBlockedInFrame(true);
          setError(
            "O teu navegador bloqueou cookies de sessão. Abre a WALK num novo separador."
          );
          return;
        }
      } else {
        setIframeFallbackToken(null);
      }

      saveLastAuthMethod("email");
      setLastUsed("email");

      const nextPath = data.user.onboardingCompleted
        ? initialNext || "/app"
        : "/onboarding";
      window.location.assign(nextPath);
    } catch {
      setError("Erro de rede ao contactar o servidor WALK. Tenta novamente.");
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void submitCredentials(email, password);
  }

  function handleSocialPress(provider: "apple" | "google") {
    saveLastAuthMethod(provider);
    setLastUsed(provider);
    setError(null);
    setOauthNotice(provider);
  }

  return (
    <div className="flex flex-1 flex-col justify-between min-h-[calc(100dvh-132px)]">
      {/* Top half — bespoke 3-color artwork, zero welcome text */}
      <div className="flex flex-1 items-center justify-center py-4 sm:py-6">
        <WalkLoginArtwork />
      </div>

      {/* Bottom half — primary Apple & Google buttons, simple email link */}
      <div className="w-full space-y-4 pt-4">
        {initialExpired && (
          <AlertBanner
            tone="warning"
            title="Sessão expirada"
            description="Inicia sessão novamente para continuar."
          />
        )}

        {error && (
          <div className="space-y-2">
            <AlertBanner tone="danger" title="Erro ao entrar" description={error} />
            {cookieBlockedInFrame && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                fullWidth
                onClick={() => {
                  window.open("/entrar?demo=1", "_blank", "noopener,noreferrer");
                }}
              >
                <ExternalLink className="h-4 w-4" />
                Abrir WALK num novo separador
              </Button>
            )}
          </div>
        )}

        {!showEmailForm ? (
          <div className="space-y-3">
            {/* Primary Apple button */}
            <button
              type="button"
              onClick={() => handleSocialPress("apple")}
              className="relative flex h-13 min-h-[52px] w-full items-center justify-center gap-2.5 rounded-2xl bg-[#141716] px-5 text-sm font-semibold text-[#F7F8F7] hover:bg-[#1E2321] active:scale-[0.99] transition-all"
            >
              <AppleGlyph />
              <span>Continuar com Apple</span>
              {lastUsed === "apple" && (
                <span className="absolute right-3">
                  <LastUsedBadge dark />
                </span>
              )}
            </button>

            {/* Primary Google button */}
            <button
              type="button"
              onClick={() => handleSocialPress("google")}
              className="relative flex h-13 min-h-[52px] w-full items-center justify-center gap-2.5 rounded-2xl border border-walk-border-strong bg-walk-surface px-5 text-sm font-semibold text-walk-ink hover:bg-walk-surface-alt active:scale-[0.99] transition-all"
            >
              <GoogleGlyph />
              <span>Continuar com Google</span>
              {lastUsed === "google" && (
                <span className="absolute right-3">
                  <LastUsedBadge />
                </span>
              )}
            </button>

            {/* Honest notice when Apple/Google OAuth is clicked in demo environment */}
            {oauthNotice && (
              <div
                role="status"
                className="rounded-2xl border border-walk-border bg-walk-surface p-3.5 text-xs text-walk-ink-secondary space-y-2.5"
              >
                <p className="leading-relaxed">
                  O acesso com{" "}
                  <strong className="text-walk-ink">
                    {oauthNotice === "apple" ? "Apple" : "Google"}
                  </strong>{" "}
                  requer credenciais OAuth externas ativas neste servidor. Neste
                  ambiente podes entrar com email ou testar a conta demo.
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setOauthNotice(null);
                      setShowEmailForm(true);
                    }}
                    className="font-semibold text-walk-ink underline underline-offset-4"
                  >
                    Usar email
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setEmail("daniel@walk.demo");
                      setPassword("WalkDemo2026!");
                      void submitCredentials(
                        "daniel@walk.demo",
                        "WalkDemo2026!"
                      );
                    }}
                    className="font-semibold text-walk-green-text underline underline-offset-4"
                  >
                    Entrar na conta demo
                  </button>
                </div>
              </div>
            )}

            {/* Simple plain text link for Email */}
            <div className="pt-2 flex flex-col items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setOauthNotice(null);
                  setShowEmailForm(true);
                }}
                className="inline-flex items-center gap-2 py-2 text-sm font-medium text-walk-ink-secondary hover:text-walk-ink underline underline-offset-4 transition-colors"
              >
                <span>Continuar com email</span>
                {lastUsed === "email" && <LastUsedBadge />}
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  setEmail("daniel@walk.demo");
                  setPassword("WalkDemo2026!");
                  void submitCredentials("daniel@walk.demo", "WalkDemo2026!");
                }}
                className="text-xs text-walk-ink-muted hover:text-walk-ink transition-colors"
              >
                {loading ? "A entrar..." : "Testar conta demo"}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <Input
              label="Email"
              type="email"
              name="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nome@exemplo.com"
            />

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="login-password"
                  className="block text-xs font-semibold tracking-wide text-walk-ink-secondary"
                >
                  Palavra-passe
                </label>
                <Link
                  href="/recuperar-password"
                  className="text-xs font-medium text-walk-ink-muted hover:text-walk-ink underline underline-offset-4"
                >
                  Esqueci a palavra-passe
                </Link>
              </div>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••"
                  className="w-full h-11 rounded-xl border border-walk-border-strong bg-walk-surface-elevated pl-3.5 pr-11 text-sm text-walk-ink focus:border-walk-forest focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={
                    showPassword
                      ? "Ocultar palavra-passe"
                      : "Mostrar palavra-passe"
                  }
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-walk-ink-muted hover:text-walk-ink"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <Button type="submit" loading={loading} fullWidth size="lg">
              Entrar
            </Button>

            <div className="flex items-center justify-between pt-1 text-xs text-walk-ink-muted">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setShowEmailForm(false);
                }}
                className="font-medium text-walk-ink-secondary hover:text-walk-ink underline underline-offset-4"
              >
                Apple ou Google
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  setEmail("daniel@walk.demo");
                  setPassword("WalkDemo2026!");
                  void submitCredentials("daniel@walk.demo", "WalkDemo2026!");
                }}
                className="font-medium text-walk-ink-secondary hover:text-walk-ink underline underline-offset-4"
              >
                Conta demo
              </button>
              <Link
                href="/registar"
                className="font-medium text-walk-ink-secondary hover:text-walk-ink underline underline-offset-4"
              >
                Criar conta
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export function LoginScreenFromParams() {
  const searchParams = useSearchParams();
  const expired = searchParams.get("expired") === "1";
  const wantDemo = searchParams.get("demo") === "1";
  const safeNext = getSafeNextPath(searchParams.get("next"));

  return (
    <LoginScreen
      initialExpired={expired}
      initialWantDemo={wantDemo}
      initialNext={safeNext}
    />
  );
}
