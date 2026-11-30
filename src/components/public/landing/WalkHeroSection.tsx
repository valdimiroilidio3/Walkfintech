"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowDownRight,
  ArrowRight,
  CreditCard,
  Globe,
  ShieldCheck,
  Smartphone,
  UserPlus,
  Wallet,
} from "lucide-react";
import { WalkInteractiveCard3D } from "./WalkInteractiveCard3D";
import { WALK_LANDING_TRANSITIONS } from "./landing-tokens";

const HERO_CORE_BENEFITS = [
  { icon: Wallet, text: "Conta e operações num só lugar." },
  { icon: CreditCard, text: "Cartão virtual e físico." },
  { icon: Smartphone, text: "Gestão simples através da app." },
] as const;

const HERO_BOTTOM_HIGHLIGHTS = [
  {
    icon: Globe,
    title: "Contas em 4 moedas",
    description:
      "Gere saldos em EUR, USD, GBP e MZN com movimentos em ledger auditável.",
  },
  {
    icon: UserPlus,
    title: "Como começar",
    description:
      "Cria a conta por e-mail, define o PIN de acesso e gere o cartão na app.",
  },
  {
    icon: ShieldCheck,
    title: "Controlo imediato",
    description:
      "Congela o cartão, ajusta limites e protege as tuas sessões ativas.",
  },
] as const;

const HERO_TRUST_LINKS = [
  { href: "/seguranca", label: "Segurança" },
  { href: "/legal/privacidade", label: "Privacidade" },
  { href: "/legal/termos", label: "Termos" },
  { href: "/legal/regulamentar", label: "Informação regulamentar" },
] as const;

/**
 * WALK Fintech Main Hero Section — Complete Single-Page Experience.
 *
 * - Desktop: Balanced 2-column composition (controlled-width value proposition &
 *   conversion controls on the left; dominant interactive 3D lime-green WALK card
 *   on the right) plus a compact 3-highlight strip & legal/security bar at the base.
 * - Mobile: Clean single-column vertical hierarchy with fluid headline breaks,
 *   accessible touch CTAs, full-width non-clipped 3D card, and safe-area respect.
 */
