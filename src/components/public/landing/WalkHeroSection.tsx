"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { Layers, Play, Send, ShieldCheck, Zap } from "lucide-react";
import { WalkInteractiveCard3D } from "./WalkInteractiveCard3D";
import { WALK_LANDING_TRANSITIONS } from "./landing-tokens";

const HERO_PILLARS = [
  { icon: Zap, label: "Simples de usar" },
  { icon: ShieldCheck, label: "Segurança e controlo" },
  { icon: Layers, label: "Tudo na mesma app" },
] as const;

/**
 * WALK Fintech Hero Section — Standalone Interactive 3D Card Experience
 * (No smartphone mockup).
 *
 * Centered obsidian canvas (#080908) with subtle luminous lime orbital arcs,
 * bold high-contrast headline, standalone physical 3D WALK card with cursor-mask
 * lighting & mobile orientation sensors, clear conversion CTAs, and 3 honest
 * product pillars.
 */
export function WalkHeroSection() {
  const prefersReducedMotion = useReducedMotion();

  return (
    <section
      aria-labelledby="walk-hero-heading"
      data-testid="walk-landing-hero"
      className="relative w-full max-w-full overflow-x-clip bg-[#080908] text-[#F5F7F6]"
    >
      {/* Subtle luminous orbital lime arcs behind the standalone 3D card (crisp SVG, zero blur halos) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden select-none"
      >
        <svg
          viewBox="0 0 1440 920"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
          className="h-full w-full"
        >
          <defs>
            <radialGradient id="walk-hero-center-glow" cx="50%" cy="52%" r="42%">
              <stop offset="0%" stopColor="#B9F52F" stopOpacity="0.16" />
              <stop offset="48%" stopColor="#5CA812" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#080908" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="walk-arc-left" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#B9F52F" stopOpacity="0.48" />
              <stop offset="55%" stopColor="#82D918" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#080908" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="walk-arc-right" x1="100%" y1="100%" x2="0%" y2="0%">
              <stop offset="0%" stopColor="#B9F52F" stopOpacity="0.45" />
              <stop offset="55%" stopColor="#82D918" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#080908" stopOpacity="0" />
            </linearGradient>
          </defs>

          <circle cx="720" cy="485" r="430" fill="url(#walk-hero-center-glow)" />

          {/* Sweeping concentric orbital arcs echoing the reference composition */}
          <path
            d="M 190 540 A 520 520 0 0 1 560 155"
            stroke="url(#walk-arc-left)"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M 1245 450 A 520 520 0 0 1 920 790"
            stroke="url(#walk-arc-right)"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M -40 770 Q 170 835 320 940"
            stroke="url(#walk-arc-left)"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </div>

      <div className="relative z-10 mx-auto flex w-full max-w-[1120px] flex-col items-center px-5 pb-16 pt-8 text-center sm:px-8 sm:pb-20 sm:pt-12 lg:px-10 lg:pb-24 lg:pt-14">
        {/* Bold Two-Line Headline + Concise Subtitle */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.55,
            ease: WALK_LANDING_TRANSITIONS.cinematicEase,
          }}
          className="max-w-[780px]"
        >
          <h1
            id="walk-hero-heading"
            className="text-[clamp(2.35rem,8.4vw,4.5rem)] font-bold leading-[1.03] tracking-[-0.035em] text-[#F5F7F6]"
          >
            <span className="block">O teu dinheiro.</span>
            <span className="block text-[#B9F52F]">Sem fronteiras.</span>
          </h1>

          <p className="mx-auto mt-4 max-w-[540px] text-[1rem] leading-[1.58] text-[#B0B8B3] sm:mt-5 sm:text-[1.125rem]">
            Uma nova forma de gerir, movimentar e acompanhar o teu dinheiro.
            Tudo num só lugar.
          </p>
        </motion.div>

        {/* Standalone Interactive 3D WALK Card Centerpiece (no phone mockup) */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.65,
            delay: 0.08,
            ease: WALK_LANDING_TRANSITIONS.cinematicEase,
          }}
          className="mt-7 sm:mt-9 lg:mt-10 w-full"
        >
          <WalkInteractiveCard3D />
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
          className="mt-8 sm:mt-10 flex w-full max-w-[540px] flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center sm:gap-3.5"
        >
          <Link
            href="/registar"
            className="inline-flex min-h-[54px] flex-1 items-center justify-center gap-2.5 rounded-2xl bg-[#B9F52F] px-7 text-[15px] font-bold text-[#080908] shadow-[0_12px_32px_rgba(185,245,47,0.22)] transition-all duration-200 hover:bg-[#C9FA4E] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D2FF4C] focus-visible:ring-offset-2 focus-visible:ring-offset-[#080908]"
          >
            <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Começar agora</span>
          </Link>

          <Link
            href="#como-funciona"
            className="inline-flex min-h-[54px] flex-1 items-center justify-center gap-2.5 rounded-2xl border border-white/[0.10] bg-[#1C1E1D] px-7 text-[15px] font-semibold text-[#F5F7F6] transition-all duration-200 hover:border-white/[0.22] hover:bg-[#272A28] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9F52F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#080908]"
          >
            <Play
              className="h-4 w-4 shrink-0 fill-current"
              aria-hidden="true"
            />
            <span>Descobrir como funciona</span>
          </Link>
        </motion.div>

        {/* Minimalist 3-Pillar Product Strip */}
        <motion.ul
          aria-label="Benefícios principais WALK"
          initial={prefersReducedMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{
            duration: 0.5,
            delay: 0.24,
            ease: WALK_LANDING_TRANSITIONS.cinematicEase,
          }}
          className="mt-9 sm:mt-11 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-[13px] font-medium text-[#C8D0CB] sm:divide-x sm:divide-white/15 sm:gap-x-0"
        >
          {HERO_PILLARS.map((item) => {
            const Icon = item.icon;
            return (
              <li
                key={item.label}
                className="inline-flex items-center gap-2 sm:px-6 first:sm:pl-0 last:sm:pr-0"
              >
                <Icon
                  className="h-4 w-4 shrink-0 text-[#B9F52F]"
                  strokeWidth={2}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </li>
            );
          })}
        </motion.ul>
      </div>
    </section>
  );
}
