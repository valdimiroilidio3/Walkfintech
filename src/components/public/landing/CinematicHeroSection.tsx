"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, PlayCircle } from "lucide-react";
import { CinematicHeroBackdrop } from "./CinematicHeroBackdrop";
import { HeroDualPhonesStage } from "./HeroDualPhonesStage";
import {
  FeatureCard,
  PrimaryButton,
  SecondaryButton,
} from "./LandingButtons";
import {
  HERO_BENEFITS,
  WALK_LANDING_TRANSITIONS,
} from "./landing-tokens";

/**
 * Premium Cinematic Hero Section for WALK Fintech.
 * Mobile-first with safe-area padding, balanced desktop 12-column editorial
 * layout, dual overlapping interactive smartphones, clear value proposition,
 * 4 honest product benefit cards, and 3 real conversion paths.
 */
export function CinematicHeroSection() {
  const prefersReducedMotion = useReducedMotion();

  return (
    <section
      aria-labelledby="walk-hero-heading"
      className="relative overflow-x-clip bg-[#020806] text-[#F5F8F6]"
    >
      <CinematicHeroBackdrop />

      <div className="relative z-10 mx-auto max-w-[1200px] px-4 pb-14 pt-8 sm:px-6 sm:pb-16 sm:pt-12 lg:px-8 lg:pb-20 lg:pt-16">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-8">
          {/* Editorial Copy + Conversion CTAs + 4 Benefit Cards */}
          <div className="lg:col-span-6">
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.55,
                delay: 0.06,
                ease: WALK_LANDING_TRANSITIONS.cinematicEase,
              }}
            >
              <h1
                id="walk-hero-heading"
                className="text-[2.65rem] font-bold leading-[1.03] tracking-[-0.035em] text-[#F5F8F6] sm:text-[3.5rem] lg:text-[4.25rem]"
              >
                Bem-vindo à
                <br />
                <span className="bg-gradient-to-r from-[#00F58A] via-[#A2FFC9] to-[#00C978] bg-clip-text text-transparent">
                  WALK.
                </span>
              </h1>

              <p className="mt-4 max-w-[440px] text-[1.05rem] leading-[1.55] text-[#A1ADA7] sm:mt-5 sm:text-[1.18rem]">
                O teu dinheiro. Mais controlo. Mais possibilidades.
              </p>
            </motion.div>

            {/* Primary & Secondary Conversion CTAs + Demo Link */}
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.55,
                delay: 0.16,
                ease: WALK_LANDING_TRANSITIONS.cinematicEase,
              }}
              className="mt-7 space-y-4 sm:mt-8"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:max-w-[440px]">
                <PrimaryButton href="/registar" className="w-full">
                  Criar conta
                </PrimaryButton>
                <SecondaryButton href="/entrar" className="w-full">
                  Já tenho conta
                </SecondaryButton>
              </div>

              <div className="pt-0.5">
                <Link
                  href="/entrar?demo=1"
                  className="group inline-flex min-h-[44px] flex-wrap items-center gap-2 rounded-xl px-1 py-1.5 text-sm text-[#A1ADA7] transition-colors hover:text-[#F5F8F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F58A]"
                >
                  <PlayCircle
                    className="h-4 w-4 shrink-0 text-[#00F58A]"
                    aria-hidden="true"
                  />
                  <span>Queres explorar de imediato?</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-[#00F58A] underline-offset-4 group-hover:underline">
                    Aceder à conta demo
                    <ArrowRight
                      className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </span>
                </Link>
              </div>
            </motion.div>

            {/* 4 Honest Product Benefits (2x2 mobile/tablet, compact aligned grid) */}
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.55,
                delay: 0.24,
                ease: WALK_LANDING_TRANSITIONS.cinematicEase,
              }}
              aria-label="Principais benefícios WALK"
              className="mt-8 grid grid-cols-2 gap-2.5 sm:mt-9 sm:gap-3"
            >
              {HERO_BENEFITS.map((benefit) => (
                <FeatureCard key={benefit.id} item={benefit} />
              ))}
            </motion.div>
          </div>

          {/* Right Column: Dual Overlapping Interactive Smartphones */}
          <div className="lg:col-span-6">
            <HeroDualPhonesStage />
            <p className="mt-1 text-center text-[11px] text-[#A1ADA7]/80">
              Pré-visualização interativa com dados de demonstração · EUR, USD,
              GBP e MZN
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
