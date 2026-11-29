"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Check, ExternalLink, Eye, EyeOff } from "lucide-react";
import { AlertBanner, Button, Input } from "@/components/ui/primitives";
import {
  installIframeAuthFetchPatch,
  isEmbeddedInIframe,
  setIframeFallbackToken,
} from "@/lib/client-auth";

const COUNTRIES = [
  "Portugal",
  "Moçambique",
  "Reino Unido",
  "Estados Unidos",
  "Espanha",
  "França",
  "Alemanha",
  "Brasil",
];

export default function RegistarPage() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [country, setCountry] = useState("Portugal");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cookieBlockedInFrame, setCookieBlockedInFrame] = useState(false);

  const checks = [
    { label: "Mínimo 10 caracteres", ok: password.length >= 10 },
    { label: "Uma letra maiúscula", ok: /[A-Z]/.test(password) },
    { label: "Uma letra minúscula", ok: /[a-z]/.test(password) },
    { label: "Pelo menos um número", ok: /[0-9]/.test(password) },
  ];

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setCookieBlockedInFrame(false);
    setIframeFallbackToken(null);
    if (!acceptTerms) {
      setError("Aceita os Termos e a Política de Privacidade para continuar.");
      return;
    }

    setLoading(true);
    try {
      const inIframe = isEmbeddedInIframe();
      const res = await fetch("/api/auth/register", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          country,
          password,
          acceptTerms: true,
          iframeFallback: inIframe,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Não foi possível criar conta.");
        return;
      }

      if (data.devVerificationToken) {
        sessionStorage.setItem(
          "walk_dev_verify_token",
          String(data.devVerificationToken)
        );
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
            setError(
              "A conta foi criada, mas o navegador bloqueou a sessão na janela embutida. Abre a WALK num novo separador para iniciar sessão."
            );
            return;
          }
        } else {
          setCookieBlockedInFrame(true);
          setError(
            "A conta foi criada, mas o teu navegador bloqueou os cookies de sessão na janela embutida. Abre a WALK num novo separador para iniciar sessão."
          );
          return;
        }
      } else {
        setIframeFallbackToken(null);
      }

      window.location.assign("/onboarding");
    } catch {
      setError("Erro de comunicação ao criar conta.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-walk-ink">
          Criar conta WALK
        </h2>
        <p className="text-sm text-walk-ink-secondary">
          Abre contas em EUR, USD, GBP e MZN em ambiente de demonstração isolado.
        </p>
      </div>

      {error && (
        <div className="space-y-2.5">
          <AlertBanner tone="danger" title="Verifica os dados" description={error} />
          {cookieBlockedInFrame && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="w-full"
              onClick={() => {
                window.open("/entrar", "_blank", "noopener,noreferrer");
              }}
            >
              <ExternalLink className="h-4 w-4" />
              Abrir WALK num novo separador
            </Button>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Nome completo"
          required
          autoComplete="name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Ex. Ana Ferreira"
        />

        <Input
          label="E-mail"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="ana@exemplo.com"
        />

        <div className="space-y-1.5">
          <label
            htmlFor="reg-country"
            className="block text-xs font-semibold uppercase tracking-wider text-walk-ink-secondary"
          >
            País de residência
          </label>
          <select
            id="reg-country"
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className="w-full h-11 rounded-xl border border-walk-border-strong bg-white px-3.5 text-sm text-walk-ink"
          >
            {COUNTRIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="reg-password"
            className="block text-xs font-semibold uppercase tracking-wider text-walk-ink-secondary"
          >
            Palavra-passe
          </label>
          <div className="relative">
            <input
              id="reg-password"
              type={showPassword ? "text" : "password"}
              required
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Cria uma palavra-passe forte"
              className="w-full h-11 rounded-xl border border-walk-border-strong bg-white pl-3.5 pr-11 text-sm text-walk-ink focus:border-walk-green"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Ocultar" : "Mostrar"}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-walk-ink-muted hover:text-walk-ink"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <ul className="grid grid-cols-2 gap-1.5 pt-1">
            {checks.map((c) => (
              <li
                key={c.label}
                className={`flex items-center gap-1.5 text-[11px] font-medium ${
                  c.ok ? "text-walk-green" : "text-walk-ink-muted"
                }`}
              >
                <Check className="h-3.5 w-3.5 shrink-0" />
                {c.label}
              </li>
            ))}
          </ul>
        </div>

        <label className="flex items-start gap-2.5 text-xs text-walk-ink-secondary leading-relaxed cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={acceptTerms}
            onChange={(e) => setAcceptTerms(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-walk-border-strong accent-walk-green"
          />
          <span>
            Li e aceito os{" "}
            <Link href="/legal/termos" className="font-semibold text-walk-forest underline">
              Termos de Utilização
            </Link>{" "}
            e a{" "}
            <Link
              href="/legal/privacidade"
              className="font-semibold text-walk-forest underline"
            >
              Política de Privacidade
            </Link>
            , e compreendo que esta conta opera em ambiente de demonstração com dados
            sintéticos.
          </span>
        </label>

        <Button type="submit" loading={loading} className="w-full">
          Continuar para o onboarding
        </Button>
      </form>

      <p className="text-center text-sm text-walk-ink-secondary">
        Já tens conta?{" "}
        <Link href="/entrar" className="font-semibold text-walk-green hover:underline">
          Iniciar sessão
        </Link>
      </p>
    </div>
  );
}
