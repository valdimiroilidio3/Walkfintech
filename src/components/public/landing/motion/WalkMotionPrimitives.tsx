"use client";

import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type RefObject,
} from "react";
import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import { cn } from "@/lib/utils";
import { WALK_MOTION } from "./walk-motion-system";

/**
 * Discreet 2px top scroll-progress hairline driven purely by GPU `scaleX`.
 * Provides continuous visual narrative across sections without hijacking scroll.
 */
export function WalkScrollProgressRail() {
  const prefersReducedMotion = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, WALK_MOTION.spring.scrollRail);

  if (prefersReducedMotion) return null;

  return (
    <motion.div
      aria-hidden="true"
      data-testid="walk-scroll-progress-rail"
      style={{ scaleX, transformOrigin: "0% 50%" }}
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[2px] bg-gradient-to-r from-[#008542] via-[#00F58A] to-[#B9FF00]"
    />
  );
}

interface MotionMaskTextProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  /** True for above-the-fold Hero lines so they animate immediately on mount */
  immediate?: boolean;
}

/**
 * Editorial typographic clip-mask reveal.
 *
 * VISIBLE-FIRST INVARIANT: SSR renders at `translate3d(0, 0, 0)` with full
 * opacity so headlines are ALWAYS readable even if JS fails or before hydration.
 * On capable hydrated clients, lines below the fold (or `immediate` hero lines)
 * glide up cleanly from inside an overflow-hidden typographic baseline mask.
 */
export function MotionMaskText({
  children,
  className,
  delay = 0,
  immediate = false,
}: MotionMaskTextProps) {
  const prefersReducedMotion = useReducedMotion();
  const ref = useRef<HTMLSpanElement | null>(null);
  const [revealed, setRevealed] = useState(true);

  useEffect(() => {
    const el = ref.current;
    if (
      !el ||
      prefersReducedMotion ||
      typeof window === "undefined"
    ) {
      return;
    }

    if (immediate) {
      setRevealed(false);
      const frame = requestAnimationFrame(() => {
        requestAnimationFrame(() => setRevealed(true));
      });
      return () => cancelAnimationFrame(frame);
    }

    const rect = el.getBoundingClientRect();
    if (rect.top <= window.innerHeight + 24) return;

    setRevealed(false);

    let frame = 0;
    let safetyTimer = 0;
    let settled = false;
    let observer: IntersectionObserver | null = null;

    const reveal = () => {
      if (settled) return;
      settled = true;
      setRevealed(true);
      observer?.disconnect();
      observer = null;
      if (frame) cancelAnimationFrame(frame);
      window.clearTimeout(safetyTimer);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };

    // A fast flick, Page Down or an anchor jump can carry the line past the
    // viewport between two IntersectionObserver frames. Checking the geometry on
    // scroll guarantees a headline is never stranded behind its own mask.
    const checkPosition = () => {
      frame = 0;
      if (settled) return;
      if (el.getBoundingClientRect().top <= window.innerHeight + 24) reveal();
    };

    const schedule = () => {
      if (settled || frame) return;
      frame = requestAnimationFrame(checkPosition);
    };

    if (typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (
              entry.isIntersecting ||
              entry.boundingClientRect.top <= window.innerHeight
            ) {
              reveal();
              break;
            }
          }
        },
        { rootMargin: "0px 0px -4% 0px", threshold: 0.01 }
      );
      observer.observe(el);
    }

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    schedule();
    // Last-resort guard so a masked headline can never stay unreadable.
    safetyTimer = window.setTimeout(reveal, 4000);

    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.clearTimeout(safetyTimer);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      observer?.disconnect();
    };
  }, [immediate, prefersReducedMotion]);

  return (
    <span className={cn("block overflow-hidden pb-[0.06em] -mb-[0.06em]", className)}>
      <span
        ref={ref}
        className="block will-change-transform"
        style={
          prefersReducedMotion
            ? undefined
            : {
                transform: revealed
                  ? "translate3d(0, 0, 0)"
                  : "translate3d(0, 108%, 0)",
                transitionProperty: "transform",
                transitionDuration: `${Math.round(WALK_MOTION.duration.mask * 1000)}ms`,
                transitionDelay: `${Math.round(delay * 1000)}ms`,
                transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
              }
        }
      >
        {children}
      </span>
    </span>
  );
}

interface MotionCountUpProps {
  /** Final real numeric value (rendered immediately in SSR & reduced-motion) */
  target: number;
  suffix?: string;
  prefix?: string;
  durationMs?: number;
  className?: string;
}

