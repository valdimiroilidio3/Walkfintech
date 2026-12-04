"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  Check,
  Globe,
  Lock,
  RefreshCw,
  SlidersHorizontal,
  Wifi,
} from "lucide-react";
import { WALK_BRAND_EMBLEM_PATH } from "@/components/brand/WalkBrandMark";
import { DesktopParallaxLayer, EditorialReveal } from "./WalkBelowHeroMotion";
import { WalkSpotlightCard } from "./WalkSpotlightCard";
import { WalkCardChip } from "@/components/cards/WalkCardChip";
import { engravedNumberStyle } from "@/lib/card-engraving";
import {
  MotionInteractiveCard3DStage,
  MotionMaskText,
  MotionScrollDepthStage,
} from "../motion/WalkMotionPrimitives";
import { WALK_MOTION } from "../motion/walk-motion-system";

type CardFormatId = "virtual" | "physical" | "disposable";

interface CardFormatPreview {
  readonly id: CardFormatId;
  readonly tabLabel: string;
  readonly title: string;
  readonly badge: string;
  readonly subtitle: string;
  readonly surfaceBg: string;
  readonly border: string;
  readonly isDarkFace: boolean;
  readonly showChip: boolean;
}

const CARD_FORMAT_PREVIEWS: readonly CardFormatPreview[] = [
  {
    id: "virtual",
    tabLabel: "Virtual",
    title: "WALK VIRTUAL",
    badge: "Emissão na app",
    subtitle: "Compras online e subscrições",
    surfaceBg:
      "linear-gradient(130deg, #DCFF54 0%, #B7FF32 42%, #8CE214 100%)",
    border: "1px solid rgba(255, 255, 255, 0.55)",
    isDarkFace: false,
    showChip: false,
  },
  {
    id: "physical",
    tabLabel: "Físico",
    title: "WALK DARK",
    badge: "Lojas · ATM · NFC",
    subtitle: "Polímero, aço ou platina",
    surfaceBg:
      "linear-gradient(135deg, #212C25 0%, #0E1310 52%, #183622 100%)",
    border: "1px solid rgba(183, 255, 50, 0.36)",
    isDarkFace: true,
    showChip: true,
  },
  {
    id: "disposable",
    tabLabel: "Descartável",
    title: "WALK DESCARTÁVEL",
    badge: "Regeneração automática",
    subtitle: "Proteção extra em compras pontuais",
    surfaceBg:
      "linear-gradient(132deg, #F6FAF7 0%, #E1EFE6 54%, #CFE7D8 100%)",
    border: "1px solid rgba(0, 133, 66, 0.28)",
    isDarkFace: false,
    showChip: false,
  },
] as const;

const LIMIT_OPTIONS = ["500 €", "1 500 €", "3 000 €"] as const;

const PRODUCT_HIGHLIGHTS = [
  "Cartão físico, virtual e descartável na mesma conta",
  "Congelamento e controlos individuais por canal de pagamento",
  "Limites diários e mensais ajustáveis diretamente na app",
] as const;

/**
 * Section C — Amplified Interactive Card Management Studio (#cartoes).
 * Commanding dark-obsidian studio composition paired directly with the editorial
 * narrative across desktop (1280/1440/1920), tablet, and mobile.
 */
