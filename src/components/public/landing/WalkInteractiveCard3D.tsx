"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { useReducedMotion } from "framer-motion";
import { WalkCardFace } from "@/components/cards/WalkCardFace";
import { getCardVariantSpec } from "@/lib/design-tokens";
import { WalkCardChip } from "@/components/cards/WalkCardChip";
import { engravedNumberStyle } from "@/lib/card-engraving";
import {
  WalkCardLiquidRevealOverlay,
  type WalkCardLiquidRevealHandle,
} from "@/components/cards/WalkCardLiquidRevealOverlay";
import {
  DEFAULT_CARD_3D_LIMITS,
  LOW_POWER_CARD_3D_LIMITS,
  RESTING_CARD_3D_STATE,
  detectLowCapabilityDevice,
  isCard3DSettled,
  lerpCard3DState,
  mapOrientationToCard3D,
  mapPointerToCard3D,
  type Card3DState,
  type OrientationSample,
} from "@/lib/card-3d-physics";
import { isDesktopLiquidPointer } from "@/lib/liquid-cursor-physics";

interface DeviceOrientationConstructorWithPermission {
  requestPermission?: () => Promise<"granted" | "denied">;
}

/**
 * Computes a natural, organic multi-axis floating 3D tilt pose + sweeping
 * specular light for the card's default active state (no permission prompt needed).
 */
function computeAmbientTiltState(
  elapsedSec: number,
  lowPower: boolean
): Card3DState {
  const rxAmp = lowPower ? 2.6 : 5.4;
  const ryAmp = lowPower ? 3.4 : 7.6;
  const rx = 2.4 + Math.sin(elapsedSec * 0.85) * rxAmp;
  const ry = -3.2 + Math.cos(elapsedSec * 0.62) * ryAmp;
  const normX = ry / 12;
  const normY = -rx / 11;

  return {
    rx,
    ry,
    cx: 46 + Math.cos(elapsedSec * 0.62) * 24,
    cy: 34 + Math.sin(elapsedSec * 0.85) * 18,
    px: normX,
    py: normY,
    glare: 0.42 + (Math.sin(elapsedSec * 0.62 + 0.8) * 0.5 + 0.5) * 0.32,
  };
}

/**
 * Standalone physical-grade Interactive 3D WALK Card.
 *
 * - Always-on fluid 3D tilt right on load (no authorization prompt or permission
 *   button required): organic multi-axis physical tilt + sweeping specular light
 *   immediately active as the card's natural behavior.
 * - Mobile: Passively layers real DeviceOrientationEvent tilt on browsers that do
 *   not require permission prompts, plus instant tactile touch-drag tilt
 *   (touch-pan-y never blocks vertical scroll) with seamless return to fluid 3D tilt.
 * - Desktop: Smooth rAF-damped cursor-following X/Y tilt, radial specular light,
 *   cursor-following luminance mask (mask-image) revealing brushed texture & WALK
 *   emblem sheen, multi-layer optical parallax, and keyboard arrow-key support.
 * - Respects prefers-reduced-motion, low-capability devices, and tab visibility.
 */
