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
import { WALK_LANDING_TRANSITIONS } from "../landing-tokens";
import { DesktopParallaxLayer, EditorialReveal } from "./WalkBelowHeroMotion";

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
      "linear-gradient(135deg, #1A221D 0%, #0A0E0C 52%, #132A1C 100%)",
    border: "1px solid rgba(183, 255, 50, 0.34)",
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
    border: "1px solid rgba(0, 133, 66, 0.25)",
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
 * Section C — Interactive Product Experience Showcase (#cartoes).
 * Demonstrates real implemented WALK card formats and live controls in a
 * layered floating composition (no repetitive smartphone mockup).
 */
export function WalkProductExperienceSection() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const prefersReducedMotion = useReducedMotion();

  const [selectedFormat, setSelectedFormat] = useState<CardFormatId>("virtual");
  const [frozen, setFrozen] = useState(false);
  const [onlineEnabled, setOnlineEnabled] = useState(true);
  const [contactlessEnabled, setContactlessEnabled] = useState(true);
  const [selectedLimit, setSelectedLimit] = useState<(typeof LIMIT_OPTIONS)[number]>("1 500 €");

  const activeCard =
    CARD_FORMAT_PREVIEWS.find((c) => c.id === selectedFormat) ??
    CARD_FORMAT_PREVIEWS[0];

  const primaryInk = activeCard.isDarkFace ? "text-[#F5F7F6]" : "text-[#0B0F0D]";
  const mutedInk = activeCard.isDarkFace
    ? "text-[#A7B2AC]"
    : "text-[#0B0F0D]/65";

  return (
    <section
      ref={sectionRef}
      id="cartoes"
      aria-labelledby="walk-experience-heading"
      data-testid="walk-section-experience"
      className="scroll-mt-20 w-full max-w-full overflow-x-clip bg-[#F4F6F5] text-[#141716]"
    >
      <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8 pb-20 pt-4 sm:pb-28 sm:pt-8">
        <div className="rounded-[32px] border border-[#DCE2DF] bg-[#FAFBF9] p-6 sm:p-10 lg:p-14 shadow-[0_24px_64px_rgba(12,24,18,0.06)]">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Left Editorial Narrative */}
            <EditorialReveal className="lg:col-span-5">
              <p className="inline-flex items-center gap-2 rounded-full border border-[#008542]/20 bg-[#E6F4E8] px-3.5 py-1 text-[11.5px] font-semibold tracking-[0.12em] uppercase text-[#006B35]">
                <span>A app WALK</span>
              </p>

              <h2
                id="walk-experience-heading"
                className="mt-4 text-[clamp(1.9rem,4.6vw,2.95rem)] font-bold leading-[1.08] tracking-[-0.03em] text-[#111413]"
              >
                O teu cartão.
                <br />
                O teu controlo.
              </h2>

              <p className="mt-4 text-[15px] sm:text-[16px] leading-[1.65] text-[#4E5953]">
                Experimenta abaixo os controlos disponíveis na aplicação WALK:
                alterna entre formatos de cartão, ajusta o limite mensal e
                testa o congelamento imediato com reflexo instantâneo.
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

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link
                  href="/cartoes"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-[#050505] px-6 text-sm font-semibold text-[#F5F7F6] transition-all duration-200 hover:bg-[#191E1B] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#006B35] focus-visible:ring-offset-2"
                >
                  <span>Configurar cartão</span>
                  <ArrowRight className="h-4 w-4 text-[#B7FF32]" aria-hidden="true" />
                </Link>

                <Link
                  href="/app/cartoes"
                  className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-full border border-[#CFD8D2] bg-[#F4F6F5] px-5 text-sm font-semibold text-[#141716] transition-colors hover:border-[#006B35]/50 hover:text-[#006B35] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#006B35]"
                >
                  <span>Gerir na aplicação</span>
                </Link>
              </div>
            </EditorialReveal>

            {/* Right Interactive Layered Card + App Controls Stage */}
            <div className="lg:col-span-7">
              <div className="relative rounded-[26px] border border-[#E2E7E4] bg-[#F1F4F2] p-4 sm:p-6">
                {/* Format Selector Tabs */}
                <div className="flex flex-wrap items-center justify-between gap-3 pb-5">
                  <div
                    role="tablist"
                    aria-label="Formatos de cartão WALK"
                    className="inline-flex rounded-full border border-[#D8E0DB] bg-[#FAFBF9] p-1"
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
                          className={`min-h-[38px] rounded-full px-4 text-xs sm:text-[13px] font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#006B35] ${
                            active
                              ? "bg-[#050505] text-[#B7FF32] shadow-walk-xs"
                              : "text-[#4E5953] hover:text-[#141716]"
                          }`}
                        >
                          {item.tabLabel}
                        </button>
                      );
                    })}
                  </div>

                  <span className="text-[11px] font-medium text-[#5A6660]">
                    Controlo interativo
                  </span>
                </div>

                {/* Layered Floating Card + Real App Control Panel */}
                <div className="grid grid-cols-1 items-center gap-5 md:grid-cols-12">
                  {/* Floating Card Plane with subtle Desktop-only Scroll Parallax */}
                  <DesktopParallaxLayer
                    targetRef={sectionRef}
                    offset={12}
                    className="md:col-span-7"
                  >
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={activeCard.id}
                        initial={
                          prefersReducedMotion
                            ? false
                            : { opacity: 0, y: 10, scale: 0.98 }
                        }
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={
                          prefersReducedMotion
                            ? undefined
                            : { opacity: 0, y: -8, scale: 0.98 }
                        }
                        transition={{
                          duration: 0.28,
                          ease: WALK_LANDING_TRANSITIONS.cinematicEase,
                        }}
                        className="relative aspect-[1.586/1] w-full overflow-hidden rounded-[22px] p-5 sm:p-6 flex flex-col justify-between shadow-[0_24px_54px_rgba(8,18,12,0.22)]"
                        style={{
                          background: activeCard.surfaceBg,
                          border: activeCard.border,
                        }}
                      >
                        {/* Subtle watermark emblem */}
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 400 400"
                          fill="none"
                          className="pointer-events-none absolute -bottom-10 -right-8 h-48 w-48 opacity-[0.09]"
                        >
                          <path
                            d={WALK_BRAND_EMBLEM_PATH}
                            fill={activeCard.isDarkFace ? "#B7FF32" : "#050505"}
                            fillRule="evenodd"
                            clipRule="evenodd"
                          />
                        </svg>

                        {/* Top Row */}
                        <div className="relative z-10 flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <svg
                              aria-hidden="true"
                              viewBox="70 50 260 300"
                              className={`h-7 w-7 ${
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

                        {/* Middle Chip / Descriptor */}
                        <div className="relative z-10 flex items-center justify-between">
                          {activeCard.showChip ? (
                            <div
                              aria-hidden="true"
                              className="h-7 w-10 rounded-[6px] border border-[#B7FF32]/30 bg-[#1B221B]"
                            />
                          ) : (
                            <span className={`text-[11px] font-medium ${mutedInk}`}>
                              {activeCard.badge}
                            </span>
                          )}
                          <span
                            className={`font-mono text-xs font-semibold tabular-nums ${primaryInk}`}
                          >
                            Limite: {selectedLimit}
                          </span>
                        </div>

                        {/* Bottom Row */}
                        <div className="relative z-10 flex items-end justify-between gap-2">
                          <div>
                            <p className={`text-[10px] uppercase tracking-[0.14em] ${mutedInk}`}>
                              {activeCard.subtitle}
                            </p>
                            <p
                              className={`mt-0.5 font-mono text-xs font-semibold tracking-[0.16em] ${primaryInk}`}
                            >
                              •••• &nbsp;•••• &nbsp;•••• &nbsp;WALK
                            </p>
                          </div>

                          <div className={`flex items-center gap-2 text-[10px] font-semibold ${mutedInk}`}>
                            <span>{onlineEnabled ? "Online" : "Online off"}</span>
                            <span>·</span>
                            <span>{contactlessEnabled ? "NFC" : "NFC off"}</span>
                          </div>
                        </div>

                        {/* Sleek Frozen State Veil */}
                        {frozen && (
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-[#050505]/45 backdrop-blur-[2px]"
                          >
                            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-[#050505]/90 px-4 py-2 text-xs font-semibold text-[#F5F7F6] shadow-lg">
                              <Lock className="h-3.5 w-3.5 text-[#B7FF32]" />
                              <span>Cartão temporariamente congelado</span>
                            </div>
                          </div>
                        )}
                      </motion.div>
                    </AnimatePresence>
                  </DesktopParallaxLayer>

                  {/* Layered Interactive Controls Card */}
                  <div className="md:col-span-5 space-y-3 rounded-2xl border border-[#DCE2DF] bg-[#FAFBF9] p-4 shadow-[0_12px_32px_rgba(10,20,14,0.06)]">
                    <div className="flex items-center gap-2 border-b border-[#EAEFEA] pb-2.5">
                      <SlidersHorizontal
                        className="h-4 w-4 text-[#006B35]"
                        aria-hidden="true"
                      />
                      <span className="text-xs font-bold uppercase tracking-[0.12em] text-[#141716]">
                        Controlos do cartão
                      </span>
                    </div>

                    {/* Freeze Toggle */}
                    <div className="flex items-center justify-between gap-3 py-1">
                      <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#1E2521]">
                        <Lock className="h-3.5 w-3.5 text-[#56615B]" aria-hidden="true" />
                        <span>Congelar cartão</span>
                      </span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={frozen}
                        aria-label="Congelar cartão"
                        onClick={() => setFrozen((v) => !v)}
                        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#006B35] ${
                          frozen ? "bg-[#050505]" : "bg-[#D2DBD6]"
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 rounded-full transition-transform ${
                            frozen
                              ? "translate-x-6 bg-[#B7FF32]"
                              : "translate-x-1 bg-[#FAFBF9]"
                          }`}
                        />
                      </button>
                    </div>

                    {/* Online Payments Toggle */}
                    <div className="flex items-center justify-between gap-3 py-1">
                      <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#1E2521]">
                        <Globe className="h-3.5 w-3.5 text-[#56615B]" aria-hidden="true" />
                        <span>Compras online</span>
                      </span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={onlineEnabled}
                        aria-label="Compras online"
                        onClick={() => setOnlineEnabled((v) => !v)}
                        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#006B35] ${
                          onlineEnabled ? "bg-[#008542]" : "bg-[#D2DBD6]"
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 rounded-full bg-[#FAFBF9] transition-transform ${
                            onlineEnabled ? "translate-x-6" : "translate-x-1"
                          }`}
                        />
                      </button>
                    </div>

                    {/* Contactless Toggle */}
                    <div className="flex items-center justify-between gap-3 py-1">
                      <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#1E2521]">
                        <Wifi className="h-3.5 w-3.5 text-[#56615B]" aria-hidden="true" />
                        <span>Contactless NFC</span>
                      </span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={contactlessEnabled}
                        aria-label="Contactless NFC"
                        onClick={() => setContactlessEnabled((v) => !v)}
                        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#006B35] ${
                          contactlessEnabled ? "bg-[#008542]" : "bg-[#D2DBD6]"
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 rounded-full bg-[#FAFBF9] transition-transform ${
                            contactlessEnabled ? "translate-x-6" : "translate-x-1"
                          }`}
                        />
                      </button>
                    </div>

                    {/* Monthly Limit Selector */}
                    <div className="border-t border-[#EAEFEA] pt-3">
                      <p className="text-[11px] font-semibold text-[#4E5953]">
                        Limite mensal (exemplo)
                      </p>
                      <div className="mt-2 grid grid-cols-3 gap-1.5">
                        {LIMIT_OPTIONS.map((limit) => {
                          const active = limit === selectedLimit;
                          return (
                            <button
                              key={limit}
                              type="button"
                              onClick={() => setSelectedLimit(limit)}
                              aria-pressed={active}
                              className={`min-h-[34px] rounded-xl text-[11px] font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#006B35] ${
                                active
                                  ? "bg-[#050505] text-[#B7FF32]"
                                  : "bg-[#EEF2EF] text-[#3F4A44] hover:bg-[#E1E8E3]"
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
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
