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
 * CRITICAL INVARIANT: Never sets `opacity: 0` in SSR or at rest, so primary
 * content is 100% readable in every browser, full-page screenshot, anchor jump,
 * slow hydration, or reduced-motion environment. On capable clients, elements
 * strictly below the initial fold glide smoothly upward (`translateY`) as they
 * enter the viewport via a clean self-disconnecting IntersectionObserver.
 */
export function EditorialReveal({
  children,
  className,
  delay = 0,
  y = 14,
}: EditorialRevealProps) {
  const prefersReducedMotion = useReducedMotion();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [offsetY, setOffsetY] = useState(0);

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
    // Only apply a subtle lift to elements currently well below the viewport
    if (rect.top <= window.innerHeight + 24) {
      return;
    }

    setOffsetY(y);

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.boundingClientRect.top <= window.innerHeight) {
            setOffsetY(0);
            observer.disconnect();
            break;
          }
        }
      },
      { rootMargin: "0px 0px -4% 0px", threshold: 0.01 }
    );

    observer.observe(el);

    return () => {
      observer.disconnect();
    };
  }, [prefersReducedMotion, y]);

  return (
    <div
      ref={containerRef}
      className={className}
      style={
        prefersReducedMotion
          ? undefined
          : {
              transform: `translate3d(0, ${offsetY}px, 0)`,
              transitionProperty: "transform",
              transitionDuration: "540ms",
              transitionDelay: `${Math.round(delay * 1000)}ms`,
              transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
            }
      }
    >
      {children}
    </div>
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
