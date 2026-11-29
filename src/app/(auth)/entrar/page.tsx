"use client";

import { Suspense, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ExternalLink, Eye, EyeOff, Fingerprint, Sparkles } from "lucide-react";
import { AlertBanner, Button, Input } from "@/components/ui/primitives";
import {
  installIframeAuthFetchPatch,
  isEmbeddedInIframe,
  setIframeFallbackToken,
} from "@/lib/client-auth";

function getSafeNextPath(raw: string | null): string | null {
  if (!raw) return null;
  if (!raw.startsWith("/app") && raw !== "/onboarding") return null;
  if (raw.startsWith("//") || raw.includes("://")) return null;
  return raw;
}

function LoginFormInner() {
  const searchParams = useSearchParams();
  const expired = searchParams.get("expired") === "1";
  const wantDemo = searchParams.get("demo") === "1";
  const safeNext = getSafeNextPath(searchParams.get("next"));

  const [email, setEmail] = useState(wantDemo ? "daniel@walk.demo" : "");
  const [password, setPassword] = useState(wantDemo ? "WalkDemo2026!" : "");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cookieBlockedInFrame, setCookieBlockedInFrame] = useState(false);
  const [passkeySupported, setPasskeySupported] = useState(false);
  const [passkeyNotice, setPasskeyNotice] = useState<string | null>(null);
  const submittingRef = useRef(false);

  useEffect(() => {
    if (typeof window !== "undefined" && "PublicKeyCredential" in window) {
      setPasskeySupported(true);
    }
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
          rememberMe,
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

      // 1. First verify whether the browser accepted the HttpOnly session cookie
      const cookieVerifyRes = await fetch("/api/auth/me", {
        credentials: "include",
        cache: "no-store",
      });

      if (!cookieVerifyRes.ok) {
        // 2. If inside a strict preview iframe (e.g. Safari ITP / Brave) that
        // dropped the HttpOnly cookie, activate the tab-scoped Bearer fallback.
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
              "Não foi possível manter a sessão dentro da janela embutida. Abre a WALK num novo separador para iniciar sessão."
            );
            return;
          }
        } else {
          setCookieBlockedInFrame(true);
          setError(
            "O teu navegador bloqueou cookies de sessão. Verifica as definições de cookies ou abre a WALK num novo separador."
          );
          return;
        }
      } else {
        // Cookie works cleanly — never keep any token in sessionStorage
        setIframeFallbackToken(null);
      }

      const nextPath = data.user.onboardingCompleted
        ? safeNext || "/app"
        : "/onboarding";
      window.location.assign(nextPath);
    } catch {
      setError("Erro de rede ao contactar o servidor WALK. Verifica a ligação e tenta novamente.");
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void submitCredentials(email, password);
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-walk-ink">
          Iniciar sessão
        </h2>
        <p className="text-sm text-walk-ink-secondary">
          Acede às tuas contas multimoeda, câmbio e cartões WALK.
        </p>
      </div>

      {expired && (
        <AlertBanner
          tone="warning"
          title="Sessão expirada"
          description="A tua sessão expirou ou foi encerrada noutro dispositivo. Inicia sessão novamente."
        />
      )}

      {error && (
        <div className="space-y-2.5">
          <AlertBanner tone="danger" title="Falha na autenticação" description={error} />
          {cookieBlockedInFrame && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="w-full"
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

      {/* Explicit isolated Demo Account access */}
      <div className="rounded-2xl border border-walk-green/25 bg-walk-green-soft/60 p-4 space-y-3">
        <div className="flex items-start gap-2.5">
          <Sparkles className="h-4 w-4 text-walk-green shrink-0 mt-0.5" />
          <div className="text-xs leading-relaxed text-walk-forest">
            <p className="font-bold">Conta de Demonstração Isolada (Dados Sintéticos)</p>
            <p className="mt-0.5">
              E-mail: <code className="font-mono font-semibold">daniel@walk.demo</code> ·
              Pass: <code className="font-mono font-semibold">WalkDemo2026!</code>
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant="forest"
          size="sm"
          className="w-full"
          loading={loading}
          onClick={() => {
            setEmail("daniel@walk.demo");
            setPassword("WalkDemo2026!");
            void submitCredentials("daniel@walk.demo", "WalkDemo2026!");
          }}
        >
          Entrar na Conta de Demonstração (Daniel Matola)
        </Button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="E-mail"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="nome@exemplo.com"
        />

        <div className="space-y-1.5">
          <label
            htmlFor="login-password"
            className="block text-xs font-semibold uppercase tracking-wider text-walk-ink-secondary"
          >
            Palavra-passe
          </label>
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••"
              className="w-full h-11 rounded-xl border border-walk-border-strong bg-white pl-3.5 pr-11 text-sm text-walk-ink focus:border-walk-green"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Ocultar palavra-passe" : "Mostrar palavra-passe"}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-walk-ink-muted hover:text-walk-ink"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs">
          <label className="inline-flex items-center gap-2 cursor-pointer text-walk-ink-secondary">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-4 w-4 rounded border-walk-border-strong accent-walk-green"
            />
            Manter sessão iniciada
          </label>
          <Link
            href="/recuperar-password"
            className="font-semibold text-walk-green hover:text-walk-forest"
          >
            Recuperar palavra-passe
          </Link>
        </div>

        <Button type="submit" loading={loading} className="w-full">
          Entrar
        </Button>
      </form>

      {/* Honest WebAuthn / Biometric readiness */}
      <div className="pt-2 border-t border-walk-border space-y-2.5">
        <button
          type="button"
          onClick={() =>
            setPasskeyNotice(
              passkeySupported
                ? "O teu navegador suporta WebAuthn/Passkeys. Inicia sessão com e-mail e regista uma Passkey real em Segurança → Passkeys."
                : "Este navegador ou contexto atual não suporta WebAuthn/Passkeys. Utiliza e-mail e palavra-passe."
            )
          }
          className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-walk-border-strong bg-walk-surface-alt/60 text-xs font-semibold text-walk-ink-secondary hover:bg-walk-surface-alt hover:text-walk-ink transition-colors"
        >
          <Fingerprint className="h-4 w-4 text-walk-forest" />
          Autenticação com Passkey / Biometria (WebAuthn)
        </button>
        {passkeyNotice && (
          <p className="text-xs text-walk-ink-secondary bg-walk-surface-alt rounded-xl p-3 border border-walk-border">
            {passkeyNotice}
          </p>
        )}
      </div>

      <p className="text-center text-sm text-walk-ink-secondary">
        Ainda não tens conta?{" "}
        <Link href="/registar" className="font-semibold text-walk-green hover:underline">
          Criar conta WALK
        </Link>
      </p>
    </div>
  );
}

export default function EntrarPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-walk-muted" />}>
      <LoginFormInner />
    </Suspense>
  );
}
