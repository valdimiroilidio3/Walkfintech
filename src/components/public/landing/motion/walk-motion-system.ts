import type { Transition, Variants } from "framer-motion";

/**
 * WALK Motion System — Global Motion Tokens & Choreography Presets.
 *
 * Single source of truth for durations, custom cubic-bezier curves,
 * physical springs, stagger cadences, and viewport triggers across
 * the WALK Fintech public landing experience.
 *
 * Performance & Accessibility Rules:
 * - GPU-only properties (transform, opacity, clip-path, stroke-dashoffset)
 * - No generic linear easings on UI transitions
 * - Bounded amplitudes adapted for desktop vs mobile viewports
 */
export const WALK_MOTION = {
  ease: {
    /** Weighted exponential deceleration for hero & section entrances */
    cinematic: [0.22, 1, 0.36, 1] as const,
    /** Crisp editorial typographic clip-mask slide */
    maskReveal: [0.16, 1, 0.3, 1] as const,
    /** Snappy tactile response for interactive cards, tabs & CTAs */
    interactive: [0.2, 0.8, 0.2, 1] as const,
    /** Calm sinusoidal rhythm for ambient loops */
    ambient: [0.45, 0.05, 0.55, 0.95] as const,
  },
  duration: {
    fast: 0.22,
    base: 0.48,
    cinematic: 0.68,
    mask: 0.64,
    stroke: 0.95,
    counter: 1.05,
  },
  stagger: {
    tight: 0.055,
    editorial: 0.085,
    heroSequence: 0.09,
    cards: 0.11,
    footer: 0.07,
  },
  distance: {
    revealDesktop: 20,
    revealMobile: 12,
    parallaxSubtle: 14,
    parallaxMedium: 24,
  },
  spring: {
    card3D: {
      type: "spring",
      stiffness: 250,
      damping: 26,
      mass: 0.9,
    } satisfies Transition,
    tab: {
      type: "spring",
      stiffness: 380,
      damping: 32,
      mass: 0.7,
    } satisfies Transition,
    micro: {
      type: "spring",
      stiffness: 460,
      damping: 30,
    } satisfies Transition,
    scrollRail: {
      stiffness: 220,
      damping: 34,
      restDelta: 0.001,
    },
  },
  viewport: {
    once: true,
    amount: 0.18,
  },
} as const;

/**
 * Reusable Framer Motion variants for hydrated client choreography.
 * Note: Always pair with `initial={false}` on SSR or our visible-first
 * primitives so critical content never stalls invisible if JS fails.
 */
export const WALK_VARIANTS = {
  staggerContainer: {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: WALK_MOTION.stagger.editorial,
        delayChildren: 0.04,
      },
    },
  } satisfies Variants,
  staggerItem: {
    hidden: { y: 14, scale: 0.988 },
    visible: {
      y: 0,
      scale: 1,
      transition: {
        duration: WALK_MOTION.duration.base,
        ease: WALK_MOTION.ease.cinematic,
      },
    },
  } satisfies Variants,
  card3DFace: {
    enter: {
      rotateY: -12,
      scale: 0.96,
      y: 8,
    },
    center: {
      rotateY: 0,
      scale: 1,
      y: 0,
      transition: WALK_MOTION.spring.card3D,
    },
    exit: {
      rotateY: 12,
      scale: 0.96,
      y: -6,
      transition: {
        duration: WALK_MOTION.duration.fast,
        ease: WALK_MOTION.ease.interactive,
      },
    },
  } satisfies Variants,
  appScreen: {
    enter: { y: 10, scale: 0.985 },
    center: {
      y: 0,
      scale: 1,
      transition: {
        duration: 0.34,
        ease: WALK_MOTION.ease.cinematic,
      },
    },
    exit: {
      y: -8,
      scale: 0.985,
      transition: {
        duration: 0.18,
        ease: WALK_MOTION.ease.interactive,
      },
    },
  } satisfies Variants,
} as const;
