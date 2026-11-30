"use client";

import { useEffect, useState, type ReactNode, type RefObject } from "react";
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
 * Viewport-triggered progressive reveal strictly animating GPU transform + opacity.
 * Immediately renders static content when prefers-reduced-motion is active.
 */
export function EditorialReveal({
  children,
  className,
  delay = 0,
  y = 18,
}: EditorialRevealProps) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.16 }}
      transition={{
        duration: 0.58,
        delay,
        ease: WALK_LANDING_TRANSITIONS.cinematicEase,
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
 */
export function DesktopParallaxLayer({
  children,
  targetRef,
  className,
  offset = 18,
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
 * Horizontal connecting progression line that draws smoothly as the section enters view.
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
      initial={{ scaleX: 0 }}
      whileInView={{ scaleX: 1 }}
      viewport={{ once: true, amount: 0.4 }}
      transition={{
        duration: 0.85,
        ease: WALK_LANDING_TRANSITIONS.cinematicEase,
      }}
      style={{ transformOrigin: "left center" }}
    />
  );
}
