"use client";

import { useCallback, useEffect, useState } from "react";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "framer-motion";
import { AnalyticsPhoneContent } from "./AnalyticsPhoneContent";
import { PhoneMockup } from "./PhoneMockup";
import { WalletPhoneContent } from "./WalletPhoneContent";
import {
  type DemoCurrencyCode,
  WALK_LANDING_TRANSITIONS,
} from "./landing-tokens";

/**
 * Dual overlapping smartphone hero showcase with distinct scales, depths,
 * perspective angles, emerald backlight halo, progressive entrance animation,
 * and subtle pointer parallax (strictly desktop fine-pointer & disabled under
 * prefers-reduced-motion).
 */
export function HeroDualPhonesStage() {
  const prefersReducedMotion = useReducedMotion();
  const [selectedCurrency, setSelectedCurrency] =
    useState<DemoCurrencyCode>("EUR");
  const [parallaxEnabled, setParallaxEnabled] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(pointer: fine) and (min-width: 1024px)");
    const sync = () => setParallaxEnabled(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);

  const springX = useSpring(pointerX, { stiffness: 120, damping: 22, mass: 0.7 });
  const springY = useSpring(pointerY, { stiffness: 120, damping: 22, mass: 0.7 });

  const frontX = useTransform(springX, [-0.5, 0.5], [-8, 8]);
  const frontY = useTransform(springY, [-0.5, 0.5], [-6, 6]);
  const rearX = useTransform(springX, [-0.5, 0.5], [10, -10]);
  const rearY = useTransform(springY, [-0.5, 0.5], [7, -7]);

  const activeParallax = parallaxEnabled && !prefersReducedMotion;

  const handlePointerMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!activeParallax) return;
      const rect = event.currentTarget.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = (event.clientX - rect.left) / rect.width - 0.5;
      const ny = (event.clientY - rect.top) / rect.height - 0.5;
      pointerX.set(Math.max(-0.5, Math.min(0.5, nx)));
      pointerY.set(Math.max(-0.5, Math.min(0.5, ny)));
    },
    [activeParallax, pointerX, pointerY]
  );

  const handlePointerLeave = useCallback(() => {
    pointerX.set(0);
    pointerY.set(0);
  }, [pointerX, pointerY]);

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative mx-auto flex w-full max-w-[330px] items-center justify-center py-4 sm:max-w-[440px] sm:py-6 lg:max-w-[540px] lg:py-4"
    >
      {/* Controlled SVG emerald halo centered right behind the dual smartphones (zero CSS blur filters) */}
      <svg
        viewBox="0 0 560 560"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[112%] w-[112%] -translate-x-1/2 -translate-y-1/2 select-none"
      >
        <defs>
          <radialGradient id="walk-phones-halo" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#00F58A" stopOpacity="0.34" />
            <stop offset="38%" stopColor="#00C978" stopOpacity="0.16" />
            <stop offset="72%" stopColor="#06130F" stopOpacity="0.04" />
            <stop offset="100%" stopColor="#020806" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="280" cy="280" r="265" fill="url(#walk-phones-halo)" />
        <ellipse
          cx="280"
          cy="290"
          rx="230"
          ry="155"
          stroke="#00F58A"
          strokeOpacity="0.18"
          strokeWidth="1"
          transform="rotate(-14 280 290)"
        />
      </svg>

      {/* Relative dual-phone stage strictly bounded inside container so zero horizontal overflow occurs */}
      <div className="relative h-[478px] w-full sm:h-[528px] lg:h-[560px]">
        {/* Rear Smartphone — Financial Analysis (tilted right, recessed scale & depth) */}
        <motion.div
          initial={
            prefersReducedMotion
              ? false
              : { opacity: 0, y: 24, scale: 0.94 }
          }
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{
            duration: 0.65,
            delay: 0.16,
            ease: WALK_LANDING_TRANSITIONS.cinematicEase,
          }}
          style={activeParallax ? { x: rearX, y: rearY } : undefined}
          className="absolute right-0 top-6 z-10 w-[212px] origin-center rotate-[5.5deg] opacity-95 sm:right-2 sm:top-5 sm:w-[244px] lg:right-0 lg:top-4 lg:w-[266px]"
        >
          <PhoneMockup
            elevation="rear"
            ariaLabel="Pré-visualização demonstrativa do ecrã de análise financeira WALK"
          >
            <AnalyticsPhoneContent />
          </PhoneMockup>
        </motion.div>

        {/* Front Smartphone — WALK Interactive Dashboard (foreground scale & crisp emerald highlight) */}
        <motion.div
          initial={
            prefersReducedMotion
              ? false
              : { opacity: 0, y: 28, scale: 0.95 }
          }
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{
            duration: 0.65,
            delay: 0.08,
            ease: WALK_LANDING_TRANSITIONS.cinematicEase,
          }}
          style={activeParallax ? { x: frontX, y: frontY } : undefined}
          className="absolute bottom-2 left-0 z-20 w-[238px] origin-center -rotate-[2.8deg] sm:bottom-3 sm:left-3 sm:w-[268px] lg:bottom-4 lg:left-2 lg:w-[292px]"
        >
          <PhoneMockup
            elevation="front"
            ariaLabel="Pré-visualização demonstrativa do dashboard principal WALK"
          >
            <WalletPhoneContent
              selectedCurrency={selectedCurrency}
              onSelectCurrency={setSelectedCurrency}
            />
          </PhoneMockup>
        </motion.div>
      </div>
    </div>
  );
}
