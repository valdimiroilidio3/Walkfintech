"use client";

import { motion, useReducedMotion } from "framer-motion";

function FourPointStar({
  className = "",
  size = 16,
  opacity = 0.9,
}: {
  className?: string;
  size?: number;
  opacity?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
      style={{ opacity }}
    >
      <path
        d="M12 1.5C12.8 7.8 16.2 11.2 22.5 12C16.2 12.8 12.8 16.2 12 22.5C11.2 16.2 7.8 12.8 1.5 12C7.8 11.2 11.2 7.8 12 1.5Z"
        fill="#19D83F"
      />
    </svg>
  );
}

/**
 * Full-page ambient scenery faithfully reproducing the reference visual system:
 * deep forest-obsidian canvas depth pools, continuous thin green sweeping curves,
 * and discreet 4-point emerald star accents. Uses GPU-friendly SVG gradients
 * instead of heavy CSS blur filters, and respects `prefers-reduced-motion`.
 */
export function WalkLandingScenery() {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Ambient emerald depth pools & continuous sweeping green ribbon curve */}
      <svg
        viewBox="0 0 1440 2400"
        fill="none"
        preserveAspectRatio="xMidYMin slice"
        className="absolute inset-0 h-full w-full"
      >
        <defs>
          <radialGradient id="walk-ambient-hero-right" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#0E4B23" stopOpacity="0.62" />
            <stop offset="52%" stopColor="#082815" stopOpacity="0.26" />
            <stop offset="100%" stopColor="#07140D" stopOpacity="0" />
          </radialGradient>

          <radialGradient id="walk-ambient-hero-top" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#0D3A1F" stopOpacity="0.45" />
            <stop offset="65%" stopColor="#07140D" stopOpacity="0" />
          </radialGradient>

          <radialGradient id="walk-ambient-cards-lower" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#125528" stopOpacity="0.52" />
            <stop offset="55%" stopColor="#092917" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#07140D" stopOpacity="0" />
          </radialGradient>

          <radialGradient id="walk-ambient-left-mid" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#0C381E" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#07140D" stopOpacity="0" />
          </radialGradient>

          <linearGradient id="walk-curve-stroke" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#19D83F" stopOpacity="0.42" />
            <stop offset="35%" stopColor="#19D83F" stopOpacity="0.24" />
            <stop offset="70%" stopColor="#19D83F" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#008542" stopOpacity="0.26" />
          </linearGradient>
        </defs>

        {/* Soft atmospheric depth lighting matching the reference image */}
        <circle cx="1060" cy="390" r="560" fill="url(#walk-ambient-hero-right)" />
        <circle cx="290" cy="210" r="420" fill="url(#walk-ambient-hero-top)" />
        <circle cx="180" cy="1180" r="460" fill="url(#walk-ambient-left-mid)" />
        <circle cx="1120" cy="1760" r="580" fill="url(#walk-ambient-cards-lower)" />

        {/* Continuous sweeping thin green line weaving through Hero -> Indicators -> Features -> Stacked Cards */}
        <motion.path
          d="M 960 -40 C 1180 70, 1340 240, 1290 470 C 1230 740, 900 790, 560 855 C 240 916, -90 1005, 50 1195 C 185 1378, 690 1440, 995 1595 C 1275 1738, 1365 1980, 1140 2260"
          stroke="url(#walk-curve-stroke)"
          strokeWidth="1.25"
          strokeLinecap="round"
          fill="none"
          initial={prefersReducedMotion ? false : { pathLength: 0.94, opacity: 0.72 }}
          animate={
            prefersReducedMotion
              ? undefined
              : {
                  pathLength: [0.94, 1, 0.94],
                  opacity: [0.68, 0.95, 0.68],
                }
          }
          transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
        />

        {/* Delicate secondary fine curve echoing across the lower right card composition */}
        <path
          d="M 1490 1320 C 1280 1490, 1080 1750, 980 2060 C 920 2250, 810 2360, 620 2420"
          stroke="#19D83F"
          strokeOpacity="0.14"
          strokeWidth="1"
          fill="none"
        />
      </svg>

      {/* Positioned 4-point green sparkles matching the reference rhythm */}
      <motion.div
        className="absolute top-[11%] right-[24%] hidden sm:block"
        animate={
          prefersReducedMotion ? undefined : { scale: [1, 1.16, 1], opacity: [0.65, 1, 0.65] }
        }
        transition={{ duration: 5.5, repeat: Infinity, ease: "easeInOut" }}
      >
        <FourPointStar size={18} />
      </motion.div>

      <motion.div
        className="absolute top-[25%] left-[37%] hidden lg:block"
        animate={
          prefersReducedMotion ? undefined : { scale: [1, 1.2, 1], opacity: [0.55, 0.95, 0.55] }
        }
        transition={{ duration: 6.2, delay: 0.8, repeat: Infinity, ease: "easeInOut" }}
      >
        <FourPointStar size={20} />
      </motion.div>

      <div className="absolute top-[37%] left-[13%] hidden md:block">
        <FourPointStar size={10} opacity={0.7} />
      </div>

      <motion.div
        className="absolute top-[55%] left-[57%] hidden md:block"
        animate={
          prefersReducedMotion ? undefined : { scale: [1, 1.18, 1], opacity: [0.5, 0.9, 0.5] }
        }
        transition={{ duration: 7, delay: 1.4, repeat: Infinity, ease: "easeInOut" }}
      >
        <FourPointStar size={16} />
      </motion.div>

      <motion.div
        className="absolute top-[82%] left-[9%] hidden sm:block"
        animate={
          prefersReducedMotion ? undefined : { scale: [1, 1.15, 1], opacity: [0.6, 0.95, 0.6] }
        }
        transition={{ duration: 6.4, delay: 0.4, repeat: Infinity, ease: "easeInOut" }}
      >
        <FourPointStar size={19} />
      </motion.div>
    </div>
  );
}
