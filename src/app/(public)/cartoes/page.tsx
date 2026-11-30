import { Lock, Sliders, Smartphone, Shield } from "lucide-react";
import { HomeCardShowcase } from "@/components/public/HomeInteractiveShowcase";
import { PublicPageHero } from "@/components/public/PublicPageHero";

export const metadata = { title: "WALK Card" };

export default function CartoesPublicPage() {
  return (
    <div>
      <PublicPageHero
        eyebrow="WALK Card"
        title="Cartões físicos e virtuais"
        accent="com profundidade e controlo."
        description="Explora as cinco edições visuais WALK Forest, WALK Obsidian, WALK Emerald, WALK Pearl e WALK Pulse e gere limites, bloqueio instantâneo e canais de utilização na aplicação."
      />

      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-16">
        <HomeCardShowcase />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            {
              icon: Lock,
              title: "Bloqueio instantâneo",
              desc: "Congela e descongela qualquer cartão com efeito imediato no servidor.",
            },
            {
              icon: Sliders,
              title: "Limites configuráveis",
              desc: "Define tetos diários e mensais independentes para cada cartão virtual ou físico.",
            },
            {
              icon: Shield,
              title: "Dados nunca expostos",
              desc: "Números completos e códigos CVV nunca são armazenados ou exibidos em texto simples.",
            },
            {
              icon: Smartphone,
              title: "Carteiras digitais",
              desc: "Integração futura com Apple Pay e Google Pay sujeita a programa de emissão elegível — não simulada.",
            },
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-walk-border bg-white p-5 shadow-walk-xs"
            >
              <div className="h-10 w-10 rounded-xl bg-walk-green-soft text-walk-forest flex items-center justify-center">
                <item.icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-walk-ink">
                {item.title}
              </h3>
              <p className="mt-1.5 text-sm text-walk-ink-secondary leading-relaxed">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
