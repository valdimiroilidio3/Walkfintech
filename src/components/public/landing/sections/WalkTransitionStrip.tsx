"use client";

import { motion, useReducedMotion } from "framer-motion";
import { ArrowLeftRight, CreditCard, Globe, Layers } from "lucide-react";
import { EditorialReveal } from "./WalkBelowHeroMotion";

const VERIFIED_PLATFORM_PILLARS = [
  {
    icon: Globe,
    value: "4 moedas",
    label: "EUR, USD, GBP e MZN",
  },
  {
    icon: CreditCard,
    value: "3 formatos",
    label: "Físico, virtual e descartável",
  },
  {
    icon: Layers,
    value: "Dupla entrada",
    label: "Ledger contabilístico real",
  },
  {
    icon: ArrowLeftRight,
    value: "60s",
    label: "Cotações de câmbio validadas",
  },
] as const;

/**
 * Section A — Architectural Transition Bridge after the Hero.
 * Seamlessly shifts from the deep obsidian #050505 Hero surface into the
 * luminous light #F4F6F5 editorial canvas via a subtle WALK green horizon curve
 * and a floating sculptural strip of verified platform capabilities.
 */
export function WalkTransitionStrip() {
  const prefersReducedMotion = useReducedMotion();

  return (
    <section
      aria-label="Arquitetura e indicadores da plataforma WALK"
      data-testid="walk-section-transition"
      className="relative w-full max-w-full overflow-x-clip"
    >
      {/* Seamless Obsidian (#050505) -> Luminous Light (#F4F6F5) surface transition */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 select-none"
      >
        <div
          className="h-full w-full"
          style={{
            background:
              "linear-gradient(180deg, #050505 0%, #050505 42%, #0B150E 52%, #E8EEE9 64%, #F4F6F5 74%, #F4F6F5 100%)",
          }}
        />
        {/* Crisp subtle luminous green architectural horizon arc (pure SVG, zero CSS blur halos) */}
        <svg
          viewBox="0 0 1440 220"
          fill="none"
          preserveAspectRatio="none"
          className="absolute inset-x-0 top-[24%] h-[150px] w-full"
        >
          <defs>
            <linearGradient
              id="walk-horizon-stroke"
              x1="0%"
              y1="0%"
              x2="100%"
              y2="0%"
            >
              <stop offset="0%" stopColor="#050505" stopOpacity="0" />
              <stop offset="28%" stopColor="#00F58A" stopOpacity="0.45" />
              <stop offset="50%" stopColor="#B7FF32" stopOpacity="0.72" />
              <stop offset="72%" stopColor="#00F58A" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#050505" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M0 140 Q 720 12 1440 140"
            stroke="url(#walk-horizon-stroke)"
            strokeWidth="1.75"
          />
          {!prefersReducedMotion && (
            <motion.path
              d="M0 140 Q 720 12 1440 140"
              stroke="#B9FF00"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeDasharray="96 1500"
              animate={{ strokeDashoffset: [1596, 0] }}
              transition={{
                duration: 6.5,
                repeat: Infinity,
                ease: "linear",
              }}
            />
          )}
        </svg>
      </div>

      <div className="relative z-10 mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8 pt-4 pb-6 sm:pt-5 sm:pb-8">
        <EditorialReveal y={14}>
          <div className="rounded-[24px] border border-[#DCE2DF] bg-[#FAFBF9] px-5 py-5 sm:px-8 sm:py-6 shadow-[0_20px_54px_rgba(5,12,8,0.12)]">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
              <div className="lg:max-w-[260px] lg:border-r lg:border-[#E3E8E5] lg:pr-7">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#006B35]">
                  Arquitetura WALK
                </p>
                <p className="mt-1.5 text-sm font-semibold leading-snug text-[#141716]">
                  Infraestrutura transparente pensada para controlo diário.
                </p>
              </div>

              <dl className="grid flex-1 grid-cols-2 gap-x-5 gap-y-5 sm:grid-cols-4 sm:gap-x-6">
                {VERIFIED_PLATFORM_PILLARS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.value}
                      className="group flex items-start gap-3 transition-transform duration-200 hover:-translate-y-0.5"
                    >
                      <span
                        className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#080A08] text-[#B9FF00] transition-transform duration-200 group-hover:scale-105"
                        aria-hidden="true"
                      >
                        <Icon className="h-4 w-4" strokeWidth={2} />
                      </span>
                      <div className="min-w-0">
                        <dd className="text-base sm:text-[1.08rem] font-bold tracking-[-0.02em] text-[#141716] tabular-nums">
                          {item.value}
                        </dd>
                        <dt className="mt-0.5 text-[12px] leading-snug text-[#56615B]">
                          {item.label}
                        </dt>
                      </div>
                    </div>
                  );
                })}
              </dl>
            </div>
          </div>
        </EditorialReveal>
      </div>
    </section>
  );
}
