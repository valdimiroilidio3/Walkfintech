/**
 * Pure GPU-friendly physics engine for WALK's desktop Liquid Cursor Reveal effect.
 *
 * Drives 4 coupled metaball nodes (lead droplet, core liquid pool, mid wake, tail satellite)
 * with velocity-aligned elliptical stretching, organic breathing micro-oscillation,
 * and smooth aperture blooming/contraction so `requestAnimationFrame` sleeps completely
 * when settled.
 */

export interface LiquidNode {
  /** Horizontal coordinate in SVG viewBox units (0..viewWidth) */
  x: number;
  /** Vertical coordinate in SVG viewBox units (0..viewHeight) */
  y: number;
  /** Horizontal ellipse radius */
  rx: number;
  /** Vertical ellipse radius */
  ry: number;
  /** Velocity-aligned rotation in degrees */
  angle: number;
}

export interface LiquidCursorState {
  /** Target cursor position in SVG units */
  targetX: number;
  targetY: number;
  /** Whether the desktop pointer is currently hovering the card */
  active: boolean;
  /** Smooth aperture multiplier [0..1] controlling bloom/contract */
  reveal: number;
  /** Smoothed cursor speed in SVG units/frame for organic elongation */
  speed: number;
  /** 4 coupled metaball nodes: [lead, core, wake, tail] */
  nodes: [LiquidNode, LiquidNode, LiquidNode, LiquidNode];
}

export interface LiquidPhysicsConfig {
  viewWidth: number;
  viewHeight: number;
  /** Intensity profile: "strong" for flagship desktop card reveals */
  intensity: "strong" | "medium";
}

export const CARD_LIQUID_VIEWBOX = {
  width: 380,
  height: 240,
} as const;

