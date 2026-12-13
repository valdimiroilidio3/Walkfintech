"use client";

import { useRef } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeftRight,
  ArrowUpRight,
  CreditCard,
  Globe,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { WALK_BRAND_EMBLEM_PATH } from "@/components/brand/WalkBrandMark";
import {
  DesktopParallaxLayer,
  EditorialReveal,
  FloatingAmbient,
} from "./WalkBelowHeroMotion";
import { WalkSpotlightCard } from "./WalkSpotlightCard";
import { MotionMaskText, MotionSvgStroke } from "../motion/WalkMotionPrimitives";

const REAL_ACCOUNT_MODULES = [
  { href: "/contas", label: "Contas multimoeda", icon: Globe },
  {
    href: "/pagamentos",
    label: "Transferências e pagamentos",
    icon: ArrowLeftRight,
  },
  { href: "/viagens", label: "Viagens e câmbio", icon: Wallet },
  { href: "/seguranca", label: "Sessões e PIN", icon: ShieldCheck },
] as const;

const REAL_SECURITY_PILLS = [
  "Sessões HttpOnly",
  "PIN no servidor",
  "WebAuthn opcional",
] as const;

/**
 * Section B — 4 Unique Bespoke Feature Cards (#funcionalidades).
 * Each card carries its own visual surface, composition, animation behavior,
 * and hover interaction while maintaining cohesive WALK brand DNA:
 *   Card 1 — Standalone pseudo-3D WALK financial card protagonist
 *   Card 2 — Multi-speed orbital multi-currency composition (EUR, USD, GBP, MZN)
 *   Card 3 — Volumetric illuminated security shield (verified layers only)
 *   Card 4 — Animated money-flow pathways & double-entry ledger routing
 */
