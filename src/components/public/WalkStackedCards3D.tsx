"use client";

import { motion, useReducedMotion } from "framer-motion";

interface StackedCardProps {
  variant: "glass" | "emerald" | "light";
  label: string;
  tier: string;
}

function MiniWalkCardFace({ variant, label, tier }: StackedCardProps) {
  const isLight = variant === "light";
  const textPrimary = isLight ? "text-[#0F1B14]" : "text-white";
  const textMuted = isLight ? "text-[#4D6156]" : "text-white/75";
  const iconFill = isLight ? "text-[#0F1B14]" : "text-white";

  return (
    <div className="relative z-10 flex h-full flex-col justify-between p-4 sm:p-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="flex items-center" aria-hidden="true">
            <span
              className={`h-4 w-4 rounded-full ${
                isLight ? "bg-[#008542]" : "bg-white/95"
              }`}
            />
            <span
              className={`-ml-1.5 h-4 w-4 rounded-full ${
                isLight
                  ? "bg-[#19D83F]/75 border border-[#008542]/40"
                  : "bg-white/50 border border-white/60"
              }`}
            />
          </span>
          <span
            className={`text-[10px] font-bold tracking-[0.2em] uppercase ${textPrimary}`}
          >
            {tier}
          </span>
        </div>

        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={textMuted}
        >
          <path
            d="M8.5 15.5a5 5 0 0 0 0-7"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M12 18a8.5 8.5 0 0 0 0-12"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M15.5 20.5a12 12 0 0 0 0-17"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      </div>

      <div>
        <p className={`text-[9px] uppercase tracking-[0.14em] ${textMuted}`}>
          {label}
        </p>
        <p
          className={`mt-1 font-mono text-sm sm:text-base font-semibold tracking-[0.16em] tabular-nums ${textPrimary}`}
        >
          •••• &nbsp;•••• &nbsp;•••• &nbsp;WALK
        </p>
      </div>

      <div className="flex items-end justify-between">
        <div className="flex items-center gap-5">
          <div>
            <p className={`text-[8px] uppercase tracking-[0.12em] ${textMuted}`}>
              Titular
            </p>
            <p className={`text-[11px] font-semibold tracking-wider ${textPrimary}`}>
              CLIENTE WALK
            </p>
          </div>
          <div>
            <p className={`text-[8px] uppercase tracking-[0.12em] ${textMuted}`}>
              Estado
            </p>
            <p className={`font-mono text-[11px] font-semibold ${textPrimary}`}>
              ATIVO
            </p>
          </div>
        </div>

        <svg
          width="22"
          height="22"
          viewBox="0 0 28 28"
          fill="none"
          aria-hidden="true"
          className={iconFill}
        >
          <rect x="2" y="2" width="6.5" height="6.5" rx="1.5" fill="currentColor" />
          <rect x="10.75" y="2" width="6.5" height="6.5" rx="1.5" fill="currentColor" fillOpacity="0.65" />
          <rect x="19.5" y="2" width="6.5" height="6.5" rx="1.5" fill="currentColor" />
          <rect x="10.75" y="10.75" width="6.5" height="6.5" rx="1.5" fill="currentColor" />
          <rect x="2" y="19.5" width="6.5" height="6.5" rx="1.5" fill="currentColor" />
          <rect x="19.5" y="19.5" width="6.5" height="6.5" rx="1.5" fill="currentColor" />
        </svg>
      </div>
    </div>
  );
}

/**
 * Three-card isometric 3D stack faithfully matching the bottom featured card
 * section of the reference image:
 *  - Top: translucent frosted dark-emerald glass card
 *  - Middle: vivid luminous green WALK card (#19D83F -> #008542)
 *  - Bottom: clean crisp white WALK card (#FFFFFF)
 * Motion transforms live on outer motion wrappers so CSS 3D isometric rotation
 * on the card face is never overwritten.
 */
