"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { markOnboardingSeenClient } from "./auth-helpers";
import {
  WELCOME_TOTAL_STAGES,
  clampWelcomeStep,
  computeNextWelcomeStep,
  resolveWelcomeKeyboardStep,
} from "./welcome-stages";

interface WelcomeScreenProps {
  initialStep?: 0 | 1 | 2;
}

interface OnboardingSlide {
  readonly id: string;
  readonly headline: string;
  readonly copy: string;
  readonly bgColor: string;
}

const ONBOARDING_SLIDES: readonly [
  OnboardingSlide,
  OnboardingSlide,
  OnboardingSlide,
] = [
  {
    id: "asap",
    headline: "ASAP",
    copy: "Receive your lump sum when it's your turn, no delay, no excuses.",
    bgColor: "#AE7DF8",
  },
  {
    id: "save",
    headline: "SAVE",
    copy: "Join trusted groups and achieve financial goals with people you trust, friends, family, community.",
    bgColor: "#53AEEB",
  },
  {
    id: "trust",
    headline: "TRUST",
    copy: "Track every payment, turn and payout. No missing money. No confusion.",
    bgColor: "#BA491E",
  },
] as const;

const SLIDE_EASE = [0.22, 1, 0.36, 1] as const;
const TRANSITION_LOCK_MS = 280;
const SWIPE_THRESHOLD_PX = 44;

function AsapIllustration() {
  return (
    <svg
      viewBox="0 0 260 240"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="h-full w-full max-h-[230px] select-none"
      aria-hidden="true"
    >
      {/* Banknote */}
      <g transform="rotate(-32 145 92)">
        <rect x="86" y="42" width="118" height="66" rx="6" fill="#0B3D2E" />
        <rect x="93" y="49" width="104" height="52" rx="4" fill="#136F4E" />
        <circle cx="145" cy="75" r="18" fill="#F5F3DF" />
        <circle cx="106" cy="59" r="3.5" fill="#F5F3DF" />
        <circle cx="184" cy="91" r="3.5" fill="#F5F3DF" />
      </g>
      {/* Hand & Forearm */}
      <path
        d="M118 240 C118 210 105 186 105 162 C105 144 113 130 124 118 L138 104 C143 99 151 103 149 111 L143 132 L162 118 C168 114 176 120 172 128 L161 148 C166 154 166 168 158 182 C152 193 158 216 164 240 Z"
        fill="#7C3A24"
      />
      {/* Thumb */}
      <path
        d="M119 148 C111 138 113 122 123 117 C130 114 136 121 134 130 L130 146 Z"
        fill="#8E452C"
      />
      {/* Subtle finger highlights */}
      <circle cx="144" cy="108" r="3" fill="#F5F3DF" opacity="0.85" />
      <circle cx="167" cy="122" r="3" fill="#F5F3DF" opacity="0.85" />
    </svg>
  );
}

function SaveIllustration() {
  return (
    <svg
      viewBox="0 0 280 220"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="h-full w-full max-h-[210px] select-none"
      aria-hidden="true"
    >
      {/* Golden coin dropping */}
      <circle cx="156" cy="86" r="30" fill="#F4A62A" />
      <circle cx="156" cy="86" r="21" fill="#FCD34D" />
      <rect x="151" y="75" width="10" height="22" rx="4" fill="#F4A62A" />
      {/* Savings box — left dark side */}
      <rect x="34" y="108" width="90" height="112" fill="#0B3B3C" />
      <rect x="26" y="96" width="98" height="22" fill="#134E4A" />
      {/* Savings box — front lime-green face */}
      <rect x="124" y="108" width="136" height="112" fill="#B6EC46" />
      <rect x="124" y="96" width="144" height="22" fill="#D2F778" />
      {/* Label plate */}
      <rect x="142" y="136" width="106" height="68" rx="4" fill="#F5F3DF" />
    </svg>
  );
}

function TrustIllustration() {
  return (
    <svg
      viewBox="0 0 260 220"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="h-full w-full max-h-[210px] select-none"
      aria-hidden="true"
    >
      {/* Large left coin */}
      <circle cx="90" cy="104" r="46" fill="#F4A62A" />
      <circle cx="90" cy="104" r="33" fill="#FCD34D" />
      <circle cx="90" cy="104" r="22" fill="#FBBF24" />
      {/* Top right small coin */}
      <circle cx="182" cy="88" r="28" fill="#F4A62A" />
      <circle cx="182" cy="88" r="19" fill="#FCD34D" />
      <circle cx="182" cy="88" r="12" fill="#FBBF24" />
      {/* Bottom right medium coin */}
      <circle cx="164" cy="158" r="34" fill="#F4A62A" />
      <circle cx="164" cy="158" r="24" fill="#FCD34D" />
      <circle cx="164" cy="158" r="15" fill="#FBBF24" />
    </svg>
  );
}

