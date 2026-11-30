/**
 * Pure physics, calibration, smoothing, and device capability helpers for
 * the interactive 3D WALK Hero Card (Desktop cursor-mask + Mobile orientation sensors).
 */

export interface Card3DState {
  /** Rotation around X axis in degrees (tilting top/bottom toward viewer) */
  rx: number;
  /** Rotation around Y axis in degrees (tilting left/right toward viewer) */
  ry: number;
  /** Normalized cursor / specular light X coordinate in percentage (0..100) */
  cx: number;
  /** Normalized cursor / specular light Y coordinate in percentage (0..100) */
  cy: number;
  /** Normalized horizontal parallax offset (-1..1) */
  px: number;
  /** Normalized vertical parallax offset (-1..1) */
  py: number;
  /** Specular mask opacity intensity (0..1) */
  glare: number;
}

export interface OrientationSample {
  /** Front-to-back tilt in degrees (-180..180) */
  beta: number;
  /** Left-to-right tilt in degrees (-90..90) */
  gamma: number;
}

export interface Card3DLimits {
  maxRotateX: number;
  maxRotateY: number;
  deadzoneDeg: number;
  sensorRangeDeg: number;
}

export const DEFAULT_CARD_3D_LIMITS: Card3DLimits = {
  maxRotateX: 11,
  maxRotateY: 12,
  deadzoneDeg: 0.65,
  sensorRangeDeg: 26,
};

export const LOW_POWER_CARD_3D_LIMITS: Card3DLimits = {
  maxRotateX: 5,
  maxRotateY: 6,
  deadzoneDeg: 1.2,
  sensorRangeDeg: 32,
};

export const RESTING_CARD_3D_STATE: Card3DState = {
  rx: 3.5,
  ry: -5.5,
  cx: 34,
  cy: 24,
  px: -0.28,
  py: -0.18,
  glare: 0.34,
};

export function clamp(value: number, min: number, max: number): number {
  const clamped = Math.min(max, Math.max(min, value));
  return clamped === 0 ? 0 : clamped;
}

/**
 * Maps normalized pointer position inside the card bounds (u, v in [0, 1])
 * to clamped, natural physical 3D rotation, specular light coords, and depth parallax.
 */
export function mapPointerToCard3D(
  u: number,
  v: number,
  limits: Card3DLimits = DEFAULT_CARD_3D_LIMITS
): Card3DState {
  const cu = clamp(u, 0, 1);
  const cv = clamp(v, 0, 1);
  const nx = (cu - 0.5) * 2; // -1..1
  const ny = (cv - 0.5) * 2; // -1..1

  return {
    // Cursor near top pushes top edge away subtly (physical press-in tilt feel)
    rx: clamp(-ny * limits.maxRotateX, -limits.maxRotateX, limits.maxRotateX),
    ry: clamp(nx * limits.maxRotateY, -limits.maxRotateY, limits.maxRotateY),
    cx: cu * 100,
    cy: cv * 100,
    px: nx === 0 ? 0 : nx,
    py: ny === 0 ? 0 : ny,
    glare: 0.92,
  };
}

/**
 * Shortest angular difference accounting for wrap-around at +/-180 deg.
 */
export function shortestAngleDelta(current: number, neutral: number): number {
  let diff = current - neutral;
  while (diff > 180) diff -= 360;
  while (diff < -180) diff += 360;
  return diff;
}

/**
 * Applies deadzone filtering to suppress micro-hand tremor on mobile sensors.
 */
export function applyDeadzone(delta: number, deadzoneDeg: number): number {
  if (Math.abs(delta) <= deadzoneDeg) return 0;
  return delta > 0 ? delta - deadzoneDeg : delta + deadzoneDeg;
}

/**
 * Maps a raw DeviceOrientationEvent sample relative to a calibrated neutral pose
 * into clamped, smooth physical 3D card target state.
 */
export function mapOrientationToCard3D(
  sample: OrientationSample,
  neutral: OrientationSample,
  limits: Card3DLimits = DEFAULT_CARD_3D_LIMITS
): Card3DState {
  const rawDeltaBeta = shortestAngleDelta(sample.beta, neutral.beta);
  const rawDeltaGamma = shortestAngleDelta(sample.gamma, neutral.gamma);

  const deltaBeta = applyDeadzone(rawDeltaBeta, limits.deadzoneDeg);
  const deltaGamma = applyDeadzone(rawDeltaGamma, limits.deadzoneDeg);

  const normY = clamp(deltaBeta / limits.sensorRangeDeg, -1, 1);
  const normX = clamp(deltaGamma / limits.sensorRangeDeg, -1, 1);

  return {
    rx: clamp(-normY * limits.maxRotateX, -limits.maxRotateX, limits.maxRotateX),
    ry: clamp(normX * limits.maxRotateY, -limits.maxRotateY, limits.maxRotateY),
    cx: clamp(50 + normX * 36, 12, 88),
    cy: clamp(42 + normY * 32, 12, 88),
    px: normX,
    py: normY,
    glare: clamp(0.38 + (Math.abs(normX) + Math.abs(normY)) * 0.28, 0.35, 0.88),
  };
}

/**
 * Exponential smoothing step (frame-rate independent when scaled by dtFactor).
 */
export function lerpCard3DState(
  current: Card3DState,
  target: Card3DState,
  alpha: number
): Card3DState {
  const t = clamp(alpha, 0.01, 1);
  return {
    rx: current.rx + (target.rx - current.rx) * t,
    ry: current.ry + (target.ry - current.ry) * t,
    cx: current.cx + (target.cx - current.cx) * t,
    cy: current.cy + (target.cy - current.cy) * t,
    px: current.px + (target.px - current.px) * t,
    py: current.py + (target.py - current.py) * t,
    glare: current.glare + (target.glare - current.glare) * t,
  };
}

/**
 * Checks whether current state has settled closely enough to target so the rAF loop can sleep.
 */
export function isCard3DSettled(
  current: Card3DState,
  target: Card3DState,
  epsilon = 0.02
): boolean {
  return (
    Math.abs(current.rx - target.rx) < epsilon &&
    Math.abs(current.ry - target.ry) < epsilon &&
    Math.abs(current.cx - target.cx) < epsilon * 8 &&
    Math.abs(current.cy - target.cy) < epsilon * 8 &&
    Math.abs(current.glare - target.glare) < epsilon
  );
}

/**
 * Lightweight heuristic detecting low-capability or data-saver devices so 3D
 * shaders/masks automatically step down for smooth performance.
 */
export function detectLowCapabilityDevice(nav?: {
  hardwareConcurrency?: number;
  deviceMemory?: number;
  connection?: { saveData?: boolean };
}): boolean {
  const target =
    nav ??
    (typeof navigator !== "undefined"
      ? (navigator as unknown as {
          hardwareConcurrency?: number;
          deviceMemory?: number;
          connection?: { saveData?: boolean };
        })
      : undefined);

  if (!target) return false;
  if (target.connection?.saveData === true) return true;
  if (
    typeof target.hardwareConcurrency === "number" &&
    target.hardwareConcurrency > 0 &&
    target.hardwareConcurrency <= 2
  ) {
    return true;
  }
  if (
    typeof target.deviceMemory === "number" &&
    target.deviceMemory > 0 &&
    target.deviceMemory <= 2
  ) {
    return true;
  }
  return false;
}
