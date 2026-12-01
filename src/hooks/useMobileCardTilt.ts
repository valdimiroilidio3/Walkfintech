"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";

export type MobileTiltPermissionState =
  | "idle"
  | "granted"
  | "denied"
  | "unsupported";

export interface MobileCardTiltState {
  rx: number;
  ry: number;
}

const MAX_MOBILE_TILT_DEG = 8;
const SMOOTHING_ALPHA = 0.16;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Centralized, smoothed, rAF-throttled mobile `DeviceOrientationEvent` tilt hook.
 * - Calibrates neutral holding angle on first reading so natural phone posture stays centered.
 * - Clamps rotation to ±8° and applies exponential smoothing to prevent jitter.
 * - Requests iOS `DeviceOrientationEvent.requestPermission()` ONLY on explicit user action.
 * - Respects `prefers-reduced-motion` and cleans up listeners & rAF on unmount.
 */
export function useMobileCardTilt() {
  const prefersReducedMotion = useReducedMotion();
  const [supported, setSupported] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [permissionState, setPermissionState] =
    useState<MobileTiltPermissionState>("idle");
  const [sensorTilt, setSensorTilt] = useState<MobileCardTiltState | null>(null);

  const targetRef = useRef<MobileCardTiltState>({ rx: 0, ry: 0 });
  const currentRef = useRef<MobileCardTiltState>({ rx: 0, ry: 0 });
  const baselineBetaRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const hasOrientation = "DeviceOrientationEvent" in window;
    setSupported(hasOrientation);
    if (!hasOrientation) {
      setPermissionState("unsupported");
    }
  }, []);

  useEffect(() => {
    if (prefersReducedMotion && enabled) {
      setEnabled(false);
      setSensorTilt(null);
    }
  }, [prefersReducedMotion, enabled]);

  useEffect(() => {
    if (!enabled || !supported || prefersReducedMotion) {
      baselineBetaRef.current = null;
      targetRef.current = { rx: 0, ry: 0 };
      currentRef.current = { rx: 0, ry: 0 };
      setSensorTilt(null);
      return;
    }

    let active = true;

    const tick = () => {
      if (!active) return;
      const curr = currentRef.current;
      const tgt = targetRef.current;
      const nextRx = curr.rx + (tgt.rx - curr.rx) * SMOOTHING_ALPHA;
      const nextRy = curr.ry + (tgt.ry - curr.ry) * SMOOTHING_ALPHA;
      currentRef.current = { rx: nextRx, ry: nextRy };
      setSensorTilt({
        rx: Number(nextRx.toFixed(2)),
        ry: Number(nextRy.toFixed(2)),
      });
      rafRef.current = window.requestAnimationFrame(tick);
    };

    const onOrientation = (event: DeviceOrientationEvent) => {
      if (event.beta === null && event.gamma === null) return;
      const rawBeta = event.beta ?? 0;
      const rawGamma = event.gamma ?? 0;

      if (baselineBetaRef.current === null) {
        baselineBetaRef.current = clamp(rawBeta, 15, 75);
      }

      const deltaBeta = rawBeta - baselineBetaRef.current;
      const rx = clamp(-(deltaBeta / 30) * MAX_MOBILE_TILT_DEG, -MAX_MOBILE_TILT_DEG, MAX_MOBILE_TILT_DEG);
      const ry = clamp((rawGamma / 30) * MAX_MOBILE_TILT_DEG, -MAX_MOBILE_TILT_DEG, MAX_MOBILE_TILT_DEG);

      targetRef.current = { rx, ry };
    };

    window.addEventListener("deviceorientation", onOrientation, { passive: true });
    rafRef.current = window.requestAnimationFrame(tick);

    return () => {
      active = false;
      window.removeEventListener("deviceorientation", onOrientation);
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [enabled, supported, prefersReducedMotion]);

  const toggleSensor = useCallback(async () => {
    if (prefersReducedMotion || !supported) {
      setPermissionState("unsupported");
      return;
    }

    if (enabled) {
      setEnabled(false);
      return;
    }

    if (permissionState === "denied") {
      return;
    }

    const orientationCtor = window.DeviceOrientationEvent as
      | (typeof DeviceOrientationEvent & {
          requestPermission?: () => Promise<"granted" | "denied">;
        })
      | undefined;

    if (typeof orientationCtor?.requestPermission === "function") {
      try {
        const result = await orientationCtor.requestPermission();
        if (result === "granted") {
          setPermissionState("granted");
          setEnabled(true);
        } else {
          setPermissionState("denied");
          setEnabled(false);
        }
      } catch {
        setPermissionState("denied");
        setEnabled(false);
      }
      return;
    }

    setPermissionState("granted");
    setEnabled(true);
  }, [enabled, permissionState, prefersReducedMotion, supported]);

  return {
    supported,
    enabled,
    permissionState,
    sensorTilt,
    toggleSensor,
    prefersReducedMotion: Boolean(prefersReducedMotion),
  };
}