/**
 * Viewport-triggered numeric count-up animation.
 * - Renders the exact final number during SSR and when prefers-reduced-motion is active.
 * - Counts once from 0 -> target on capable clients upon entering viewport.
 */
export function MotionCountUp({
  target,
  suffix = "",
  prefix = "",
  durationMs = Math.round(WALK_MOTION.duration.counter * 1000),
  className,
}: MotionCountUpProps) {
  const prefersReducedMotion = useReducedMotion();
  const ref = useRef<HTMLSpanElement | null>(null);
  const [displayValue, setDisplayValue] = useState(target);
  const hasRunRef = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (
      !el ||
      prefersReducedMotion ||
      hasRunRef.current ||
      typeof window === "undefined" ||
      typeof IntersectionObserver === "undefined"
    ) {
      return;
    }

    let rafId: number | null = null;

    const startCount = () => {
      if (hasRunRef.current) return;
      hasRunRef.current = true;
      const startTime = performance.now();

      const tick = (now: number) => {
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / durationMs);
        // Smooth cubic-out easing matching WALK Motion System
        const eased = 1 - Math.pow(1 - progress, 3);
        setDisplayValue(Math.round(target * eased));
        if (progress < 1) {
          rafId = requestAnimationFrame(tick);
        } else {
          setDisplayValue(target);
        }
      };

      setDisplayValue(0);
      rafId = requestAnimationFrame(tick);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            startCount();
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.2 }
    );

    observer.observe(el);

    return () => {
      observer.disconnect();
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [durationMs, prefersReducedMotion, target]);

  return (
    <span ref={ref} className={cn("tabular-nums", className)}>
      {prefix}
      {displayValue}
      {suffix}
    </span>
  );
}

interface MotionSvgStrokeProps {
  d: string;
  stroke: string;
  strokeWidth?: number;
  fill?: string;
  strokeLinecap?: "round" | "butt" | "square";
  strokeLinejoin?: "round" | "miter" | "bevel";
  delay?: number;
  duration?: number;
  className?: string;
}

/**
 * Viewport-triggered SVG stroke draw animation (pathLength 0 -> 1 once).
 * VISIBLE-FIRST INVARIANT: SSR & reduced-motion render the full complete path;
 * capable clients smoothly draw the stroke upon entering viewport without
 * ever leaving an element invisible.
 */
export function MotionSvgStroke({
  d,
  stroke,
  strokeWidth = 2,
  fill = "none",
  strokeLinecap = "round",
  strokeLinejoin = "round",
  delay = 0,
  duration = WALK_MOTION.duration.stroke,
  className,
}: MotionSvgStrokeProps) {
  const prefersReducedMotion = useReducedMotion();
  const pathRef = useRef<SVGPathElement | null>(null);
  const [drawn, setDrawn] = useState(true);

  useEffect(() => {
    const el = pathRef.current;
    if (
      !el ||
      prefersReducedMotion ||
      typeof window === "undefined" ||
      typeof IntersectionObserver === "undefined"
    ) {
      return;
    }

    const rect = el.getBoundingClientRect();
    if (rect.top <= window.innerHeight + 24) return;

    setDrawn(false);
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (
            entry.isIntersecting ||
            entry.boundingClientRect.top <= window.innerHeight
          ) {
            setDrawn(true);
            observer.disconnect();
            break;
          }
        }
      },
      { rootMargin: "0px 0px -4% 0px", threshold: 0.05 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [prefersReducedMotion]);

  return (
    <path
      ref={pathRef}
      d={d}
      fill={fill}
      stroke={stroke}
      strokeWidth={strokeWidth}
      strokeLinecap={strokeLinecap}
      strokeLinejoin={strokeLinejoin}
      pathLength={1}
      className={className}
      style={
        prefersReducedMotion
          ? undefined
          : {
              strokeDasharray: 1,
              strokeDashoffset: drawn ? 0 : 1,
              transitionProperty: "stroke-dashoffset",
              transitionDuration: `${Math.round(duration * 1000)}ms`,
              transitionDelay: `${Math.round(delay * 1000)}ms`,
              transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
            }
      }
    />
  );
}

interface MotionScrollDepthStageProps {
  children: ReactNode;
  targetRef: RefObject<HTMLElement | null>;
  className?: string;
  /** Vertical travel in pixels on desktop (disabled on mobile & reduced-motion) */
  yOffset?: number;
}

