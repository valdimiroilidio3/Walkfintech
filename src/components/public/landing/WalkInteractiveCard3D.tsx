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
import { Compass, RotateCcw } from "lucide-react";
import { WALK_BRAND_EMBLEM_PATH } from "@/components/brand/WalkBrandMark";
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

type SensorMode =
  | "idle"
  | "needs-permission"
  | "active"
  | "denied"
  | "unsupported";

interface DeviceOrientationConstructorWithPermission {
  requestPermission?: () => Promise<"granted" | "denied">;
}

/**
 * Standalone physical-grade Interactive 3D WALK Card (no smartphone mockup).
 *
 * - Desktop: Smooth rAF-damped 3D X/Y rotation, cursor-following radial light,
 *   cursor-following specular luminance mask revealing surface texture & WALK
 *   emblem sheen, multi-layer optical depth parallax, smooth reset on leave,
 *   and full keyboard arrow-key tilt accessibility.
 * - Mobile: Passive / explicitly authorized DeviceOrientationEvent sensor tilt
 *   with neutral-pose calibration, recalibration control, deadzone & smoothing,
 *   and seamless touch-drag / subtle drift fallback when sensors are unavailable
 *   or denied — never blocking navigation, login, or registration.
 */
export function WalkInteractiveCard3D() {
  const prefersReducedMotion = useReducedMotion();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const cardBodyRef = useRef<HTMLDivElement | null>(null);

  const currentRef = useRef<Card3DState>({ ...RESTING_CARD_3D_STATE });
  const targetRef = useRef<Card3DState>({ ...RESTING_CARD_3D_STATE });
  const rafIdRef = useRef<number | null>(null);
  const isPointerActiveRef = useRef(false);
  const neutralOrientationRef = useRef<OrientationSample | null>(null);
  const lastOrientationRef = useRef<OrientationSample | null>(null);

  const [lowPower, setLowPower] = useState(false);
  const [sensorMode, setSensorMode] = useState<SensorMode>("idle");
  const [sensorSignalReady, setSensorSignalReady] = useState(false);
  const [isTouchDevice, setIsTouchDevice] = useState(false);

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

  const stopRaf = useCallback(() => {
    if (rafIdRef.current !== null) {
      window.cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
  }, []);

  const ensureRafRunning = useCallback(() => {
    if (prefersReducedMotion || rafIdRef.current !== null) return;

    const tick = () => {
      const next = lerpCard3DState(currentRef.current, targetRef.current, 0.12);
      currentRef.current = next;
      applyStateToDom(next);

      if (isCard3DSettled(next, targetRef.current)) {
        currentRef.current = { ...targetRef.current };
        applyStateToDom(currentRef.current);
        rafIdRef.current = null;
        return;
      }

      rafIdRef.current = window.requestAnimationFrame(tick);
    };

    rafIdRef.current = window.requestAnimationFrame(tick);
  }, [applyStateToDom, prefersReducedMotion]);

  const setTarget = useCallback(
    (nextTarget: Card3DState) => {
      targetRef.current = nextTarget;
      if (prefersReducedMotion) {
        currentRef.current = { ...RESTING_CARD_3D_STATE };
        applyStateToDom(currentRef.current);
        return;
      }
      ensureRafRunning();
    },
    [applyStateToDom, ensureRafRunning, prefersReducedMotion]
  );

  // Detect device capabilities & sensor availability on mount
  useEffect(() => {
    setLowPower(detectLowCapabilityDevice());

    const coarse =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(pointer: coarse)").matches;
    setIsTouchDevice(coarse);

    if (prefersReducedMotion) {
      applyStateToDom(RESTING_CARD_3D_STATE);
      return;
    }

    if (typeof window === "undefined" || !("DeviceOrientationEvent" in window)) {
      setSensorMode("unsupported");
      return;
    }

    const ctor = window.DeviceOrientationEvent as unknown as DeviceOrientationConstructorWithPermission;
    if (typeof ctor.requestPermission === "function") {
      // iOS 13+ requires an explicit non-blocking user gesture button
      setSensorMode(coarse ? "needs-permission" : "idle");
    } else if (coarse) {
      // Android / non-permission mobile devices can activate passively
      setSensorMode("active");
    } else {
      setSensorMode("idle");
    }
  }, [applyStateToDom, prefersReducedMotion]);

  // Attach DeviceOrientationEvent listener only while sensorMode === "active"
  useEffect(() => {
    if (sensorMode !== "active" || prefersReducedMotion) return;

    let receivedEvent = false;
    const handleOrientation = (event: DeviceOrientationEvent) => {
      if (event.beta === null || event.gamma === null) return;

      if (!receivedEvent) {
        receivedEvent = true;
        setSensorSignalReady(true);
      }

      if (isPointerActiveRef.current) return;

      const sample: OrientationSample = {
        beta: event.beta,
        gamma: event.gamma,
      };
      lastOrientationRef.current = sample;

      if (!neutralOrientationRef.current) {
        neutralOrientationRef.current = { ...sample };
      }

      const mapped = mapOrientationToCard3D(
        sample,
        neutralOrientationRef.current,
        limits
      );
      setTarget(mapped);
    };

    window.addEventListener("deviceorientation", handleOrientation, {
      passive: true,
    });

    // If a mobile browser exposes DeviceOrientationEvent silently blocked without emitting events,
    // gracefully step down to tactile touch + gentle resting drift after 2.5s.
    const fallbackTimer = window.setTimeout(() => {
      if (!receivedEvent && !lastOrientationRef.current) {
        setSensorMode("unsupported");
      }
    }, 2500);

    return () => {
      window.clearTimeout(fallbackTimer);
      window.removeEventListener("deviceorientation", handleOrientation);
    };
  }, [limits, prefersReducedMotion, sensorMode, setTarget]);

  // Subtle resting specular drift fallback on touch devices when sensors are denied/unsupported
  useEffect(() => {
    if (
      prefersReducedMotion ||
      lowPower ||
      !isTouchDevice ||
      (sensorMode !== "denied" && sensorMode !== "unsupported")
    ) {
      return;
    }

    let animFrame = 0;
    const start = performance.now();
    const runDrift = (now: number) => {
      if (!isPointerActiveRef.current) {
        const t = (now - start) / 1000;
        const rx = Math.sin(t * 0.75) * 3.2;
        const ry = Math.cos(t * 0.6) * 4.2;
        const cx = 50 + Math.cos(t * 0.6) * 18;
        const cy = 36 + Math.sin(t * 0.75) * 14;
        const state: Card3DState = {
          rx,
          ry,
          cx,
          cy,
          px: ry / 10,
          py: -rx / 10,
          glare: 0.48,
        };
        currentRef.current = state;
        applyStateToDom(state);
      }
      animFrame = window.requestAnimationFrame(runDrift);
    };
    animFrame = window.requestAnimationFrame(runDrift);
    return () => window.cancelAnimationFrame(animFrame);
  }, [applyStateToDom, isTouchDevice, lowPower, prefersReducedMotion, sensorMode]);

  // Clean up any active rAF loop on unmount
  useEffect(() => {
    return () => stopRaf();
  }, [stopRaf]);

  const handleRequestSensorPermission = async () => {
    if (typeof window === "undefined" || !("DeviceOrientationEvent" in window)) {
      setSensorMode("unsupported");
      return;
    }
    const ctor = window.DeviceOrientationEvent as unknown as DeviceOrientationConstructorWithPermission;
    if (typeof ctor.requestPermission === "function") {
      try {
        const result = await ctor.requestPermission();
        if (result === "granted") {
          neutralOrientationRef.current = null;
          setSensorSignalReady(true);
          setSensorMode("active");
        } else {
          setSensorMode("denied");
        }
      } catch {
        setSensorMode("denied");
      }
    } else {
      neutralOrientationRef.current = null;
      setSensorSignalReady(true);
      setSensorMode("active");
    }
  };

  const handleRecalibrate = () => {
    if (lastOrientationRef.current) {
      neutralOrientationRef.current = { ...lastOrientationRef.current };
    } else {
      neutralOrientationRef.current = null;
    }
    setTarget(RESTING_CARD_3D_STATE);
  };

  const updateFromPointer = (clientX: number, clientY: number) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const u = (clientX - rect.left) / rect.width;
    const v = (clientY - rect.top) / rect.height;
    setTarget(mapPointerToCard3D(u, v, limits));
  };

  const handlePointerEnter = (e: PointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion) return;
    isPointerActiveRef.current = true;
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion) return;
    if (e.pointerType === "touch" && !isPointerActiveRef.current) return;
    isPointerActiveRef.current = true;
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion) return;
    isPointerActiveRef.current = true;
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerLeaveOrUp = () => {
    isPointerActiveRef.current = false;
    if (sensorMode !== "active" || !lastOrientationRef.current) {
      setTarget(RESTING_CARD_3D_STATE);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (prefersReducedMotion) return;
    const step = 0.22;
    const curU = currentRef.current.cx / 100;
    const curV = currentRef.current.cy / 100;

    if (e.key === "ArrowRight") {
      e.preventDefault();
      setTarget(mapPointerToCard3D(Math.min(1, curU + step), curV, limits));
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      setTarget(mapPointerToCard3D(Math.max(0, curU - step), curV, limits));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setTarget(mapPointerToCard3D(curU, Math.max(0, curV - step), limits));
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setTarget(mapPointerToCard3D(curU, Math.min(1, curV + step), limits));
    } else if (e.key === "Escape" || e.key === "Home") {
      e.preventDefault();
      setTarget(RESTING_CARD_3D_STATE);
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
    <div className="relative mx-auto flex w-full max-w-[360px] sm:max-w-[440px] lg:max-w-[500px] flex-col items-center justify-center">
      {/* Interactive 3D Perspective Stage — touch-action: pan-y ensures vertical page scroll is never blocked */}
      <div
        ref={stageRef}
        role="region"
        tabIndex={0}
        data-testid="walk-hero-3d-card-stage"
        data-reduced-motion={prefersReducedMotion ? "true" : "false"}
        data-low-power={lowPower ? "true" : "false"}
        aria-label="Cartão WALK interativo em 3D. Move o cursor ou usa as setas do teclado para inclinar o cartão."
        onPointerEnter={handlePointerEnter}
        onPointerMove={handlePointerMove}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerLeaveOrUp}
        onPointerCancel={handlePointerLeaveOrUp}
        onPointerLeave={handlePointerLeaveOrUp}
        onBlur={handlePointerLeaveOrUp}
        onKeyDown={handleKeyDown}
        className="group relative flex w-full items-center justify-center py-4 sm:py-6 touch-pan-y select-none outline-none rounded-[32px] focus-visible:ring-2 focus-visible:ring-[#B9F52F] focus-visible:ring-offset-4 focus-visible:ring-offset-[#080908]"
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
            className="pointer-events-none absolute inset-x-6 -bottom-5 h-10 rounded-full opacity-80"
            style={{
              background:
                "radial-gradient(ellipse at center, rgba(168, 242, 29, 0.24) 0%, rgba(0, 0, 0, 0.85) 62%, transparent 100%)",
              transform:
                "translate3d(calc(var(--px) * -14px), calc(var(--py) * -8px), -30px)",
            }}
          />

          {/* Layer 0.5: Subtle physical card edge extrusion thickness */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-[22px] sm:rounded-[26px]"
            style={{
              background:
                "linear-gradient(145deg, #6EA312 0%, #3E660A 60%, #7AB818 100%)",
              transform: "translate3d(2px, 5px, -6px)",
              boxShadow: "0 28px 64px rgba(0, 0, 0, 0.78)",
            }}
          />

          {/* Layer 1: Primary Anodized Lime-Green Card Surface */}
          <div
            className="relative h-full w-full overflow-hidden rounded-[22px] sm:rounded-[26px] p-5 sm:p-7 flex flex-col justify-between"
            style={{
              background:
                "linear-gradient(128deg, #DCFF5E 0%, #B9F52F 38%, #9CE81C 72%, #72D116 100%)",
              border: "1px solid rgba(255, 255, 255, 0.42)",
              boxShadow:
                "inset 0 1.5px 0 rgba(255, 255, 255, 0.65), inset 0 -1.5px 0 rgba(8, 9, 8, 0.22)",
            }}
          >
            {/* Fine micro-brushed diagonal satin texture */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-[0.14]"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(118deg, rgba(255,255,255,0.45) 0px, rgba(255,255,255,0.45) 1px, transparent 1px, transparent 5px)",
              }}
            />

            {/* Layer 2: Deep Recessed WALK Watermark with Subtle Parallax */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center"
              style={{
                transform:
                  "translate3d(calc(var(--px) * -12px), calc(var(--py) * -9px), 0)",
              }}
            >
              <svg
                viewBox="0 0 400 400"
                fill="none"
                className="h-[118%] w-[118%] translate-y-[10%] opacity-[0.13]"
              >
                <path
                  d={WALK_BRAND_EMBLEM_PATH}
                  fill="#080908"
                  fillRule="evenodd"
                  clipRule="evenodd"
                />
              </svg>
            </div>

            {/* Layer 3: Cursor-Following Radial Specular Light Reflection */}
            <div
              aria-hidden="true"
              data-testid="walk-card-cursor-light"
              className="pointer-events-none absolute inset-0 transition-opacity duration-300"
              style={{
                opacity: "var(--glare)",
                background:
                  "radial-gradient(circle 250px at var(--cx) var(--cy), rgba(255, 255, 255, 0.52) 0%, rgba(236, 255, 168, 0.24) 32%, rgba(185, 245, 47, 0.06) 58%, transparent 78%)",
              }}
            />

            {/* Layer 3.5: Cursor-Following Luminance Mask revealing crisp texture & WALK emblem sheen */}
            {!lowPower && (
              <div
                aria-hidden="true"
                data-testid="walk-card-cursor-mask"
                className="pointer-events-none absolute inset-0"
                style={{
                  opacity: "var(--glare)",
                  WebkitMaskImage:
                    "radial-gradient(circle 195px at var(--cx) var(--cy), rgba(0, 0, 0, 1) 0%, rgba(0, 0, 0, 0.5) 44%, transparent 78%)",
                  maskImage:
                    "radial-gradient(circle 195px at var(--cx) var(--cy), rgba(0, 0, 0, 1) 0%, rgba(0, 0, 0, 0.5) 44%, transparent 78%)",
                }}
              >
                {/* Brushed specular grain revealed by the cursor mask */}
                <div
                  className="absolute inset-0"
                  style={{
                    backgroundImage:
                      "repeating-linear-gradient(118deg, rgba(255,255,255,0.55) 0px, rgba(255,255,255,0.55) 1px, transparent 1px, transparent 3.5px)",
                    opacity: 0.34,
                  }}
                />
                {/* Illuminated WALK emblem highlight revealed cleanly under the moving light */}
                <div
                  className="absolute inset-0 flex items-center justify-center"
                  style={{
                    transform:
                      "translate3d(calc(var(--px) * -12px), calc(var(--py) * -9px), 0)",
                  }}
                >
                  <svg
                    viewBox="0 0 400 400"
                    fill="none"
                    className="h-[118%] w-[118%] translate-y-[10%] opacity-[0.26]"
                  >
                    <path
                      d={WALK_BRAND_EMBLEM_PATH}
                      fill="#F7FFE0"
                      fillRule="evenodd"
                      clipRule="evenodd"
                    />
                  </svg>
                </div>
              </div>
            )}

            {/* Layer 4: Dynamic Top Rim Catchlight */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
              style={{
                background:
                  "linear-gradient(90deg, transparent 4%, rgba(255, 255, 255, 0.92) var(--cx), transparent 96%)",
              }}
            />

            {/* Layer 5 (Foreground Parallax): Top Row — Official WALK Emblem + Contactless Symbol */}
            <div
              className="relative z-10 flex items-start justify-between"
              style={{
                transform:
                  "translate3d(calc(var(--px) * 5px), calc(var(--py) * 4px), 16px)",
              }}
            >
              <svg
                aria-hidden="true"
                viewBox="70 50 260 300"
                className="h-9 w-9 sm:h-11 sm:w-11 text-[#080908] drop-shadow-[0_1px_1px_rgba(255,255,255,0.3)]"
                fill="none"
              >
                <path
                  d={WALK_BRAND_EMBLEM_PATH}
                  fill="currentColor"
                  fillRule="evenodd"
                  clipRule="evenodd"
                />
              </svg>

              {/* Contactless NFC Waves */}
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="h-6 w-6 sm:h-7 sm:w-7 text-[#080908]/90"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
              >
                <path d="M8.5 16.2a6.2 6.2 0 0 1 0-8.4" />
                <path d="M12.1 18.8a9.8 9.8 0 0 1 0-13.6" />
                <path d="M15.8 21.2a13.2 13.2 0 0 1 0-18.4" />
              </svg>
            </div>

            {/* Layer 5 (Foreground Parallax): Bottom Row — Original WALK Mark only (no third-party VISA logo, no fake PAN) */}
            <div
              className="relative z-10 flex items-end justify-between gap-3"
              style={{
                transform:
                  "translate3d(calc(var(--px) * 6px), calc(var(--py) * 5px), 18px)",
              }}
            >
              <div className="min-w-0">
                <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.2em] text-[#080908]/60">
                  Cartão Multimoeda
                </p>
              </div>

              <span className="font-sans text-lg sm:text-xl font-extrabold tracking-[0.08em] text-[#080908]">
                WALK
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Non-blocking Mobile Sensor Authorization / Calibration Controls */}
      {!prefersReducedMotion &&
        (sensorMode === "needs-permission" ||
          (sensorMode === "active" && sensorSignalReady)) && (
          <div className="mt-1 flex items-center justify-center">
            {sensorMode === "needs-permission" ? (
              <button
                type="button"
                onClick={handleRequestSensorPermission}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-white/[0.12] bg-[#141715]/90 px-3.5 py-1.5 text-[11px] font-medium text-[#C8D0CB] transition-colors hover:border-[#B9F52F]/50 hover:text-[#B9F52F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9F52F]"
              >
                <Compass className="h-3.5 w-3.5 text-[#B9F52F]" aria-hidden="true" />
                <span>Ativar inclinação 3D</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleRecalibrate}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#141715]/75 px-3 py-1 text-[11px] font-medium text-[#9DA7A2] transition-colors hover:border-[#B9F52F]/40 hover:text-[#F5F7F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9F52F]"
              >
                <RotateCcw className="h-3 w-3 text-[#B9F52F]" aria-hidden="true" />
                <span>Centrar inclinação</span>
              </button>
            )}
          </div>
        )}
    </div>
  );
}
