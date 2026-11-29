import Link from "next/link";
import { Check, Info } from "lucide-react";
import { PublicPageHero } from "@/components/public/PublicPageHero";

export const metadata = { title: "Preços e Planos" };

const PLANS = [
  {
    name: "WALK Standard",
    price: "0 €",
    period: "/mês (conceito)",
    desc: "Para começar a gerir contas em EUR, USD, GBP e MZN com controlo total.",
    features: [
      "Contas multimoeda (EUR, USD, GBP, MZN)",
      "Conversão transparente com spread 0,25% + comissão 0,05%",
      "Cartões virtuais em ambiente demo",
      "Orçamentos mensais e exportação CSV/JSON",
    ],
    highlighted: false,
  },
  {
    name: "WALK Plus",
    price: "4,90 €",
    period: "/mês (conceito)",
    desc: "Limites mensais superiores e personalização do cartão conceptual WALK Plus.",
    features: [
      "Tudo no plano Standard",
      "Configurador de cartão WALK Plus",
      "Controlo avançado de orçamentos por moeda",
      "Suporte prioritário na aplicação",
    ],
    highlighted: false,
  },
  {
    name: "WALK Premium",
    price: "9,90 €",
    period: "/mês (conceito)",
    desc: "Concebido para quem viaja e movimenta múltiplas divisas regularmente.",
    features: [
      "Tudo no plano Plus",
      "Conceito WALK Premium em metal escovado",
      "Modo viagem e monitorização internacional",
      "Limites diários expandidos configuráveis",
    ],
    highlighted: true,
  },
  {
    name: "WALK Black",
    price: "24,90 €",
    period: "/mês (conceito)",
    desc: "Experiência exclusiva de marca com acabamentos WALK Dark e WALK Black.",
    features: [
      "Tudo no plano Premium",
      "Conceitos WALK Dark & WALK Black",
      "Múltiplos cartões virtuais dedicados",
      "Relatórios financeiros detalhados",
    ],
    highlighted: false,
  },
];

export default function PrecosPublicPage() {
  return (
    <div>
      <PublicPageHero
        eyebrow="Preços & Planos"
        title="Estrutura de planos"
        accent="clara e configurável."
        description="Compara a proposta de planos conceptuais da WALK. No ambiente de demonstração atual, todas as funcionalidades implementadas estão acessíveis gratuitamente para teste."
      />

      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-10">
        <div className="rounded-2xl border border-walk-border bg-walk-info-bg/70 p-4 flex items-start gap-3 text-xs text-walk-info">
          <Info className="h-4 w-4 shrink-0 mt-0.5" />
          <p>
            Os valores e níveis apresentados são propostas comerciais conceptuais
            sujeitas a aprovação final. Não existe cobrança de subscrição neste
            ambiente de demonstração.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {PLANS.map((plan) => (
            <div
              key={plan.name}
              className={`rounded-2xl border p-6 flex flex-col justify-between ${
                plan.highlighted
                  ? "border-walk-green bg-walk-forest text-white shadow-walk-lg"
                  : "border-walk-border bg-white text-walk-ink shadow-walk-xs"
              }`}
            >
              <div>
                <p
                  className={`text-xs font-semibold uppercase tracking-wider ${
                    plan.highlighted ? "text-[#7CE0AA]" : "text-walk-green"
                  }`}
                >
                  {plan.name}
                </p>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className="text-3xl font-extrabold tabular-nums">
                    {plan.price}
                  </span>
                  <span
                    className={`text-xs ${
                      plan.highlighted ? "text-white/65" : "text-walk-ink-muted"
                    }`}
                  >
                    {plan.period}
                  </span>
                </div>
                <p
                  className={`mt-3 text-sm leading-relaxed ${
                    plan.highlighted
                      ? "text-white/80"
                      : "text-walk-ink-secondary"
                  }`}
                >
                  {plan.desc}
                </p>

                <ul className="mt-6 space-y-2.5 text-sm">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5">
                      <Check
                        className={`h-4 w-4 shrink-0 mt-0.5 ${
                          plan.highlighted ? "text-[#7CE0AA]" : "text-walk-green"
                        }`}
                      />
                      <span
                        className={
                          plan.highlighted
                            ? "text-white/90"
                            : "text-walk-ink-secondary"
                        }
                      >
                        {f}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                href="/registar"
                className={`mt-8 flex h-11 items-center justify-center rounded-xl text-sm font-semibold transition-colors ${
                  plan.highlighted
                    ? "bg-walk-green text-white hover:bg-walk-green-hover"
                    : "bg-walk-surface-alt text-walk-ink hover:bg-walk-muted border border-walk-border"
                }`}
              >
                Experimentar em Demo
              </Link>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
