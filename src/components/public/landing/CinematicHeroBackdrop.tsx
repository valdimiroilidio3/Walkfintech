"use client";

import { motion, useReducedMotion } from "framer-motion";
import { WALK_LANDING_TRANSITIONS } from "./landing-tokens";

/**
 * Lightweight GPU-friendly SVG atmosphere for the cinematic WALK Hero.
 * Creates deep obsidian-emerald radial lighting, luminous halo behind the
 * overlapping smartphones, and fluid abstract emerald ribbons without heavy
 * CSS blur filters, videos, WebGL, or continuous particle loops.
 */
export function CinematicHeroBackdrop() {
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.div
      aria-hidden="true"
      initial={prefersReducedMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.7, ease: WALK_LANDING_TRANSITIONS.cinematicEase }}
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      <svg
        viewBox="0 0 1440 960"
        fill="none"
        preserveAspectRatio="xMidYMin slice"
        className="h-full w-full"
      >
        <defs>
          {/* Main emerald halo centered behind the dual-smartphone stage */}
          <radialGradient id="walk-hero-halo-main" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#00F58A" stopOpacity="0.28" />
            <stop offset="32%" stopColor="#00C978" stopOpacity="0.16" />
            <stop offset="68%" stopColor="#06130F" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#020806" stopOpacity="0" />
          </radialGradient>

          {/* Deep ambient secondary glow on top-left editorial space */}
          <radialGradient id="walk-hero-ambient-left" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#00C978" stopOpacity="0.14" />
            <stop offset="55%" stopColor="#06130F" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#020806" stopOpacity="0" />
          </radialGradient>

          {/* Lower emerald floor wash */}
          <radialGradient id="walk-hero-floor" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#00F58A" stopOpacity="0.12" />
            <stop offset="65%" stopColor="#020806" stopOpacity="0" />
          </radialGradient>

          {/* Fluid silk ribbon gradients */}
          <linearGradient id="walk-ribbon-a" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#00F58A" stopOpacity="0.34" />
            <stop offset="48%" stopColor="#00C978" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#020806" stopOpacity="0" />
          </linearGradient>

          <linearGradient id="walk-ribbon-b" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#A2FFC9" stopOpacity="0.26" />
            <stop offset="45%" stopColor="#00F58A" stopOpacity="0.10" />
            <stop offset="100%" stopColor="#020806" stopOpacity="0" />
          </linearGradient>

          <linearGradient id="walk-silk-fill" x1="20%" y1="0%" x2="80%" y2="100%">
            <stop offset="0%" stopColor="#00F58A" stopOpacity="0.11" />
            <stop offset="55%" stopColor="#00C978" stopOpacity="0.04" />
            <stop offset="100%" stopColor="#020806" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Subtle luminous pools */}
        <circle cx="1020" cy="430" r="490" fill="url(#walk-hero-halo-main)" />
        <circle cx="230" cy="210" r="420" fill="url(#walk-hero-ambient-left)" />
        <circle cx="960" cy="840" r="440" fill="url(#walk-hero-floor)" />

        {/* Abstract sculptural emerald silk wave behind smartphones */}
        <path
          d="M 650 860 C 760 660, 820 500, 990 385 C 1150 278, 1300 220, 1480 80 L 1480 610 C 1320 675, 1170 740, 1020 890 Z"
          fill="url(#walk-silk-fill)"
        />

        {/* Delicate luminous contour curves adding cinematic depth */}
        <path
          d="M 590 920 C 740 700, 815 480, 1015 355 C 1190 245, 1325 180, 1475 55"
          stroke="url(#walk-ribbon-a)"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <path
          d="M 695 950 C 835 745, 920 555, 1110 435 C 1255 342, 1370 285, 1480 215"
          stroke="url(#walk-ribbon-b)"
          strokeWidth="1"
          strokeLinecap="round"
        />
        <path
          d="M -60 640 C 180 545, 380 565, 595 660 C 800 750, 965 735, 1185 595"
          stroke="#00C978"
          strokeOpacity="0.14"
          strokeWidth="1"
          strokeLinecap="round"
        />
      </svg>

      {/* Ultra-fine geometric architectural grid fading toward edges */}
      <div
        className="absolute inset-0 opacity-[0.045]"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(162, 255, 201, 0.5) 1px, transparent 1px), linear-gradient(to bottom, rgba(162, 255, 201, 0.5) 1px, transparent 1px)",
          backgroundSize: "72px 72px",
          maskImage:
            "linear-gradient(to bottom, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.35) 55%, transparent 100%)",
          WebkitMaskImage:
            "linear-gradient(to bottom, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.35) 55%, transparent 100%)",
        }}
      />
    </motion.div>
  );
}
