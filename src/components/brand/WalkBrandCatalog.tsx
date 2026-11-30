import { WalkBrandMark, type WalkBrandMarkVariant } from "./WalkBrandMark";
import { WalkLogo } from "./WalkLogo";
import {
  WALK_ICON_CATALOG_META,
  WALK_ICON_NAMES,
  WalkIcon,
} from "./WalkIcon";

const BRAND_MARK_VARIANTS: Array<{
  variant: WalkBrandMarkVariant;
  title: string;
  usage: string;
  darkBg: boolean;
}> = [
  {
    variant: "primary",
    title: "Principal",
    usage: "Identidade primária sobre fundos claros",
    darkBg: false,
  },
  {
    variant: "negative",
    title: "Negativa",
    usage: "Alto contraste sobre fundos verde floresta e preto",
    darkBg: true,
  },
  {
    variant: "avatar",
    title: "Avatar / App",
    usage: "Símbolo compacto em contentor para avatares e ícones",
    darkBg: false,
  },
  {
    variant: "mono",
    title: "Monocromática",
    usage: "Impressão, relevo, comprovativos e carimbos",
    darkBg: false,
  },
  {
    variant: "compact",
    title: "Simplificada",
    usage: "Legibilidade otimizada entre 16px e 20px",
    darkBg: false,
  },
  {
    variant: "card",
    title: "Superfície de cartão",
    usage: "Gravação ótica em cartões 3D e chip metálico",
    darkBg: true,
  },
];

/**
 * Visual catalog showcasing the WALK Brand Mark family and all 13 functional
 * icons across light and dark surfaces.
 */
export function WalkBrandCatalog() {
  return (
    <div className="space-y-10">
      {/* Brand Mark Variants */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#008542]">
              Identidade vetorial WALK
            </p>
            <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#0F0F0F]">
              Símbolo geométrico e variantes da marca
            </h2>
          </div>
          <div className="inline-flex items-center gap-3 rounded-2xl border border-[#DCE2DF] bg-white px-4 py-2.5 shadow-walk-xs">
            <WalkBrandMark variant="primary" size="sm" decorative />
            <WalkLogo variant="dark" size="sm" />
          </div>
        </div>

        <p className="max-w-3xl text-sm text-[#48524D] leading-relaxed">
          Construído sobre uma grelha arquitetónica de 32×32, o símbolo WALK
          combina dois vetores cinéticos interligados por um nó de circulação
          comum — comunicando movimento, ligação internacional e fluidez
          financeira mesmo sem o logótipo completo.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {BRAND_MARK_VARIANTS.map((item) => (
            <div
              key={item.variant}
              className="rounded-2xl border border-[#DCE2DF] bg-white p-4 shadow-walk-xs flex flex-col justify-between gap-4"
            >
              <div
                className={`h-24 rounded-xl flex items-center justify-center ${
                  item.darkBg
                    ? "bg-[#003328] text-white"
                    : "bg-[#F4F7F5] text-[#0F0F0F]"
                }`}
              >
                <WalkBrandMark
                  variant={item.variant}
                  size={item.variant === "compact" ? 24 : 44}
                  label={`Símbolo WALK — ${item.title}`}
                />
              </div>
              <div>
                <p className="text-sm font-bold text-[#0F0F0F]">{item.title}</p>
                <p className="mt-0.5 text-xs text-[#48524D] leading-relaxed">
                  {item.usage}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Functional Icons Family */}
      <div className="space-y-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#008542]">
            Família de ícones funcionais
          </p>
          <h3 className="mt-1 text-xl sm:text-2xl font-bold tracking-tight text-[#0F0F0F]">
            13 ícones vetoriais em grelha 24×24 (traço 1.75px)
          </h3>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
          {WALK_ICON_NAMES.map((name) => {
            const meta = WALK_ICON_CATALOG_META[name];
            return (
              <div
                key={name}
                className="rounded-2xl border border-[#DCE2DF] bg-white p-3.5 shadow-walk-xs flex flex-col gap-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#F4F7F5] text-[#003328]">
                    <WalkIcon name={name} size={20} />
                  </span>
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#0F0F0F] text-white">
                    <WalkIcon name={name} size={16} />
                  </span>
                </div>
                <div>
                  <p className="text-xs font-bold text-[#0F0F0F] leading-snug">
                    {meta.label}
                  </p>
                  <p className="mt-0.5 font-mono text-[10px] text-[#69746E]">
                    {name}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
