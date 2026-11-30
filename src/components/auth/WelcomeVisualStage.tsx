"use client";

import Image from "next/image";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "framer-motion";
import { useCallback, useEffect, useState } from "react";
import { WalkBrandMark } from "@/components/brand/WalkBrandMark";
import { WalkLogo } from "@/components/brand/WalkLogo";
import { WELCOME_STAGES, type WelcomeStage } from "./welcome-stages";

interface WelcomeVisualStageProps {
  stage: WelcomeStage;
  direction: 1 | -1;
}

const STAGE_EASE = [0.22, 1, 0.36, 1] as const;

export function WelcomeVisualStage({
  stage,
  direction,
}: WelcomeVisualStageProps) {
  const prefersReducedMotion = useReducedMotion();
  const [finePointer, setFinePointer] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(pointer: fine) and (min-width: 1024px)");
    const sync = () => setFinePointer(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);

  const springX = useSpring(pointerX, { stiffness: 130, damping: 24, mass: 0.6 });
  const springY = useSpring(pointerY, { stiffness: 130, damping: 24, mass: 0.6 });

  const translateX = useTransform(springX, [-0.5, 0.5], [-8, 8]);
  const translateY = useTransform(springY, [-0.5, 0.5], [-6, 6]);
  const rotateY = useTransform(springX, [-0.5, 0.5], [-2.5, 2.5]);
  const rotateX = useTransform(springY, [-0.5, 0.5], [2.2, -2.2]);

  const parallaxActive = finePointer && !prefersReducedMotion;

  const handlePointerMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!parallaxActive) return;
      const rect = event.currentTarget.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = (event.clientX - rect.left) / rect.width - 0.5;
      const ny = (event.clientY - rect.top) / rect.height - 0.5;
      pointerX.set(Math.max(-0.5, Math.min(0.5, nx)));
      pointerY.set(Math.max(-0.5, Math.min(0.5, ny)));
    },
    [parallaxActive, pointerX, pointerY]
  );

  const handlePointerLeave = useCallback(() => {
    pointerX.set(0);
    pointerY.set(0);
  }, [pointerX, pointerY]);

  const visualVariants = prefersReducedMotion
    ? {
        enter: { opacity: 0 },
        center: { opacity: 1 },
        exit: { opacity: 0 },
      }
    : {
        enter: (dir: 1 | -1) => ({
          opacity: 0,
          x: dir > 0 ? 34 : -34,
          scale: 0.965,
        }),
        center: {
          opacity: 1,
          x: 0,
          scale: 1,
        },
        exit: (dir: 1 | -1) => ({
          opacity: 0,
          x: dir > 0 ? -28 : 28,
          scale: 0.975,
        }),
      };

  return (
    <div
      className="relative mx-auto flex w-full max-w-[360px] items-center justify-center sm:max-w-[430px] lg:max-w-[560px]"
      style={{ perspective: 1100 }}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      {/* Subtle controlled WALK emerald studio illumination behind the 3D artwork */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-[8%] inset-y-[10%] rounded-full"
        style={{
          background:
            "radial-gradient(ellipse 68% 62% at 50% 52%, rgba(33, 245, 138, 0.13) 0%, rgba(0, 133, 66, 0.045) 46%, rgba(247, 248, 247, 0) 76%)",
        }}
      />

      {/* Hidden preload references for instant stage transitions without image flash */}
      <div aria-hidden="true" className="sr-only">
        {WELCOME_STAGES.map((item) => (
          <Image
            key={item.id}
            src={item.imageSrc}
            alt=""
            width={item.imageWidth}
            height={item.imageHeight}
            unoptimized
            priority
          />
        ))}
      </div>

      {/* Aspect-locked stage frame so 3D illustrations never consume the entire mobile viewport */}
      <motion.div
        style={
          parallaxActive
            ? {
                x: translateX,
                y: translateY,
                rotateX,
                rotateY,
                transformStyle: "preserve-3d",
              }
            : undefined
        }
        className="relative flex w-full items-center justify-center"
      >
        <AnimatePresence mode="wait" initial={false} custom={direction}>
          <motion.figure
            key={stage.id}
            custom={direction}
            variants={visualVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={
              prefersReducedMotion
                ? { duration: 0.01 }
                : { duration: 0.34, ease: STAGE_EASE }
            }
            className="relative flex w-full items-center justify-center"
          >
            <motion.div
              animate={
                prefersReducedMotion
                  ? undefined
                  : {
                      y: [0, -5, 0],
                    }
              }
              transition={
                prefersReducedMotion
                  ? undefined
                  : {
                      duration: 6.4,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }
              }
              className="relative aspect-[5/4] w-full max-w-[min(100%,calc(34dvh*1.25))] sm:max-w-[min(100%,calc(39dvh*1.25))] lg:max-w-[min(100%,560px)]"
            >
              <Image
                src={stage.imageSrc}
                alt={stage.imageAlt}
                width={stage.imageWidth}
                height={stage.imageHeight}
                unoptimized
                priority
                draggable={false}
                className="h-full w-full select-none object-contain mix-blend-multiply"
              />

              {/* Stage 2: official WALK geometric brand etching aligned in exact perspective on the brushed-titanium card */}
              {stage.visualKey === "card" ? (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-[25.2%] top-[39.2%] flex h-[4.2%] origin-top-left -rotate-[15.6deg] items-center gap-[0.35rem] opacity-[0.94] sm:gap-2"
                >
                  <WalkBrandMark
                    variant="card"
                    size={24}
                    decorative
                    className="h-full w-auto text-[#21F58A] drop-shadow-[0_1px_6px_rgba(33,245,138,0.28)]"
                  />
                  <WalkLogo
                    variant="light"
                    showMark={false}
                    className="!h-[72%] w-auto opacity-95 drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]"
                  />
                </div>
              ) : null}
            </motion.div>
          </motion.figure>
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
