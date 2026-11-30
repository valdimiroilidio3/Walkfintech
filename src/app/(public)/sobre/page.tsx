import { WalkBrandCatalog } from "@/components/brand/WalkBrandCatalog";
import { PublicPageHero } from "@/components/public/PublicPageHero";

export const metadata = { title: "Sobre a WALK" };

export default function SobrePublicPage() {
  return (
    <div>
      <PublicPageHero
        eyebrow="Sobre a WALK"
        title="Money without borders."
        accent="Engenharia financeira com rigor."
        description="A WALK nasce com a ambição de simplificar a vida financeira internacional, ligando a Europa, Moçambique e grandes divisas globais através de software claro, seguro e transparente."
      />

      <section className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-16">
        <div className="space-y-4">
          <h2 className="text-2xl font-bold text-walk-ink">Os nossos princípios</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {[
              {
                title: "Clareza absoluta",
                desc: "Taxas, comissões, estados de operação e limites são sempre visíveis antes de qualquer confirmação.",
              },
              {
                title: "Integridade antes de estética",
                desc: "Cada número apresentado no dashboard deriva de registos contabilísticos equilibrados, nunca de valores inventados.",
              },
              {
                title: "Honestidade operacional",
                desc: "Distinguimos rigorosamente o que funciona em ambiente de demonstração do que exige licenciamento e parceiros financeiros.",
              },
              {
                title: "Experiência mobile-first",
                desc: "Desenhada para ser rápida e natural num telemóvel e poderosa num ecrã desktop.",
              },
            ].map((p) => (
              <div
                key={p.title}
                className="rounded-2xl border border-walk-border bg-white p-6 shadow-walk-xs"
              >
                <h3 className="text-base font-bold text-walk-ink">{p.title}</h3>
                <p className="mt-2 text-sm text-walk-ink-secondary leading-relaxed">
                  {p.desc}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="pt-8 border-t border-walk-border">
          <WalkBrandCatalog />
        </div>
      </section>
    </div>
  );
}
