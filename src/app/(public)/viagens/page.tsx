import { Compass, CreditCard, Globe2, RefreshCw } from "lucide-react";
import { PublicPageHero } from "@/components/public/PublicPageHero";

export const metadata = { title: "Viagens e Utilização Internacional" };

export default function ViagensPublicPage() {
  return (
    <div>
      <PublicPageHero
        eyebrow="Viagens & Internacional"
        title="Feita para quem vive e trabalha"
        accent="entre mercados."
        description="Mantém saldos em EUR, USD, GBP e MZN, ativa o modo viagem na aplicação e controla pagamentos internacionais por cartão em segundos."
      />

      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              icon: Globe2,
              title: "Saldos locais preparados",
              desc: "Converte antecipadamente para a moeda do destino com custos transparentes.",
            },
            {
              icon: Compass,
              title: "Modo Viagem",
              desc: "Seleciona o país e moeda de destino para monitorizar gastos em moeda estrangeira.",
            },
            {
              icon: CreditCard,
              title: "Controlo internacional",
              desc: "Ativa ou desativa pagamentos no estrangeiro e levantamentos ATM por cartão.",
            },
            {
              icon: RefreshCw,
              title: "Conversor instantâneo",
              desc: "Estima custos em viagem usando taxas de referência explícitas sem surpresas ocultas.",
            },
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-walk-border bg-white p-6 shadow-walk-xs"
            >
              <div className="h-10 w-10 rounded-xl bg-walk-green-soft text-walk-forest flex items-center justify-center">
                <item.icon className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-base font-bold text-walk-ink">{item.title}</h2>
              <p className="mt-2 text-sm text-walk-ink-secondary leading-relaxed">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
