"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  BarChart3,
  SlidersHorizontal,
  Smartphone,
  UserPlus,
  Wallet,
} from "lucide-react";
import { AnalyticsPhoneContent } from "../AnalyticsPhoneContent";
import { PhoneMockup } from "../PhoneMockup";
import { WalletPhoneContent } from "../WalletPhoneContent";
import type { DemoCurrencyCode } from "../landing-tokens";
import {
  MotionInteractiveCard3DStage,
  MotionMaskText,
  MotionScrollDepthStage,
} from "../motion/WalkMotionPrimitives";
import { WALK_MOTION, WALK_VARIANTS } from "../motion/walk-motion-system";
import { EditorialReveal, ScrollProgressLine } from "./WalkBelowHeroMotion";
import { WalkSpotlightCard } from "./WalkSpotlightCard";

const REAL_ONBOARDING_FLOW = [
  {
    step: "Passo 1",
    icon: UserPlus,
    title: "Cria a tua conta WALK",
    description:
      "Regista-te com o teu e-mail, valida o código de verificação e configura o PIN de 4 dígitos para acesso rápido ao dispositivo.",
    detail: "Registo + PIN protegido",
  },
  {
    step: "Passo 2",
    icon: Wallet,
    title: "Carrega a conta e cria o cartão",
    description:
      "Acede às contas em EUR, USD, GBP e MZN, escolhe entre cartão físico, virtual ou descartável e define limites diários e mensais.",
    detail: "4 moedas · 3 formatos",
  },
  {
    step: "Passo 3",
    icon: SlidersHorizontal,
    title: "Acompanha cada operação na app",
    description:
      "Consulta movimentos em ledger de dupla entrada, gere beneficiários e orçamentos e controla o cartão em tempo real.",
    detail: "Ledger auditável em tempo real",
  },
] as const;

type AppScreenId = "wallet" | "analytics";

const APP_DEMO_SCREENS: readonly {
  id: AppScreenId;
  label: string;
  caption: string;
  icon: typeof Wallet;
}[] = [
  {
    id: "wallet",
    label: "Carteira & Moedas",
    caption: "Alterna entre EUR, USD, GBP e MZN com saldo e cartão demonstrativos.",
    icon: Wallet,
  },
  {
    id: "analytics",
    label: "Análise & Movimentos",
    caption: "Visualiza evolução de despesas e movimentos ilustrativos do ledger.",
    icon: BarChart3,
  },
] as const;

/**
 * Section D — Connected 3-Step Real Product Flow & Interactive WALK App Stage (#como-funciona).
 * Architectural editorial progression with an animated scroll-linked track,
 * paired with a 3D interactive smartphone demo powered by WALK's real preview components.
 */
