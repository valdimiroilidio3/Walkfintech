"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { WALK_BRAND_EMBLEM_PATH } from "@/components/brand/WalkBrandMark";
import { HeroCardShowcase } from "./HeroCardShowcase";
import { WALK_LANDING_TRANSITIONS } from "./landing-tokens";

/**
 * Redesigned WALK Fintech Landing Hero Section.
 * - Deep obsidian #080908 canvas with a subtle oversized WALK emblem watermark.
 * - Mobile-first visual order: Dark smartphone + Lime-green WALK card FIRST,
 *   followed by bold title, crisp description, and primary/secondary actions.
 * - Desktop adapts cleanly into a balanced 12-column editorial layout without
 *   over-scaling the card centerpiece.
 */
export function WalkHeroSection() {
  const prefersReducedMotion = useReducedMotion();

  return (
    <section
      aria-labelledby="walk-hero-heading"
      data-testid="walk-landing-hero"
      className="relative w-full max-w-full overflow-x-clip bg-[#080908] text-[#F5F7F6]"
    >
      {/* Subtle oversized WALK emblem watermark in the deep black background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden select-none"
      >
        <svg
          viewBox="0 0 400 400"
          fill="none"
          className="absolute left-1/2 top-1/2 h-[540px] w-[540px] sm:h-[680px] sm:w-[680px] lg:left-[68%] lg:h-[760px] lg:w-[760px] -translate-x-1/2 -translate-y-1/2 opacity-[0.04]"
        >
          <path
            d={WALK_BRAND_EMBLEM_PATH}
            fill="#B9F52F"
            fillRule="evenodd"
            clipRule="evenodd"
          />
        </svg>
      </div>

      <div className="relative z-10 mx-auto w-full max-w-[1200px] px-5 pb-16 pt-6 sm:px-8 sm:pb-20 sm:pt-10 lg:px-10 lg:pb-24 lg:pt-14">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Card + Dark Smartphone Showcase: FIRST on mobile, right column on desktop */}
          <div className="order-1 min-w-0 lg:order-2 lg:col-span-6">
            <HeroCardShowcase />
          </div>

          {/* Editorial Copy & CTAs: BELOW card on mobile, left column on desktop */}
          <div className="order-2 min-w-0 text-left lg:order-1 lg:col-span-6">
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.55,
                delay: 0.08,
                ease: WALK_LANDING_TRANSITIONS.cinematicEase,
              }}
            >
              <h1
                id="walk-hero-heading"
                className="text-[clamp(2.15rem,8.4vw,3.95rem)] font-bold leading-[1.05] tracking-[-0.035em] text-[#F5F7F6]"
              >
                Carrega a tua conta. Usa o cartão como qualquer outro.
              </h1>

              <p className="mt-5 max-w-[500px] text-[1rem] leading-[1.6] text-[#A4ACA8] sm:mt-6 sm:text-[1.125rem]">
                Cria e gere o teu cartão WALK diretamente na app. Descobre uma
                forma simples de acompanhar as tuas operações.
              </p>
            </motion.div>

            {/* Primary Lime-Green CTA + Secondary Charcoal CTA */}
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.55,
                delay: 0.16,
                ease: WALK_LANDING_TRANSITIONS.cinematicEase,
              }}
              className="mt-8 flex flex-col gap-3 sm:mt-9 sm:flex-row sm:items-center"
            >
              <Link
                href="/registar"
                className="inline-flex min-h-[54px] w-full sm:w-auto items-center justify-center rounded-full bg-[#B9F52F] px-8 text-[15px] font-semibold text-[#080908] shadow-[0_12px_32px_rgba(185,245,47,0.22)] transition-all duration-200 hover:bg-[#C9FA4E] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D2FF4C] focus-visible:ring-offset-2 focus-visible:ring-offset-[#080908]"
              >
                Obter o cartão
              </Link>

              <Link
                href="#como-funciona"
                className="inline-flex min-h-[54px] w-full sm:w-auto items-center justify-center rounded-full border border-white/[0.10] bg-[#1F2220] px-8 text-[15px] font-semibold text-[#F5F7F6] transition-all duration-200 hover:border-white/[0.22] hover:bg-[#2A2E2B] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9F52F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#080908]"
              >
                Como funciona
              </Link>
            </motion.div>

            {/* Discreet access links for returning users & demo exploration */}
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{
                duration: 0.5,
                delay: 0.24,
                ease: WALK_LANDING_TRANSITIONS.cinematicEase,
              }}
              className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-[#8E9792]"
            >
              <Link
                href="/entrar"
                className="inline-flex min-h-[36px] items-center font-medium text-[#C5CCC8] transition-colors hover:text-[#B9F52F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9F52F] rounded-md"
              >
                Já tens conta? Iniciar sessão
              </Link>
              <span aria-hidden="true" className="text-white/20">
                ·
              </span>
              <Link
                href="/entrar?demo=1"
                className="inline-flex min-h-[36px] items-center font-medium text-[#8E9792] transition-colors hover:text-[#F5F7F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9F52F] rounded-md"
              >
                Explorar conta demo
              </Link>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