export function WalkProductExperienceSection() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const prefersReducedMotion = useReducedMotion();

  const [selectedFormat, setSelectedFormat] = useState<CardFormatId>("virtual");
  const [frozen, setFrozen] = useState(false);
  const [onlineEnabled, setOnlineEnabled] = useState(true);
  const [contactlessEnabled, setContactlessEnabled] = useState(true);
  const [selectedLimit, setSelectedLimit] =
    useState<(typeof LIMIT_OPTIONS)[number]>("1 500 €");

  const activeCard =
    CARD_FORMAT_PREVIEWS.find((c) => c.id === selectedFormat) ??
    CARD_FORMAT_PREVIEWS[0];

  const primaryInk = activeCard.isDarkFace ? "text-[#F5F7F6]" : "text-[#0B0F0D]";
  const inkHex = activeCard.isDarkFace ? "#F5F7F6" : "#0B0F0D";
  const mutedInk = activeCard.isDarkFace
    ? "text-[#A7B2AC]"
    : "text-[#0B0F0D]/65";

  return (
    <section
      ref={sectionRef}
      id="cartoes"
      aria-labelledby="walk-experience-heading"
      data-testid="walk-section-experience"
      className="relative scroll-mt-20 w-full max-w-full overflow-x-clip bg-[#F4F6F5] text-[#141716]"
    >
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8 pb-14 pt-2 sm:pb-16 lg:pb-20">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Left Editorial Narrative */}
          <EditorialReveal className="lg:col-span-5">
            <p className="inline-flex items-center gap-2 rounded-full border border-[#008542]/20 bg-[#E6F4E8] px-3.5 py-1 text-[11.5px] font-semibold tracking-[0.12em] uppercase text-[#006B35]">
              <span>Gestão do cartão</span>
            </p>

            <h2
              id="walk-experience-heading"
              className="mt-4 text-[clamp(1.9rem,4.4vw,3rem)] font-bold leading-[1.06] tracking-[-0.03em] text-[#111413]"
            >
              <MotionMaskText>O teu cartão.</MotionMaskText>
              <MotionMaskText delay={0.08}>O teu controlo.</MotionMaskText>
            </h2>

            <p className="mt-4 text-[15px] sm:text-[16px] leading-[1.62] text-[#4E5953]">
              Experimenta os controlos disponíveis na aplicação WALK: alterna
              entre formatos de cartão, ajusta o limite mensal e testa o
              congelamento imediato com reflexo instantâneo.
            </p>

            <ul className="mt-6 space-y-3">
              {PRODUCT_HIGHLIGHTS.map((text) => (
                <li
                  key={text}
                  className="flex items-start gap-3 text-sm font-medium text-[#1F2723]"
                >
                  <span
                    className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#B7FF32] text-[#050505]"
                    aria-hidden="true"
                  >
                    <Check className="h-3.5 w-3.5" strokeWidth={2.8} />
                  </span>
                  <span>{text}</span>
                </li>
              ))}
            </ul>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href="/cartoes"
                className="group/cta inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-[#080A08] px-6 text-sm font-semibold text-[#F5F7F6] transition-all duration-200 hover:bg-[#191E1B] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#006B35] focus-visible:ring-offset-2"
              >
                <span>Configurar cartão</span>
                <ArrowRight
                  className="h-4 w-4 text-[#B9FF00] transition-transform duration-200 group-hover/cta:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>

              <Link
                href="/entrar?next=/app/cartoes"
                className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-full border border-[#CFD8D2] bg-[#FAFBF9] px-5 text-sm font-semibold text-[#141716] transition-colors hover:border-[#006B35]/50 hover:text-[#006B35] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#006B35]"
              >
                <span>Gerir na aplicação</span>
              </Link>
            </div>
          </EditorialReveal>

          {/* Right Commanding Full-Width Dark Obsidian WALK Card Management Studio */}
          <MotionScrollDepthStage
            targetRef={sectionRef}
            yOffset={14}
            className="lg:col-span-7"
          >
            <WalkSpotlightCard
              as="div"
              spotlightTone="lime"
              enableTilt={false}
              className="rounded-[28px] border border-white/[0.10] bg-[#080B09] p-5 sm:p-7 lg:p-8 text-[#F5F7F6] shadow-[0_28px_72px_rgba(5,12,8,0.20)] hover:border-[#B9FF00]/28"
            >
              {/* Subtle top-right SVG emerald ambient studio luminance (zero CSS blur halos) */}
              <svg
                aria-hidden="true"
                viewBox="0 0 760 460"
                fill="none"
                preserveAspectRatio="xMaxYMin slice"
                className="pointer-events-none absolute inset-0 h-full w-full select-none"
              >
                <defs>
                  <radialGradient id="walk-studio-panel-glow" cx="78%" cy="18%" r="55%">
                    <stop offset="0%" stopColor="#00F58A" stopOpacity="0.16" />
                    <stop offset="48%" stopColor="#B7FF32" stopOpacity="0.06" />
                    <stop offset="100%" stopColor="#080B09" stopOpacity="0" />
                  </radialGradient>
                </defs>
                <rect width="760" height="460" fill="url(#walk-studio-panel-glow)" />
              </svg>

              {/* Studio Top Header Bar */}
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-5">
                <div
                  role="tablist"
                  aria-label="Formatos de cartão WALK"
                  className="inline-flex rounded-full border border-white/[0.10] bg-[#111512] p-1"
                >
                  {CARD_FORMAT_PREVIEWS.map((item) => {
                    const active = item.id === selectedFormat;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setSelectedFormat(item.id)}
                        className={`min-h-[38px] rounded-full px-4 text-xs sm:text-[13px] font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B7FF32] ${
                          active
                            ? "bg-[#B7FF32] text-[#050505]"
                            : "text-[#A2ABA6] hover:text-[#F5F7F6]"
                        }`}
                      >
                        {item.tabLabel}
                      </button>
                    );
                  })}
                </div>

                <span className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-[#111512] px-3 py-1.5 text-[11px] font-semibold text-[#C6CFC9]">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      frozen ? "bg-[#EBB55B]" : "bg-[#00F58A]"
                    }`}
                    aria-hidden="true"
                  />
                  <span>{frozen ? "Cartão congelado" : "Controlo interativo"}</span>
                </span>
              </div>

              {/* Studio Body: Generous WALK Card Plane + Live Control Deck */}
              <div className="relative z-10 mt-6 grid grid-cols-1 items-center gap-6 sm:grid-cols-12">
                {/* Large Prominent WALK Card with subtle desktop scroll parallax + cursor-reactive 3D stage */}
                <DesktopParallaxLayer
                  targetRef={sectionRef}
                  offset={8}
                  className="sm:col-span-7"
                >
                  <MotionInteractiveCard3DStage
                    maxTiltDeg={6.5}
                    testId="walk-studio-3d-card-stage"
                  >
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.div
                        key={activeCard.id}
                        initial={
                          prefersReducedMotion
                            ? false
                            : { rotateY: -10, y: 6, scale: 0.97 }
                        }
                        animate={{ rotateY: 0, y: 0, scale: 1 }}
                        exit={
                          prefersReducedMotion
                            ? undefined
                            : { rotateY: 10, y: -4, scale: 0.97 }
                        }
                        transition={WALK_MOTION.spring.card3D}
                        className="relative aspect-[1.586/1] w-full overflow-hidden rounded-[22px] p-5 sm:p-6 flex flex-col justify-between shadow-[0_26px_60px_rgba(0,0,0,0.58)]"
                        style={{
                          background: activeCard.surfaceBg,
                          border: activeCard.border,
                        }}
                      >
                      {/* Watermark emblem */}
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 400 400"
                        fill="none"
                        className="pointer-events-none absolute -bottom-10 -right-8 h-52 w-52 opacity-[0.09]"
                      >
                        <path
                          d={WALK_BRAND_EMBLEM_PATH}
                          fill={activeCard.isDarkFace ? "#B7FF32" : "#050505"}
                          fillRule="evenodd"
                          clipRule="evenodd"
                        />
                      </svg>

                      {/* Card Top Row */}
                      <div className="relative z-10 flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <svg
                            aria-hidden="true"
                            viewBox="70 50 260 300"
                            className={`h-8 w-8 ${
                              activeCard.isDarkFace
                                ? "text-[#B7FF32]"
                                : "text-[#050505]"
                            }`}
                            fill="none"
                          >
                            <path
                              d={WALK_BRAND_EMBLEM_PATH}
                              fill="currentColor"
                              fillRule="evenodd"
                              clipRule="evenodd"
                            />
                          </svg>
                          <span
                            className={`text-[11px] font-bold tracking-[0.16em] uppercase ${primaryInk}`}
                          >
                            {activeCard.title}
                          </span>
                        </div>

                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                            frozen
                              ? "bg-[#050505] text-[#F5F7F6]"
                              : activeCard.isDarkFace
                              ? "bg-[#B7FF32]/15 text-[#B7FF32]"
                              : "bg-[#050505]/10 text-[#050505]"
                          }`}
                        >
                          {frozen ? (
                            <>
                              <Lock className="h-3 w-3" aria-hidden="true" />
                              <span>Congelado</span>
                            </>
                          ) : activeCard.id === "disposable" ? (
                            <>
                              <RefreshCw className="h-3 w-3" aria-hidden="true" />
                              <span>Auto-regen</span>
                            </>
                          ) : (
                            <span>Ativo</span>
                          )}
                        </span>
                      </div>

                      {/* Card Middle Row — same sculpted chip language as the app cards */}
                      <div className="relative z-10 flex items-center justify-between gap-3">
                        {activeCard.showChip ? (
                          <div aria-hidden="true" className="shrink-0">
                            <WalkCardChip
                              finish={
                                activeCard.isDarkFace
                                  ? "satin-gold"
                                  : "titanium-dark"
                              }
                              compact
                            />
                          </div>
                        ) : (
                          <span className={`text-xs font-medium ${mutedInk}`}>
                            {activeCard.badge}
                          </span>
                        )}
                        <div className="text-right">
                          <p
                            className={`text-[8.5px] font-medium uppercase leading-none tracking-[0.16em] ${mutedInk}`}
                          >
                            Limite
                          </p>
                          <p
                            className={`mt-1 font-mono text-xs font-semibold leading-none tabular-nums sm:text-[13px] ${primaryInk}`}
                          >
                            {selectedLimit}
                          </p>
                        </div>
                      </div>

                      {/* Card Bottom Row */}
                      <div className="relative z-10 flex items-end justify-between gap-2">
                        <div>
                          <p
                            className={`text-[10px] uppercase tracking-[0.14em] ${mutedInk}`}
                          >
                            {activeCard.subtitle}
                          </p>
                          <p
                            className={`mt-1 font-mono text-xs font-semibold tabular-nums tracking-[0.14em] sm:text-[13px] ${primaryInk}`}
                            style={engravedNumberStyle({
                              ink: inkHex,
                              surface: activeCard.isDarkFace ? "dark" : "light",
                            })}
                          >
                            {"•••• •••• •••• 4821"}
                          </p>
                        </div>

                        <div
                          className={`flex items-center gap-2 text-[10px] font-semibold ${mutedInk}`}
                        >
                          <span>{onlineEnabled ? "Online" : "Online off"}</span>
                          <span>·</span>
                          <span>{contactlessEnabled ? "NFC" : "NFC off"}</span>
                        </div>
                      </div>

                      {/* Frozen State Overlay */}
                      {frozen && (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-[#050505]/50 backdrop-blur-[2px]"
                        >
                          <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-[#050505]/92 px-4 py-2 text-xs font-semibold text-[#F5F7F6] shadow-lg">
                            <Lock className="h-3.5 w-3.5 text-[#B7FF32]" />
                            <span>Cartão temporariamente congelado</span>
                          </div>
                        </div>
                      )}
                    </motion.div>
                  </AnimatePresence>
                  </MotionInteractiveCard3DStage>
                </DesktopParallaxLayer>

                {/* Live Interactive Control Deck */}
                <div className="sm:col-span-5 space-y-3 rounded-2xl border border-white/[0.09] bg-[#101411] p-4 sm:p-5">
                  <div className="flex items-center gap-2 border-b border-white/[0.08] pb-3">
                    <SlidersHorizontal
                      className="h-4 w-4 text-[#B7FF32]"
                      aria-hidden="true"
                    />
                    <span className="text-xs font-bold uppercase tracking-[0.12em] text-[#F5F7F6]">
                      Controlos do cartão
                    </span>
                  </div>

                  {/* Freeze Toggle */}
                  <div className="flex items-center justify-between gap-3 py-1">
                    <span className="inline-flex items-center gap-2 text-[13px] font-medium text-[#E4E9E6]">
                      <Lock
                        className="h-3.5 w-3.5 text-[#8E9893]"
                        aria-hidden="true"
                      />
                      <span>Congelar cartão</span>
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={frozen}
                      aria-label="Congelar cartão"
                      onClick={() => setFrozen((v) => !v)}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B7FF32] ${
                        frozen ? "bg-[#B7FF32]" : "bg-white/15"
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 rounded-full transition-transform ${
                          frozen
                            ? "translate-x-6 bg-[#050505]"
                            : "translate-x-1 bg-[#F5F7F6]"
                        }`}
                      />
                    </button>
                  </div>

                  {/* Online Payments Toggle */}
                  <div className="flex items-center justify-between gap-3 py-1">
                    <span className="inline-flex items-center gap-2 text-[13px] font-medium text-[#E4E9E6]">
                      <Globe
                        className="h-3.5 w-3.5 text-[#8E9893]"
                        aria-hidden="true"
                      />
                      <span>Compras online</span>
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={onlineEnabled}
                      aria-label="Compras online"
                      onClick={() => setOnlineEnabled((v) => !v)}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B7FF32] ${
                        onlineEnabled ? "bg-[#00F58A]" : "bg-white/15"
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 rounded-full transition-transform ${
                          onlineEnabled
                            ? "translate-x-6 bg-[#050505]"
                            : "translate-x-1 bg-[#F5F7F6]"
                        }`}
                      />
                    </button>
                  </div>

                  {/* Contactless Toggle */}
                  <div className="flex items-center justify-between gap-3 py-1">
                    <span className="inline-flex items-center gap-2 text-[13px] font-medium text-[#E4E9E6]">
                      <Wifi
                        className="h-3.5 w-3.5 text-[#8E9893]"
                        aria-hidden="true"
                      />
                      <span>Contactless NFC</span>
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={contactlessEnabled}
                      aria-label="Contactless NFC"
                      onClick={() => setContactlessEnabled((v) => !v)}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B7FF32] ${
                        contactlessEnabled ? "bg-[#00F58A]" : "bg-white/15"
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 rounded-full transition-transform ${
                          contactlessEnabled
                            ? "translate-x-6 bg-[#050505]"
                            : "translate-x-1 bg-[#F5F7F6]"
                        }`}
                      />
                    </button>
                  </div>

                  {/* Monthly Limit Selector */}
                  <div className="border-t border-white/[0.08] pt-3.5">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#8E9893]">
                      Limite mensal (exemplo)
                    </p>
                    <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                      {LIMIT_OPTIONS.map((limit) => {
                        const active = limit === selectedLimit;
                        return (
                          <button
                            key={limit}
                            type="button"
                            onClick={() => setSelectedLimit(limit)}
                            aria-pressed={active}
                            className={`min-h-[36px] rounded-xl text-[11.5px] font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B7FF32] ${
                              active
                                ? "bg-[#B7FF32] text-[#050505]"
                                : "bg-white/[0.06] text-[#C6CFC9] hover:bg-white/[0.12]"
                            }`}
                          >
                            {limit}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </WalkSpotlightCard>
          </MotionScrollDepthStage>
        </div>
      </div>
    </section>
  );
}