export function WalkHowItWorksSection() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const [activeScreen, setActiveScreen] = useState<AppScreenId>("wallet");
  const [demoCurrency, setDemoCurrency] = useState<DemoCurrencyCode>("EUR");

  return (
    <section
      ref={sectionRef}
      id="como-funciona"
      aria-labelledby="como-funciona-heading"
      data-testid="walk-section-how-it-works"
      className="relative scroll-mt-20 w-full max-w-full overflow-x-clip border-t border-[#E3E8E5] bg-[#FAFBF9] text-[#141716]"
    >
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
        <EditorialReveal className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="inline-flex items-center rounded-full border border-[#008542]/20 bg-[#E6F4E8] px-3.5 py-1 text-[11.5px] font-semibold tracking-[0.12em] uppercase text-[#006B35]">
              Como funciona
            </p>
            <h2
              id="como-funciona-heading"
              className="mt-4 text-[clamp(1.9rem,4.6vw,2.95rem)] font-bold leading-[1.08] tracking-[-0.03em] text-[#111413]"
            >
              <MotionMaskText>Como funciona o cartão WALK</MotionMaskText>
            </h2>
            <p className="mt-3 max-w-xl text-[15px] sm:text-[16px] leading-[1.6] text-[#525E58]">
              Da abertura da conta ao acompanhamento diário das tuas operações —
              exatamente o percurso real que encontras na aplicação.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              href="/registar"
              className="group/cta inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-[#080A08] px-6 text-sm font-semibold text-[#F5F7F6] transition-all hover:bg-[#191E1B] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#006B35]"
            >
              <span>Obter o cartão</span>
              <ArrowRight
                className="h-4 w-4 text-[#B9FF00] transition-transform duration-200 group-hover/cta:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
            <Link
              href="/entrar"
              className="inline-flex min-h-[46px] items-center justify-center rounded-full border border-[#006B35]/35 bg-[#E6F4E8] px-5 text-sm font-semibold text-[#005B2D] transition-colors hover:border-[#006B35] hover:bg-[#D8EEDC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#006B35]"
            >
              Já tenho conta · Entrar
            </Link>
            <Link
              href="/entrar?demo=1"
              className="inline-flex min-h-[46px] items-center justify-center rounded-full border border-[#CFD8D2] bg-[#FAFBF9] px-5 text-sm font-semibold text-[#1E2521] transition-colors hover:border-[#141716]/40 hover:bg-[#EEF2EF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#006B35]"
            >
              Testar conta demo
            </Link>
          </div>
        </EditorialReveal>

        {/* Connected 3-Step Visual Timeline */}
        <div className="relative mt-10 lg:mt-12">
          {/* Desktop Animated Connecting Track behind step nodes */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-[6%] right-[6%] top-7 hidden h-[2px] bg-[#E2E8E4] md:block"
          >
            <ScrollProgressLine className="h-full w-full bg-gradient-to-r from-[#050505] via-[#008542] to-[#B7FF32]" />
          </div>

          <ol className="grid grid-cols-1 gap-8 md:grid-cols-3 md:gap-8 lg:gap-10">
            {REAL_ONBOARDING_FLOW.map((item, idx) => {
              const Icon = item.icon;
              return (
                <EditorialReveal key={item.title} delay={idx * 0.1}>
                  <li className="group/step relative flex h-full flex-col">
                    {/* Node Header */}
                    <div className="flex items-center gap-3.5">
                      <span
                        className="relative z-10 flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#080A08] text-[#B9FF00] shadow-[0_12px_28px_rgba(5,12,8,0.16)] transition-transform duration-300 group-hover/step:scale-105"
                        aria-hidden="true"
                      >
                        <Icon className="h-5 w-5" strokeWidth={2} />
                      </span>
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#006B35]">
                          {item.step}
                        </span>
                        <p className="text-xs font-medium text-[#606B65]">
                          {item.detail}
                        </p>
                      </div>
                    </div>

                    {/* Step Narrative */}
                    <WalkSpotlightCard
                      as="div"
                      spotlightTone="mint-light"
                      className="mt-6 flex-1 rounded-[22px] border border-[#E2E7E4] bg-[#F4F6F5] p-6 hover:border-[#008542]/40"
                    >
                      <h3 className="text-lg font-bold tracking-[-0.02em] text-[#111413]">
                        {item.title}
                      </h3>
                      <p className="mt-2.5 text-sm leading-[1.65] text-[#4E5953]">
                        {item.description}
                      </p>
                    </WalkSpotlightCard>
                  </li>
                </EditorialReveal>
              );
            })}
          </ol>
        </div>

        {/* WALK App Interactive 3D Demonstration Stage (clearly labeled Demo) */}
        <MotionScrollDepthStage
          targetRef={sectionRef}
          yOffset={14}
          className="mt-12 lg:mt-16"
        >
          <WalkSpotlightCard
            as="div"
            testId="walk-app-interactive-stage"
            spotlightTone="emerald"
            className="rounded-[28px] border border-white/[0.10] bg-[#070B09] p-6 sm:p-8 lg:p-10 text-[#F5F7F6] shadow-[0_28px_72px_rgba(5,12,8,0.22)] hover:border-[#00F58A]/30"
          >
            {/* Architectural SVG Luminous Ring Backdrop (crisp SVG, zero CSS blur halos) */}
            <svg
              aria-hidden="true"
              viewBox="0 0 1120 460"
              fill="none"
              preserveAspectRatio="xMaxYMid slice"
              className="pointer-events-none absolute inset-0 h-full w-full select-none"
            >
              <defs>
                <radialGradient id="walk-app-stage-ring" cx="76%" cy="50%" r="42%">
                  <stop offset="0%" stopColor="#00F58A" stopOpacity="0.22" />
                  <stop offset="48%" stopColor="#B9FF00" stopOpacity="0.09" />
                  <stop offset="100%" stopColor="#070B09" stopOpacity="0" />
                </radialGradient>
                <linearGradient id="walk-app-orbit-arc" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#B9FF00" stopOpacity="0.65" />
                  <stop offset="50%" stopColor="#00F58A" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="#070B09" stopOpacity="0" />
                </linearGradient>
              </defs>
              <rect width="1120" height="460" fill="url(#walk-app-stage-ring)" />
              <circle
                cx="840"
                cy="230"
                r="184"
                stroke="url(#walk-app-orbit-arc)"
                strokeWidth="1.6"
              />
              <circle
                cx="840"
                cy="230"
                r="224"
                stroke="#00F58A"
                strokeOpacity="0.14"
                strokeWidth="1"
                strokeDasharray="6 8"
              />
            </svg>

            <div className="relative z-10 grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
              {/* Left Narrative + Screen Switcher */}
              <div className="lg:col-span-6 space-y-5">
                <div className="inline-flex items-center gap-2 rounded-full border border-[#00F58A]/25 bg-[#0D1A14] px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#00F58A]">
                  <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>WALK App · Demonstração interativa</span>
                </div>

                <h3 className="text-2xl sm:text-[2rem] font-bold leading-[1.1] tracking-[-0.028em] text-[#F5F7F6]">
                  Explora a experiência real da aplicação antes de entrar.
                </h3>

                <p className="max-w-lg text-sm sm:text-[15px] leading-[1.65] text-[#9EA9A3]">
                  Alterna entre a carteira multimoeda e a análise semanal
                  demonstrativa. Todos os saldos e movimentos apresentados no
                  ecrã ao lado são meramente ilustrativos.
                </p>

                {/* Interactive Screen Tabs */}
                <div
                  role="tablist"
                  aria-label="Ecrãs demonstrativos da WALK App"
                  className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 pt-1"
                >
                  {APP_DEMO_SCREENS.map((screen) => {
                    const Icon = screen.icon;
                    const active = activeScreen === screen.id;
                    return (
                      <button
                        key={screen.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setActiveScreen(screen.id)}
                        className={`group/tab flex flex-col items-start rounded-2xl border p-4 text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9FF00] ${
                          active
                            ? "border-[#B9FF00]/55 bg-[#121D16] shadow-[0_12px_32px_rgba(185,255,0,0.08)]"
                            : "border-white/[0.09] bg-[#0C110E] hover:border-white/[0.22]"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`flex h-8 w-8 items-center justify-center rounded-xl transition-colors ${
                              active
                                ? "bg-[#B9FF00] text-[#080A08]"
                                : "bg-white/[0.07] text-[#A2ABA6] group-hover/tab:text-[#F5F7F6]"
                            }`}
                            aria-hidden="true"
                          >
                            <Icon className="h-4 w-4" strokeWidth={2.1} />
                          </span>
                          <span className="text-sm font-bold text-[#F5F7F6]">
                            {screen.label}
                          </span>
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-[#94A09A]">
                          {screen.caption}
                        </p>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Link
                    href="/entrar?demo=1"
                    className="group/demo inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-[#B9FF00] px-6 text-sm font-bold text-[#080A08] transition-all hover:bg-[#CAFF42] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D8FF70]"
                  >
                    <span>Abrir conta demo completa</span>
                    <ArrowRight
                      className="h-4 w-4 transition-transform duration-200 group-hover/demo:translate-x-0.5"
                      strokeWidth={2.4}
                      aria-hidden="true"
                    />
                  </Link>
                  <span className="text-[11.5px] font-medium text-[#7F8B85]">
                    Valores ilustrativos · Sem dados reais
                  </span>
                </div>
              </div>

              {/* Right 3D Smartphone Stage with Screen Transitions */}
              <div className="lg:col-span-6 flex justify-center">
                <MotionInteractiveCard3DStage
                  maxTiltDeg={4.2}
                  testId="walk-app-3d-phone-stage"
                  className="w-full max-w-[306px]"
                >
                  <PhoneMockup
                    elevation="front"
                    ariaLabel="Demonstração interativa da aplicação móvel WALK"
                  >
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.div
                        key={activeScreen}
                        variants={WALK_VARIANTS.appScreen}
                        initial={prefersReducedMotion ? false : "enter"}
                        animate="center"
                        exit={prefersReducedMotion ? undefined : "exit"}
                        transition={{
                          duration: WALK_MOTION.duration.fast,
                          ease: WALK_MOTION.ease.cinematic,
                        }}
                      >
                        {activeScreen === "wallet" ? (
                          <WalletPhoneContent
                            selectedCurrency={demoCurrency}
                            onSelectCurrency={setDemoCurrency}
                          />
                        ) : (
                          <AnalyticsPhoneContent />
                        )}
                      </motion.div>
                    </AnimatePresence>
                  </PhoneMockup>
                </MotionInteractiveCard3DStage>
              </div>
            </div>
          </WalkSpotlightCard>
        </MotionScrollDepthStage>
      </div>
    </section>
  );
}
