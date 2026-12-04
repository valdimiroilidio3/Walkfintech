"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  Check,
  Globe,
  Lock,
  SlidersHorizontal,
  Wifi,
} from "lucide-react";
import { WalkCardFace } from "@/components/cards/WalkCardFace";
import { getCardVariantSpec } from "@/lib/design-tokens";
import type {
  CardKind,
  CardMaterial,
  CardPlanTier,
  CardTier,
  CardColorPreset,
} from "@/lib/types";
import { DesktopParallaxLayer, EditorialReveal } from "./WalkBelowHeroMotion";
import { WalkSpotlightCard } from "./WalkSpotlightCard";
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
  readonly preset: CardColorPreset;
  readonly kind: CardKind;
  readonly planTier: CardPlanTier;
  readonly material: CardMaterial;
  readonly variant: CardTier;
  readonly glow: string;
  readonly edge: string;
  /** Active tab wears the card's own surface, so the strip previews the format. */
  readonly tabActive: string;
}

const CARD_FORMAT_PREVIEWS: readonly CardFormatPreview[] = [
  {
    id: "virtual",
    tabLabel: "Virtual",
    preset: "lime_edition",
    kind: "virtual",
    planTier: "special_edition",
    material: "polymer",
    variant: "walk_emerald",
    glow: "radial-gradient(60% 60% at 50% 55%, rgba(185, 255, 0, 0.20) 0%, rgba(185, 255, 0, 0.05) 55%, transparent 82%)",
    edge: "linear-gradient(145deg, #9BD400 0%, #5F8A00 60%, #7AB800 100%)",
    tabActive:
      "bg-[linear-gradient(160deg,#C9FF3D_0%,#AEEF00_58%,#93D400_100%)] text-[#050505] shadow-[0_6px_18px_rgba(183,255,50,0.26)]",
  },
  {
    id: "physical",
    tabLabel: "Físico",
    preset: "metal_black",
    kind: "physical",
    planTier: "metal",
    material: "matte_titanium",
    variant: "walk_obsidian",
    glow: "radial-gradient(60% 60% at 50% 55%, rgba(0, 245, 138, 0.16) 0%, rgba(0, 133, 66, 0.05) 55%, transparent 82%)",
    edge: "linear-gradient(145deg, #2A3530 0%, #0B0F0D 60%, #1A2620 100%)",
    tabActive:
      "bg-[linear-gradient(160deg,#3C4942_0%,#1D2521_55%,#0E1411_100%)] text-[#F5F7F6] ring-1 ring-inset ring-white/[0.28] shadow-[0_6px_18px_rgba(0,0,0,0.5)]",
  },
  {
    id: "disposable",
    tabLabel: "Descartável",
    preset: "ultra_platinum",
    kind: "disposable",
    planTier: "ultra",
    material: "platinum_plated",
    variant: "walk_pearl",
    glow: "radial-gradient(60% 60% at 50% 55%, rgba(255, 255, 255, 0.16) 0%, rgba(255, 255, 255, 0.04) 55%, transparent 82%)",
    edge: "linear-gradient(145deg, #E4EDE7 0%, #B9C8C0 60%, #D2DED8 100%)",
    tabActive:
      "bg-[linear-gradient(160deg,#F6FBF7_0%,#DCE8E1_55%,#C2D2CA_100%)] text-[#06302A] ring-1 ring-inset ring-white/[0.55] shadow-[0_6px_18px_rgba(255,255,255,0.12)]",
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
                            ? item.tabActive
                            : "text-[#A2ABA6] hover:bg-white/[0.04] hover:text-[#F5F7F6]"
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

              {/* Studio Body: the card is the protagonist — it owns the full
                  width, with real physical depth, and the controls sit under it
                  as a compact state strip instead of a neighbouring panel. */}
              <div className="relative z-10 mt-6">
                <DesktopParallaxLayer targetRef={sectionRef} offset={8}>
                  {/* Capped at 560px: the face is drawn for a real card's
                      proportions, so letting it span the whole panel would blow
                      up the surface while its typography stayed miniature. */}
                  <div className="relative mx-auto w-full max-w-[560px]">
                    {/* Preset-tinted studio light behind the card */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -inset-x-8 -inset-y-12"
                      style={{ background: activeCard.glow }}
                    />
                    {/* Physical edge extrusion, so the card reads as a slab and
                        not as a pasted rectangle */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-[26px]"
                      style={{
                        background: activeCard.edge,
                        transform: "translate3d(3px, 9px, 0)",
                      }}
                    />
                    {/* Contact shadow on the studio floor */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-10 -bottom-8 h-12 rounded-full"
                      style={{
                        background:
                          "radial-gradient(ellipse at center, rgba(0, 0, 0, 0.72) 0%, rgba(0, 0, 0, 0.24) 45%, transparent 74%)",
                      }}
                    />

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
                          className="relative aspect-[1.586/1] w-full overflow-hidden rounded-[26px] shadow-[0_34px_80px_rgba(0,0,0,0.62)]"
                        >
                          {/* The shared card face: the same component, preset,
                              chip, contactless mark and engraved number the app
                              renders. The studio supplies only the format. */}
                          <WalkCardFace
                            side="front"
                            spec={getCardVariantSpec(activeCard.variant)}
                            material={activeCard.material}
                            accent="emerald"
                            holderName="Daniel Costa"
                            last4="4821"
                            expiryDisplay="09/30"
                            kind={activeCard.kind}
                            planTier={activeCard.planTier}
                            currency="EUR"
                            colorPreset={activeCard.preset}
                            contactlessEnabled={contactlessEnabled}
                            status={frozen ? "frozen" : "active"}
                            isDemoMode
                            interactive={false}
                            showcase
                            minimalFace={false}
                          />

                          {/* Frozen state: the card itself freezes over — ice
                              creeping in from the edges, colour drained, and a
                              stamped band across the face — instead of a generic
                              dimming scrim with a floating pill. */}
                          {frozen && (
                            <>
                              <div
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-0 z-20 bg-[linear-gradient(135deg,rgba(228,245,255,0.30)_0%,rgba(186,210,224,0.14)_40%,rgba(228,245,255,0.24)_100%)] backdrop-blur-[1.5px] backdrop-saturate-[0.72]"
                              />
                              <div
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-0 z-20"
                                style={{
                                  boxShadow:
                                    "inset 0 0 42px 10px rgba(226, 244, 255, 0.48), inset 0 0 0 1px rgba(255, 255, 255, 0.45)",
                                }}
                              />
                              {/* The stamp, not a scrim pill: a frosted badge
                                  that names the state and what it means. */}
                              <div
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center"
                              >
                                <div className="flex items-center gap-2.5 rounded-2xl border border-white/25 bg-[#07110D]/[0.82] px-3.5 py-2.5 shadow-[0_18px_44px_rgba(0,0,0,0.48)] backdrop-blur-sm sm:gap-3 sm:px-4">
                                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#B7FF32] text-[#050505]">
                                    <Lock className="h-3.5 w-3.5" />
                                  </span>
                                  <span className="flex flex-col leading-tight">
                                    <span className="text-[10.5px] font-bold uppercase tracking-[0.24em] text-[#F5F7F6] sm:text-[11px]">
                                      Congelado
                                    </span>
                                    <span className="mt-0.5 text-[10px] font-medium text-[#C6CFC9]">
                                      Pagamentos suspensos
                                    </span>
                                  </span>
                                </div>
                              </div>
                              <span className="sr-only">Cartão temporariamente congelado</span>
                            </>
                          )}
                        </motion.div>
                      </AnimatePresence>
                    </MotionInteractiveCard3DStage>
                  </div>
                </DesktopParallaxLayer>

                {/* Live control strip: the switches that act on the card above */}
                <div className="mt-7 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <div className="flex items-center justify-between gap-2.5 rounded-2xl border border-white/[0.09] bg-[#111512] px-3.5 py-3">
                    <span className="inline-flex min-w-0 items-center gap-1.5 text-[12.5px] font-medium text-[#E4E9E6]">
                      <Lock className="h-3.5 w-3.5 text-[#8E9893]" aria-hidden="true" />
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

                  <div className="flex items-center justify-between gap-2.5 rounded-2xl border border-white/[0.09] bg-[#111512] px-3.5 py-3">
                    <span className="inline-flex min-w-0 items-center gap-1.5 text-[12.5px] font-medium text-[#E4E9E6]">
                      <Globe className="h-3.5 w-3.5 text-[#8E9893]" aria-hidden="true" />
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

                  <div className="flex items-center justify-between gap-2.5 rounded-2xl border border-white/[0.09] bg-[#111512] px-3.5 py-3">
                    <span className="inline-flex min-w-0 items-center gap-1.5 text-[12.5px] font-medium text-[#E4E9E6]">
                      <Wifi className="h-3.5 w-3.5 text-[#8E9893]" aria-hidden="true" />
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
                </div>

                <div className="mt-2.5 flex flex-col gap-3 rounded-2xl border border-white/[0.09] bg-[#111512] px-4 py-3 sm:flex-row sm:items-center">
                  <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#8E9893]">
                    Limite mensal (exemplo)
                  </p>
                  <div className="grid grid-cols-3 gap-1.5 sm:ml-auto sm:w-[300px]">
                    {LIMIT_OPTIONS.map((limit) => {
                      const active = limit === selectedLimit;
                      return (
                        <button
                          key={limit}
                          type="button"
                          onClick={() => setSelectedLimit(limit)}
                          aria-pressed={active}
                          className={`min-h-[34px] rounded-xl text-[11.5px] font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B7FF32] ${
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
            </WalkSpotlightCard>
          </MotionScrollDepthStage>
        </div>
      </div>
    </section>
  );
}
