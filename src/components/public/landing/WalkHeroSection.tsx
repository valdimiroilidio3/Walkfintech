"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "framer-motion";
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
import { MotionMaskText } from "./motion/WalkMotionPrimitives";
import { WALK_MOTION } from "./motion/walk-motion-system";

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
 * WALK Fintech Main Hero Section — Cinematic Motion Entrance.
 *
 * - Narrative entrance choreography: ambient light & arcs -> eyebrow ->
 *   line-masked 3-row headline -> value copy & staggered benefits ->
 *   3D depth card stage -> tactile CTAs -> staggered bottom highlights strip.
 * - Subtle desktop scroll parallax separating background luminance from foreground
 *   card depth (disabled automatically on mobile & prefers-reduced-motion).
 * - Visible-first SSR guarantee: primary content never emits opacity: 0 on SSR
 *   so headlines and CTAs stay immediately readable even if animations fail.
 */
export function WalkHeroSection() {
  const prefersReducedMotion = useReducedMotion();
  const heroRef = useRef<HTMLElement | null>(null);
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return;
    }
    const mq = window.matchMedia("(min-width: 1024px)");
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });

  const backdropY = useTransform(scrollYProgress, [0, 1], [0, 42]);
  const cardDepthY = useTransform(scrollYProgress, [0, 1], [0, -18]);
  const parallaxActive = isDesktop && !prefersReducedMotion;

  return (
    <section
      ref={heroRef}
      aria-labelledby="walk-hero-heading"
      data-testid="walk-landing-hero"
      className="relative w-full max-w-full overflow-x-clip bg-[#050505] text-[#F5F7F6]"
    >
      {/* Subtle architectural green-tinted SVG backdrop lighting with desktop scroll parallax */}
      <motion.div
        aria-hidden="true"
        style={parallaxActive ? { y: backdropY } : undefined}
        className="pointer-events-none absolute inset-0 overflow-hidden select-none will-change-transform"
      >
        <svg
          viewBox="0 0 1440 860"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
          className="h-full w-full"
        >
          <defs>
            <radialGradient id="walk-hero-right-aura" cx="72%" cy="44%" r="44%">
              <stop offset="0%" stopColor="#B9FF00" stopOpacity="0.28" />
              <stop offset="48%" stopColor="#00F58A" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#050505" stopOpacity="0" />
            </radialGradient>
            <linearGradient
              id="walk-hero-arc"
              x1="0%"
              y1="0%"
              x2="100%"
              y2="100%"
            >
              <stop offset="0%" stopColor="#B9FF00" stopOpacity="0.38" />
              <stop offset="60%" stopColor="#72B800" stopOpacity="0.10" />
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
          {!prefersReducedMotion && (
            <motion.path
              d="M 760 72 A 460 460 0 0 1 1390 480"
              stroke="#B9FF00"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeDasharray="84 960"
              animate={{ strokeDashoffset: [1044, 0] }}
              transition={{
                duration: 7.4,
                repeat: Infinity,
                ease: "linear",
              }}
            />
          )}
          <path
            d="M 1340 690 A 520 520 0 0 1 700 840"
            stroke="url(#walk-hero-arc)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      </motion.div>

      <div className="relative z-10 mx-auto w-full max-w-[1240px] px-4 pb-8 pt-4 sm:px-6 sm:pb-12 sm:pt-10 lg:px-8 lg:pb-14 lg:pt-12">
        {/* Main Two-Column Desktop / Single-Column Mobile Hero Grid */}
        <div className="grid grid-cols-1 items-center gap-5 lg:grid-cols-12 lg:gap-8">
          {/* Left Column: Complete Value Proposition, Benefits & Conversion CTAs */}
          <div className="order-2 lg:order-1 lg:col-span-6 max-w-[560px]">
            {/* Eyebrow */}
            <motion.p
              initial={prefersReducedMotion ? false : { y: 10 }}
              animate={{ y: 0 }}
              transition={{
                duration: WALK_MOTION.duration.base,
                ease: WALK_MOTION.ease.cinematic,
              }}
              className="inline-flex items-center gap-2 rounded-full border border-white/[0.10] bg-[#101210] px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B9FF00]"
            >
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#B9FF00]"
                aria-hidden="true"
              />
              <span>WALK FINTECH · O TEU DINHEIRO, AO TEU RITMO</span>
            </motion.p>

            {/* Three-Line Fluid Headline with Typographic Clip-Mask Sequence */}
            <h1
              id="walk-hero-heading"
              className="mt-3 text-[clamp(1.75rem,6vw,4.1rem)] font-bold leading-[1.04] tracking-[-0.035em] text-[#F5F7F6] sm:mt-5"
            >
              <MotionMaskText immediate delay={0.04}>
                O teu dinheiro.
              </MotionMaskText>
              <MotionMaskText immediate delay={0.12}>
                O teu cartão.
              </MotionMaskText>
              <MotionMaskText immediate delay={0.2} className="text-[#B9FF00]">
                O teu controlo.
              </MotionMaskText>
            </h1>

            {/* Concise Product Description */}
            <motion.p
              initial={prefersReducedMotion ? false : { y: 12 }}
              animate={{ y: 0 }}
              transition={{
                duration: WALK_MOTION.duration.base,
                delay: 0.16,
                ease: WALK_MOTION.ease.cinematic,
              }}
              className="mt-2.5 max-w-[500px] text-[0.875rem] leading-[1.45] text-[#A1A7A4] sm:mt-5 sm:text-[1.08rem] sm:leading-[1.6]"
            >
              Gere a tua conta, acompanha as tuas operações e utiliza o teu
              cartão WALK de forma simples, diretamente na app.
            </motion.p>

            {/* Three Concise Product Benefits with Staggered Micro-Motion */}
            <ul
              aria-label="Benefícios principais WALK"
              className="mt-3.5 space-y-1.5 sm:mt-7 sm:space-y-2.5"
            >
              {HERO_CORE_BENEFITS.map((benefit, index) => {
                const Icon = benefit.icon;
                return (
                  <motion.li
                    key={benefit.text}
                    initial={prefersReducedMotion ? false : { y: 10 }}
                    animate={{ y: 0 }}
                    transition={{
                      duration: WALK_MOTION.duration.base,
                      delay: 0.22 + index * WALK_MOTION.stagger.tight,
                      ease: WALK_MOTION.ease.cinematic,
                    }}
                    className="group flex items-center gap-2.5 text-[13px] font-medium text-[#E4E9E6] sm:gap-3 sm:text-[15px]"
                  >
                    <span
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#B9FF00]/25 bg-[#111510] text-[#B9FF00] transition-transform duration-200 group-hover:scale-105 group-hover:border-[#B9FF00]/55"
                      aria-hidden="true"
                    >
                      <Icon className="h-3.5 w-3.5" strokeWidth={2.1} />
                    </span>
                    <span>{benefit.text}</span>
                  </motion.li>
                );
              })}
            </ul>

            {/* Conversion CTAs — Immediately clickable with refined hover sheen & arrow glide */}
            <motion.div
              initial={prefersReducedMotion ? false : { y: 12 }}
              animate={{ y: 0 }}
              transition={{
                duration: WALK_MOTION.duration.base,
                delay: 0.32,
                ease: WALK_MOTION.ease.cinematic,
              }}
              className="mt-4 flex flex-col items-stretch gap-2.5 sm:mt-8 sm:flex-row sm:items-center sm:gap-3"
            >
              <Link
                href="/registar"
                className="group/cta relative inline-flex min-h-[46px] sm:min-h-[52px] items-center justify-center gap-2 overflow-hidden rounded-full bg-[#B9FF00] px-7 text-[14.5px] sm:text-[15px] font-bold text-[#050505] shadow-[0_12px_32px_rgba(185,255,0,0.22)] transition-all duration-200 hover:bg-[#CAFF3B] hover:shadow-[0_16px_38px_rgba(185,255,0,0.32)] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D8FF6B] focus-visible:ring-offset-2 focus-visible:ring-offset-[#050505]"
              >
                <span className="relative z-10">Obter o cartão</span>
                <ArrowRight
                  className="relative z-10 h-4 w-4 shrink-0 transition-transform duration-200 group-hover/cta:translate-x-0.5"
                  strokeWidth={2.4}
                  aria-hidden="true"
                />
              </Link>

              <Link
                href="#funcionalidades"
                className="group/sec inline-flex min-h-[46px] sm:min-h-[52px] items-center justify-center gap-2 rounded-full border border-white/[0.14] bg-[#121412] px-6 text-[14.5px] sm:text-[15px] font-semibold text-[#F5F7F6] transition-all duration-200 hover:border-[#B9FF00]/40 hover:bg-[#1B1E1B] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9FF00] focus-visible:ring-offset-2 focus-visible:ring-offset-[#050505]"
              >
                <span>Descobrir a WALK</span>
                <ArrowDownRight
                  className="h-4 w-4 shrink-0 text-[#B9FF00] transition-transform duration-200 group-hover/sec:translate-x-0.5 group-hover/sec:translate-y-0.5"
                  aria-hidden="true"
                />
              </Link>
            </motion.div>
          </div>

          {/* Right Column: Dominant Large-Scale Interactive 3D Lime-Green WALK Card with Depth Stage */}
          <motion.div
            initial={prefersReducedMotion ? false : { y: 18, scale: 0.965 }}
            animate={{ y: 0, scale: 1 }}
            transition={{
              duration: WALK_MOTION.duration.cinematic,
              delay: 0.1,
              ease: WALK_MOTION.ease.cinematic,
            }}
            style={parallaxActive ? { y: cardDepthY } : undefined}
            className="order-1 lg:order-2 lg:col-span-6 flex w-full items-center justify-center lg:justify-end will-change-transform"
          >
            <WalkInteractiveCard3D />
          </motion.div>
        </div>

        {/* Compact Integrated Bottom Functional Highlights Strip (3 non-redundant items) */}
        <div
          data-testid="walk-hero-highlights-strip"
          className="mt-10 sm:mt-12 lg:mt-14 border-t border-white/[0.09] pt-7 sm:pt-8"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-5">
            {HERO_BOTTOM_HIGHLIGHTS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.title}
                  initial={prefersReducedMotion ? false : { y: 12 }}
                  animate={{ y: 0 }}
                  transition={{
                    duration: WALK_MOTION.duration.base,
                    delay: 0.24 + idx * WALK_MOTION.stagger.editorial,
                    ease: WALK_MOTION.ease.cinematic,
                  }}
                  className="group flex items-start gap-3.5 rounded-2xl border border-white/[0.08] bg-[#0D0F0D]/90 px-4 py-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#B9FF00]/35"
                >
                  <span
                    className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#B9FF00]/22 bg-[#141812] text-[#B9FF00] transition-transform duration-200 group-hover:scale-105"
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
                </motion.div>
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
        </div>
      </div>
    </section>
  );
}
