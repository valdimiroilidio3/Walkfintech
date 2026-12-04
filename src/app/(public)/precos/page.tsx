import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, Info } from "lucide-react";
import { CARD_PLAN_LIST } from "@/lib/card-catalog";
import { formatMinorMoney } from "@/lib/money";

export const metadata: Metadata = {
  title: "Preços e Planos",
  description:
    "Planos transparentes WALK (referência Portugal): Standard (0 €/mês), Plus (3,99 €/mês), Premium (9,99 €/mês), Metal (17,99 €/mês), Ultra (55 €/mês) e Edições Especiais, mais tabela transparente de personalização de cartões.",
};

export default function PrecosPage() {
  return (
    <div className="bg-walk-bg">
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-14 pb-20 space-y-14">
        <div className="max-w-3xl">
          <span className="inline-flex items-center rounded-full bg-walk-green/10 border border-walk-green/25 px-3 py-1 text-xs font-semibold text-walk-green-text">
            Preçário transparente · Referência Portugal
          </span>
          <h1 className="mt-4 text-4xl sm:text-5xl font-extrabold tracking-tight text-walk-ink">
            Planos claros para cada cartão e nível de personalização.
          </h1>
          <p className="mt-4 text-lg text-walk-ink-secondary leading-relaxed">
            Desde o plano Standard gratuito até ao cartão Metal em aço inoxidável,
            Ultra revestido a platina e Edições Especiais temáticas. Sem taxas
            escondidas: vês o valor exato antes de confirmar na app.
          </p>
        </div>

        {/* Plan Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {CARD_PLAN_LIST.map((plan) => (
            <div
              key={plan.id}
              className={`rounded-3xl border p-6 flex flex-col justify-between transition-shadow hover:shadow-walk-md ${
                plan.highlighted
                  ? "border-walk-green bg-walk-surface ring-2 ring-walk-green/25"
                  : "border-walk-border bg-walk-surface"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-xl font-extrabold text-walk-ink">
                    {plan.name}
                  </h2>
                  {plan.highlighted && (
                    <span className="rounded-full bg-walk-green px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                      Mais popular
                    </span>
                  )}
                </div>

                <p className="mt-3 text-3xl font-extrabold font-mono text-walk-ink">
                  {plan.billingLabel}
                </p>
                <p className="mt-1 text-xs font-semibold text-walk-green-text">
                  {plan.materialSummary}
                </p>
                <p className="mt-3 text-xs text-walk-ink-secondary leading-relaxed">
                  {plan.tagline}
                </p>

                <ul className="mt-5 space-y-2.5 text-xs text-walk-ink">
                  {plan.highlights.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check className="h-4 w-4 text-walk-green shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-6 pt-4 border-t border-walk-border space-y-2">
                <Link
                  href="/entrar?next=/app/cartoes"
                  className={`w-full inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-semibold transition-colors ${
                    plan.highlighted
                      ? "bg-walk-green text-white hover:bg-walk-green-hover"
                      : "bg-walk-ink text-white hover:opacity-90"
                  }`}
                >
                  Escolher {plan.name} <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>

        {/* Transparent Card Issuance & Personalization Fee Table */}
        <div className="rounded-3xl border border-walk-border bg-walk-surface overflow-hidden">
          <div className="p-6 border-b border-walk-border">
            <h2 className="text-xl font-extrabold text-walk-ink">
              Tabela de emissão e personalização de cartões
            </h2>
            <p className="mt-1 text-xs text-walk-ink-secondary">
              Todos os planos suportam redes Visa e Mastercard, cartões virtuais
              descartáveis gratuitos e alteração livre de cores no Cartão Clássico.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-walk-surface-alt border-b border-walk-border text-walk-ink-muted uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="py-3.5 px-5">Plano</th>
                  <th className="py-3.5 px-4">Físico</th>
                  <th className="py-3.5 px-4">Virtual</th>
                  <th className="py-3.5 px-4">Descartável</th>
                  <th className="py-3.5 px-4">Nome gravado</th>
                  <th className="py-3.5 px-4">Ícone</th>
                  <th className="py-3.5 px-5">Imagem completa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-walk-border text-walk-ink">
                {CARD_PLAN_LIST.map((p) => (
                  <tr key={p.id} className="hover:bg-walk-surface-alt/50">
                    <td className="py-3.5 px-5 font-bold">
                      {p.name}{" "}
                      <span className="font-mono font-normal text-walk-ink-muted">
                        ({p.billingLabel})
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-mono">
                      {p.issuancePhysicalEurMinor === 0
                        ? "Incluído"
                        : formatMinorMoney(p.issuancePhysicalEurMinor, "EUR")}
                    </td>
                    <td className="py-3.5 px-4 font-mono">
                      {p.issuanceVirtualEurMinor === 0
                        ? "Grátis"
                        : formatMinorMoney(p.issuanceVirtualEurMinor, "EUR")}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-walk-green-text font-semibold">
                      Grátis
                    </td>
                    <td className="py-3.5 px-4 font-mono">
                      {p.customTextFeeEurMinor === 0
                        ? "Incluído"
                        : formatMinorMoney(p.customTextFeeEurMinor, "EUR")}
                    </td>
                    <td className="py-3.5 px-4 font-mono">
                      {p.customIconFeeEurMinor === 0
                        ? "Incluído"
                        : formatMinorMoney(p.customIconFeeEurMinor, "EUR")}
                    </td>
                    <td className="py-3.5 px-5 font-mono">
                      {p.customImageFeeEurMinor === 0
                        ? "Incluído"
                        : formatMinorMoney(p.customImageFeeEurMinor, "EUR")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Honest Transparency Banner */}
        <div className="rounded-2xl border border-walk-border bg-walk-info-bg/50 p-5 flex items-start gap-3 text-xs text-walk-ink-secondary leading-relaxed">
          <Info className="h-4 w-4 text-walk-info shrink-0 mt-0.5" />
          <p>
            <strong className="text-walk-ink">
              Transparência de demonstração WALK:
            </strong>{" "}
            os valores acima são referência conceptual inspirada no mercado
            europeu (Portugal) e são aplicados de forma real dentro do ledger de
            demonstração WALK para testar emissão, upgrades e personalização de
            cartões. Não há cobrança bancária real nem concessão de crédito real.
          </p>
        </div>
      </section>
    </div>
  );
}
