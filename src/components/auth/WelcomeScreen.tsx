"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, PlayCircle } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { markOnboardingSeenClient } from "./auth-helpers";
import { WelcomeVisualStage } from "./WelcomeVisualStage";
import {
  WELCOME_STAGES,
  WELCOME_TOTAL_STAGES,
  clampWelcomeStep,
  computeNextWelcomeStep,
  getWelcomeStageAnnouncement,
  resolveWelcomeKeyboardStep,
} from "./welcome-stages";

interface WelcomeScreenProps {
  initialStep?: 0 | 1 | 2;
}

const COPY_EASE = [0.22, 1, 0.36, 1] as const;
const TRANSITION_LOCK_MS = 300;
const SWIPE_THRESHOLD_PX = 48;

export function WelcomeScreen({ initialStep = 0 }: WelcomeScreenProps) {
  const prefersReducedMotion = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState<number>(() =>
    clampWelcomeStep(initialStep)
  );
  const [direction, setDirection] = useState<1 | -1>(1);
  const [isTransitioning, setIsTransitioning] = useState(false);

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
        setIsTransitioning(true);
        if (lockTimerRef.current) clearTimeout(lockTimerRef.current);
        lockTimerRef.current = setTimeout(() => {
          transitionLockRef.current = false;
          setIsTransitioning(false);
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

  const stage = WELCOME_STAGES[activeIndex];
  const isFirstStage = activeIndex === 0;
  const isFinalStage = activeIndex === WELCOME_TOTAL_STAGES - 1;

  const copyVariants = prefersReducedMotion
    ? {
        enter: { opacity: 0 },
        center: { opacity: 1 },
        exit: { opacity: 0 },
      }
    : {
        enter: (dir: 1 | -1) => ({ opacity: 0, x: dir > 0 ? 18 : -18 }),
        center: { opacity: 1, x: 0 },
        exit: (dir: 1 | -1) => ({ opacity: 0, x: dir > 0 ? -14 : 14 }),
      };

  return (
    <section
      role="region"
      aria-roledescription="carrossel"
      aria-label="Apresentação WALK"
      tabIndex={-1}
      onKeyDown={handleKeyDown}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="mx-auto flex w-full max-w-[1160px] flex-1 flex-col justify-between px-5 pb-3 pt-1 focus:outline-none sm:px-8 lg:grid lg:grid-cols-12 lg:items-center lg:gap-12 lg:px-12 lg:py-8"
    >
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {getWelcomeStageAnnouncement(activeIndex)}
      </div>

      {/* Visual Stage: Digital Card + 3D Assets */}
      <div className="flex flex-1 items-center justify-center py-2 lg:col-span-6 lg:order-2 lg:py-0">
        <WelcomeVisualStage stage={stage} direction={direction} />
      </div>

      {/* Narrative + Actions Column */}
      <div className="flex w-full flex-col justify-end lg:col-span-6 lg:order-1 lg:justify-center">
        <div className="mx-auto w-full max-w-[440px] lg:mx-0 lg:max-w-[480px]">
          <div className="mb-3 flex items-center gap-2.5 lg:mb-4">
            <span
              className="font-mono text-xs font-semibold tracking-[0.14em] text-[#B9FF00]"
              aria-hidden="true"
            >
              {stage.stepCode} / 0{WELCOME_TOTAL_STAGES}
            </span>
            <span className="h-px w-5 bg-white/20" aria-hidden="true" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/65">
              {stage.label}
            </span>
          </div>

          <div className="min-h-[126px] sm:min-h-[140px] lg:min-h-[192px]">
            <AnimatePresence mode="wait" initial={false} custom={direction}>
              <motion.div
                key={stage.id}
                custom={direction}
                variants={copyVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={
                  prefersReducedMotion
                    ? { duration: 0.01 }
                    : { duration: 0.28, ease: COPY_EASE }
                }
              >
                <h1 className="text-[2rem] font-extrabold leading-[1.08] tracking-[-0.03em] text-[#FFFFFF] sm:text-[2.35rem] lg:text-[3.1rem] lg:leading-[1.05]">
                  {stage.titlePrefix}
                  <span className="text-[#B9FF00]">{stage.titleHighlight}</span>
                </h1>
                <p className="mt-3 max-w-[38ch] text-[15px] leading-[1.58] text-white/75 sm:text-[16px] lg:mt-4 lg:text-[17px]">
                  {stage.description}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Progress Dots + Step Navigation */}
          <div className="mt-4 flex items-center justify-between gap-4 border-t border-white/10 pt-3 lg:mt-7 lg:pt-5">
            <nav aria-label="Progresso da apresentação" className="flex items-center">
              <ol className="flex items-center gap-1">
                {WELCOME_STAGES.map((item, idx) => {
                  const isActive = idx === activeIndex;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => goToStep(idx)}
                        disabled={isTransitioning}
                        aria-current={isActive ? "step" : undefined}
                        aria-label={`Ir para etapa ${item.stepNumber} de ${WELCOME_TOTAL_STAGES}: ${item.label}`}
                        className="group flex min-h-[44px] min-w-[28px] items-center justify-center rounded-full px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9FF00] focus-visible:ring-offset-2 focus-visible:ring-offset-[#050807] disabled:cursor-default"
                      >
                        <span
                          className={`block h-2 rounded-full transition-all duration-300 ${
                            isActive
                              ? "w-7 bg-[#B9FF00]"
                              : "w-2 bg-white/25 group-hover:bg-white/45"
                          }`}
                        />
                      </button>
                    </li>
                  );
                })}
              </ol>
            </nav>

            <div className="flex items-center gap-1">
              {!isFirstStage && (
                <button
                  type="button"
                  onClick={() => goToStep(activeIndex - 1)}
                  disabled={isTransitioning}
                  aria-label="Voltar à etapa anterior"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-white/75 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9FF00] disabled:opacity-50"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Anterior
                </button>
              )}

              {!isFinalStage && (
                <button
                  type="button"
                  onClick={() => goToStep(activeIndex + 1)}
                  disabled={isTransitioning}
                  aria-label="Avançar para a próxima etapa"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-[#B9FF00] transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9FF00] disabled:opacity-50"
                >
                  Seguinte
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {/* Primary Onboarding CTAs matching Reference Image 1 Panel 1 */}
          <div className="mt-3 space-y-2.5 lg:mt-5">
            <Link
              href="/registar"
              onClick={markOnboardingSeenClient}
              className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#B9FF00] px-6 text-[15px] font-bold text-[#050807] shadow-[0_10px_28px_rgba(185,255,0,0.22)] transition-all hover:bg-[#C6FF2E] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9FF00] focus-visible:ring-offset-2 focus-visible:ring-offset-[#050807]"
            >
              <span>Começar</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>

            <Link
              href="/entrar"
              onClick={markOnboardingSeenClient}
              className="inline-flex min-h-[52px] w-full items-center justify-center rounded-full border border-white/20 bg-white/[0.04] px-6 text-[15px] font-semibold text-[#FFFFFF] transition-all hover:border-white/35 hover:bg-white/[0.1] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9FF00] focus-visible:ring-offset-2 focus-visible:ring-offset-[#050807]"
            >
              Já tenho uma conta
            </Link>

            <div className="flex justify-center pt-0.5 lg:justify-start">
              <Link
                href="/entrar?demo=1"
                onClick={markOnboardingSeenClient}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3 text-xs font-medium text-white/70 transition-colors hover:bg-white/[0.08] hover:text-[#B9FF00] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9FF00]"
              >
                <PlayCircle className="h-3.5 w-3.5 text-[#B9FF00]" aria-hidden="true" />
                <span>Explorar conta demo</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