export function WalkInteractiveCard3D() {
  const prefersReducedMotion = useReducedMotion();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const cardBodyRef = useRef<HTMLDivElement | null>(null);
  const liquidRevealRef = useRef<WalkCardLiquidRevealHandle | null>(null);

  const currentRef = useRef<Card3DState>({ ...RESTING_CARD_3D_STATE });
  const targetRef = useRef<Card3DState>({ ...RESTING_CARD_3D_STATE });
  const isPointerActiveRef = useRef(false);
  const isKeyboardActiveRef = useRef(false);
  const hasPassiveSensorRef = useRef(false);
  const neutralOrientationRef = useRef<OrientationSample | null>(null);

  const [lowPower, setLowPower] = useState(false);

  const limits = lowPower ? LOW_POWER_CARD_3D_LIMITS : DEFAULT_CARD_3D_LIMITS;

  const applyStateToDom = useCallback((state: Card3DState) => {
    const el = cardBodyRef.current;
    if (!el) return;
    el.style.setProperty("--rx", `${state.rx.toFixed(2)}deg`);
    el.style.setProperty("--ry", `${state.ry.toFixed(2)}deg`);
    el.style.setProperty("--cx", `${state.cx.toFixed(2)}%`);
    el.style.setProperty("--cy", `${state.cy.toFixed(2)}%`);
    el.style.setProperty("--px", state.px.toFixed(3));
    el.style.setProperty("--py", state.py.toFixed(3));
    el.style.setProperty("--glare", state.glare.toFixed(3));
  }, []);

  // Detect device capability on mount
  useEffect(() => {
    setLowPower(detectLowCapabilityDevice());
  }, []);

  // Passively attach DeviceOrientationEvent ONLY on devices that do not require permission prompts
  useEffect(() => {
    if (prefersReducedMotion || typeof window === "undefined") return;
    if (!("DeviceOrientationEvent" in window)) return;

    const ctor =
      window.DeviceOrientationEvent as unknown as DeviceOrientationConstructorWithPermission;
    if (typeof ctor.requestPermission === "function") {
      // Never ask for permission; seamless automatic 3D tilt + touch-drag stay active immediately
      return;
    }

    const handleOrientation = (event: DeviceOrientationEvent) => {
      if (event.beta === null || event.gamma === null) return;
      hasPassiveSensorRef.current = true;
      if (isPointerActiveRef.current || isKeyboardActiveRef.current) return;

      const sample: OrientationSample = {
        beta: event.beta,
        gamma: event.gamma,
      };
      if (!neutralOrientationRef.current) {
        neutralOrientationRef.current = { ...sample };
      }

      targetRef.current = mapOrientationToCard3D(
        sample,
        neutralOrientationRef.current,
        limits
      );
    };

    window.addEventListener("deviceorientation", handleOrientation, {
      passive: true,
    });
    return () => {
      window.removeEventListener("deviceorientation", handleOrientation);
    };
  }, [limits, prefersReducedMotion]);

  // Unified, visibility-aware requestAnimationFrame loop powering immediate 3D tilt
  useEffect(() => {
    if (prefersReducedMotion) {
      const neutral: Card3DState = {
        rx: 0,
        ry: 0,
        cx: 38,
        cy: 26,
        px: 0,
        py: 0,
        glare: 0.28,
      };
      currentRef.current = neutral;
      targetRef.current = neutral;
      applyStateToDom(neutral);
      return;
    }

    let rafId: number | null = null;
    const startTime = performance.now();

    const tick = (now: number) => {
      if (typeof document !== "undefined" && document.hidden) {
        rafId = null;
        return;
      }

      // When user is not actively steering via pointer, keyboard, or passive hardware sensor,
      // drive the card's natural living 3D sculptural tilt automatically from the first frame.
      if (
        !isPointerActiveRef.current &&
        !isKeyboardActiveRef.current &&
        !hasPassiveSensorRef.current
      ) {
        const elapsedSec = (now - startTime) / 1000;
        targetRef.current = computeAmbientTiltState(elapsedSec, lowPower);
      }

      const alpha = isPointerActiveRef.current ? 0.14 : 0.085;
      const next = lerpCard3DState(currentRef.current, targetRef.current, alpha);
      currentRef.current = next;
      applyStateToDom(next);

      if (
        (isKeyboardActiveRef.current || hasPassiveSensorRef.current) &&
        isCard3DSettled(next, targetRef.current)
      ) {
        currentRef.current = { ...targetRef.current };
        applyStateToDom(currentRef.current);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden && rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      } else if (!document.hidden) {
        startLoop();
      }
    };

    startLoop();
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [applyStateToDom, lowPower, prefersReducedMotion]);

  const updateFromPointer = (
    clientX: number,
    clientY: number,
    pointerType?: string
  ) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const u = (clientX - rect.left) / rect.width;
    const v = (clientY - rect.top) / rect.height;
    targetRef.current = mapPointerToCard3D(u, v, limits);

    // Desktop fine-pointer strong liquid cursor reveal mapped precisely to the card face
    if (!lowPower && isDesktopLiquidPointer(pointerType)) {
      const cardRect = cardBodyRef.current?.getBoundingClientRect() ?? rect;
      if (cardRect.width > 0 && cardRect.height > 0) {
        const lu = (clientX - cardRect.left) / cardRect.width;
        const lv = (clientY - cardRect.top) / cardRect.height;
        liquidRevealRef.current?.setPointer(lu, lv);
      }
    }
  };

  const handlePointerEnter = (e: PointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion) return;
    isKeyboardActiveRef.current = false;
    isPointerActiveRef.current = true;
    updateFromPointer(e.clientX, e.clientY, e.pointerType);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion) return;
    if (e.pointerType === "touch" && !isPointerActiveRef.current) return;
    isKeyboardActiveRef.current = false;
    isPointerActiveRef.current = true;
    updateFromPointer(e.clientX, e.clientY, e.pointerType);
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion) return;
    isKeyboardActiveRef.current = false;
    isPointerActiveRef.current = true;
    updateFromPointer(e.clientX, e.clientY, e.pointerType);
  };

  const handlePointerLeaveOrUp = () => {
    isPointerActiveRef.current = false;
    isKeyboardActiveRef.current = false;
    liquidRevealRef.current?.clearPointer();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (prefersReducedMotion) return;
    const step = 0.22;
    const curU = currentRef.current.cx / 100;
    const curV = currentRef.current.cy / 100;

    if (e.key === "ArrowRight") {
      e.preventDefault();
      isKeyboardActiveRef.current = true;
      targetRef.current = mapPointerToCard3D(
        Math.min(1, curU + step),
        curV,
        limits
      );
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      isKeyboardActiveRef.current = true;
      targetRef.current = mapPointerToCard3D(
        Math.max(0, curU - step),
        curV,
        limits
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      isKeyboardActiveRef.current = true;
      targetRef.current = mapPointerToCard3D(
        curU,
        Math.max(0, curV - step),
        limits
      );
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      isKeyboardActiveRef.current = true;
      targetRef.current = mapPointerToCard3D(
        curU,
        Math.min(1, curV + step),
        limits
      );
    } else if (e.key === "Escape" || e.key === "Home") {
      e.preventDefault();
      isKeyboardActiveRef.current = false;
      targetRef.current = { ...RESTING_CARD_3D_STATE };
    }
  };

  const initialVars = {
    "--rx": `${RESTING_CARD_3D_STATE.rx}deg`,
    "--ry": `${RESTING_CARD_3D_STATE.ry}deg`,
    "--cx": `${RESTING_CARD_3D_STATE.cx}%`,
    "--cy": `${RESTING_CARD_3D_STATE.cy}%`,
    "--px": `${RESTING_CARD_3D_STATE.px}`,
    "--py": `${RESTING_CARD_3D_STATE.py}`,
    "--glare": `${RESTING_CARD_3D_STATE.glare}`,
  } as CSSProperties;

  return (
    <div className="relative mx-auto flex w-full max-w-[390px] sm:max-w-[460px] lg:max-w-[530px] flex-col items-center justify-center">
      {/* Subtle controlled studio green illumination behind the card (crisp SVG, zero CSS blur halos) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 600 440"
        fill="none"
        className="pointer-events-none absolute -inset-x-6 -inset-y-8 h-[calc(100%+4rem)] w-[calc(100%+3rem)] select-none"
      >
        <defs>
          <radialGradient id="walk-card-studio-glow" cx="50%" cy="50%" r="48%">
            <stop offset="0%" stopColor="#B9FF00" stopOpacity="0.22" />
            <stop offset="48%" stopColor="#6BB800" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#050505" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse
          cx="300"
          cy="220"
          rx="285"
          ry="195"
          fill="url(#walk-card-studio-glow)"
        />
      </svg>

      {/* Interactive 3D Perspective Stage — touch-action: pan-y ensures vertical page scroll is never blocked */}
      <div
        ref={stageRef}
        role="region"
        tabIndex={0}
        data-testid="walk-hero-3d-card-stage"
        data-reduced-motion={prefersReducedMotion ? "true" : "false"}
        data-low-power={lowPower ? "true" : "false"}
        aria-label="Cartão WALK interativo em 3D. Move o cursor, toca no cartão ou usa as setas do teclado para inclinar o cartão."
        onPointerEnter={handlePointerEnter}
        onPointerMove={handlePointerMove}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerLeaveOrUp}
        onPointerCancel={handlePointerLeaveOrUp}
        onPointerLeave={handlePointerLeaveOrUp}
        onBlur={handlePointerLeaveOrUp}
        onKeyDown={handleKeyDown}
        className="group relative z-10 flex w-full items-center justify-center px-2 py-5 sm:px-3 sm:py-7 touch-pan-y select-none outline-none rounded-[32px] focus-visible:ring-2 focus-visible:ring-[#B9FF00] focus-visible:ring-offset-4 focus-visible:ring-offset-[#050505]"
        style={{ perspective: "1200px" }}
      >
        {/* 3D Transformable Card Assembly */}
        <div
          ref={cardBodyRef}
          data-testid="walk-hero-3d-card"
          className="relative w-full aspect-[1.586/1] will-change-transform"
          style={{
            ...initialVars,
            transformStyle: "preserve-3d",
            transform: prefersReducedMotion
              ? "rotateX(0deg) rotateY(0deg)"
              : "rotateX(var(--rx)) rotateY(var(--ry))",
          }}
        >
          {/* Layer 0: Dynamic ground cast shadow responding with inverse parallax */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-6 -bottom-6 h-11 rounded-full opacity-85"
            style={{
              background:
                "radial-gradient(ellipse at center, rgba(185, 255, 0, 0.28) 0%, rgba(0, 0, 0, 0.88) 62%, transparent 100%)",
              transform:
                "translate3d(calc(var(--px) * -14px), calc(var(--py) * -8px), -32px)",
            }}
          />

          {/* Layer 0.5: Subtle physical card edge extrusion thickness */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-[22px] sm:rounded-[26px]"
            style={{
              background:
                "linear-gradient(145deg, #6EA800 0%, #375700 60%, #7BB800 100%)",
              transform: "translate3d(2px, 5px, -6px)",
              boxShadow: "0 32px 70px rgba(0, 0, 0, 0.84)",
            }}
          />

          {/* Layer 1: the shared card face, with the lime edition preset —
              the same component, chip, contactless mark and engraved number the
              app renders. Nothing on this card is drawn in parallel here. */}
          <div className="relative h-full w-full overflow-hidden rounded-[22px] sm:rounded-[26px]">
            <WalkCardFace
              side="front"
              spec={getCardVariantSpec("walk_emerald")}
              material="polymer"
              accent="emerald"
              holderName="Daniel Costa"
              last4="4821"
              expiryDisplay="09/30"
              kind="physical"
              planTier="special_edition"
              currency="EUR"
              colorPreset="lime_edition"
              contactlessEnabled
              isDemoMode
              interactive={false}
            />

            {/* Layer 2: cursor-following specular sheen. Softened and blended so
                it lights the surface without washing the engraved digits. */}
            <div
              aria-hidden="true"
              data-testid="walk-card-cursor-light"
              className="pointer-events-none absolute inset-0 mix-blend-soft-light transition-opacity duration-300"
              style={{
                opacity: "var(--glare)",
                background:
                  "radial-gradient(circle 280px at var(--cx) var(--cy), rgba(255, 255, 255, 0.38) 0%, rgba(238, 255, 166, 0.2) 34%, transparent 72%)",
              }}
            />

            {/* Layer 3: brushed grain revealed under the same light (fine
                pointers only — skipped on low-power devices). */}
            {!lowPower && (
              <div
                aria-hidden="true"
                data-testid="walk-card-cursor-mask"
                className="pointer-events-none absolute inset-0"
                style={{
                  opacity: "var(--glare)",
                  WebkitMaskImage:
                    "radial-gradient(circle 205px at var(--cx) var(--cy), rgba(0, 0, 0, 1) 0%, rgba(0, 0, 0, 0.45) 44%, transparent 78%)",
                  maskImage:
                    "radial-gradient(circle 205px at var(--cx) var(--cy), rgba(0, 0, 0, 1) 0%, rgba(0, 0, 0, 0.45) 44%, transparent 78%)",
                }}
              >
                <div
                  className="absolute inset-0 opacity-[0.16]"
                  style={{
                    backgroundImage:
                      "repeating-linear-gradient(118deg, rgba(255,255,255,0.55) 0px, rgba(255,255,255,0.55) 1px, transparent 1px, transparent 3.5px)",
                  }}
                />
              </div>
            )}

            {/* Layer 6 (Desktop Fine-Pointer Only): Strong Organic Liquid Cursor Reveal Portal */}
            <WalkCardLiquidRevealOverlay
              ref={liquidRevealRef}
              variant="hero-lime"
              disabled={Boolean(prefersReducedMotion || lowPower)}
              className="z-20"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
