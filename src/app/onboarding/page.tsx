"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  CheckCircle2,
  Fingerprint,
  Globe2,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { AuthBackdrop } from "@/components/auth/AuthBackdrop";
import { AUTH_COUNTRIES } from "@/components/auth/auth-helpers";
import {
  AuthButton,
  AuthFeedback,
  AuthField,
  AuthSelect,
} from "@/components/auth/AuthPrimitives";
import { CurrencyBadge } from "@/components/brand/CurrencyBadge";
import { WalkLogo } from "@/components/brand/WalkLogo";
import { WalkMascot } from "@/components/brand/WalkMascot";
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
  const prefersReducedMotion = useReducedMotion();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const savingRef = useRef(false);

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
    let storedToken: string | null = null;
    try {
      storedToken =
        typeof window !== "undefined"
          ? sessionStorage.getItem("walk_dev_verify_token")
          : null;
    } catch {
      storedToken = null;
    }
    if (storedToken) setDevVerifyToken(storedToken);

    fetch("/api/auth/me", { credentials: "include", cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) {
          router.replace("/entrar?expired=1&next=/onboarding");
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
    if (savingRef.current) return;
    if (step === 2 && nextStep > step && fullName.trim().length < 2) {
      setError("Introduz o teu nome completo (mínimo 2 caracteres).");
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          step: nextStep,
          fullName: fullName.trim(),
          phone: phone.trim() || null,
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
      setError("Falha de rede ao guardar progresso. Tenta novamente.");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  async function handleVerifyEmailDev() {
    if (!devVerifyToken || verifyingEmail) return;
    setVerifyingEmail(true);
    try {
      const res = await fetch("/api/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: devVerifyToken }),
      });
      if (res.ok && user) {
        setUser({ ...user, emailVerified: true });
        try {
          sessionStorage.removeItem("walk_dev_verify_token");
        } catch {
          // ignore
        }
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
      setPasskeyStatus("Passkey WebAuthn registada com sucesso no servidor.");
    } catch (err) {
      setPasskeyStatus(
        err instanceof Error
          ? `Não foi possível ativar Passkey neste ambiente (${err.message}). Podes configurar depois em Segurança.`
          : "Passkey indisponível neste dispositivo."
      );
    }
  }

  const progressPercent = Math.round((step / STEP_LABELS.length) * 100);

  if (loading) {
    return (
      <div className="relative isolate min-h-[100dvh] flex items-center justify-center p-6 text-white">
        <AuthBackdrop />
        <div className="w-full max-w-xl space-y-4">
          <div className="h-9 w-36 animate-pulse rounded-xl bg-white/10" />
          <div className="h-80 w-full animate-pulse rounded-[2rem] bg-white/[0.06] border border-white/10" />
        </div>
      </div>
    );
  }

  return (
    <div className="relative isolate min-h-[100dvh] flex flex-col text-white overflow-x-clip">
      <AuthBackdrop />

      {/* Top Bar */}
      <header className="relative z-10 border-b border-white/10 bg-[#07130F]/70 backdrop-blur-md">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <WalkLogo variant="light" size="sm" />
          <Link
            href="/app"
            className="text-xs sm:text-sm font-semibold text-white/70 hover:text-[#21F58A] transition-colors"
          >
            Retomar mais tarde
          </Link>
        </div>
      </header>

      <main className="relative z-10 flex-1 mx-auto w-full max-w-2xl px-4 sm:px-6 pt-7 sm:pt-10 pb-[max(2rem,env(safe-area-inset-bottom))]">
        {/* Progress Header — Big Tabular Number + Small Label Underneath */}
        <div className="mb-7 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1">
              <p className="font-mono text-3xl sm:text-4xl font-extrabold tracking-tight tabular-nums text-white leading-none">
                {step}/{STEP_LABELS.length}
              </p>
              <p className="text-xs text-white/65">
                Etapa {step} de {STEP_LABELS.length} · {STEP_LABELS[step - 1]}
              </p>
            </div>
            <div className="grid grid-cols-6 gap-1.5 sm:w-52" aria-hidden="true">
              {STEP_LABELS.map((label, idx) => (
                <div
                  key={label}
                  className={`h-1.5 rounded-full transition-colors duration-200 ${
                    idx + 1 < step
                      ? "bg-[#008542]"
                      : idx + 1 === step
                      ? "bg-[#21F58A]"
                      : "bg-white/12"
                  }`}
                />
              ))}
            </div>
          </div>

          <div
            className="h-1 w-full rounded-full bg-white/10 overflow-hidden"
            role="progressbar"
            aria-valuenow={progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Progresso do onboarding: ${progressPercent}%`}
          >
            <div
              className="h-full rounded-full bg-[#21F58A] transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        <motion.div
          key={step}
          initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="rounded-[2rem] border border-white/12 bg-[#0F0F0F]/75 backdrop-blur-xl p-6 sm:p-9 shadow-[0_24px_64px_rgba(0,0,0,0.48)] space-y-6"
        >
          {error && (
            <AuthFeedback
              tone="error"
              title="Não foi possível avançar"
              description={error}
            />
          )}

          {/* STEP 1 */}
          {step === 1 && (
            <div className="space-y-5">
              <WalkMascot size="md" />
              <div className="space-y-2">
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                  Configura a tua conta em 2 minutos.
                </h1>
                <p className="text-sm text-white/70 leading-relaxed">
                  O progresso fica guardado no servidor — se saíres a meio,
                  retomas exatamente onde paraste.
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 space-y-1.5 text-xs text-white/70 leading-relaxed">
                <p className="font-bold text-white">
                  Transparência do Ambiente de Demonstração
                </p>
                <p>
                  As tuas contas EUR, USD, GBP e MZN operam num ledger real de
                  dupla entrada com fundos sintéticos isolados. Não pedimos
                  documentos de identificação civil sem prestador KYC licenciado.
                </p>
              </div>
            </div>
          )}

          {/* STEP 2 */}
          {step === 2 && (
            <div className="space-y-5">
              <div className="space-y-1">
                <h1 className="text-2xl font-extrabold text-white">
                  Dados pessoais essenciais
                </h1>
                <p className="text-sm text-white/70">
                  Recolhemos apenas o mínimo indispensável para personalizar a
                  conta.
                </p>
              </div>
              <AuthField
                id="onb-fullname"
                label="Nome completo"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (error) setError(null);
                }}
                required
              />
              <AuthField
                id="onb-phone"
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
              <div className="space-y-1">
                <h1 className="text-2xl font-extrabold text-white">
                  País de residência e moeda principal
                </h1>
                <p className="text-sm text-white/70">
                  Escolhe a moeda de apresentação padrão do teu dashboard. Todas
                  as 4 moedas permanecem disponíveis.
                </p>
              </div>

              <AuthSelect
                id="onb-country"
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

              <div className="space-y-2">
                <span className="block text-xs font-semibold tracking-wide text-white/85">
                  Moeda principal de apresentação
                </span>
                <div className="grid grid-cols-2 gap-3">
                  {SUPPORTED_CURRENCIES.map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setDisplayCurrency(code)}
                      aria-pressed={displayCurrency === code}
                      className={`flex items-center gap-3 rounded-2xl border p-3.5 text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#21F58A] ${
                        displayCurrency === code
                          ? "border-[#21F58A]/70 bg-[#008542]/25 text-white"
                          : "border-white/12 bg-white/[0.03] text-white/80 hover:border-white/25"
                      }`}
                    >
                      <CurrencyBadge currency={code} size="sm" />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-white">{code}</p>
                        <p className="text-[11px] text-white/60 truncate">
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
              <div className="space-y-1">
                <h1 className="text-2xl font-extrabold text-white">
                  Verificação de e-mail e privacidade
                </h1>
                <p className="text-sm text-white/70">
                  Confirma o teu endereço de e-mail e ajusta as preferências de
                  consentimento.
                </p>
              </div>

              <div className="rounded-2xl border border-white/12 bg-white/[0.04] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-white truncate">
                    {user?.email}
                  </p>
                  <p className="text-xs text-white/65 mt-0.5">
                    {user?.emailVerified
                      ? "Endereço de e-mail verificado."
                      : "E-mail ainda pendente de verificação."}
                  </p>
                </div>
                {user?.emailVerified ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#21F58A]/30 bg-[#008542]/20 px-3 py-1 text-xs font-semibold text-[#21F58A] shrink-0">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Verificado
                  </span>
                ) : devVerifyToken ? (
                  <AuthButton
                    type="button"
                    size="md"
                    variant="secondary"
                    fullWidth={false}
                    loading={verifyingEmail}
                    onClick={handleVerifyEmailDev}
                  >
                    Verificar agora (Dev)
                  </AuthButton>
                ) : (
                  <span className="text-xs font-medium text-white/55 shrink-0">
                    Sem SMTP externo
                  </span>
                )}
              </div>

              <div className="space-y-3 pt-1">
                <label className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3.5 cursor-pointer hover:border-white/20 transition-colors">
                  <input
                    type="checkbox"
                    checked={analyticsConsent}
                    onChange={(e) => setAnalyticsConsent(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#008542]"
                  />
                  <span className="text-xs text-white/70 leading-relaxed">
                    <strong className="text-white block">
                      Métricas internas de qualidade
                    </strong>
                    Permitir registos técnicos anónimos para melhoria de
                    estabilidade.
                  </span>
                </label>

                <label className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3.5 cursor-pointer hover:border-white/20 transition-colors">
                  <input
                    type="checkbox"
                    checked={marketingConsent}
                    onChange={(e) => setMarketingConsent(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#008542]"
                  />
                  <span className="text-xs text-white/70 leading-relaxed">
                    <strong className="text-white block">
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
              <div className="space-y-1">
                <h1 className="text-2xl font-extrabold text-white">
                  Configuração de segurança
                </h1>
                <p className="text-sm text-white/70">
                  Define um limite diário inicial de transferências e prepara
                  uma Passkey WebAuthn se o teu dispositivo suportar.
                </p>
              </div>

              <div className="space-y-2.5 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="limit-range"
                    className="text-xs font-semibold text-white/80"
                  >
                    Limite diário de transferências (eq. EUR)
                  </label>
                  <span className="font-mono text-sm font-bold text-[#21F58A] tabular-nums">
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
                  className="w-full accent-[#008542]"
                />
              </div>

              <div className="rounded-2xl border border-white/12 bg-white/[0.04] p-4 space-y-3">
                <div className="flex items-start gap-3">
                  <Fingerprint
                    className="h-5 w-5 text-[#21F58A] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div className="text-xs text-white/70 leading-relaxed">
                    <p className="font-bold text-white">
                      Autenticação biométrica (WebAuthn / Passkeys)
                    </p>
                    <p className="mt-0.5">
                      Usa o autenticador nativo da plataforma quando suportado.
                      Nunca simulamos Face ID ou impressão digital falsos.
                    </p>
                  </div>
                </div>
                <AuthButton
                  type="button"
                  size="md"
                  variant="secondary"
                  fullWidth={false}
                  onClick={handleRegisterPasskey}
                >
                  Configurar Passkey neste dispositivo
                </AuthButton>
                {passkeyStatus && (
                  <p role="status" className="text-xs font-medium text-[#21F58A]">
                    {passkeyStatus}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* STEP 6 */}
          {step === 6 && (
            <div className="space-y-5">
              <div className="space-y-1">
                <h1 className="text-2xl font-extrabold text-white">
                  Tudo pronto para entrar na WALK
                </h1>
                <p className="text-sm text-white/70">
                  Revê o estado da tua conta antes de acederes ao dashboard.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 flex items-start gap-2.5">
                  <Globe2
                    className="h-4 w-4 text-[#21F58A] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-bold text-white">4 Contas Ativas</p>
                    <p className="text-white/65">
                      EUR, USD, GBP e MZN (principal: {displayCurrency})
                    </p>
                  </div>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 flex items-start gap-2.5">
                  <UserCheck
                    className="h-4 w-4 text-[#FBBF24] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-bold text-white">
                      Identidade: Modo Demo (Não Verificado)
                    </p>
                    <p className="text-white/65">
                      Verificação KYC real só ocorre com prestador regulado.
                    </p>
                  </div>
                </div>
              </div>

              <label className="flex items-start gap-3 rounded-2xl border border-[#21F58A]/30 bg-[#008542]/18 p-4 cursor-pointer">
                <input
                  type="checkbox"
                  checked={seedDemoFunds}
                  onChange={(e) => setSeedDemoFunds(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#008542]"
                />
                <span className="text-xs text-white/85 leading-relaxed">
                  <strong className="block text-sm text-white">
                    Creditar dotação inicial sintética de demonstração
                  </strong>
                  Se ativado, credita{" "}
                  {displayCurrency === "MZN"
                    ? "75.000,00 MZN"
                    : `1.500,00 ${displayCurrency}`}{" "}
                  fictícios para testares câmbio e transferências imediatamente.
                  Deixa desativado se quiseres explorar o estado de conta sem
                  saldo (0,00).
                </span>
              </label>

              <div className="flex items-center gap-2 text-xs text-white/60">
                <ShieldCheck
                  className="h-4 w-4 text-[#21F58A] shrink-0"
                  aria-hidden="true"
                />
                Podes alterar todas estas preferências posteriormente no teu
                Perfil.
              </div>
            </div>
          )}

          {/* Navigation Footer */}
          <div className="pt-5 border-t border-white/10 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3">
            {step > 1 ? (
              <AuthButton
                type="button"
                variant="secondary"
                size="md"
                fullWidth={false}
                disabled={saving}
                onClick={() => void persistStep(step - 1, false)}
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Anterior
              </AuthButton>
            ) : (
              <span className="hidden sm:block" />
            )}

            {step < 6 ? (
              <AuthButton
                type="button"
                size="md"
                fullWidth={false}
                loading={saving}
                onClick={() => void persistStep(step + 1, false)}
              >
                Guardar e continuar
              </AuthButton>
            ) : (
              <AuthButton
                type="button"
                size="md"
                fullWidth={false}
                loading={saving}
                onClick={() => void persistStep(6, true)}
              >
                Concluir e entrar no Dashboard
              </AuthButton>
            )}
          </div>
        </motion.div>
      </main>
    </div>
  );
}
