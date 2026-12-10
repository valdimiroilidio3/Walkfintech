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
import { Wifi } from "lucide-react";
import { WalkBrandMark } from "@/components/brand/WalkBrandMark";
import { WalkLogo } from "@/components/brand/WalkLogo";
import { WELCOME_STAGES, type WelcomeStage } from "./welcome-stages";

interface WelcomeVisualStageProps {
  stage: WelcomeStage;
  direction: 1 | -1;
}

const STAGE_EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Pure sculptural digital WALK metallic card rendered natively in vector/CSS
 * on the dark obsidian onboarding stage (zero box seams, razor-sharp at any DPI).
 */
function DigitalWalkCardShowcase() {
  return (
    <div className="relative mx-auto flex h-full w-full items-center justify-center p-2 sm:p-4">
      {/* Subtle back frosted green card layer */}
      <div
        aria-hidden="true"
        className="absolute h-[56%] w-[78%] -rotate-[8deg] rounded-[24px] border border-[#B9FF00]/20 bg-gradient-to-br from-[#087A4B]/55 via-[#075B3C]/45 to-[#050807]/60 shadow-[0_24px_48px_rgba(0,0,0,0.45)]"
      />

      {/* Primary brushed-obsidian WALK digital card */}
      <div
        role="img"
        aria-label="Cartão digital WALK em acabamento preto metálico com detalhes verdes"
        className="relative flex aspect-[1.586/1] w-[86%] max-w-[380px] -rotate-[2deg] flex-col justify-between overflow-hidden rounded-[22px] border border-white/18 bg-gradient-to-br from-[#121A17] via-[#0B120F] to-[#050807] p-5 shadow-[0_28px_60px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.16)] sm:p-6"
      >
        {/* Subtle luminous emerald edge light */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full"
          style={{
            background:
              "radial-gradient(circle, rgba(185,255,0,0.22) 0%, rgba(8,122,75,0.14) 45%, transparent 72%)",
          }}
        />

        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <WalkBrandMark
              variant="card"
              size={22}
              decorative
              className="text-[#B9FF00]"
            />
            <WalkLogo variant="light" showMark={false} size="sm" className="!h-4" />
          </div>
          <Wifi
            className="h-4 w-4 rotate-90 text-white/60"
            aria-hidden="true"
          />
        </div>

        {/* Metallic EMV chip */}
        <div className="relative z-10 flex items-center justify-between py-2">
          <div
            aria-hidden="true"
            className="h-7 w-10 rounded-md border border-white/25 bg-gradient-to-br from-[#D8E2DD] via-[#9EABA4] to-[#6E7A74] opacity-90"
          />
          <span className="rounded-full border border-[#B9FF00]/30 bg-[#075B3C]/60 px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-[#B9FF00]">
            VIRTUAL
          </span>
        </div>

        <div className="relative z-10 flex items-end justify-between">
          <div className="space-y-0.5">
            <p className="font-mono text-[12px] tracking-[0.22em] text-white/85 sm:text-[13px]">
              •••• •••• •••• 4820
            </p>
            <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-white/50">
              WALK MULTIMOEDA
            </p>
          </div>
          <div className="flex items-center gap-1 text-[10px] font-semibold text-white/75">
            <span>EUR</span>
            <span className="text-[#B9FF00]">·</span>
            <span>USD</span>
            <span className="text-[#B9FF00]">·</span>
            <span>GBP</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Transparent 3D Digital Globe Showcase for stage 02/03 ("O teu dinheiro. O teu mundo.").
 * Blends seamlessly into the #050907 background with zero white/grey box, featuring
 * rotating meridians, independent orbital rings, floating currency nodes, and
 * emerald/lime rim lighting — respecting `prefers-reduced-motion`.
 */
function DigitalWalkGlobeShowcase({
  reducedMotion,
}: {
  reducedMotion: boolean;
}) {
  return (
    <div
      data-testid="welcome-globe-showcase"
      role="img"
      aria-label="Globo digital 3D WALK com órbitas financeiras e moedas globais"
      className="relative flex h-full w-full items-center justify-center select-none"
    >
      {/* Subtle emerald ambient backlight integrated into #050907 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-4 rounded-full"
        style={{
          background:
            "radial-gradient(circle at 50% 48%, rgba(0, 133, 66, 0.24) 0%, rgba(0, 51, 40, 0.12) 48%, transparent 74%)",
        }}
      />

      {/* Outer tilted orbital ring */}
      <motion.div
        aria-hidden="true"
        animate={reducedMotion ? undefined : { rotate: 360 }}
        transition={
          reducedMotion
            ? undefined
            : { duration: 28, repeat: Infinity, ease: "linear" }
        }
        className="pointer-events-none absolute h-[84%] w-[84%] rounded-full border border-walk-green/25"
        style={{
          transform: "rotateX(68deg) rotateY(-14deg)",
        }}
      />

      {/* Secondary counter-rotating orbital ring */}
      <motion.div
        aria-hidden="true"
        animate={reducedMotion ? undefined : { rotate: -360 }}
        transition={
          reducedMotion
            ? undefined
            : { duration: 22, repeat: Infinity, ease: "linear" }
        }
        className="pointer-events-none absolute h-[74%] w-[74%] rounded-full border border-[#B9FF00]/20"
        style={{
          transform: "rotateX(72deg) rotateY(22deg)",
        }}
      />

      {/* 3D Digital Globe Sphere */}
      <div
        className="relative h-[64%] aspect-square rounded-full overflow-hidden border border-walk-green/35 shadow-[0_24px_64px_rgba(0,0,0,0.65),inset_0_1px_24px_rgba(185,255,0,0.08)]"
        style={{
          background:
            "radial-gradient(circle at 34% 28%, #0E3B27 0%, #071A12 46%, #040907 100%)",
        }}
      >
        {/* Rotating latitude/longitude wireframe */}
        <motion.svg
          viewBox="0 0 200 200"
          fill="none"
          aria-hidden="true"
          animate={reducedMotion ? undefined : { rotate: 360 }}
          transition={
            reducedMotion
              ? undefined
              : { duration: 42, repeat: Infinity, ease: "linear" }
          }
          className="absolute inset-0 h-full w-full opacity-55"
        >
          <circle cx="100" cy="100" r="98" stroke="#008542" strokeOpacity="0.35" strokeWidth="1" />
          <ellipse cx="100" cy="100" rx="64" ry="98" stroke="#008542" strokeOpacity="0.38" strokeWidth="1" />
          <ellipse cx="100" cy="100" rx="30" ry="98" stroke="#B9FF00" strokeOpacity="0.22" strokeWidth="1" />
          <ellipse cx="100" cy="100" rx="98" ry="64" stroke="#008542" strokeOpacity="0.32" strokeWidth="1" />
          <ellipse cx="100" cy="100" rx="98" ry="28" stroke="#B9FF00" strokeOpacity="0.2" strokeWidth="1" />
          <line x1="2" y1="100" x2="198" y2="100" stroke="#008542" strokeOpacity="0.35" strokeWidth="1" />
          <line x1="100" y1="2" x2="100" y2="198" stroke="#008542" strokeOpacity="0.35" strokeWidth="1" />
        </motion.svg>

        {/* Subtle emerald surface sheen */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 28% 24%, rgba(185, 255, 0, 0.14) 0%, rgba(0, 133, 66, 0.08) 38%, transparent 66%)",
          }}
        />
      </div>

      {/* Floating currency nodes */}
      {[
        { symbol: "€", pos: "top-[12%] left-[16%]", delay: 0 },
        { symbol: "$", pos: "top-[18%] right-[14%]", delay: 0.8 },
        { symbol: "£", pos: "bottom-[16%] left-[18%]", delay: 1.4 },
        { symbol: "MT", pos: "bottom-[14%] right-[16%]", delay: 2.0 },
      ].map((node) => (
        <motion.div
          key={node.symbol}
          aria-hidden="true"
          animate={reducedMotion ? undefined : { y: [0, -6, 0] }}
          transition={
            reducedMotion
              ? undefined
              : {
                  duration: 4.2,
                  delay: node.delay,
                  repeat: Infinity,
                  ease: "easeInOut",
                }
          }
          className={`absolute ${node.pos} flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[#0B1510]/90 font-mono text-xs font-bold text-[#B9FF00] shadow-[0_8px_20px_rgba(0,0,0,0.45)]`}
        >
          {node.symbol}
        </motion.div>
      ))}
    </div>
  );
}

/**
 * Transparent 3D Metallic Graphite Shield Showcase for stage 03/03 ("O teu dinheiro. Sob o teu controlo.").
 * Blends seamlessly into #050907 with zero white/grey box, featuring layered graphite
 * bevels, controlled emerald/lime checkmark, and subtle ambient halo.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function DigitalWalkShieldShowcase({
  reducedMotion,
}: {
  reducedMotion: boolean;
}) {
  return (
    <div
      data-testid="welcome-shield-showcase"
      role="img"
      aria-label="Escudo metálico 3D WALK com símbolo de confirmação verde"
      className="relative flex h-full w-full items-center justify-center select-none"
    >
      {/* Subtle emerald ambient halo integrated into #050907 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-6 rounded-full"
        style={{
          background:
            "radial-gradient(circle at 50% 52%, rgba(0, 133, 66, 0.22) 0%, rgba(0, 51, 40, 0.1) 48%, transparent 74%)",
        }}
      />

      {/* 3D Layered Metallic Graphite Shield */}
      <motion.svg
        viewBox="0 0 240 260"
        fill="none"
        aria-hidden="true"
        animate={reducedMotion ? undefined : { y: [0, -5, 0] }}
        transition={
          reducedMotion
            ? undefined
            : { duration: 5.4, repeat: Infinity, ease: "easeInOut" }
        }
        className="relative z-10 h-[76%] w-auto drop-shadow-[0_26px_48px_rgba(0,0,0,0.72)]"
      >
        <defs>
          <linearGradient id="walkShieldOuter" x1="25" y1="15" x2="215" y2="245" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#2A3439" />
            <stop offset="45%" stopColor="#141A1D" />
            <stop offset="100%" stopColor="#070A0B" />
          </linearGradient>
          <linearGradient id="walkShieldInner" x1="40" y1="30" x2="200" y2="230" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1E262A" />
            <stop offset="55%" stopColor="#101517" />
            <stop offset="100%" stopColor="#080B0C" />
          </linearGradient>
          <linearGradient id="walkShieldCheck" x1="80" y1="95" x2="165" y2="165" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#C9FF42" />
            <stop offset="55%" stopColor="#B9FF00" />
            <stop offset="100%" stopColor="#008542" />
          </linearGradient>
        </defs>

        {/* Outer metallic bevel */}
        <path
          d="M120 14L208 46V118C208 176 170 222 120 246C70 222 32 176 32 118V46L120 14Z"
          fill="url(#walkShieldOuter)"
          stroke="rgba(255,255,255,0.16)"
          strokeWidth="2"
        />

        {/* Inner recessed graphite plate */}
        <path
          d="M120 28L194 55V118C194 168 162 208 120 230C78 208 46 168 46 118V55L120 28Z"
          fill="url(#walkShieldInner)"
          stroke="rgba(0,133,66,0.32)"
          strokeWidth="1.5"
        />

        {/* Crisp emerald-lime checkmark */}
        <path
          d="M84 128L109 153L158 102"
          stroke="url(#walkShieldCheck)"
          strokeWidth="16"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </motion.svg>
    </div>
  );
}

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
  const rotateY = useTransform(springX, [-0.5, 0.5], [-3, 3]);
  const rotateX = useTransform(springY, [-0.5, 0.5], [2.4, -2.4]);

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
          x: dir > 0 ? 30 : -30,
          scale: 0.96,
        }),
        center: {
          opacity: 1,
          x: 0,
          scale: 1,
        },
        exit: (dir: 1 | -1) => ({
          opacity: 0,
          x: dir > 0 ? -24 : 24,
          scale: 0.97,
        }),
      };

  return (
    <div
      className="relative mx-auto flex w-full max-w-[360px] items-center justify-center sm:max-w-[440px] lg:max-w-[520px]"
      style={{ perspective: 1100 }}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      {/* Preload lightweight WebP visuals */}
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
                      duration: 6.2,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }
              }
              className="relative flex aspect-[5/4] w-full max-w-[min(100%,calc(33dvh*1.25))] items-center justify-center sm:max-w-[min(100%,calc(38dvh*1.25))] lg:max-w-[480px]"
            >
              {stage.visualKey === "card" ? (
                <DigitalWalkCardShowcase />
              ) : stage.visualKey === "globe" ? (
                <DigitalWalkGlobeShowcase reducedMotion={Boolean(prefersReducedMotion)} />
              ) : (
                <div
                  data-testid="welcome-shield-3d-stage"
                  className="relative flex h-full w-full items-center justify-center"
                  style={{ perspective: "1100px" }}
                >
                  {/* Halo de luz verde subtil com pulsação */}
                  <motion.div
                    aria-hidden="true"
                    animate={
                      prefersReducedMotion
                        ? undefined
                        : { opacity: [0.45, 0.78, 0.45], scale: [0.96, 1.04, 0.96] }
                    }
                    transition={
                      prefersReducedMotion
                        ? undefined
                        : { duration: 5.5, repeat: Infinity, ease: "easeInOut" }
                    }
                    className="pointer-events-none absolute inset-4 rounded-full"
                    style={{
                      background:
                        "radial-gradient(circle at 50% 48%, rgba(185, 255, 0, 0.20) 0%, rgba(0, 133, 66, 0.16) 42%, transparent 72%)",
                    }}
                  />

                  {/* Escudo 3D com rotação lenta no eixo vertical e flutuação discreta */}
                  <motion.div
                    animate={
                      prefersReducedMotion
                        ? undefined
                        : { rotateY: [-6, 6, -6], y: [0, -7, 0] }
                    }
                    transition={
                      prefersReducedMotion
                        ? undefined
                        : {
                            rotateY: { duration: 8, repeat: Infinity, ease: "easeInOut" },
                            y: { duration: 6, repeat: Infinity, ease: "easeInOut" },
                          }
                    }
                    className="relative h-full w-full flex items-center justify-center"
                    style={{ transformStyle: "preserve-3d" }}
                  >
                    <Image
                      src={stage.imageSrc}
                      alt={stage.imageAlt}
                      width={stage.imageWidth}
                      height={stage.imageHeight}
                      unoptimized
                      priority
                      draggable={false}
                      className="h-full w-full select-none object-contain drop-shadow-[0_28px_56px_rgba(0,0,0,0.75)]"
                    />
                  </motion.div>
                </div>
              )}
            </motion.div>
          </motion.figure>
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
