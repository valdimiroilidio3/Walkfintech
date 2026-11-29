"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Fingerprint,
  Globe2,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { CurrencyBadge } from "@/components/brand/CurrencyBadge";
import { WalkLogo } from "@/components/brand/WalkLogo";
import { AlertBanner, Button, Input, Skeleton } from "@/components/ui/primitives";
import { installIframeAuthFetchPatch } from "@/lib/client-auth";
import { formatMinorMoney } from "@/lib/money";
import {
  CURRENCY_META,
  SUPPORTED_CURRENCIES,
  type CurrencyCode,
  type UserProfile,
} from "@/lib/types";

const STEP_LABELS = [
  "Apresentação",
  "Dados essenciais",
  "País e moeda",
  "Verificação",
  "Segurança",
  "Resumo",
];

export default function OnboardingPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [step, setStep] = useState(1);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [country, setCountry] = useState("Portugal");
  const [displayCurrency, setDisplayCurrency] = useState<CurrencyCode>("EUR");
  const [dailyLimitMinor, setDailyLimitMinor] = useState(500000);
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [analyticsConsent, setAnalyticsConsent] = useState(true);
  const [seedDemoFunds, setSeedDemoFunds] = useState(false);
  const [devVerifyToken, setDevVerifyToken] = useState<string | null>(null);
  const [verifyingEmail, setVerifyingEmail] = useState(false);
  const [passkeyStatus, setPasskeyStatus] = useState<string | null>(null);

  useEffect(() => {
    installIframeAuthFetchPatch();
    const storedToken =
      typeof window !== "undefined"
        ? sessionStorage.getItem("walk_dev_verify_token")
        : null;
    if (storedToken) setDevVerifyToken(storedToken);

    fetch("/api/auth/me", { credentials: "include", cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) {
          router.replace("/entrar");
          return;
        }
        const data = (await res.json()) as { user: UserProfile };
        setUser(data.user);
        setStep(Math.max(1, Math.min(6, data.user.onboardingStep || 1)));
        setFullName(data.user.fullName);
        setPhone(data.user.phone || "");
        setCountry(data.user.country || "Portugal");
        setDisplayCurrency(data.user.displayCurrency || "EUR");
        setDailyLimitMinor(data.user.dailyTransferLimitMinor || 500000);
        setMarketingConsent(data.user.marketingConsent);
        setAnalyticsConsent(data.user.analyticsConsent);
      })
      .catch(() => setError("Não foi possível carregar o estado do onboarding."))
      .finally(() => setLoading(false));
  }, [router]);

  async function persistStep(nextStep: number, complete = false) {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          step: nextStep,
          fullName,
          phone: phone || null,
          country,
          displayCurrency,
          dailyTransferLimitMinor: dailyLimitMinor,
          marketingConsent,
          analyticsConsent,
          complete,
          seedDemoFunds: complete ? seedDemoFunds : false,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Erro ao guardar etapa.");
        return;
      }
      setUser(data.user);
      if (complete) {
        window.location.assign("/app");
      } else {
        setStep(nextStep);
      }
    } catch {
      setError("Falha de rede ao guardar progresso.");
    } finally {
      setSaving(false);
    }
  }

  async function handleVerifyEmailDev() {
    if (!devVerifyToken) return;
    setVerifyingEmail(true);
    try {
      const res = await fetch("/api/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: devVerifyToken }),
      });
      if (res.ok && user) {
        setUser({ ...user, emailVerified: true });
        sessionStorage.removeItem("walk_dev_verify_token");
        setDevVerifyToken(null);
      }
    } finally {
      setVerifyingEmail(false);
    }
  }

  async function handleRegisterPasskey() {
    setPasskeyStatus(null);
    if (typeof window === "undefined" || !("PublicKeyCredential" in window)) {
      setPasskeyStatus(
        "WebAuthn/Passkeys não suportado neste navegador. Podes avançar usando palavra-passe."
      );
      return;
    }

    try {
      const chRes = await fetch("/api/auth/webauthn?action=challenge");
      const chData = await chRes.json();
      if (!chRes.ok) throw new Error(chData.error);

      const challengeBytes = Uint8Array.from(
        atob(chData.challenge.replace(/-/g, "+").replace(/_/g, "/")),
        (c) => c.charCodeAt(0)
      );
      const userIdBytes = new TextEncoder().encode(chData.user.id);

      const cred = (await navigator.credentials.create({
        publicKey: {
          challenge: challengeBytes,
          rp: { name: "WALK Fintech" },
          user: {
            id: userIdBytes,
            name: chData.user.email,
            displayName: chData.user.fullName,
          },
          pubKeyCredParams: [{ type: "public-key", alg: -7 }],
          authenticatorSelection: { userVerification: "preferred" },
          timeout: 60000,
        },
      })) as PublicKeyCredential | null;

      if (!cred) {
        setPasskeyStatus("Criação de Passkey cancelada pelo dispositivo.");
        return;
      }

      const saveRes = await fetch("/api/auth/webauthn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          challenge: chData.challenge,
          credentialId: cred.id,
          publicKeyB64: btoa(cred.id),
          label: "Passkey configurada no onboarding",
        }),
      });
      if (!saveRes.ok) throw new Error("Falha ao guardar Passkey no servidor.");
      setPasskeyStatus("Passkey WebAuthn registada com sucesso no servidor!");
    } catch (err) {
      setPasskeyStatus(
        err instanceof Error
          ? `Não foi possível ativar Passkey neste ambiente (${err.message}). Podes configurar depois em Segurança.`
          : "Passkey indisponível neste dispositivo."
      );
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-walk-surface-alt flex items-center justify-center p-6">
        <div className="w-full max-w-xl space-y-4">
          <Skeleton className="h-10 w-36" />
          <Skeleton className="h-80 w-full rounded-3xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-walk-surface-alt flex flex-col">
      {/* Top Bar */}
      <header className="border-b border-walk-border bg-white">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 h-16 flex items-center justify-between">
          <WalkLogo variant="dark" size="sm" />
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold text-walk-ink-muted">
              Etapa {step} de {STEP_LABELS.length}
            </span>
            <Link
              href="/app"
              className="text-xs font-semibold text-walk-forest hover:text-walk-green"
            >
              Retomar mais tarde
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-2xl px-4 sm:px-6 py-8 sm:py-12">
        {/* Progress bar */}
        <div className="mb-8 space-y-2">
          <div className="grid grid-cols-6 gap-2">
            {STEP_LABELS.map((label, idx) => {
              const s = idx + 1;
              return (
                <div key={label} className="space-y-1.5">
                  <div
                    className={`h-1.5 rounded-full transition-colors ${
                      s <= step ? "bg-walk-green" : "bg-walk-border-strong"
                    }`}
                  />
                  <p
                    className={`hidden sm:block text-[11px] font-medium truncate ${
                      s === step ? "text-walk-forest font-bold" : "text-walk-ink-muted"
                    }`}
                  >
                    {label}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-3xl border border-walk-border bg-white p-6 sm:p-9 shadow-walk-md space-y-6">
          {error && (
            <AlertBanner tone="danger" title="Não foi possível avançar" description={error} />
          )}

          {/* STEP 1 */}
          {step === 1 && (
            <div className="space-y-5">
              <div className="inline-flex items-center gap-2 rounded-full bg-walk-green-soft px-3 py-1 text-xs font-semibold text-walk-forest">
                <Sparkles className="h-3.5 w-3.5" />
                Bem-vindo à WALK
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-walk-ink">
                Configura a tua experiência global em 2 minutos.
              </h1>
              <p className="text-sm text-walk-ink-secondary leading-relaxed">
                O progresso fica guardado automaticamente no servidor — se saíres a
                meio, retomas exatamente onde paraste.
              </p>

              <div className="rounded-2xl border border-walk-border bg-walk-surface-alt p-4 space-y-2 text-xs text-walk-ink-secondary">
                <p className="font-bold text-walk-ink">
                  Transparência do Ambiente de Demonstração
                </p>
                <p>
                  As tuas contas EUR, USD, GBP e MZN operam num ledger real de dupla
                  entrada com fundos sintéticos isolados. Não pedimos documentos de
                  identificação civil sem prestador KYC licenciado.
                </p>
              </div>
            </div>
          )}

          {/* STEP 2 */}
          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h1 className="text-2xl font-extrabold text-walk-ink">
                  Dados pessoais essenciais
                </h1>
                <p className="mt-1 text-sm text-walk-ink-secondary">
                  Recolhemos apenas o mínimo indispensável para personalizar a conta.
                </p>
              </div>
              <Input
                label="Nome completo"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
              <Input
                label="Telemóvel (opcional)"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+351 910 000 000"
                hint="Utilizado apenas para identificação no perfil de demonstração."
              />
            </div>
          )}

          {/* STEP 3 */}
          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h1 className="text-2xl font-extrabold text-walk-ink">
                  País de residência e moeda principal
                </h1>
                <p className="mt-1 text-sm text-walk-ink-secondary">
                  Escolhe a moeda de apresentação padrão do teu dashboard. Todas as 4
                  moedas permanecem disponíveis.
                </p>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="onb-country"
                  className="block text-xs font-semibold uppercase tracking-wider text-walk-ink-secondary"
                >
                  País de residência
                </label>
                <select
                  id="onb-country"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full h-11 rounded-xl border border-walk-border-strong bg-white px-3.5 text-sm text-walk-ink"
                >
                  {["Portugal", "Moçambique", "Reino Unido", "Estados Unidos", "Espanha", "França", "Alemanha", "Brasil"].map(
                    (c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    )
                  )}
                </select>
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-semibold uppercase tracking-wider text-walk-ink-secondary">
                  Moeda principal de apresentação
                </span>
                <div className="grid grid-cols-2 gap-3">
                  {SUPPORTED_CURRENCIES.map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setDisplayCurrency(code)}
                      className={`flex items-center gap-3 rounded-2xl border p-3.5 text-left transition-colors ${
                        displayCurrency === code
                          ? "border-walk-green bg-walk-green-soft/60"
                          : "border-walk-border hover:border-walk-border-strong"
                      }`}
                    >
                      <CurrencyBadge currency={code} size="sm" />
                      <div>
                        <p className="text-sm font-bold text-walk-ink">{code}</p>
                        <p className="text-[11px] text-walk-ink-muted">
                          {CURRENCY_META[code].name}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 4 */}
          {step === 4 && (
            <div className="space-y-5">
              <div>
                <h1 className="text-2xl font-extrabold text-walk-ink">
                  Verificação de e-mail e privacidade
                </h1>
                <p className="mt-1 text-sm text-walk-ink-secondary">
                  Confirma o teu endereço de e-mail e ajusta as preferências de
                  consentimento.
                </p>
              </div>

              <div className="rounded-2xl border border-walk-border bg-walk-surface-alt p-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-bold text-walk-ink">{user?.email}</p>
                  <p className="text-xs text-walk-ink-secondary mt-0.5">
                    {user?.emailVerified
                      ? "Endereço de e-mail verificado."
                      : "E-mail ainda pendente de verificação."}
                  </p>
                </div>
                {user?.emailVerified ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-walk-success-bg px-3 py-1 text-xs font-semibold text-walk-success">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Verificado
                  </span>
                ) : devVerifyToken ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="forest"
                    loading={verifyingEmail}
                    onClick={handleVerifyEmailDev}
                  >
                    Verificar agora (Dev)
                  </Button>
                ) : (
                  <span className="text-xs font-medium text-walk-ink-muted">
                    Sem SMTP externo
                  </span>
                )}
              </div>

              <div className="space-y-3 pt-1">
                <label className="flex items-start gap-3 rounded-xl border border-walk-border p-3.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={analyticsConsent}
                    onChange={(e) => setAnalyticsConsent(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-walk-green"
                  />
                  <span className="text-xs text-walk-ink-secondary leading-relaxed">
                    <strong className="text-walk-ink block">
                      Métricas internas de qualidade
                    </strong>
                    Permitir registos técnicos anónimos para melhoria de estabilidade.
                  </span>
                </label>

                <label className="flex items-start gap-3 rounded-xl border border-walk-border p-3.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={marketingConsent}
                    onChange={(e) => setMarketingConsent(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-walk-green"
                  />
                  <span className="text-xs text-walk-ink-secondary leading-relaxed">
                    <strong className="text-walk-ink block">
                      Novidades de produto WALK
                    </strong>
                    Receber comunicações sobre novas moedas e funcionalidades.
                  </span>
                </label>
              </div>
            </div>
          )}

          {/* STEP 5 */}
          {step === 5 && (
            <div className="space-y-5">
              <div>
                <h1 className="text-2xl font-extrabold text-walk-ink">
                  Configuração de segurança
                </h1>
                <p className="mt-1 text-sm text-walk-ink-secondary">
                  Define um limite diário inicial de transferências e prepara uma
                  Passkey WebAuthn se o teu dispositivo suportar.
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="limit-range"
                    className="text-xs font-semibold uppercase tracking-wider text-walk-ink-secondary"
                  >
                    Limite diário de transferências (eq. EUR)
                  </label>
                  <span className="font-mono text-sm font-bold text-walk-forest tabular-nums">
                    {formatMinorMoney(dailyLimitMinor, "EUR")}
                  </span>
                </div>
                <input
                  id="limit-range"
                  type="range"
                  min={50000}
                  max={2500000}
                  step={50000}
                  value={dailyLimitMinor}
                  onChange={(e) => setDailyLimitMinor(Number(e.target.value))}
                  className="w-full accent-walk-green"
                />
              </div>

              <div className="rounded-2xl border border-walk-border bg-walk-surface-alt p-4 space-y-3">
                <div className="flex items-start gap-3">
                  <Fingerprint className="h-5 w-5 text-walk-forest shrink-0 mt-0.5" />
                  <div className="text-xs text-walk-ink-secondary leading-relaxed">
                    <p className="font-bold text-walk-ink">
                      Autenticação biométrica (WebAuthn / Passkeys)
                    </p>
                    <p className="mt-0.5">
                      Usa o autenticador nativo da plataforma quando suportado. Nunca
                      simulamos Face ID ou impressão digital falsos.
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleRegisterPasskey}
                >
                  Configurar Passkey neste dispositivo
                </Button>
                {passkeyStatus && (
                  <p className="text-xs font-medium text-walk-forest">{passkeyStatus}</p>
                )}
              </div>
            </div>
          )}

          {/* STEP 6 */}
          {step === 6 && (
            <div className="space-y-5">
              <div>
                <h1 className="text-2xl font-extrabold text-walk-ink">
                  Tudo pronto para entrar na WALK
                </h1>
                <p className="mt-1 text-sm text-walk-ink-secondary">
                  Revê o estado da tua conta antes de acederes ao dashboard.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-walk-border p-3.5 flex items-start gap-2.5">
                  <Globe2 className="h-4 w-4 text-walk-green shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-walk-ink">4 Contas Ativas</p>
                    <p className="text-walk-ink-secondary">
                      EUR, USD, GBP e MZN (principal: {displayCurrency})
                    </p>
                  </div>
                </div>
                <div className="rounded-xl border border-walk-border p-3.5 flex items-start gap-2.5">
                  <UserCheck className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-walk-ink">
                      Identidade: Modo Demo (Não Verificado)
                    </p>
                    <p className="text-walk-ink-secondary">
                      Verificação KYC real só ocorre com prestador regulado.
                    </p>
                  </div>
                </div>
              </div>

              <label className="flex items-start gap-3 rounded-2xl border border-walk-green/30 bg-walk-green-soft/50 p-4 cursor-pointer">
                <input
                  type="checkbox"
                  checked={seedDemoFunds}
                  onChange={(e) => setSeedDemoFunds(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-walk-green"
                />
                <span className="text-xs text-walk-forest leading-relaxed">
                  <strong className="block text-sm">
                    Creditar dotação inicial sintética de demonstração
                  </strong>
                  Se ativado, credita{" "}
                  {displayCurrency === "MZN" ? "75.000,00 MZN" : `1.500,00 ${displayCurrency}`}{" "}
                  fictícios para testares câmbio e transferências imediatamente. Deixa
                  desativado se quiseres explorar o estado de conta sem saldo (0,00).
                </span>
              </label>

              <div className="flex items-center gap-2 text-xs text-walk-ink-muted">
                <ShieldCheck className="h-4 w-4 text-walk-green" />
                Podes alterar todas estas preferências posteriormente no teu Perfil.
              </div>
            </div>
          )}

          {/* Navigation Footer */}
          <div className="pt-4 border-t border-walk-border flex items-center justify-between gap-3">
            {step > 1 ? (
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => void persistStep(step - 1, false)}
              >
                <ArrowLeft className="h-4 w-4" /> Anterior
              </Button>
            ) : (
              <span />
            )}

            {step < 6 ? (
              <Button
                type="button"
                loading={saving}
                onClick={() => void persistStep(step + 1, false)}
              >
                Guardar e continuar <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button
                type="button"
                loading={saving}
                onClick={() => void persistStep(6, true)}
              >
                Concluir e entrar no Dashboard <ArrowRight className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
