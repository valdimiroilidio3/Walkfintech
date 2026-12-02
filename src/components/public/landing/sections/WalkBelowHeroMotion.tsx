"use client";

import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "framer-motion";
import { WALK_LANDING_TRANSITIONS } from "../landing-tokens";

interface EditorialRevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
}

/**
 * Visible-first viewport reveal.
 *
 * CRITICAL INVARIANT: Never emits `opacity: 0` in SSR or at rest, ensuring
 * primary content is always visible in every browser, anchor jump, screenshot,
 * or reduced-motion session. On capable clients, elements below the fold glide
 * smoothly into place with GPU `translate3d` + subtle scale via a
 * self-disconnecting IntersectionObserver.
 */
export function EditorialReveal({
  children,
  className,
  delay = 0,
  y = 16,
}: EditorialRevealProps) {
  const prefersReducedMotion = useReducedMotion();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [entered, setEntered] = useState(true);

  useEffect(() => {
    const el = containerRef.current;
    if (
      !el ||
      prefersReducedMotion ||
      typeof window === "undefined" ||
      typeof IntersectionObserver === "undefined"
    ) {
      return;
    }

    const rect = el.getBoundingClientRect();
    // Only animate elements strictly below the current viewport fold
    if (rect.top <= window.innerHeight + 24) {
      return;
    }

    setEntered(false);

    let frame = 0;
    let safetyTimer = 0;
    let settled = false;
    let observer: IntersectionObserver | null = null;

    const reveal = () => {
      if (settled) return;
      settled = true;
      setEntered(true);
      observer?.disconnect();
      observer = null;
      if (frame) cancelAnimationFrame(frame);
      window.clearTimeout(safetyTimer);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };

    // Fast flicks, Page Down and anchor jumps can pass an element between two
    // IntersectionObserver frames; a geometry check on scroll keeps the block
    // from staying parked in its pre-reveal offset.
    const checkPosition = () => {
      frame = 0;
      if (settled) return;
      if (el.getBoundingClientRect().top <= window.innerHeight + 24) reveal();
    };

    const schedule = () => {
      if (settled || frame) return;
      frame = requestAnimationFrame(checkPosition);
    };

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

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    schedule();
    safetyTimer = window.setTimeout(reveal, 4000);

    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.clearTimeout(safetyTimer);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      observer?.disconnect();
    };
  }, [prefersReducedMotion]);

  return (
    <div
      ref={containerRef}
      className={className}
      style={
        prefersReducedMotion
          ? undefined
          : {
              transform: entered
                ? "translate3d(0, 0, 0) scale(1)"
                : `translate3d(0, ${y}px, 0) scale(0.988)`,
              transitionProperty: "transform",
              transitionDuration: "580ms",
              transitionDelay: `${Math.round(delay * 1000)}ms`,
              transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
            }
      }
    >
      {children}
    </div>
  );
}

interface FloatingAmbientProps {
  children: ReactNode;
  className?: string;
  amplitude?: number;
  duration?: number;
  delay?: number;
}

/**
 * Discreet GPU floating motion for decorative visual elements only.
 * Automatically disabled when prefers-reduced-motion is active.
 */
export function FloatingAmbient({
  children,
  className,
  amplitude = 5,
  duration = 5.4,
  delay = 0,
}: FloatingAmbientProps) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      animate={{ y: [0, -amplitude, 0] }}
      transition={{
        duration,
        delay,
        repeat: Infinity,
        ease: "easeInOut",
      }}
    >
      {children}
    </motion.div>
  );
}

interface DesktopParallaxLayerProps {
  children: ReactNode;
  targetRef: RefObject<HTMLElement | null>;
  className?: string;
  offset?: number;
}

/**
 * Subtle bounded vertical scroll parallax active only on desktop (>= 768px)
 * when prefers-reduced-motion is disabled. Uses pure GPU transform.
 * Caller must ensure `targetRef` has a non-static CSS position (e.g. `relative`).
 */
export function DesktopParallaxLayer({
  children,
  targetRef,
  className,
  offset = 10,
}: DesktopParallaxLayerProps) {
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

  const y = useTransform(scrollYProgress, [0, 1], [offset, -offset]);

  if (prefersReducedMotion || !isDesktop) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div style={{ y }} className={className}>
      {children}
    </motion.div>
  );
}

interface ScrollProgressLineProps {
  className?: string;
}

/**
 * Visible-first connecting progression line: always rendered visibly at rest,
 * smoothly completing its sweep on scroll when motion is enabled.
 */
export function ScrollProgressLine({ className }: ScrollProgressLineProps) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return <div aria-hidden="true" className={className} />;
  }

  return (
    <motion.div
      aria-hidden="true"
      className={className}
      initial={false}
      whileInView={{ scaleX: 1 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{
        duration: 0.75,
        ease: WALK_LANDING_TRANSITIONS.cinematicEase,
      }}
      style={{ transformOrigin: "left center" }}
    />
  );
}
