"use client";

import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, PlayCircle } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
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
const TRANSITION_LOCK_MS = 320;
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
      if (lockTimerRef.current) {
        clearTimeout(lockTimerRef.current);
      }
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
        if (lockTimerRef.current) {
          clearTimeout(lockTimerRef.current);
        }
        lockTimerRef.current = setTimeout(() => {
          transitionLockRef.current = false;
          setIsTransitioning(false);
        }, TRANSITION_LOCK_MS);
      }
    },
    [activeIndex, prefersReducedMotion]
  );

  const handleNext = useCallback(() => {
    goToStep(activeIndex + 1);
  }, [activeIndex, goToStep]);

  const handlePrevious = useCallback(() => {
    goToStep(activeIndex - 1);
  }, [activeIndex, goToStep]);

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
        if (dx < 0) {
          goToStep(activeIndex + 1);
        } else {
          goToStep(activeIndex - 1);
        }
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
        enter: (dir: 1 | -1) => ({
          opacity: 0,
          x: dir > 0 ? 18 : -18,
        }),
        center: {
          opacity: 1,
          x: 0,
        },
        exit: (dir: 1 | -1) => ({
          opacity: 0,
          x: dir > 0 ? -14 : 14,
        }),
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
      className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col justify-between px-5 pb-3 pt-1 focus:outline-none sm:px-8 lg:grid lg:grid-cols-12 lg:items-center lg:gap-14 lg:px-12 lg:py-8"
    >
      {/* Live region announcing stage transitions for screen readers */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {getWelcomeStageAnnouncement(activeIndex)}
      </div>

      {/* Left (Desktop) / Top (Mobile): Sculptural 3D Visual Stage */}
      <div className="flex flex-1 items-center justify-center py-2 sm:py-3 lg:col-span-7 lg:py-0">
        <WelcomeVisualStage stage={stage} direction={direction} />
      </div>

      {/* Right (Desktop) / Bottom (Mobile): Editorial Narrative & Actions */}
      <div className="flex w-full flex-col justify-end lg:col-span-5 lg:justify-center">
        <div className="mx-auto w-full max-w-[440px] lg:mx-0 lg:max-w-[460px]">
          {/* Stage meta row: numeric index + concise stage label */}
          <div className="mb-3 flex items-center gap-3 lg:mb-5">
            <span
              className="font-mono text-xs font-medium tracking-[0.16em] text-[#008542]"
              aria-hidden="true"
            >
              {stage.stepCode} / 0{WELCOME_TOTAL_STAGES}
            </span>
            <span
              className="h-px w-6 bg-[#DCE2DF]"
              aria-hidden="true"
            />
            <span className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#48524D]">
              {stage.label}
            </span>
          </div>

          {/* Animated editorial copy */}
          <div className="min-h-[126px] sm:min-h-[138px] lg:min-h-[196px]">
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
                <h1 className="text-[1.8rem] font-bold leading-[1.09] tracking-[-0.032em] text-[#141716] sm:text-[2.2rem] lg:text-[2.95rem] lg:leading-[1.06] xl:text-[3.25rem]">
                  {stage.title}
                </h1>
                <p className="mt-3 max-w-[40ch] text-[15px] leading-[1.58] text-[#48524D] sm:text-[16px] lg:mt-4 lg:text-[17px] lg:leading-[1.6]">
                  {stage.description}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Progress indicators + discreet back/skip row */}
          <div className="mt-4 flex items-center justify-between gap-4 border-t border-[#DCE2DF] pt-4 lg:mt-8 lg:pt-6">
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
                        className="group flex min-h-[44px] min-w-[30px] items-center justify-center rounded-full px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#003328] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F7F8F7] disabled:cursor-default"
                      >
                        <span
                          className={`block h-1.5 rounded-full transition-all duration-300 ${
                            isActive
                              ? "w-8 bg-[#008542]"
                              : "w-2.5 bg-[#DCE2DF] group-hover:bg-[#A6B3AC]"
                          }`}
                        />
                      </button>
                    </li>
                  );
                })}
              </ol>
            </nav>

            {!isFirstStage ? (
              <button
                type="button"
                onClick={handlePrevious}
                disabled={isTransitioning}
                aria-label="Voltar à etapa anterior"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-[#48524D] transition-colors hover:bg-[#ECEFED] hover:text-[#141716] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#003328] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F7F8F7] disabled:opacity-50"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Anterior
              </button>
            ) : (
              <button
                type="button"
                onClick={() => goToStep(WELCOME_TOTAL_STAGES - 1)}
                disabled={isTransitioning}
                aria-label="Avançar para as opções de acesso"
                className="inline-flex min-h-[44px] items-center rounded-full px-3 text-[13px] font-medium text-[#48524D] transition-colors hover:bg-[#ECEFED] hover:text-[#141716] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#003328] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F7F8F7] disabled:opacity-50"
              >
                Saltar
              </button>
            )}
          </div>

          {/* Primary Actions */}
          <div className="mt-3 lg:mt-5">
            {!isFinalStage ? (
              <button
                type="button"
                onClick={handleNext}
                disabled={isTransitioning}
                className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#008542] px-6 text-[15px] font-semibold text-[#F7F8F7] shadow-[0_8px_22px_rgba(0,51,40,0.14)] transition-all hover:bg-[#006E36] active:scale-[0.995] active:bg-[#005A2C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#003328] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F7F8F7] disabled:cursor-wait disabled:opacity-90"
              >
                <span>Continuar</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : (
              <div className="space-y-2.5 sm:space-y-3">
                <div className="flex flex-col gap-2.5 sm:flex-row sm:gap-3">
                  <Link
                    href="/registar"
                    className="inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#008542] px-6 text-[15px] font-semibold text-[#F7F8F7] shadow-[0_8px_22px_rgba(0,51,40,0.14)] transition-all hover:bg-[#006E36] active:scale-[0.995] active:bg-[#005A2C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#003328] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F7F8F7]"
                  >
                    <span>Criar conta</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/entrar"
                    className="inline-flex min-h-[52px] flex-1 items-center justify-center rounded-2xl border border-[#DCE2DF] bg-[#FFFFFF] px-6 text-[15px] font-semibold text-[#141716] transition-all hover:border-[#003328]/35 hover:bg-[#EFF2F0] active:scale-[0.995] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#003328] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F7F8F7]"
                  >
                    Já tenho conta
                  </Link>
                </div>

                <div className="flex justify-center pt-0.5 lg:justify-start">
                  <Link
                    href="/entrar?demo=1"
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-[#003328] transition-colors hover:bg-[#E9EFEA] hover:text-[#006E36] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#003328] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F7F8F7]"
                  >
                    <PlayCircle className="h-3.5 w-3.5 text-[#008542]" aria-hidden="true" />
                    <span>Explorar conta demo</span>
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
