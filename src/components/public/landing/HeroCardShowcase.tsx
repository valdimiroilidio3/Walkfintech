"use client";

import { motion, useReducedMotion } from "framer-motion";
import { WALK_BRAND_EMBLEM_PATH } from "@/components/brand/WalkBrandMark";
import { WALK_LANDING_TRANSITIONS } from "./landing-tokens";

/**
 * Hero centerpiece: a dark machined smartphone cradling a realistic
 * lime-green WALK card with the official WALK emblem (top-left),
 * contactless icon (top-right), subtle internal WALK watermark,
 * controlled specular sheen, and zero third-party network logos.
 */
export function HeroCardShowcase() {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div
      data-testid="walk-hero-card-showcase"
      className="relative mx-auto flex w-full max-w-[340px] sm:max-w-[380px] lg:max-w-[420px] items-center justify-center py-3 sm:py-5 select-none"
    >
      {/* Subtle controlled lime-green ambient reflection behind the phone (SVG radial, no CSS blur halos) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 460 460"
        fill="none"
        className="pointer-events-none absolute -inset-6 h-[calc(100%+3rem)] w-[calc(100%+3rem)]"
      >
        <defs>
          <radialGradient id="walk-lime-aura" cx="50%" cy="48%" r="48%">
            <stop offset="0%" stopColor="#B9F52F" stopOpacity="0.22" />
            <stop offset="46%" stopColor="#72B81E" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#080908" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="230" cy="222" r="215" fill="url(#walk-lime-aura)" />
      </svg>

      {/* Dark Machined Smartphone Shell */}
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          duration: 0.65,
          ease: WALK_LANDING_TRANSITIONS.cinematicEase,
        }}
        className="relative z-10 w-[238px] sm:w-[264px] lg:w-[278px]"
      >
        {/* Outer titanium-dark bezel */}
        <div
          aria-hidden="true"
          className="relative aspect-[9/17.6] w-full rounded-[42px] sm:rounded-[46px] p-[9px] sm:p-[10px]"
          style={{
            background:
              "linear-gradient(155deg, #2B2F2C 0%, #151816 38%, #0E100F 74%, #222623 100%)",
            boxShadow:
              "0 36px 80px rgba(0, 0, 0, 0.82), 0 0 0 1px rgba(255, 255, 255, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.14)",
          }}
        >
          {/* Side hardware buttons */}
          <span className="absolute -left-[2px] top-[96px] h-7 w-[2.5px] rounded-l bg-[#2B2F2C]" />
          <span className="absolute -left-[2px] top-[136px] h-11 w-[2.5px] rounded-l bg-[#2B2F2C]" />
          <span className="absolute -right-[2px] top-[122px] h-14 w-[2.5px] rounded-r bg-[#2B2F2C]" />

          {/* Dark OLED Display */}
          <div
            className="relative flex h-full w-full flex-col justify-between overflow-hidden rounded-[34px] sm:rounded-[37px] px-4 pb-5 pt-3.5"
            style={{
              background:
                "linear-gradient(180deg, #101311 0%, #0A0C0B 52%, #0D100E 100%)",
              boxShadow: "inset 0 0 0 1px rgba(255, 255, 255, 0.05)",
            }}
          >
            {/* Dynamic Island */}
            <div className="mx-auto h-[22px] w-[78px] rounded-full bg-[#040504] ring-1 ring-white/[0.06]" />

            {/* Subtle minimal wallet screen context above & below the floating card */}
            <div className="mt-4 flex items-center justify-between px-1 opacity-70">
              <div className="flex items-center gap-1.5">
                <svg
                  viewBox="70 50 260 300"
                  className="h-3.5 w-3.5 text-[#B9F52F]"
                  fill="none"
                >
                  <path
                    d={WALK_BRAND_EMBLEM_PATH}
                    fill="currentColor"
                    fillRule="evenodd"
                    clipRule="evenodd"
                  />
                </svg>
                <span className="text-[10px] font-semibold tracking-[0.14em] uppercase text-[#C8D0CB]">
                  Carteira
                </span>
              </div>
              <span className="h-1.5 w-1.5 rounded-full bg-[#B9F52F]/80" />
            </div>

            {/* Recessed dark space where the lime card floats */}
            <div className="my-auto h-[140px] sm:h-[154px]" />

            {/* Subtle app chrome footer inside phone */}
            <div className="space-y-2.5 px-1">
              <div className="flex items-center justify-between rounded-2xl border border-white/[0.06] bg-white/[0.03] px-3 py-2.5">
                <div className="space-y-1">
                  <div className="h-1.5 w-14 rounded-full bg-white/25" />
                  <div className="h-1.5 w-20 rounded-full bg-white/10" />
                </div>
                <span className="rounded-full bg-[#B9F52F]/15 px-2 py-0.5 text-[9px] font-semibold text-[#B9F52F]">
                  Ativo
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="h-8 rounded-xl border border-white/[0.05] bg-white/[0.025]" />
                <div className="h-8 rounded-xl border border-white/[0.05] bg-white/[0.025]" />
                <div className="h-8 rounded-xl border border-white/[0.05] bg-white/[0.025]" />
              </div>

              {/* Home indicator */}
              <div className="mx-auto mt-1 h-1 w-24 rounded-full bg-white/20" />
            </div>
          </div>
        </div>

        {/* Central Lime-Green WALK Card — floating heroically across the dark smartphone */}
        <motion.div
          role="img"
          aria-label="Cartão WALK verde-limão com símbolo oficial WALK e tecnologia contactless"
          initial={
            prefersReducedMotion ? false : { opacity: 0, y: 16, scale: 0.96 }
          }
          animate={
            prefersReducedMotion
              ? { opacity: 1, y: 0, scale: 1 }
              : {
                  opacity: 1,
                  y: [0, -5, 0],
                  scale: 1,
                }
          }
          transition={
            prefersReducedMotion
              ? { duration: 0.01 }
              : {
                  opacity: {
                    duration: 0.6,
                    delay: 0.12,
                    ease: WALK_LANDING_TRANSITIONS.cinematicEase,
                  },
                  scale: {
                    duration: 0.6,
                    delay: 0.12,
                    ease: WALK_LANDING_TRANSITIONS.cinematicEase,
                  },
                  y: {
                    duration: 6.5,
                    repeat: Infinity,
                    ease: "easeInOut",
                    delay: 0.7,
                  },
                }
          }
          className="absolute left-1/2 top-[43%] z-20 w-[286px] sm:w-[322px] lg:w-[344px] -translate-x-1/2 -translate-y-1/2 aspect-[1.586/1] overflow-hidden rounded-[20px] sm:rounded-[22px] p-5 sm:p-6 flex flex-col justify-between"
          style={{
            background:
              "linear-gradient(132deg, #D2FF4C 0%, #B9F52F 44%, #9BDD19 100%)",
            boxShadow:
              "0 28px 54px rgba(0, 0, 0, 0.72), 0 10px 24px rgba(185, 245, 47, 0.16), inset 0 1px 0 rgba(255, 255, 255, 0.55), inset 0 -1px 0 rgba(8, 9, 8, 0.16)",
            border: "1px solid rgba(255, 255, 255, 0.34)",
          }}
        >
          {/* Controlled satin metallic diagonal reflection */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "linear-gradient(115deg, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0.08) 28%, rgba(255,255,255,0) 54%, rgba(8,9,8,0.08) 100%)",
            }}
          />

          {/* Subtle oversized WALK emblem watermark integrated into the card */}
          <svg
            aria-hidden="true"
            viewBox="0 0 400 400"
            fill="none"
            className="pointer-events-none absolute -bottom-10 -right-8 h-[205px] w-[205px] sm:h-[228px] sm:w-[228px] opacity-[0.085]"
          >
            <path
              d={WALK_BRAND_EMBLEM_PATH}
              fill="#080908"
              fillRule="evenodd"
              clipRule="evenodd"
            />
          </svg>

          {/* Top Row: Official WALK Icon (top-left) + Contactless Symbol (top-right) */}
          <div className="relative z-10 flex items-start justify-between">
            <div className="flex items-center">
              <svg
                aria-hidden="true"
                viewBox="70 50 260 300"
                className="h-8 w-8 sm:h-9 sm:w-9 text-[#080908]"
                fill="none"
              >
                <path
                  d={WALK_BRAND_EMBLEM_PATH}
                  fill="currentColor"
                  fillRule="evenodd"
                  clipRule="evenodd"
                />
              </svg>
            </div>

            {/* Contactless NFC symbol */}
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="h-6 w-6 text-[#080908]/85"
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

          {/* Middle-Left: Precision Sculpted EMV Chip */}
          <div className="relative z-10 flex items-center">
            <div
              aria-hidden="true"
              className="h-[28px] w-[38px] sm:h-[31px] sm:w-[42px] rounded-[7px] border border-[#080908]/25 overflow-hidden"
              style={{
                background:
                  "linear-gradient(135deg, #272B24 0%, #151814 50%, #2C3128 100%)",
                boxShadow: "inset 0 1px 0 rgba(255,255,255,0.22)",
              }}
            >
              <svg viewBox="0 0 42 31" fill="none" className="h-full w-full">
                <path
                  d="M0 10.5H14M28 10.5H42M0 20.5H14M28 20.5H42M14 0V31M28 0V31"
                  stroke="rgba(185, 245, 47, 0.34)"
                  strokeWidth="1"
                />
                <rect
                  x="14"
                  y="10.5"
                  width="14"
                  height="10"
                  rx="2"
                  stroke="rgba(185, 245, 47, 0.38)"
                  strokeWidth="1"
                />
              </svg>
            </div>
          </div>

          {/* Bottom Row: Clean original WALK signature only — zero third-party logos, zero fake PAN */}
          <div className="relative z-10 flex items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#080908]/65">
                Cartão Multimoeda
              </p>
              <p className="mt-0.5 text-[13px] font-bold tracking-[0.06em] text-[#080908]">
                WALK
              </p>
            </div>

            <span className="rounded-full bg-[#080908]/10 px-2.5 py-1 text-[10px] font-semibold tracking-[0.1em] uppercase text-[#080908]/80">
              Virtual · Físico
            </span>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}