export function WelcomeScreen({ initialStep = 0 }: WelcomeScreenProps) {
  const prefersReducedMotion = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState<number>(() =>
    clampWelcomeStep(initialStep)
  );
  const [direction, setDirection] = useState<1 | -1>(1);

  const transitionLockRef = useRef(false);
  const lockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    return () => {
      if (lockTimerRef.current) clearTimeout(lockTimerRef.current);
    };
  }, []);

  const goToStep = useCallback(
    (targetIndex: number) => {
      if (transitionLockRef.current) return;

      const next = computeNextWelcomeStep(
        activeIndex,
        targetIndex,
        WELCOME_TOTAL_STAGES
      );
      if (!next) return;

      setDirection(next.direction);
      setActiveIndex(next.nextIndex);

      if (!prefersReducedMotion) {
        transitionLockRef.current = true;
        if (lockTimerRef.current) clearTimeout(lockTimerRef.current);
        lockTimerRef.current = setTimeout(() => {
          transitionLockRef.current = false;
        }, TRANSITION_LOCK_MS);
      }
    },
    [activeIndex, prefersReducedMotion]
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLElement>) => {
      const targetIndex = resolveWelcomeKeyboardStep(
        event.key,
        activeIndex,
        WELCOME_TOTAL_STAGES
      );
      if (targetIndex === null) return;
      event.preventDefault();
      goToStep(targetIndex);
    },
    [activeIndex, goToStep]
  );

  const handleTouchStart = useCallback(
    (event: React.TouchEvent<HTMLElement>) => {
      const touch = event.touches[0];
      if (!touch) return;
      touchStartRef.current = { x: touch.clientX, y: touch.clientY };
    },
    []
  );

  const handleTouchEnd = useCallback(
    (event: React.TouchEvent<HTMLElement>) => {
      const start = touchStartRef.current;
      touchStartRef.current = null;
      const touch = event.changedTouches[0];
      if (!start || !touch) return;

      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;

      if (
        Math.abs(dx) >= SWIPE_THRESHOLD_PX &&
        Math.abs(dx) > Math.abs(dy) * 1.25
      ) {
        if (dx < 0) goToStep(activeIndex + 1);
        else goToStep(activeIndex - 1);
      }
    },
    [activeIndex, goToStep]
  );

  const slide = ONBOARDING_SLIDES[activeIndex];

  const panelVariants = prefersReducedMotion
    ? {
        enter: { opacity: 1 },
        center: { opacity: 1 },
        exit: { opacity: 1 },
      }
    : {
        enter: (dir: 1 | -1) => ({ opacity: 0, x: dir > 0 ? 28 : -28 }),
        center: { opacity: 1, x: 0 },
        exit: (dir: 1 | -1) => ({ opacity: 0, x: dir > 0 ? -28 : 28 }),
      };

  return (
    <main
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      aria-label="WALK Onboarding"
      className="flex min-h-[100dvh] w-full items-center justify-center bg-[#F3F4F6] px-4 py-6 outline-none sm:px-6"
    >
      <div className="sr-only" aria-live="polite">
        {slide.headline}: {slide.copy}
      </div>

      {/* Vertically oriented onboarding card */}
      <section
        aria-roledescription="carousel"
        aria-label={`Slide ${activeIndex + 1} of ${WELCOME_TOTAL_STAGES}`}
        className="flex h-[min(86dvh,720px)] min-h-[580px] w-full max-w-[390px] flex-col overflow-hidden rounded-[36px] bg-white shadow-[0_24px_64px_rgba(0,0,0,0.12)]"
      >
        {/* Upper 70% colorful illustration panel */}
        <div
          className="relative flex basis-[70%] shrink-0 flex-col justify-between overflow-hidden rounded-b-[28px] px-7 pt-10 pb-0 transition-colors duration-300"
          style={{ backgroundColor: slide.bgColor }}
        >
          {/* Subtle diagonal sheen on purple slide */}
          {slide.id === "asap" && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-10 -top-10 h-44 w-72 -rotate-[24deg] bg-white/10"
            />
          )}

          <AnimatePresence mode="wait" custom={direction}>
            <motion.div
              key={slide.id}
              custom={direction}
              variants={panelVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.24, ease: SLIDE_EASE }}
              className="flex h-full flex-col justify-between"
            >
              <div>
                <h1 className="font-sans text-[56px] font-black uppercase leading-[0.95] tracking-[-0.04em] text-white sm:text-[60px]">
                  {slide.headline}
                </h1>
                <p className="mt-3 max-w-[270px] text-[13.5px] font-medium leading-[1.4] text-white/95">
                  {slide.copy}
                </p>
              </div>

              <div className="mt-4 flex flex-1 items-end justify-center">
                {slide.id === "asap" && <AsapIllustration />}
                {slide.id === "save" && <SaveIllustration />}
                {slide.id === "trust" && <TrustIllustration />}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Lower 30% clean white section */}
        <div className="flex basis-[30%] flex-col items-center justify-between bg-white px-7 pt-5 pb-7">
          {/* 3 pagination indicators */}
          <div
            role="tablist"
            aria-label="Onboarding pagination"
            className="flex items-center justify-center gap-1.5"
          >
            {ONBOARDING_SLIDES.map((item, idx) => {
              const isActive = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={`Go to ${item.headline}`}
                  onClick={() => goToStep(idx)}
                  className={
                    isActive
                      ? "h-1.5 w-4 rounded-full bg-[#18181B] transition-all duration-200"
                      : "h-1.5 w-1.5 rounded-full bg-[#D4D4D8] transition-all duration-200 hover:bg-[#A1A1AA]"
                  }
                />
              );
            })}
          </div>

          {/* Primary CTA + Login link */}
          <div className="w-full space-y-3 text-center">
            <Link
              href="/registar"
              onClick={() => markOnboardingSeenClient()}
              className="flex h-12 w-full items-center justify-center rounded-full bg-[#18181B] px-6 text-[14px] font-semibold text-white transition-transform duration-150 hover:bg-[#27272A] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18181B] focus-visible:ring-offset-2"
            >
              Create Account
            </Link>

            <p className="text-[12.5px] text-[#52525B]">
              Already have an account?{" "}
              <Link
                href="/entrar"
                onClick={() => markOnboardingSeenClient()}
                className="font-semibold text-[#18181B] underline-offset-2 hover:underline"
              >
                Log In
              </Link>
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