export function WalkEditorialBenefitsSection() {
  const prefersReducedMotion = useReducedMotion();
  const sectionRef = useRef<HTMLElement | null>(null);

  return (
    <section
      ref={sectionRef}
      id="funcionalidades"
      aria-labelledby="walk-benefits-heading"
      data-testid="walk-section-benefits"
      className="relative scroll-mt-20 w-full max-w-full overflow-x-clip bg-[#F4F6F5] text-[#141716]"
    >
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8 py-10 sm:py-14 lg:py-16">
        {/* Editorial Section Header */}
        <EditorialReveal className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-[#003328]/15 bg-[#E6F4E8] px-3.5 py-1 text-[11.5px] font-semibold tracking-[0.12em] uppercase text-[#003328]">
              <span>Vantagens WALK</span>
            </p>
            <h2
              id="walk-benefits-heading"
              className="mt-3.5 text-[clamp(2rem,4.6vw,3.15rem)] font-bold leading-[1.06] tracking-[-0.032em] text-[#080A08]"
            >
              <MotionMaskText>Por que escolher a WALK?</MotionMaskText>
            </h2>
          </div>
          <p className="max-w-md text-[15px] sm:text-[16px] leading-[1.6] text-[#4E5953]">
            Uma experiência financeira moderna, clara e desenhada para o teu dia
            a dia — sem atrito visual nem operações escondidas.
          </p>
        </EditorialReveal>

        {/* Asymmetric 12-Column Curated 4-Card Architecture */}
        <div className="mt-8 lg:mt-10 grid grid-cols-1 gap-5 lg:grid-cols-12 lg:gap-6">
          {/* ===================================================================
              CARD 1 (7 cols) — CARTÃO FINANCEIRO
              Standalone pseudo-3D WALK lime-emerald card protagonist (no phone!)
             =================================================================== */}
          <EditorialReveal delay={0.04} className="lg:col-span-7">
            <WalkSpotlightCard
              testId="walk-card-financial"
              enableTilt
              maxTiltDeg={4}
              spotlightTone="lime"
              className="flex h-full min-h-[370px] sm:min-h-[400px] flex-col justify-between rounded-[28px] border border-white/[0.11] bg-[#080A08] p-6 sm:p-8 text-[#F5F7F5] shadow-[0_26px_64px_rgba(5,10,7,0.24)] hover:border-[#B9FF00]/35"
            >
              {/* Layered deep forest studio ambient SVG (zero CSS blur halos) */}
              <svg
                aria-hidden="true"
                viewBox="0 0 720 420"
                fill="none"
                preserveAspectRatio="xMaxYMax slice"
                className="pointer-events-none absolute inset-0 h-full w-full select-none"
              >
                <defs>
                  <radialGradient
                    id="walk-card1-studio"
                    cx="78%"
                    cy="82%"
                    r="58%"
                  >
                    <stop offset="0%" stopColor="#B9FF00" stopOpacity="0.22" />
                    <stop offset="38%" stopColor="#003328" stopOpacity="0.65" />
                    <stop offset="100%" stopColor="#080A08" stopOpacity="0" />
                  </radialGradient>
                </defs>
                <rect width="720" height="420" fill="url(#walk-card1-studio)" />
                {/* Architectural precision grid lines */}
                <path
                  d="M0 320 H720 M0 240 H720 M480 0 V420 M600 0 V420"
                  stroke="#B9FF00"
                  strokeOpacity="0.05"
                  strokeWidth="1"
                />
              </svg>

              <div className="relative z-10 max-w-lg">
                <div className="flex items-center gap-3">
                  <span
                    className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-[#B9FF00]/30 bg-[#003328]/70 text-[#B9FF00] transition-transform duration-300 group-hover:scale-105"
                    aria-hidden="true"
                  >
                    <CreditCard className="h-5 w-5" strokeWidth={1.9} />
                  </span>
                  <span className="rounded-full border border-[#B9FF00]/25 bg-[#003328]/55 px-3 py-1 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#B9FF00]">
                    Cartão WALK
                  </span>
                </div>

                <h3 className="mt-5 text-2xl sm:text-[1.8rem] font-bold tracking-[-0.025em] text-[#F5F7F5]">
                  Gestão completa do cartão
                </h3>
                <p className="mt-2.5 text-sm sm:text-[15px] leading-[1.65] text-[#A4B0AA]">
                  Cria cartões virtuais, descartáveis ou físicos diretamente na
                  app. Define limites diários e mensais, controla compras online
                  e contactless e congela o cartão num instante.
                </p>
              </div>

              {/* Standalone Sculpted Pseudo-3D Metallic WALK Card Protagonist */}
              <div
                aria-hidden="true"
                data-testid="walk-card-financial-stage"
                className="relative z-10 mt-7 flex items-end justify-between gap-4 pt-2"
              >
                <div className="hidden sm:flex flex-col gap-1.5 pb-1 text-[11px] font-medium text-[#8F9C95]">
                  <span className="inline-flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#B9FF00]" />
                    <span>Físico · Virtual · Descartável</span>
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#00F58A]" />
                    <span>Congelamento e limites na app</span>
                  </span>
                </div>

                <DesktopParallaxLayer
                  targetRef={sectionRef}
                  offset={8}
                  className="mx-auto sm:ml-auto sm:mr-0 w-full max-w-[356px]"
                >
                  <FloatingAmbient
                    amplitude={4}
                    duration={5.8}
                    className="w-full px-1.5 py-2 sm:px-0"
                  >
                  <div className="relative" style={{ perspective: "1000px" }}>
                    {/* Sculpted back-layer shadow card for genuine 3D parallax depth */}
                    <div
                      className="pointer-events-none absolute -bottom-2.5 left-4 right-4 h-12 rounded-[22px] bg-[#003328]/80 -rotate-[3.5deg] transition-transform duration-500 ease-out group-hover:-rotate-[1.5deg]"
                    />

                    {/* Main Satin Metallic Lime-Green WALK Card */}
                    <div
                      onPointerMove={(e) => {
                        if (prefersReducedMotion || e.pointerType === "touch") return;
                        const rect = e.currentTarget.getBoundingClientRect();
                        const x = (e.clientX - rect.left) / rect.width;
                        const y = (e.clientY - rect.top) / rect.height;
                        e.currentTarget.style.setProperty("--rx", `${((0.5 - y) * 9).toFixed(2)}deg`);
                        e.currentTarget.style.setProperty("--ry", `${((x - 0.5) * 11).toFixed(2)}deg`);
                        e.currentTarget.style.setProperty("--gx", `${(x * 100).toFixed(1)}%`);
                        e.currentTarget.style.setProperty("--gy", `${(y * 100).toFixed(1)}%`);
                      }}
                      onPointerLeave={(e) => {
                        e.currentTarget.style.setProperty("--rx", "0deg");
                        e.currentTarget.style.setProperty("--ry", "0deg");
                        e.currentTarget.style.setProperty("--gx", "50%");
                        e.currentTarget.style.setProperty("--gy", "50%");
                      }}
                      className="relative aspect-[1.586/1] w-full overflow-hidden rounded-[22px] p-4 sm:p-6 flex flex-col justify-between -rotate-[2.4deg] transition-transform duration-300 ease-out group-hover:-translate-y-1.5 group-hover:-rotate-[0.6deg]"
                      style={{
                        transform: "rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg))",
                        transformStyle: "preserve-3d",
                        background:
                          "radial-gradient(circle at var(--gx, 28%) var(--gy, 22%), rgba(255, 255, 255, 0.28) 0%, transparent 52%), linear-gradient(128deg, #D9FF54 0%, #B9FF00 38%, #89DA1A 74%, #17482B 100%)",
                        border: "1px solid rgba(255, 255, 255, 0.58)",
                        boxShadow:
                          "0 28px 60px rgba(0, 0, 0, 0.62), inset 0 1px 0 rgba(255, 255, 255, 0.72), inset 0 -1px 0 rgba(8, 10, 8, 0.22)",
                      }}
                    >
                      {/* Animated metallic specular reflection sheen */}
                      {!prefersReducedMotion && (
                        <motion.div
                          animate={{ x: ["-130%", "230%"] }}
                          transition={{
                            duration: 4.8,
                            repeat: Infinity,
                            repeatDelay: 2.6,
                            ease: "easeInOut",
                          }}
                          className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12"
                          style={{
                            background:
                              "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.42) 50%, transparent 100%)",
                          }}
                        />
                      )}

                      {/* Official WALK watermark emblem */}
                      <svg
                        viewBox="0 0 400 400"
                        fill="none"
                        className="pointer-events-none absolute -bottom-10 -right-8 h-48 w-48 opacity-[0.12]"
                      >
                        <path
                          d={WALK_BRAND_EMBLEM_PATH}
                          fill="#080A08"
                          fillRule="evenodd"
                          clipRule="evenodd"
                        />
                      </svg>

                      {/* Card Top Row: Official WALK Mark + Contactless */}
                      <div className="relative z-10 flex items-start justify-between">
                        <div className="flex items-center gap-2">
                          <svg
                            viewBox="70 50 260 300"
                            className="h-8 w-8 text-[#080A08]"
                            fill="none"
                          >
                            <path
                              d={WALK_BRAND_EMBLEM_PATH}
                              fill="currentColor"
                              fillRule="evenodd"
                              clipRule="evenodd"
                            />
                          </svg>
                          <span className="text-xs font-extrabold tracking-[0.18em] text-[#080A08]">
                            WALK
                          </span>
                        </div>

                        <svg
                          viewBox="0 0 24 24"
                          className="h-5 w-5 text-[#080A08]/80"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                        >
                          <path d="M8.5 16.2a6.2 6.2 0 0 1 0-8.4" />
                          <path d="M12.1 18.8a9.8 9.8 0 0 1 0-13.6" />
                          <path d="M15.8 21.2a13.2 13.2 0 0 1 0-18.4" />
                        </svg>
                      </div>

                      {/* Card Middle: Recessed Brushed Metallic EMV Chip */}
                      <div className="relative z-10 flex items-center justify-between">
                        <div
                          className="relative flex h-7 w-10 items-center justify-center rounded-[6px] border border-[#080A08]/30 shadow-[inset_0_1px_2px_rgba(0,0,0,0.22),0_1px_0_rgba(255,255,255,0.45)]"
                          style={{
                            background:
                              "linear-gradient(135deg, #F4F7E8 0%, #CBD6BA 50%, #92A482 100%)",
                          }}
                        >
                          <svg
                            viewBox="0 0 36 26"
                            className="h-5 w-8 text-[#080A08]/35"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.2"
                          >
                            <rect x="2" y="2" width="32" height="22" rx="3" />
                            <line x1="12" y1="2" x2="12" y2="24" />
                            <line x1="24" y1="2" x2="24" y2="24" />
                            <line x1="2" y1="10" x2="12" y2="10" />
                            <line x1="24" y1="10" x2="34" y2="10" />
                            <line x1="2" y1="16" x2="12" y2="16" />
                            <line x1="24" y1="16" x2="34" y2="16" />
                          </svg>
                        </div>
                        <span className="rounded-full bg-[#080A08]/88 px-2.5 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.16em] text-[#B9FF00] shadow-sm">
                          Multimoeda
                        </span>
                      </div>

                      {/* Card Footer */}
                      <div className="relative z-10 flex items-end justify-between gap-2">
                        <span className="font-mono text-[9.5px] sm:text-[11px] font-bold tracking-[0.14em] text-[#080A08]/85 whitespace-nowrap">
                          •••• &nbsp;•••• &nbsp;•••• &nbsp;WALK
                        </span>
                        <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.12em] text-[#080A08]/75 whitespace-nowrap">
                          EUR · USD · GBP · MZN
                        </span>
                      </div>
                    </div>
                  </div>
                  </FloatingAmbient>
                </DesktopParallaxLayer>
              </div>
            </WalkSpotlightCard>
          </EditorialReveal>

          {/* ===================================================================
              CARD 2 (5 cols) — MULTIMOEDA
              Multi-speed orbital international composition (EUR, USD, GBP, MZN)
             =================================================================== */}
          <EditorialReveal delay={0.1} className="lg:col-span-5">
            <WalkSpotlightCard
              testId="walk-card-multicurrency"
              spotlightTone="mint-light"
              className="flex h-full min-h-[370px] sm:min-h-[400px] flex-col justify-between rounded-[24px] border border-[#DCE2DF] bg-[#F5F7F5] p-6 sm:p-8 shadow-[0_18px_48px_rgba(14,26,20,0.06)] hover:border-[#003328]/35"
            >
              <div className="relative z-10">
                <div className="flex items-center gap-3">
                  <span
                    className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#003328] text-[#B9FF00] transition-transform duration-300 group-hover:rotate-12"
                    aria-hidden="true"
                  >
                    <Globe className="h-5 w-5" strokeWidth={1.9} />
                  </span>
                  <span className="rounded-full border border-[#003328]/15 bg-[#E6F4E8] px-3 py-1 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#003328]">
                    4 Moedas
                  </span>
                </div>

                <h3 className="mt-5 text-xl sm:text-[1.45rem] font-bold tracking-[-0.02em] text-[#080A08]">
                  Quatro moedas, sem complicações
                </h3>
                <p className="mt-2.5 text-sm leading-[1.65] text-[#525E58]">
                  Mantém saldos em EUR, USD, GBP e MZN na mesma conta e converte
                  com cotações validadas de 60 segundos antes de confirmar.
                </p>
              </div>

              {/* Multi-Speed Orbital International Circulation Artwork */}
              <div
                aria-hidden="true"
                data-testid="walk-card-multicurrency-orbit"
                className="relative z-10 mt-6 flex items-center justify-center pt-1"
              >
                <div className="relative flex h-[196px] w-full max-w-[290px] items-center justify-center transition-transform duration-500 ease-out group-hover:scale-[1.03]">
                  <svg
                    viewBox="0 0 290 196"
                    fill="none"
                    className="h-full w-full"
                  >
                    <defs>
                      <radialGradient
                        id="walk-orbital-core"
                        cx="40%"
                        cy="34%"
                        r="64%"
                      >
                        <stop offset="0%" stopColor="#0E4A36" />
                        <stop offset="56%" stopColor="#003328" />
                        <stop offset="100%" stopColor="#080A08" />
                      </radialGradient>
                      <linearGradient
                        id="walk-orbit-primary"
                        x1="0%"
                        y1="0%"
                        x2="100%"
                        y2="0%"
                      >
                        <stop offset="0%" stopColor="#003328" stopOpacity="0.16" />
                        <stop offset="50%" stopColor="#B9FF00" stopOpacity="0.95" />
                        <stop offset="100%" stopColor="#00F58A" stopOpacity="0.22" />
                      </linearGradient>
                    </defs>

                    {/* Outer slow orbit */}
                    <motion.g
                      animate={
                        prefersReducedMotion ? undefined : { rotate: 360 }
                      }
                      transition={{
                        duration: 40,
                        repeat: Infinity,
                        ease: "linear",
                      }}
                      style={{ transformOrigin: "145px 98px" }}
                    >
                      <circle
                        cx="145"
                        cy="98"
                        r="86"
                        stroke="#003328"
                        strokeOpacity="0.16"
                        strokeWidth="1"
                        strokeDasharray="4 6"
                      />
                      <circle cx="231" cy="98" r="4" fill="#008542" />
                      <circle cx="59" cy="98" r="3" fill="#B9FF00" />
                    </motion.g>

                    {/* Mid counter-rotating elliptical orbit */}
                    <motion.g
                      animate={
                        prefersReducedMotion ? undefined : { rotate: -360 }
                      }
                      transition={{
                        duration: 28,
                        repeat: Infinity,
                        ease: "linear",
                      }}
                      style={{ transformOrigin: "145px 98px" }}
                    >
                      <ellipse
                        cx="145"
                        cy="98"
                        rx="116"
                        ry="36"
                        transform="rotate(-14 145 98)"
                        stroke="url(#walk-orbit-primary)"
                        strokeWidth="1.75"
                      />
                      <circle cx="34" cy="118" r="4.2" fill="#B9FF00" />
                    </motion.g>

                    {/* Inner fast precision ring */}
                    <motion.g
                      animate={
                        prefersReducedMotion ? undefined : { rotate: 360 }
                      }
                      transition={{
                        duration: 20,
                        repeat: Infinity,
                        ease: "linear",
                      }}
                      style={{ transformOrigin: "145px 98px" }}
                    >
                      <circle
                        cx="145"
                        cy="98"
                        r="64"
                        stroke="#00F58A"
                        strokeOpacity="0.34"
                        strokeWidth="1.2"
                        strokeDasharray="18 14"
                      />
                      <circle cx="145" cy="34" r="3.5" fill="#00F58A" />
                    </motion.g>

                    {/* Central Forest-Obsidian Globe Core */}
                    <circle
                      cx="145"
                      cy="98"
                      r="46"
                      fill="url(#walk-orbital-core)"
                      stroke="#1F513E"
                      strokeWidth="1.2"
                    />
                    <ellipse
                      cx="145"
                      cy="98"
                      rx="21"
                      ry="46"
                      stroke="#B9FF00"
                      strokeOpacity="0.22"
                      strokeWidth="1"
                    />
                    <ellipse
                      cx="145"
                      cy="98"
                      rx="46"
                      ry="16"
                      stroke="#00F58A"
                      strokeOpacity="0.24"
                      strokeWidth="1"
                    />
                    {/* Official WALK emblem anchored subtly in core */}
                    <g transform="translate(127, 80) scale(0.09)">
                      <path
                        d={WALK_BRAND_EMBLEM_PATH}
                        fill="#B9FF00"
                        fillRule="evenodd"
                        clipRule="evenodd"
                      />
                    </g>
                  </svg>

                  {/* 4 Real Supported Currencies with Staggered Ambient Float */}
                  <FloatingAmbient
                    amplitude={3}
                    duration={4.4}
                    className="absolute left-0 top-3"
                  >
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE2DF] bg-[#FAFBF9] px-3 py-1 font-mono text-[11px] font-bold text-[#080A08] shadow-walk-xs">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#003328]" />
                      EUR
                    </span>
                  </FloatingAmbient>

                  <FloatingAmbient
                    amplitude={3.5}
                    duration={5.1}
                    delay={0.6}
                    className="absolute right-0 top-2"
                  >
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE2DF] bg-[#FAFBF9] px-3 py-1 font-mono text-[11px] font-bold text-[#080A08] shadow-walk-xs">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#008542]" />
                      USD
                    </span>
                  </FloatingAmbient>

                  <FloatingAmbient
                    amplitude={3}
                    duration={4.8}
                    delay={1.1}
                    className="absolute left-2 bottom-1"
                  >
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE2DF] bg-[#FAFBF9] px-3 py-1 font-mono text-[11px] font-bold text-[#080A08] shadow-walk-xs">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#003328]" />
                      GBP
                    </span>
                  </FloatingAmbient>

                  <FloatingAmbient
                    amplitude={3.5}
                    duration={5.5}
                    delay={0.3}
                    className="absolute right-1 bottom-2"
                  >
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#B9FF00]/45 bg-[#080A08] px-3 py-1 font-mono text-[11px] font-bold text-[#B9FF00] shadow-walk-xs">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#B9FF00]" />
                      MZN
                    </span>
                  </FloatingAmbient>
                </div>
              </div>
            </WalkSpotlightCard>
          </EditorialReveal>

          {/* ===================================================================
              CARD 3 (5 cols) — SEGURANÇA
              Volumetric 3D sculpted shield with discreet animated emerald halo
             =================================================================== */}
          <EditorialReveal delay={0.14} className="lg:col-span-5">
            <WalkSpotlightCard
              testId="walk-card-security"
              enableTilt
              maxTiltDeg={3}
              spotlightTone="emerald"
              className="flex h-full min-h-[360px] flex-col justify-between rounded-[24px] border border-[#00F58A]/18 bg-[#061812] p-6 sm:p-8 text-[#F5F7F5] shadow-[0_22px_54px_rgba(4,16,12,0.22)] hover:border-[#00F58A]/45"
            >
              <div className="relative z-10">
                <div className="flex items-center gap-3">
                  <span
                    className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-[#00F58A]/30 bg-[#003328] text-[#00F58A] transition-transform duration-300 group-hover:scale-105"
                    aria-hidden="true"
                  >
                    <ShieldCheck className="h-5 w-5" strokeWidth={1.9} />
                  </span>
                  <span className="rounded-full border border-white/[0.12] bg-[#0B231A] px-3 py-1 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#00F58A]">
                    Segurança
                  </span>
                </div>

                <h3 className="mt-5 text-xl sm:text-[1.45rem] font-bold tracking-[-0.02em] text-[#F5F7F5]">
                  Segurança em cada camada
                </h3>
                <p className="mt-2.5 text-sm leading-[1.65] text-[#9FB2A9]">
                  Sessões HttpOnly revogáveis, PIN de 4 dígitos validado no
                  servidor, biometria WebAuthn opcional e verificação de e-mail
                  por código.
                </p>
              </div>

              {/* Volumetric Sculpted WALK Shield + Discreet Animated Green Halo */}
              <div className="relative z-10 mt-6 flex flex-col items-center gap-4">
                <div
                  aria-hidden="true"
                  data-testid="walk-card-security-shield"
                  className="relative flex h-[154px] w-[154px] items-center justify-center transition-transform duration-500 ease-out group-hover:-translate-y-1.5"
                >
                  <svg
                    viewBox="0 0 180 180"
                    fill="none"
                    className="h-full w-full"
                  >
                    <defs>
                      <radialGradient
                        id="walk-card3-halo"
                        cx="50%"
                        cy="50%"
                        r="50%"
                      >
                        <stop
                          offset="0%"
                          stopColor="#00F58A"
                          stopOpacity="0.34"
                        />
                        <stop
                          offset="52%"
                          stopColor="#B9FF00"
                          stopOpacity="0.11"
                        />
                        <stop
                          offset="100%"
                          stopColor="#061812"
                          stopOpacity="0"
                        />
                      </radialGradient>
                      <linearGradient
                        id="walk-card3-shield-fill"
                        x1="90"
                        y1="28"
                        x2="90"
                        y2="152"
                        gradientUnits="userSpaceOnUse"
                      >
                        <stop offset="0%" stopColor="#17382B" />
                        <stop offset="50%" stopColor="#0C1F18" />
                        <stop offset="100%" stopColor="#060E0B" />
                      </linearGradient>
                      <linearGradient
                        id="walk-card3-shield-rim"
                        x1="44"
                        y1="30"
                        x2="136"
                        y2="148"
                        gradientUnits="userSpaceOnUse"
                      >
                        <stop
                          offset="0%"
                          stopColor="#B9FF00"
                          stopOpacity="0.95"
                        />
                        <stop
                          offset="52%"
                          stopColor="#00F58A"
                          stopOpacity="0.55"
                        />
                        <stop
                          offset="100%"
                          stopColor="#FFFFFF"
                          stopOpacity="0.18"
                        />
                      </linearGradient>
                    </defs>

                    {/* Breathing discreet emerald halo */}
                    <motion.circle
                      cx="90"
                      cy="90"
                      r="82"
                      fill="url(#walk-card3-halo)"
                      animate={
                        prefersReducedMotion
                          ? undefined
                          : { scale: [0.95, 1.04, 0.95], opacity: [0.75, 1, 0.75] }
                      }
                      transition={{
                        duration: 4.6,
                        repeat: Infinity,
                        ease: "easeInOut",
                      }}
                      style={{ transformOrigin: "90px 90px" }}
                    />

                    {/* Precision rotating telemetry perimeter */}
                    <motion.circle
                      cx="90"
                      cy="90"
                      r="69"
                      stroke="#00F58A"
                      strokeOpacity="0.22"
                      strokeWidth="1"
                      strokeDasharray="5 7"
                      animate={
                        prefersReducedMotion ? undefined : { rotate: 360 }
                      }
                      transition={{
                        duration: 36,
                        repeat: Infinity,
                        ease: "linear",
                      }}
                      style={{ transformOrigin: "90px 90px" }}
                    />

                    {/* Sculpted Volumetric Outer Shield (body + SVG stroke draw on viewport entry) */}
                    <path
                      d="M90 28 L138 46 V88 C138 119 117 141 90 153 C63 141 42 119 42 88 V46 L90 28 Z"
                      fill="url(#walk-card3-shield-fill)"
                    />
                    <MotionSvgStroke
                      d="M90 28 L138 46 V88 C138 119 117 141 90 153 C63 141 42 119 42 88 V46 L90 28 Z"
                      stroke="url(#walk-card3-shield-rim)"
                      strokeWidth={2.2}
                      duration={1.05}
                    />
                    {/* Inner Bevel Depth Layer */}
                    <MotionSvgStroke
                      d="M90 38 L129 53 V88 C129 113 112 132 90 142 C68 132 51 113 51 88 V53 L90 38 Z"
                      stroke="rgba(255, 255, 255, 0.16)"
                      strokeWidth={1.1}
                      delay={0.18}
                      duration={0.95}
                    />

                    {/* Official WALK Emblem inside shield */}
                    <g transform="translate(59, 59) scale(0.155)">
                      <path
                        d={WALK_BRAND_EMBLEM_PATH}
                        fill="#B9FF00"
                        fillRule="evenodd"
                        clipRule="evenodd"
                      />
                    </g>
                  </svg>
                </div>

                {/* Verified real security layer tags */}
                <div className="flex flex-wrap justify-center gap-1.5">
                  {REAL_SECURITY_PILLS.map((label) => (
                    <span
                      key={label}
                      className="rounded-full border border-white/[0.10] bg-[#0B2219] px-2.5 py-1 text-[11px] font-medium text-[#C8DBD2]"
                    >
                      {label}
                    </span>
                  ))}
                </div>
              </div>
            </WalkSpotlightCard>
          </EditorialReveal>

          {/* ===================================================================
              CARD 4 (7 cols) — PAGAMENTOS E TRANSFERÊNCIAS
              Animated money-flow pathways + double-entry ledger & direct links
             =================================================================== */}
          <EditorialReveal delay={0.18} className="lg:col-span-7">
            <WalkSpotlightCard
              testId="walk-card-payments"
              spotlightTone="mint-light"
              className="flex h-full min-h-[360px] flex-col justify-between rounded-[30px] border border-[#CFE0D5] bg-[#EAF1EC] p-6 sm:p-8 shadow-[0_18px_48px_rgba(14,26,20,0.06)] hover:border-[#008542]/45"
            >
              <div className="relative z-10 max-w-xl">
                <div className="flex items-center gap-3">
                  <span
                    className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#080A08] text-[#B9FF00] transition-transform duration-300 group-hover:scale-105"
                    aria-hidden="true"
                  >
                    <ArrowLeftRight className="h-5 w-5" strokeWidth={1.9} />
                  </span>
                  <span className="rounded-full border border-[#003328]/15 bg-[#FAFBF9] px-3 py-1 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#003328]">
                    Pagamentos e Transferências
                  </span>
                </div>

                <h3 className="mt-5 text-xl sm:text-[1.55rem] font-bold tracking-[-0.02em] text-[#080A08]">
                  Pagamentos e transferências fluidas
                </h3>
                <p className="mt-2.5 text-sm sm:text-[15px] leading-[1.65] text-[#45534B]">
                  Envia transferências, agenda pagamentos de serviços e acompanha
                  cada movimento em ledger de dupla entrada com referência única
                  e histórico exportável.
                </p>
              </div>

              {/* Original Animated Money-Flow Routing Canvas */}
              <div
                aria-hidden="true"
                data-testid="walk-card-payments-flow"
                className="relative z-10 mt-6 rounded-[22px] border border-[#D4E2D8] bg-[#FAFBF9] px-4 py-4 sm:px-5 sm:py-5"
              >
                <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-12">
                  {/* Origin Node */}
                  <div className="sm:col-span-3 flex items-center gap-2.5 rounded-2xl border border-[#DCE5DF] bg-[#080A08] px-3.5 py-3 text-[#F5F7F5]">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#003328] text-[#B9FF00]">
                      <Wallet className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold leading-tight">
                        Conta WALK
                      </p>
                      <p className="text-[10px] text-[#9BA8A1]">
                        Origem segura
                      </p>
                    </div>
                  </div>

                  {/* Animated Flowing SVG Pathways + Light Pulses */}
                  <div className="sm:col-span-5 flex items-center justify-center">
                    <svg
                      viewBox="0 0 240 84"
                      fill="none"
                      className="h-[74px] w-full max-w-[240px]"
                    >
                      {/* Base subtle rails */}
                      <path
                        d="M8 42 C68 42, 74 14, 232 14"
                        stroke="#CFDCD4"
                        strokeWidth="1.6"
                      />
                      <path
                        d="M8 42 H232"
                        stroke="#CFDCD4"
                        strokeWidth="1.6"
                      />
                      <path
                        d="M8 42 C68 42, 74 70, 232 70"
                        stroke="#CFDCD4"
                        strokeWidth="1.6"
                      />

                      {/* Animated emerald/lime flow pulses along the paths */}
                      <motion.path
                        d="M8 42 C68 42, 74 14, 232 14"
                        stroke="#008542"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeDasharray="24 220"
                        animate={
                          prefersReducedMotion
                            ? undefined
                            : { strokeDashoffset: [244, 0] }
                        }
                        transition={{
                          duration: 2.8,
                          repeat: Infinity,
                          ease: "linear",
                        }}
                      />
                      <motion.path
                        d="M8 42 H232"
                        stroke="#B9FF00"
                        strokeWidth="2.6"
                        strokeLinecap="round"
                        strokeDasharray="30 210"
                        animate={
                          prefersReducedMotion
                            ? undefined
                            : { strokeDashoffset: [240, 0] }
                        }
                        transition={{
                          duration: 2.2,
                          repeat: Infinity,
                          delay: 0.4,
                          ease: "linear",
                        }}
                      />
                      <motion.path
                        d="M8 42 C68 42, 74 70, 232 70"
                        stroke="#003328"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeDasharray="24 220"
                        animate={
                          prefersReducedMotion
                            ? undefined
                            : { strokeDashoffset: [244, 0] }
                        }
                        transition={{
                          duration: 3.1,
                          repeat: Infinity,
                          delay: 0.9,
                          ease: "linear",
                        }}
                      />

                      {/* Central Double-Entry Verification Node */}
                      <rect
                        x="86"
                        y="28"
                        width="68"
                        height="28"
                        rx="14"
                        fill="#080A08"
                        stroke="#B9FF00"
                        strokeOpacity="0.65"
                        strokeWidth="1.2"
                      />
                      <text
                        x="120"
                        y="45"
                        textAnchor="middle"
                        fill="#B9FF00"
                        fontSize="9.5"
                        fontWeight="700"
                        fontFamily="monospace"
                      >
                        LEDGER 0
                      </text>
                    </svg>
                  </div>

                  {/* Destination Rails */}
                  <div className="sm:col-span-4 space-y-1.5 text-[11px] font-semibold text-[#141716]">
                    <div className="flex items-center justify-between rounded-xl border border-[#E1E8E4] bg-[#F5F7F5] px-3 py-1.5">
                      <span>Beneficiários</span>
                      <span className="h-2 w-2 rounded-full bg-[#008542]" />
                    </div>
                    <div className="flex items-center justify-between rounded-xl border border-[#E1E8E4] bg-[#F5F7F5] px-3 py-1.5">
                      <span>Pagamentos</span>
                      <span className="h-2 w-2 rounded-full bg-[#B9FF00]" />
                    </div>
                    <div className="flex items-center justify-between rounded-xl border border-[#E1E8E4] bg-[#F5F7F5] px-3 py-1.5">
                      <span>Comprovativo</span>
                      <span className="h-2 w-2 rounded-full bg-[#003328]" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Direct Interactive Module Links */}
              <div className="relative z-10 mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {REAL_ACCOUNT_MODULES.map((mod) => {
                  const Icon = mod.icon;
                  return (
                    <Link
                      key={mod.href}
                      href={mod.href}
                      className="group/link flex min-h-[46px] items-center justify-between gap-3 rounded-2xl border border-[#D4E1D8] bg-[#FAFBF9] px-4 py-2.5 text-sm font-semibold text-[#141716] transition-all duration-200 hover:border-[#003328] hover:bg-[#080A08] hover:text-[#F5F7F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#003328]"
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <Icon
                          className="h-4 w-4 shrink-0 text-[#008542] transition-colors group-hover/link:text-[#B9FF00]"
                          aria-hidden="true"
                        />
                        <span>{mod.label}</span>
                      </span>
                      <ArrowUpRight
                        className="h-4 w-4 shrink-0 opacity-60 transition-transform duration-200 group-hover/link:translate-x-0.5 group-hover/link:-translate-y-0.5 group-hover/link:opacity-100"
                        aria-hidden="true"
                      />
                    </Link>
                  );
                })}
              </div>
            </WalkSpotlightCard>
          </EditorialReveal>
        </div>
      </div>
    </section>
  );
}