export const DEFAULT_LIQUID_CONFIG: LiquidPhysicsConfig = {
  viewWidth: CARD_LIQUID_VIEWBOX.width,
  viewHeight: CARD_LIQUID_VIEWBOX.height,
  intensity: "strong",
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function lerp(from: number, to: number, alpha: number): number {
  return from + (to - from) * alpha;
}

export function createInitialLiquidState(
  config: LiquidPhysicsConfig = DEFAULT_LIQUID_CONFIG
): LiquidCursorState {
  const cx = config.viewWidth * 0.5;
  const cy = config.viewHeight * 0.5;
  const baseNode = (): LiquidNode => ({ x: cx, y: cy, rx: 0, ry: 0, angle: 0 });
  return {
    targetX: cx,
    targetY: cy,
    active: false,
    reveal: 0,
    speed: 0,
    nodes: [baseNode(), baseNode(), baseNode(), baseNode()],
  };
}

/**
 * Returns true only for desktop precision pointers (mouse / stylus),
 * ensuring touch devices never trigger cursor-reveal overhead.
 */
export function isDesktopLiquidPointer(pointerType?: string): boolean {
  if (pointerType === "touch") return false;
  if (pointerType === "mouse" || pointerType === "pen") return true;
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
}

/**
 * Maps normalized pointer coordinates [0..1] into the card's SVG liquid coordinate space.
 */
export function mapNormalizedToLiquidCoords(
  u: number,
  v: number,
  config: LiquidPhysicsConfig = DEFAULT_LIQUID_CONFIG
): { x: number; y: number } {
  return {
    x: clamp(u, 0, 1) * config.viewWidth,
    y: clamp(v, 0, 1) * config.viewHeight,
  };
}

/**
 * Advances the 4-node coupled liquid metaball simulation by one frame (~16.6ms).
 * Produces strong organic liquid stretch on fast sweeps and cohesive mercury-like
 * breathing while hovering.
 */
export function stepLiquidCursorState(
  prev: LiquidCursorState,
  elapsedSec: number,
  config: LiquidPhysicsConfig = DEFAULT_LIQUID_CONFIG
): LiquidCursorState {
  const targetReveal = prev.active ? 1 : 0;
  const revealAlpha = prev.active ? 0.16 : 0.11;
  const nextReveal = lerp(prev.reveal, targetReveal, revealAlpha);

  const scale = config.intensity === "strong" ? 1 : 0.78;
  // Base radii tuned for dramatic, unmistakable liquid coverage on desktop (~32-44% span with lobes)
  const rLeadBase = 48 * scale;
  const rCoreBase = 78 * scale;
  const rWakeBase = 58 * scale;
  const rTailBase = 38 * scale;

  // Smoothly update coupled node chain
  const [n0, n1, n2, n3] = prev.nodes;

  const leadX = lerp(n0.x, prev.targetX, 0.28);
  const leadY = lerp(n0.y, prev.targetY, 0.28);
  const vx = prev.targetX - n0.x;
  const vy = prev.targetY - n0.y;
  const instSpeed = Math.hypot(vx, vy);
  const nextSpeed = lerp(prev.speed, clamp(instSpeed, 0, 75), 0.22);

  // Subtle organic liquid wobble while hovering so the pool feels alive
  const wobbleX = Math.cos(elapsedSec * 2.3) * 5.5 * nextReveal;
  const wobbleY = Math.sin(elapsedSec * 1.9) * 4.5 * nextReveal;
  const wakeWobbleX = Math.sin(elapsedSec * 1.7 + 1.2) * 7.5 * nextReveal;
  const wakeWobbleY = Math.cos(elapsedSec * 2.1 + 0.6) * 6.0 * nextReveal;

  const coreX = lerp(n1.x, leadX + wobbleX, 0.155);
  const coreY = lerp(n1.y, leadY + wobbleY, 0.155);

  const wakeX = lerp(n2.x, coreX + wakeWobbleX, 0.105);
  const wakeY = lerp(n2.y, coreY + wakeWobbleY, 0.105);

  const tailX = lerp(n3.x, wakeX - wobbleX * 0.85, 0.072);
  const tailY = lerp(n3.y, wakeY - wobbleY * 0.85, 0.072);

  // Velocity-driven elliptical stretch & orientation
  const stretchFactor = clamp(nextSpeed / 42, 0, 0.55);
  const angleRad =
    instSpeed > 0.6
      ? Math.atan2(vy, vx)
      : Math.atan2(leadY - wakeY, leadX - wakeX);
  const angleDeg = (angleRad * 180) / Math.PI;

  const breathe0 = 1 + Math.sin(elapsedSec * 2.7) * 0.055;
  const breathe1 = 1 + Math.cos(elapsedSec * 2.1 + 0.9) * 0.065;
  const breathe2 = 1 + Math.sin(elapsedSec * 1.8 + 2.1) * 0.08;
  const breathe3 = 1 + Math.cos(elapsedSec * 2.4 + 3.2) * 0.095;

  // Smooth ease-out aperture curve for snappy bloom & crisp vanish
  const aperture = nextReveal < 0.004 ? 0 : Math.pow(nextReveal, 0.78);

  const nextNodes: [LiquidNode, LiquidNode, LiquidNode, LiquidNode] = [
    {
      x: leadX,
      y: leadY,
      rx: rLeadBase * aperture * breathe0 * (1 + stretchFactor * 0.62),
      ry: rLeadBase * aperture * breathe0 * (1 - stretchFactor * 0.24),
      angle: angleDeg,
    },
    {
      x: coreX,
      y: coreY,
      rx: rCoreBase * aperture * breathe1 * (1 + stretchFactor * 0.34),
      ry: rCoreBase * aperture * breathe1 * (1 - stretchFactor * 0.14),
      angle: angleDeg * 0.85,
    },
    {
      x: wakeX,
      y: wakeY,
      rx: rWakeBase * aperture * breathe2 * (1 + stretchFactor * 0.44),
      ry: rWakeBase * aperture * breathe2 * (1 - stretchFactor * 0.2),
      angle: angleDeg,
    },
    {
      x: tailX,
      y: tailY,
      rx: rTailBase * aperture * breathe3 * (1 + stretchFactor * 0.5),
      ry: rTailBase * aperture * breathe3 * (1 - stretchFactor * 0.22),
      angle: angleDeg,
    },
  ];

  return {
    targetX: prev.targetX,
    targetY: prev.targetY,
    active: prev.active,
    reveal: nextReveal < 0.003 && !prev.active ? 0 : nextReveal,
    speed: nextSpeed < 0.05 && !prev.active ? 0 : nextSpeed,
    nodes: nextNodes,
  };
}

/**
 * Returns true when the liquid effect has fully contracted after pointer exit
 * so the rAF loop can stop completely until the next desktop hover.
 */
export function isLiquidCursorIdle(state: LiquidCursorState): boolean {
  return !state.active && state.reveal <= 0.004;
}
