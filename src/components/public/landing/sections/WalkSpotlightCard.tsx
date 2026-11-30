"use client";

import {
  useEffect,
  useRef,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

export interface WalkSpotlightCardProps {
  children: ReactNode;
  className?: string;
  /** Semantic element wrapper — defaults to "article" for cards; use "div" for studios/CTAs. */
  as?: "article" | "div";
  /** Enables subtle desktop 3D tilt (use only on visual showcase cards, never dense text forms). */
  enableTilt?: boolean;
  /** Maximum tilt angle in degrees (clamped safely to <= 5deg). */
  maxTiltDeg?: number;
  /** Spotlight tint matching dark obsidian or mineral light surfaces. */
  spotlightTone?: "lime" | "emerald" | "mint-light";
  /** Optional test identifier for regression tests. */
  testId?: string;
  /** Optional accessible landmark/label on the card article. */
  ariaLabel?: string;
}

const SPOTLIGHT_GRADIENTS: Record<
  NonNullable<WalkSpotlightCardProps["spotlightTone"]>,
  string
> = {
  lime: "radial-gradient(440px circle at var(--spot-x, 50%) var(--spot-y, 50%), rgba(185, 255, 0, 0.16), rgba(0, 245, 138, 0.05) 42%, transparent 72%)",
  emerald:
    "radial-gradient(420px circle at var(--spot-x, 50%) var(--spot-y, 50%), rgba(0, 245, 138, 0.16), rgba(185, 255, 0, 0.05) 42%, transparent 72%)",
  "mint-light":
    "radial-gradient(420px circle at var(--spot-x, 50%) var(--spot-y, 50%), rgba(0, 133, 66, 0.09), rgba(185, 255, 0, 0.07) 40%, transparent 72%)",
};

/**
 * Premium cursor-aware surface container for WALK landing cards.
 * - Zero React re-renders during pointer movement (pure rAF + CSS variables).
 * - Confined radial specular mask never intercepts clicks, links, or text selection.
 * - Subtle bounded 3D tilt on fine-pointer desktops; clean tactile press on mobile.
 * - Respects prefers-reduced-motion automatically.
 */
export function WalkSpotlightCard({
  children,
  className,
  as = "article",
  enableTilt = false,
  maxTiltDeg = 4,
  spotlightTone = "lime",
  testId,
  ariaLabel,
}: WalkSpotlightCardProps) {
  const prefersReducedMotion = useReducedMotion();
  const cardRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const pendingCoordsRef = useRef<{
    x: number;
    y: number;
    nx: number;
    ny: number;
  } | null>(null);

  const clampedMaxTilt = Math.min(5, Math.max(0, maxTiltDeg));

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  function flushPointerFrame() {
    rafRef.current = null;
    const el = cardRef.current;
    const coords = pendingCoordsRef.current;
    if (!el || !coords) return;

    el.style.setProperty("--spot-x", `${coords.x.toFixed(1)}px`);
    el.style.setProperty("--spot-y", `${coords.y.toFixed(1)}px`);
    el.style.setProperty("--spot-opacity", "1");

    if (enableTilt) {
      const rotateY = coords.nx * clampedMaxTilt;
      const rotateX = -coords.ny * clampedMaxTilt;
      el.style.setProperty(
        "--card-transform",
        `perspective(1100px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translate3d(0, -3px, 0)`
      );
    } else {
      el.style.setProperty("--card-transform", "translate3d(0, -3px, 0)");
    }
  }

  function handlePointerMove(e: ReactPointerEvent<HTMLElement>) {
    if (prefersReducedMotion || e.pointerType !== "mouse") return;
    const el = cardRef.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const nx = Math.max(-1, Math.min(1, (x / rect.width) * 2 - 1));
    const ny = Math.max(-1, Math.min(1, (y / rect.height) * 2 - 1));

    pendingCoordsRef.current = { x, y, nx, ny };
    if (rafRef.current === null) {
      rafRef.current = requestAnimationFrame(flushPointerFrame);
    }
  }

  function handlePointerDown(e: ReactPointerEvent<HTMLElement>) {
    if (prefersReducedMotion || e.pointerType === "mouse") return;
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    el.style.setProperty("--spot-x", `${x.toFixed(1)}px`);
    el.style.setProperty("--spot-y", `${y.toFixed(1)}px`);
    el.style.setProperty("--spot-opacity", "0.85");
  }

  function handlePointerLeave() {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    pendingCoordsRef.current = null;
    const el = cardRef.current;
    if (!el) return;
    el.style.setProperty("--spot-opacity", "0");
    el.style.setProperty(
      "--card-transform",
      "perspective(1100px) rotateX(0deg) rotateY(0deg) translate3d(0, 0, 0)"
    );
  }

  const sharedProps = {
    ref: cardRef,
    "data-testid": testId,
    "data-walk-spotlight": spotlightTone,
    "data-walk-tilt": enableTilt ? "enabled" : "off",
    "aria-label": ariaLabel,
    onPointerMove: handlePointerMove,
    onPointerDown: handlePointerDown,
    onPointerUp: handlePointerLeave,
    onPointerCancel: handlePointerLeave,
    onPointerLeave: handlePointerLeave,
    className: cn(
      "group relative overflow-hidden transition-[transform,border-color,box-shadow] duration-300 ease-out active:scale-[0.992] will-change-transform",
      className
    ),
    style: prefersReducedMotion
      ? undefined
      : {
          transform:
            "var(--card-transform, perspective(1100px) rotateX(0deg) rotateY(0deg) translate3d(0, 0, 0))",
        },
  };

  const innerContent = (
    <>
      {/* Confined cursor/touch radial spotlight layer (never intercepts pointer/focus) */}
      {!prefersReducedMotion && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 transition-opacity duration-300"
          style={{
            opacity: "var(--spot-opacity, 0)",
            background: SPOTLIGHT_GRADIENTS[spotlightTone],
          }}
        />
      )}

      {children}
    </>
  );

  if (as === "div") {
    return <div {...sharedProps}>{innerContent}</div>;
  }

  return <article {...sharedProps}>{innerContent}</article>;
}
