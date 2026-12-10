"use client";

import { useRef } from "react";
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "framer-motion";
import { ArrowLeftRight, CreditCard, Globe, Layers } from "lucide-react";
import { EditorialReveal } from "./WalkBelowHeroMotion";
import { MotionCountUp } from "../motion/WalkMotionPrimitives";
import { WALK_MOTION } from "../motion/walk-motion-system";

type PlatformPillar = {
  icon: typeof Globe;
  key: string;
  countTarget?: number;
  countSuffix?: string;
  staticValue?: string;
  label: string;
};

const VERIFIED_PLATFORM_PILLARS: readonly PlatformPillar[] = [
  {
    icon: Globe,
    key: "4 moedas",
    countTarget: 4,
    countSuffix: " moedas",
    label: "EUR, USD, GBP e MZN",
  },
  {
    icon: CreditCard,
    key: "3 formatos",
    countTarget: 3,
    countSuffix: " formatos",
    label: "Físico, virtual e descartável",
  },
  {
    icon: Layers,
    key: "Dupla entrada",
    staticValue: "Dupla entrada",
    label: "Ledger contabilístico real",
  },
  {
    icon: ArrowLeftRight,
    key: "60s",
    countTarget: 60,
    countSuffix: "s",
    label: "Cotações de câmbio validadas",
  },
] as const;

/**
 * Section A — Architectural Transition Bridge after the Hero.
 * Seamlessly shifts from the deep obsidian #050505 Hero surface into the
 * luminous light #F4F6F5 editorial canvas via a scroll-linked WALK green
 * horizon curve, layered reveals, and viewport-triggered verified counters.
 */
export function WalkTransitionStrip() {
  const prefersReducedMotion = useReducedMotion();
  const sectionRef = useRef<HTMLElement | null>(null);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start end", "center center"],
  });

  const arcDraw = useTransform(scrollYProgress, [0, 1], [0.25, 1]);
  const horizonY = useTransform(scrollYProgress, [0, 1], [36, -24]);
  const cardsY = useTransform(scrollYProgress, [0, 1], [24, 0]);

  return (
    <section
      ref={sectionRef}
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
              "linear-gradient(180deg, #050505 0%, #070E0A 32%, #0A1710 68%, #0D1F15 100%)",
          }}
        />
        {/* Crisp scroll-linked luminous green architectural horizon arc with parallax */}
        <motion.svg
          style={prefersReducedMotion ? undefined : { y: horizonY }}
          viewBox="0 0 1440 220"
          fill="none"
          preserveAspectRatio="none"
          className="absolute inset-x-0 top-[18%] h-[170px] w-full"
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
              <stop offset="50%" stopColor="#B9FF00" stopOpacity="0.80" />
              <stop offset="72%" stopColor="#00F58A" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#050505" stopOpacity="0" />
            </linearGradient>
          </defs>
          <motion.path
            d="M0 140 Q 720 12 1440 140"
            stroke="url(#walk-horizon-stroke)"
            strokeWidth="1.9"
            style={prefersReducedMotion ? undefined : { pathLength: arcDraw }}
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
        </motion.svg>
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
                {VERIFIED_PLATFORM_PILLARS.map((item, idx) => {
                  const Icon = item.icon;
                  return (
                    <EditorialReveal
                      key={item.key}
                      delay={0.05 + idx * WALK_MOTION.stagger.tight}
                      y={10}
                    >
                      <div className="group flex items-start gap-3 transition-transform duration-200 hover:-translate-y-0.5">
                        <span
                          className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#080A08] text-[#B9FF00] transition-transform duration-200 group-hover:scale-105"
                          aria-hidden="true"
                        >
                          <Icon className="h-4 w-4" strokeWidth={2} />
                        </span>
                        <div className="min-w-0">
                          <dd className="text-base sm:text-[1.08rem] font-bold tracking-[-0.02em] text-[#141716] tabular-nums">
                            {item.countTarget !== undefined ? (
                              <MotionCountUp
                                target={item.countTarget}
                                suffix={item.countSuffix}
                              />
                            ) : (
                              item.staticValue
                            )}
                          </dd>
                          <dt className="mt-0.5 text-[12px] leading-snug text-[#56615B]">
                            {item.label}
                          </dt>
                        </div>
                      </div>
                    </EditorialReveal>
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