export function WalkHeroSection() {
  const prefersReducedMotion = useReducedMotion();

  return (
    <section
      aria-labelledby="walk-hero-heading"
      data-testid="walk-landing-hero"
      className="relative w-full max-w-full overflow-x-clip bg-[#050505] text-[#F5F7F6]"
    >
      {/* Subtle architectural green-tinted SVG backdrop lighting (crisp SVG, zero CSS blur halos) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden select-none"
      >
        <svg
          viewBox="0 0 1440 860"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
          className="h-full w-full"
        >
          <defs>
            <radialGradient id="walk-hero-right-aura" cx="72%" cy="44%" r="40%">
              <stop offset="0%" stopColor="#B9FF00" stopOpacity="0.14" />
              <stop offset="50%" stopColor="#5AA600" stopOpacity="0.045" />
              <stop offset="100%" stopColor="#050505" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="walk-hero-arc" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#B9FF00" stopOpacity="0.34" />
              <stop offset="60%" stopColor="#72B800" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#050505" stopOpacity="0" />
            </linearGradient>
          </defs>

          <rect width="1440" height="860" fill="url(#walk-hero-right-aura)" />
          <path
            d="M 760 72 A 460 460 0 0 1 1390 480"
            stroke="url(#walk-hero-arc)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M 1340 690 A 520 520 0 0 1 700 840"
            stroke="url(#walk-hero-arc)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      </div>

      <div className="relative z-10 mx-auto w-full max-w-[1240px] px-4 pb-10 pt-8 sm:px-6 sm:pb-12 sm:pt-10 lg:px-8 lg:pb-14 lg:pt-12">
        {/* Main Two-Column Desktop / Single-Column Mobile Hero Grid */}
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-8">
          {/* Left Column: Complete Value Proposition, Benefits & Conversion CTAs */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.52,
              ease: WALK_LANDING_TRANSITIONS.cinematicEase,
            }}
            className="lg:col-span-6 max-w-[560px]"
          >
            {/* Eyebrow */}
            <p className="inline-flex items-center gap-2 rounded-full border border-white/[0.10] bg-[#101210] px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B9FF00]">
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#B9FF00]"
                aria-hidden="true"
              />
              <span>WALK FINTECH · O TEU DINHEIRO, AO TEU RITMO</span>
            </p>

            {/* Three-Line Fluid Headline */}
            <h1
              id="walk-hero-heading"
              className="mt-5 text-[clamp(2.25rem,7.2vw,4.1rem)] font-bold leading-[1.04] tracking-[-0.035em] text-[#F5F7F6]"
            >
              <span className="block">O teu dinheiro.</span>
              <span className="block">O teu cartão.</span>
              <span className="block text-[#B9FF00]">O teu controlo.</span>
            </h1>

            {/* Concise Product Description */}
            <p className="mt-4 max-w-[500px] text-[0.98rem] leading-[1.6] text-[#A1A7A4] sm:mt-5 sm:text-[1.08rem]">
              Gere a tua conta, acompanha as tuas operações e utiliza o teu
              cartão WALK de forma simples, diretamente na app.
            </p>

            {/* Three Concise Product Benefits */}
            <ul
              aria-label="Benefícios principais WALK"
              className="mt-6 space-y-2.5 sm:mt-7"
            >
              {HERO_CORE_BENEFITS.map((benefit) => {
                const Icon = benefit.icon;
                return (
                  <li
                    key={benefit.text}
                    className="flex items-center gap-3 text-[14.5px] font-medium text-[#E4E9E6] sm:text-[15px]"
                  >
                    <span
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#B9FF00]/25 bg-[#111510] text-[#B9FF00]"
                      aria-hidden="true"
                    >
                      <Icon className="h-3.5 w-3.5" strokeWidth={2.1} />
                    </span>
                    <span>{benefit.text}</span>
                  </li>
                );
              })}
            </ul>

            {/* Conversion CTAs */}
            <div className="mt-7 flex flex-col items-stretch gap-3 sm:mt-8 sm:flex-row sm:items-center">
              <Link
                href="/registar"
                className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full bg-[#B9FF00] px-7 text-[15px] font-bold text-[#050505] shadow-[0_12px_32px_rgba(185,255,0,0.20)] transition-all duration-200 hover:bg-[#CAFF3B] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D8FF6B] focus-visible:ring-offset-2 focus-visible:ring-offset-[#050505]"
              >
                <span>Obter o cartão</span>
                <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={2.4} aria-hidden="true" />
              </Link>

              <Link
                href="#funcionalidades"
                className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full border border-white/[0.14] bg-[#121412] px-6 text-[15px] font-semibold text-[#F5F7F6] transition-all duration-200 hover:border-white/[0.28] hover:bg-[#1B1E1B] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9FF00] focus-visible:ring-offset-2 focus-visible:ring-offset-[#050505]"
              >
                <span>Descobrir a WALK</span>
                <ArrowDownRight className="h-4 w-4 shrink-0 text-[#B9FF00]" aria-hidden="true" />
              </Link>
            </div>

            {/* Direct Returning-User & Demo Access (verified routes) */}
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] text-[#8E9692]">
              <span>
                Já tens conta?{" "}
                <Link
                  href="/entrar"
                  className="font-semibold text-[#D6DDD9] underline-offset-4 transition-colors hover:text-[#B9FF00] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9FF00] rounded"
                >
                  Entrar
                </Link>
              </span>
              <span aria-hidden="true" className="text-white/20">
                ·
              </span>
              <Link
                href="/entrar?demo=1"
                className="font-medium text-[#A1A7A4] underline-offset-4 transition-colors hover:text-[#B9FF00] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9FF00] rounded"
              >
                Testar conta demo
              </Link>
            </div>
          </motion.div>

          {/* Right Column: Dominant Large-Scale Interactive 3D Lime-Green WALK Card */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.62,
              delay: 0.08,
              ease: WALK_LANDING_TRANSITIONS.cinematicEase,
            }}
            className="lg:col-span-6 flex w-full items-center justify-center lg:justify-end"
          >
            <WalkInteractiveCard3D />
          </motion.div>
        </div>

        {/* Compact Integrated Bottom Functional Highlights Strip (3 non-redundant items) */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.5,
            delay: 0.16,
            ease: WALK_LANDING_TRANSITIONS.cinematicEase,
          }}
          data-testid="walk-hero-highlights-strip"
          className="mt-10 sm:mt-12 lg:mt-14 border-t border-white/[0.09] pt-7 sm:pt-8"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-5">
            {HERO_BOTTOM_HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3.5 rounded-2xl border border-white/[0.08] bg-[#0D0F0D]/90 px-4 py-3.5 transition-colors hover:border-[#B9FF00]/30"
                >
                  <span
                    className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#B9FF00]/22 bg-[#141812] text-[#B9FF00]"
                    aria-hidden="true"
                  >
                    <Icon className="h-4 w-4" strokeWidth={2} />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-[13.5px] font-semibold text-[#F5F7F6]">
                      {item.title}
                    </h2>
                    <p className="mt-0.5 text-[12.5px] leading-[1.45] text-[#969E9A]">
                      {item.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Visible Legal & Security Access Bar integrated inside the Hero */}
          <div
            data-testid="walk-hero-legal-bar"
            className="mt-5 flex flex-col gap-2.5 border-t border-white/[0.06] pt-4 text-[12px] text-[#848C88] sm:flex-row sm:items-center sm:justify-between"
          >
            <p className="leading-relaxed">
              Plataforma WALK em ambiente de demonstração integrada — sem
              promessa de licenciamento bancário comercial.
            </p>
            <nav
              aria-label="Informação legal e segurança"
              className="flex flex-wrap items-center gap-x-4 gap-y-1.5 shrink-0"
            >
              {HERO_TRUST_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="font-medium text-[#A6AEAA] transition-colors hover:text-[#B9FF00] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9FF00] rounded"
                >
                  {link.label}
                </Link>
              ))}
            </nav>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
