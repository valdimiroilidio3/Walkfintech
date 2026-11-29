"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Download, Save, ShieldCheck, User } from "lucide-react";
import { useAppContext } from "@/components/app/AppContext";
import { AlertBanner, Button, Card, Input, StatusBadge } from "@/components/ui/primitives";
import { SUPPORTED_CURRENCIES, type CurrencyCode } from "@/lib/types";

export default function PerfilAppPage() {
  const { user, setUser } = useAppContext();

  const [fullName, setFullName] = useState(user.fullName);
  const [phone, setPhone] = useState(user.phone || "");
  const [country, setCountry] = useState(user.country);
  const [displayCurrency, setDisplayCurrency] = useState<CurrencyCode>(
    user.displayCurrency
  );
  const [hideBalancesDefault, setHideBalancesDefault] = useState(
    user.hideBalancesDefault
  );
  const [marketingConsent, setMarketingConsent] = useState(
    user.marketingConsent
  );
  const [analyticsConsent, setAnalyticsConsent] = useState(
    user.analyticsConsent
  );

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          phone: phone || null,
          country,
          displayCurrency,
          hideBalancesDefault,
          marketingConsent,
          analyticsConsent,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setUser(data.user);
      setFeedback("Preferências de perfil guardadas com sucesso.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao atualizar perfil.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-walk-ink">
          Perfil e preferências
        </h1>
        <p className="text-sm text-walk-ink-secondary mt-0.5">
          Gere dados da conta, moeda de apresentação, privacidade e portabilidade de
          dados.
        </p>
      </div>

      {error && <AlertBanner tone="danger" title="Erro" description={error} />}
      {feedback && (
        <AlertBanner tone="success" title="Guardado" description={feedback} />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <Card className="lg:col-span-7 p-6">
          <form onSubmit={handleSave} className="space-y-5">
            <h2 className="text-base font-bold text-walk-ink flex items-center gap-2">
              <User className="h-4 w-4 text-walk-green" /> Dados pessoais
            </h2>

            <Input
              label="Nome completo"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />

            <Input
              label="E-mail"
              value={user.email}
              disabled
              hint={
                user.emailVerified
                  ? "Endereço verificado."
                  : "Endereço pendente de verificação."
              }
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Telemóvel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+351 910 000 000"
              />
              <Input
                label="País de residência"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-walk-ink-secondary">
                Moeda principal de apresentação
              </label>
              <select
                value={displayCurrency}
                onChange={(e) =>
                  setDisplayCurrency(e.target.value as CurrencyCode)
                }
                className="w-full h-11 rounded-xl border border-walk-border-strong bg-white px-3.5 text-sm"
              >
                {SUPPORTED_CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="pt-3 border-t border-walk-border space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-walk-ink-muted">
                Privacidade e consentimentos
              </p>

              <label className="flex items-start gap-3 text-xs text-walk-ink-secondary cursor-pointer">
                <input
                  type="checkbox"
                  checked={hideBalancesDefault}
                  onChange={(e) => setHideBalancesDefault(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-walk-green"
                />
                <span>
                  <strong className="text-walk-ink block">
                    Ocultar saldos ao abrir a aplicação
                  </strong>
                  Inicia cada sessão com os montantes mascarados por privacidade.
                </span>
              </label>

              <label className="flex items-start gap-3 text-xs text-walk-ink-secondary cursor-pointer">
                <input
                  type="checkbox"
                  checked={analyticsConsent}
                  onChange={(e) => setAnalyticsConsent(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-walk-green"
                />
                <span>
                  <strong className="text-walk-ink block">
                    Diagnóstico e qualidade
                  </strong>
                  Permitir métricas técnicas internas para estabilidade.
                </span>
              </label>

              <label className="flex items-start gap-3 text-xs text-walk-ink-secondary cursor-pointer">
                <input
                  type="checkbox"
                  checked={marketingConsent}
                  onChange={(e) => setMarketingConsent(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-walk-green"
                />
                <span>
                  <strong className="text-walk-ink block">
                    Comunicações de produto
                  </strong>
                  Receber novidades sobre novas funcionalidades WALK.
                </span>
              </label>
            </div>

            <Button type="submit" loading={saving}>
              <Save className="h-4 w-4" /> Guardar alterações
            </Button>
          </form>
        </Card>

        <div className="lg:col-span-5 space-y-6">
          <Card className="p-6 space-y-4">
            <h2 className="text-base font-bold text-walk-ink flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-walk-green" /> Estado da conta
            </h2>
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-walk-ink-secondary">Ambiente</span>
                <StatusBadge tone="info">Modo Demo Isolado</StatusBadge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-walk-ink-secondary">Verificação KYC</span>
                <StatusBadge tone="warning">Não verificado (Demo)</StatusBadge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-walk-ink-secondary">Onboarding</span>
                <StatusBadge tone={user.onboardingCompleted ? "success" : "warning"}>
                  {user.onboardingCompleted
                    ? "Concluído"
                    : `Etapa ${user.onboardingStep}/6`}
                </StatusBadge>
              </div>
            </div>
            <Link
              href="/onboarding"
              className="inline-flex h-9 items-center rounded-lg border border-walk-border-strong px-3.5 text-xs font-semibold text-walk-ink hover:bg-walk-surface-alt"
            >
              Rever etapas do onboarding
            </Link>
          </Card>

          <Card className="p-6 space-y-3">
            <h2 className="text-base font-bold text-walk-ink">
              Portabilidade & Retenção de Dados
            </h2>
            <p className="text-xs text-walk-ink-secondary leading-relaxed">
              Descarrega uma cópia estruturada em JSON do teu perfil, contas,
              movimentos, beneficiários, cartões e eventos de segurança.
            </p>
            <a
              href="/api/profile/export"
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-walk-forest px-4 text-xs font-semibold text-white hover:bg-walk-forest-light"
            >
              <Download className="h-4 w-4" /> Exportar os meus dados (.json)
            </a>
          </Card>
        </div>
      </div>
    </div>
  );
}