export function WalkStackedCards3D() {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div
      className="group relative mx-auto flex h-[340px] sm:h-[400px] w-full max-w-[440px] items-center justify-center select-none"
      role="img"
      aria-label="Conjunto de cartões WALK em três acabamentos sobrepostos em perspetiva"
      style={{ perspective: "1200px" }}
    >
      {/* Delicate wireframe geometric star behind left edge of stack (matching reference) */}
      <svg
        width="148"
        height="148"
        viewBox="0 0 148 148"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute left-0 sm:left-2 bottom-10 opacity-55"
      >
        <path
          d="M74 6L91 53L140 53L100 83L115 131L74 102L33 131L48 83L8 53L57 53L74 6Z"
          stroke="#FFFFFF"
          strokeOpacity="0.22"
          strokeWidth="1"
        />
      </svg>

      {/* Crisp small green sparkle right above the cards */}
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute right-6 top-3 opacity-85"
      >
        <path
          d="M12 1.5C12.8 7.8 16.2 11.2 22.5 12C16.2 12.8 12.8 16.2 12 22.5C11.2 16.2 7.8 12.8 1.5 12C7.8 11.2 11.2 7.8 12 1.5Z"
          fill="#19D83F"
        />
      </svg>

      {/* Bottom Layer — Crisp White WALK Card */}
      <motion.div
        className="absolute z-10"
        initial={prefersReducedMotion ? { y: 80 } : { opacity: 0, y: 108 }}
        whileInView={prefersReducedMotion ? { y: 80 } : { opacity: 1, y: 80 }}
        viewport={{ once: true, amount: 0.35 }}
        transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
      >
        <div
          className="w-[255px] sm:w-[305px] aspect-[1.586/1] rounded-[20px] shadow-[0_24px_48px_rgba(3,10,6,0.58)] transition-transform duration-500 ease-out group-hover:translate-y-2"
          style={{
            background: "linear-gradient(135deg, #FFFFFF 0%, #EEF4F0 100%)",
            border: "1px solid rgba(255, 255, 255, 0.9)",
            transform: "rotateX(24deg) rotateZ(-8deg) skewX(-14deg)",
          }}
        >
          <MiniWalkCardFace
            variant="light"
            tier="WALK PLUS"
            label="Cartão Físico"
          />
        </div>
      </motion.div>

      {/* Middle Layer — Vibrant Luminous Emerald Green WALK Card */}
      <motion.div
        className="absolute z-20"
        initial={prefersReducedMotion ? { y: 8 } : { opacity: 0, y: 36 }}
        whileInView={prefersReducedMotion ? { y: 8 } : { opacity: 1, y: 8 }}
        viewport={{ once: true, amount: 0.35 }}
        transition={{ duration: 0.65, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
      >
        <div
          className="w-[255px] sm:w-[305px] aspect-[1.586/1] rounded-[20px] shadow-[0_24px_54px_rgba(10,36,18,0.62)] transition-transform duration-500 ease-out"
          style={{
            background:
              "linear-gradient(128deg, #27EC4F 0%, #19D83F 48%, #008542 100%)",
            border: "1px solid rgba(186, 255, 200, 0.48)",
            transform: "rotateX(24deg) rotateZ(-8deg) skewX(-14deg)",
          }}
        >
          <MiniWalkCardFace
            variant="emerald"
            tier="WALK PREMIUM"
            label="Cartão Virtual"
          />
        </div>
      </motion.div>

      {/* Top Layer — Frosted Dark-Emerald Translucent Glass WALK Card */}
      <motion.div
        className="absolute z-30"
        initial={prefersReducedMotion ? { y: -64 } : { opacity: 0, y: -34 }}
        whileInView={
          prefersReducedMotion
            ? { opacity: 1, y: -64 }
            : { opacity: 1, y: [-64, -72, -64] }
        }
        viewport={{ once: true, amount: 0.35 }}
        transition={{
          opacity: { duration: 0.65, delay: 0.16, ease: [0.22, 1, 0.36, 1] },
          y: { duration: 6.8, repeat: Infinity, ease: "easeInOut" },
        }}
      >
        <div
          className="w-[255px] sm:w-[305px] aspect-[1.586/1] rounded-[20px] transition-transform duration-500 ease-out group-hover:-translate-y-2"
          style={{
            background:
              "linear-gradient(132deg, rgba(64, 78, 70, 0.56) 0%, rgba(16, 40, 27, 0.66) 52%, rgba(25, 216, 63, 0.36) 100%)",
            backdropFilter: "blur(16px)",
            WebkitBackdropFilter: "blur(16px)",
            border: "1px solid rgba(255, 255, 255, 0.28)",
            boxShadow:
              "0 28px 60px rgba(3, 12, 7, 0.64), inset 0 1px 0 rgba(255, 255, 255, 0.36), inset 0 0 24px rgba(25, 216, 63, 0.14)",
            transform: "rotateX(24deg) rotateZ(-8deg) skewX(-14deg)",
          }}
        >
          <MiniWalkCardFace
            variant="glass"
            tier="WALK DARK"
            label="Controlo Instantâneo"
          />
        </div>
      </motion.div>
    </div>
  );
}