/**
 * Scroll-driven continuous depth stage for major showcase containers
 * (WALK Card Studio, WALK App preview). Strictly desktop >= 768px &
 * disabled under prefers-reduced-motion. Zero scroll-hijacking.
 */
export function MotionScrollDepthStage({
  children,
  targetRef,
  className,
  yOffset = 16,
}: MotionScrollDepthStageProps) {
  const prefersReducedMotion = useReducedMotion();
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const mq = window.matchMedia("(min-width: 768px)");
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const { scrollYProgress } = useScroll({
    target: targetRef,
    offset: ["start end", "end start"],
  });

  const y = useTransform(scrollYProgress, [0, 0.5, 1], [yOffset, 0, -yOffset]);
  const scale = useTransform(
    scrollYProgress,
    [0, 0.45, 1],
    [0.978, 1, 0.988]
  );

  if (prefersReducedMotion || !isDesktop) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      style={{ y, scale }}
      className={cn("will-change-transform", className)}
    >
      {children}
    </motion.div>
  );
}

interface MotionInteractiveCard3DStageProps {
  children: ReactNode;
  className?: string;
  maxTiltDeg?: number;
  testId?: string;
}

/**
 * Zero-rerender physical 3D tilt + specular glare stage for protagonist cards.
 * - Desktop (fine mouse): rAF-driven X/Y perspective tilt + moving specular sheen.
 * - Mobile (touch): clean hoverless subtle floating cadence + tactile press;
 *   never prompts motion sensor permissions.
 * - Respects prefers-reduced-motion automatically.
 */
export function MotionInteractiveCard3DStage({
  children,
  className,
  maxTiltDeg = 6.5,
  testId,
}: MotionInteractiveCard3DStageProps) {
  const prefersReducedMotion = useReducedMotion();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const coordsRef = useRef<{ nx: number; ny: number; px: number; py: number } | null>(null);

  const clampedTilt = Math.min(8, Math.max(0, maxTiltDeg));

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  function flushFrame() {
    rafRef.current = null;
    const el = stageRef.current;
    const c = coordsRef.current;
    if (!el || !c) return;

    const rotY = c.nx * clampedTilt;
    const rotX = -c.ny * clampedTilt;
    el.style.setProperty(
      "--stage-transform",
      `perspective(1100px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) translate3d(0, -4px, 0)`
    );
    el.style.setProperty("--glare-x", `${c.px.toFixed(1)}%`);
    el.style.setProperty("--glare-y", `${c.py.toFixed(1)}%`);
    el.style.setProperty("--glare-opacity", "1");
  }

  function handlePointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (prefersReducedMotion || e.pointerType !== "mouse") return;
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const px = ((e.clientX - rect.left) / rect.width) * 100;
    const py = ((e.clientY - rect.top) / rect.height) * 100;
    const nx = Math.max(-1, Math.min(1, (px / 100) * 2 - 1));
    const ny = Math.max(-1, Math.min(1, (py / 100) * 2 - 1));

    coordsRef.current = { nx, ny, px, py };
    if (rafRef.current === null) {
      rafRef.current = requestAnimationFrame(flushFrame);
    }
  }

  function handlePointerLeave() {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    coordsRef.current = null;
    const el = stageRef.current;
    if (!el) return;
    el.style.setProperty(
      "--stage-transform",
      "perspective(1100px) rotateX(0deg) rotateY(0deg) translate3d(0, 0, 0)"
    );
    el.style.setProperty("--glare-opacity", "0");
  }

  return (
    <div
      ref={stageRef}
      data-testid={testId}
      data-walk-3d-stage="active"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={cn(
        "relative will-change-transform transition-transform duration-300 ease-out active:scale-[0.985]",
        className
      )}
      style={
        prefersReducedMotion
          ? undefined
          : {
              transform:
                "var(--stage-transform, perspective(1100px) rotateX(0deg) rotateY(0deg) translate3d(0, 0, 0))",
            }
      }
    >
      {children}
      {/* Dynamic specular studio sheen confined to card surface */}
      {!prefersReducedMotion && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 rounded-[24px] transition-opacity duration-300"
          style={{
            opacity: "var(--glare-opacity, 0)",
            background:
              "radial-gradient(280px circle at var(--glare-x, 50%) var(--glare-y, 50%), rgba(255, 255, 255, 0.28), rgba(185, 255, 0, 0.10) 42%, transparent 72%)",
          }}
        />
      )}
    </div>
  );
}
