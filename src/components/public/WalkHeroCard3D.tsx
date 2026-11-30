"use client";

import { useState, type MouseEvent } from "react";
import { motion, useReducedMotion } from "framer-motion";

/**
 * Dominant Hero 3D tilted translucent frosted-glass WALK bank card floating over
 * the signature luminous green circle (#19D83F).
 * - Strictly synthetic masked display (zero real card numbers, zero CVV, zero PII)
 * - Slow floating motion + subtle pointer-driven 3D parallax on compatible pointer devices
 * - Automatically disables motion effects when `prefers-reduced-motion` is enabled
 */
export function WalkHeroCard3D() {
  const prefersReducedMotion = useReducedMotion();
  const [tilt, setTilt] = useState({ rotateX: 0, rotateY: 0 });

  function handlePointerMove(e: MouseEvent<HTMLDivElement>) {
    if (prefersReducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rotateX: Number((-py * 10).toFixed(2)),
      rotateY: Number((px * 12).toFixed(2)),
    });
  }

  function handlePointerLeave() {
    setTilt({ rotateX: 0, rotateY: 0 });
  }

  return (
    <div
      className="relative mx-auto flex w-full max-w-[460px] items-center justify-center py-8 sm:py-10 lg:py-6"
      onMouseMove={handlePointerMove}
      onMouseLeave={handlePointerLeave}
      style={{ perspective: "1200px" }}
    >
      {/* Large vivid luminous green circle anchored behind the right side of the card */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute right-[-4%] sm:right-[-6%] lg:right-[-10%] top-1/2 -translate-y-1/2 h-[220px] w-[220px] sm:h-[290px] sm:w-[290px] lg:h-[325px] lg:w-[325px] rounded-full shadow-[0_0_90px_rgba(25,216,63,0.34)]"
        style={{
          background:
            "linear-gradient(145deg, #27EC4F 0%, #19D83F 54%, #10B334 100%)",
        }}
        animate={
          prefersReducedMotion
            ? undefined
            : { scale: [1, 1.03, 1] }
        }
        transition={{ duration: 7.5, repeat: Infinity, ease: "easeInOut" }}
      />

      {/* Subtle emerald sparkle beside the top-left of the card */}
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute -top-1 right-[18%] opacity-85"
      >
        <path
          d="M12 1.5C12.8 7.8 16.2 11.2 22.5 12C16.2 12.8 12.8 16.2 12 22.5C11.2 16.2 7.8 12.8 1.5 12C7.8 11.2 11.2 7.8 12 1.5Z"
          fill="#19D83F"
        />
      </svg>

      {/* 3D Floating Translucent Frosted-Glass WALK Card */}
      <motion.div
        role="img"
        aria-label="Cartão WALK multimoeda em perspetiva tridimensional"
        className="relative z-10 w-[290px] sm:w-[365px] lg:w-[400px] aspect-[1.586/1] rounded-[22px] p-5 sm:p-6 lg:p-7 text-white select-none will-change-transform"
        style={{
          transformStyle: "preserve-3d",
          background:
            "linear-gradient(128deg, rgba(84, 96, 89, 0.58) 0%, rgba(30, 48, 37, 0.62) 48%, rgba(22, 118, 49, 0.56) 100%)",
          backdropFilter: "blur(18px)",
          WebkitBackdropFilter: "blur(18px)",
          border: "1px solid rgba(255, 255, 255, 0.22)",
          boxShadow:
            "0 34px 70px rgba(3, 12, 7, 0.62), inset 0 1px 0 rgba(255, 255, 255, 0.34), inset -1px -1px 0 rgba(25, 216, 63, 0.24)",
        }}
        initial={
          prefersReducedMotion
            ? { rotateZ: 11 }
            : { opacity: 0, y: 18, rotateZ: 14 }
        }
        animate={
          prefersReducedMotion
            ? { opacity: 1, rotateZ: 11 }
            : {
                opacity: 1,
                y: [0, -9, 0],
                rotateZ: 11,
                rotateX: tilt.rotateX,
                rotateY: tilt.rotateY,
              }
        }
        transition={{
          opacity: { duration: 0.65, ease: [0.22, 1, 0.36, 1] },
          y: { duration: 6.4, repeat: Infinity, ease: "easeInOut" },
          rotateX: { type: "spring", stiffness: 170, damping: 20 },
          rotateY: { type: "spring", stiffness: 170, damping: 20 },
        }}
      >
        {/* Controlled diagonal glass sheen & lit emerald right edge */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[22px] overflow-hidden"
        >
          <div
            className="absolute -top-1/2 -left-1/4 h-[170%] w-[70%] rotate-[22deg]"
            style={{
              background:
                "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.12) 48%, transparent 100%)",
            }}
          />
          <div
            className="absolute inset-y-0 right-0 w-[44%]"
            style={{
              background:
                "linear-gradient(90deg, transparent 0%, rgba(25, 216, 63, 0.28) 100%)",
            }}
          />
        </div>

        <div className="relative z-10 flex h-full flex-col justify-between">
          {/* Card Top Row: Minimalist WALK twin-circle mark + NFC Contactless Icon */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex items-center" aria-hidden="true">
                <span className="h-5 w-5 rounded-full bg-white/95" />
                <span className="-ml-2 h-5 w-5 rounded-full bg-white/55 border border-white/60" />
              </span>
              <span className="text-[11px] font-bold tracking-[0.22em] text-white/90 uppercase">
                WALK
              </span>
            </div>

            {/* Contactless NFC icon */}
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              className="text-white/85"
            >
              <path
                d="M8.5 15.5a5 5 0 0 0 0-7"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
              />
              <path
                d="M12 18a8.5 8.5 0 0 0 0-12"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
              />
              <path
                d="M15.5 20.5a12 12 0 0 0 0-17"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
              />
            </svg>
          </div>

          {/* Card Center: Chip + Masked Non-Sensitive Placeholder Number */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2.5">
              {/* Refined metallic EMV chip */}
              <div
                aria-hidden="true"
                className="h-6 w-8 rounded-md border border-white/35 bg-gradient-to-br from-white/30 to-white/10 grid grid-cols-3 gap-px p-0.5"
              >
                <span className="rounded-[1px] border border-white/25" />
                <span className="rounded-[1px] border border-white/25" />
                <span className="rounded-[1px] border border-white/25" />
              </div>
              <span className="text-[10px] font-medium tracking-[0.14em] uppercase text-white/65">
                Cartão Multimoeda
              </span>
            </div>

            <p className="font-mono text-base sm:text-xl font-semibold tracking-[0.16em] text-white tabular-nums drop-shadow-[0_1px_2px_rgba(0,0,0,0.28)]">
              •••• &nbsp;•••• &nbsp;•••• &nbsp;WALK
            </p>
          </div>

          {/* Card Bottom Row: Holder, Expiry, Geometric WALK Emblem */}
          <div className="flex items-end justify-between gap-4">
            <div className="flex items-center gap-6 sm:gap-8">
              <div>
                <p className="text-[9px] uppercase tracking-[0.12em] text-white/60">
                  Titular
                </p>
                <p className="mt-0.5 text-xs sm:text-[13px] font-semibold tracking-wider text-white/95">
                  CLIENTE WALK
                </p>
              </div>
              <div>
                <p className="text-[9px] uppercase tracking-[0.12em] text-white/60">
                  Moedas
                </p>
                <p className="mt-0.5 font-mono text-xs sm:text-[13px] font-semibold tracking-wider text-white/95">
                  EUR · USD
                </p>
              </div>
            </div>

            {/* Signature geometric white square emblem (matching reference bottom-right motif) */}
            <svg
              width="28"
              height="28"
              viewBox="0 0 28 28"
              fill="none"
              aria-hidden="true"
              className="shrink-0 text-white"
            >
              <rect x="2" y="2" width="6.5" height="6.5" rx="1.5" fill="currentColor" />
              <rect x="10.75" y="2" width="6.5" height="6.5" rx="1.5" fill="currentColor" fillOpacity="0.65" />
              <rect x="19.5" y="2" width="6.5" height="6.5" rx="1.5" fill="currentColor" />
              <rect x="2" y="10.75" width="6.5" height="6.5" rx="1.5" fill="currentColor" fillOpacity="0.65" />
              <rect x="10.75" y="10.75" width="6.5" height="6.5" rx="1.5" fill="currentColor" />
              <rect x="19.5" y="10.75" width="6.5" height="6.5" rx="1.5" fill="currentColor" fillOpacity="0.65" />
              <rect x="2" y="19.5" width="6.5" height="6.5" rx="1.5" fill="currentColor" />
              <rect x="19.5" y="19.5" width="6.5" height="6.5" rx="1.5" fill="currentColor" />
            </svg>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
