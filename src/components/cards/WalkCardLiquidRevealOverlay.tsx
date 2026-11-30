"use client";

import { useEffect, useId, useImperativeHandle, useRef, forwardRef } from "react";
import { WALK_BRAND_EMBLEM_PATH } from "@/components/brand/WalkBrandMark";
import {
  CARD_LIQUID_VIEWBOX,
  DEFAULT_LIQUID_CONFIG,
  createInitialLiquidState,
  isLiquidCursorIdle,
  mapNormalizedToLiquidCoords,
  stepLiquidCursorState,
  type LiquidCursorState,
} from "@/lib/liquid-cursor-physics";
import { cn } from "@/lib/utils";

export interface WalkCardLiquidRevealHandle {
  /** Move desktop cursor inside the card (normalized u, v in [0..1]) */
  setPointer: (u: number, v: number) => void;
  /** Smoothly contract the liquid pool when the desktop pointer leaves */
  clearPointer: () => void;
}

export interface WalkCardLiquidRevealOverlayProps {
  /** Visual reveal mode matched to the card surface */
  variant: "hero-lime" | "app-dark" | "app-light";
  /** Disable entirely when reduced motion, touch-only, flipped, or studio editing */
  disabled?: boolean;
  /** Optional className for z-index placement */
  className?: string;
}

/**
 * High-impact Desktop Liquid Cursor Reveal Portal.
 *
 * Uses a 4-node coupled SVG gooey metaball mask + synced liquid meniscus rim
 * driven by a zero-rerender requestAnimationFrame physics loop.
 * - Strictly desktop fine-pointer only (`[@media(hover:hover)_and_(pointer:fine)]`)
 * - Sleeps completely when pointer leaves (0% idle CPU)
 * - Respects `disabled` (reduced motion, flipped back face, Card Studio editing)
 */
export const WalkCardLiquidRevealOverlay = forwardRef<
  WalkCardLiquidRevealHandle,
  WalkCardLiquidRevealOverlayProps
>(function WalkCardLiquidRevealOverlay(
  { variant, disabled = false, className },
  ref
) {
  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, "");
  const gooFilterId = `walk-liquid-goo-${safeId}`;
  const fillMaskId = `walk-liquid-mask-${safeId}`;
  const rimMaskId = `walk-liquid-rim-mask-${safeId}`;
  const surfaceGradId = `walk-liquid-surface-${safeId}`;
  const sheenGradId = `walk-liquid-sheen-${safeId}`;
  const rimGradId = `walk-liquid-rim-grad-${safeId}`;
  const auraGradId = `walk-liquid-aura-${safeId}`;

  const stateRef = useRef<LiquidCursorState>(createInitialLiquidState());
  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);

  // Direct DOM refs for 60-120fps mutation without React re-renders
  const svgRef = useRef<SVGSVGElement | null>(null);
  const innerBlobRefs = useRef<Array<SVGEllipseElement | null>>([]);
  const rimOuterRefs = useRef<Array<SVGEllipseElement | null>>([]);
  const rimCutoutRefs = useRef<Array<SVGEllipseElement | null>>([]);
  const specularSpotRef = useRef<SVGCircleElement | null>(null);

  const applyFrameToSvg = (state: LiquidCursorState) => {
    const svg = svgRef.current;
    if (!svg) return;

    const visibleOpacity = Math.min(1, state.reveal * 1.12);
    if (visibleOpacity <= 0.002) {
      svg.style.visibility = "hidden";
      svg.style.removeProperty("opacity");
    } else {
      svg.style.visibility = "visible";
      svg.style.opacity = visibleOpacity.toFixed(3);
    }

    for (let i = 0; i < 4; i++) {
      const node = state.nodes[i];
      const rx = Math.max(0, node.rx);
      const ry = Math.max(0, node.ry);
      const cx = node.x.toFixed(2);
      const cy = node.y.toFixed(2);
      const rot = `rotate(${node.angle.toFixed(1)} ${cx} ${cy})`;

      const innerEl = innerBlobRefs.current[i];
      if (innerEl) {
        innerEl.setAttribute("cx", cx);
        innerEl.setAttribute("cy", cy);
        innerEl.setAttribute("rx", rx.toFixed(2));
        innerEl.setAttribute("ry", ry.toFixed(2));
        innerEl.setAttribute("transform", rot);
      }

      const outerRimEl = rimOuterRefs.current[i];
      if (outerRimEl) {
        const rimPad = rx > 2 ? 3.8 : 0;
        outerRimEl.setAttribute("cx", cx);
        outerRimEl.setAttribute("cy", cy);
        outerRimEl.setAttribute("rx", (rx + rimPad).toFixed(2));
        outerRimEl.setAttribute("ry", (ry + rimPad).toFixed(2));
        outerRimEl.setAttribute("transform", rot);
      }

      const cutoutRimEl = rimCutoutRefs.current[i];
      if (cutoutRimEl) {
        const innerRx = Math.max(0, rx - 0.6);
        const innerRy = Math.max(0, ry - 0.6);
        cutoutRimEl.setAttribute("cx", cx);
        cutoutRimEl.setAttribute("cy", cy);
        cutoutRimEl.setAttribute("rx", innerRx.toFixed(2));
        cutoutRimEl.setAttribute("ry", innerRy.toFixed(2));
        cutoutRimEl.setAttribute("transform", rot);
      }
    }

    const spot = specularSpotRef.current;
    if (spot) {
      spot.setAttribute("cx", state.nodes[0].x.toFixed(2));
      spot.setAttribute("cy", state.nodes[0].y.toFixed(2));
      spot.setAttribute("r", Math.max(0, state.nodes[1].rx * 1.45).toFixed(2));
    }
  };

  const ensureLoop = () => {
    if (disabled || typeof window === "undefined") return;
    if (rafRef.current !== null) return;
    if (startTimeRef.current === 0) {
      startTimeRef.current = performance.now();
    }

    const tick = (now: number) => {
      if (typeof document !== "undefined" && document.hidden) {
        rafRef.current = null;
        return;
      }

      const elapsedSec = (now - startTimeRef.current) / 1000;
      const next = stepLiquidCursorState(
        stateRef.current,
        elapsedSec,
        DEFAULT_LIQUID_CONFIG
      );
      stateRef.current = next;
      applyFrameToSvg(next);

      if (isLiquidCursorIdle(next)) {
        rafRef.current = null;
        return;
      }

      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
  };

  useImperativeHandle(
    ref,
    () => ({
      setPointer(u: number, v: number) {
        if (disabled) return;
        const { x, y } = mapNormalizedToLiquidCoords(u, v, DEFAULT_LIQUID_CONFIG);
        const cur = stateRef.current;
        // On fresh entry from idle, snap nodes near cursor so the liquid blooms right under the pointer
        if (!cur.active && cur.reveal <= 0.02) {
          cur.nodes = [
            { x, y, rx: 0, ry: 0, angle: 0 },
            { x, y, rx: 0, ry: 0, angle: 0 },
            { x, y, rx: 0, ry: 0, angle: 0 },
            { x, y, rx: 0, ry: 0, angle: 0 },
          ];
        }
        cur.targetX = x;
        cur.targetY = y;
        cur.active = true;
        ensureLoop();
      },
      clearPointer() {
        stateRef.current.active = false;
        if (!isLiquidCursorIdle(stateRef.current)) {
          ensureLoop();
        }
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [disabled]
  );

  useEffect(() => {
    if (disabled) {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      stateRef.current = createInitialLiquidState();
    }
    applyFrameToSvg(stateRef.current);
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [disabled]);

  if (disabled) {
    return null;
  }

  const W = CARD_LIQUID_VIEWBOX.width;
  const H = CARD_LIQUID_VIEWBOX.height;
  const isHeroLime = variant === "hero-lime";
  const isAppLight = variant === "app-light";

  return (
    <svg
      ref={svgRef}
      aria-hidden="true"
      data-testid="walk-card-liquid-reveal"
      data-liquid-variant={variant}
      data-liquid-desktop-only="true"
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      className={cn(
        "pointer-events-none absolute inset-0 h-full w-full rounded-[inherit] overflow-hidden hidden [@media(hover:hover)_and_(pointer:fine)]:block",
        className
      )}
    >
      <defs>
        {/* High-contrast gooey liquid metaball filter */}
        <filter
          id={gooFilterId}
          x="-25%"
          y="-25%"
          width="150%"
          height="150%"
          colorInterpolationFilters="sRGB"
        >
          <feGaussianBlur in="SourceGraphic" stdDeviation="11.5" result="blur" />
          <feColorMatrix
            in="blur"
            mode="matrix"
            values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 24 -9"
            result="goo"
          />
        </filter>

        {/* Primary organic liquid reveal mask */}
        <mask id={fillMaskId}>
          <rect x="0" y="0" width={W} height={H} fill="#000000" />
          <g filter={`url(#${gooFilterId})`} fill="#FFFFFF">
            {[0, 1, 2, 3].map((i) => (
              <ellipse
                key={`fill-${i}`}
                ref={(el) => {
                  innerBlobRefs.current[i] = el;
                }}
                cx={W / 2}
                cy={H / 2}
                rx="0"
                ry="0"
              />
            ))}
          </g>
        </mask>

        {/* Synced organic liquid meniscus border mask (expanded outer goo minus inner goo) */}
        <mask id={rimMaskId}>
          <rect x="0" y="0" width={W} height={H} fill="#000000" />
          <g filter={`url(#${gooFilterId})`} fill="#FFFFFF">
            {[0, 1, 2, 3].map((i) => (
              <ellipse
                key={`rim-out-${i}`}
                ref={(el) => {
                  rimOuterRefs.current[i] = el;
                }}
                cx={W / 2}
                cy={H / 2}
                rx="0"
                ry="0"
              />
            ))}
          </g>
          <g filter={`url(#${gooFilterId})`} fill="#000000">
            {[0, 1, 2, 3].map((i) => (
              <ellipse
                key={`rim-in-${i}`}
                ref={(el) => {
                  rimCutoutRefs.current[i] = el;
                }}
                cx={W / 2}
                cy={H / 2}
                rx="0"
                ry="0"
              />
            ))}
          </g>
        </mask>

        {/* Revealed surface gradients tailored per card polarity */}
        {isHeroLime ? (
          <>
            <linearGradient id={surfaceGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#070C08" />
              <stop offset="48%" stopColor="#0D1C12" />
              <stop offset="100%" stopColor="#050806" />
            </linearGradient>
            <linearGradient id={sheenGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#B9FF00" stopOpacity="0.34" />
              <stop offset="45%" stopColor="#E9FF9E" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#00E572" stopOpacity="0.28" />
            </linearGradient>
            <linearGradient id={rimGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#F5FFCE" stopOpacity="0.96" />
              <stop offset="50%" stopColor="#B9FF00" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.88" />
            </linearGradient>
            <radialGradient id={auraGradId} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#B9FF00" stopOpacity="0.38" />
              <stop offset="55%" stopColor="#2BFF88" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#050806" stopOpacity="0" />
            </radialGradient>
          </>
        ) : isAppLight ? (
          <>
            <linearGradient id={surfaceGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#CFFBE3" />
              <stop offset="50%" stopColor="#86EDB6" />
              <stop offset="100%" stopColor="#E6FFF1" />
            </linearGradient>
            <linearGradient id={sheenGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#00A854" stopOpacity="0.34" />
              <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.48" />
              <stop offset="100%" stopColor="#006837" stopOpacity="0.24" />
            </linearGradient>
            <linearGradient id={rimGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#008542" stopOpacity="0.85" />
              <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#00A854" stopOpacity="0.82" />
            </linearGradient>
            <radialGradient id={auraGradId} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.65" />
              <stop offset="55%" stopColor="#34D38B" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#008542" stopOpacity="0" />
            </radialGradient>
          </>
        ) : (
          <>
            <linearGradient id={surfaceGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#00D96D" stopOpacity="0.88" />
              <stop offset="46%" stopColor="#008542" stopOpacity="0.82" />
              <stop offset="100%" stopColor="#063B27" stopOpacity="0.92" />
            </linearGradient>
            <linearGradient id={sheenGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#C4FFE0" stopOpacity="0.42" />
              <stop offset="48%" stopColor="#00F58A" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#7CF2B2" stopOpacity="0.35" />
            </linearGradient>
            <linearGradient id={rimGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#E6FFF2" stopOpacity="0.96" />
              <stop offset="50%" stopColor="#65F2A8" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.9" />
            </linearGradient>
            <radialGradient id={auraGradId} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#D6FFE9" stopOpacity="0.52" />
              <stop offset="52%" stopColor="#00F58A" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#003328" stopOpacity="0" />
            </radialGradient>
          </>
        )}
      </defs>

      {/* ==================== REVEALED LIQUID INTERIOR PORTAL ==================== */}
      <g mask={`url(#${fillMaskId})`}>
        {/* Base high-contrast alternate metallic/liquid layer */}
        <rect x="0" y="0" width={W} height={H} fill={`url(#${surfaceGradId})`} />
        <rect x="0" y="0" width={W} height={H} fill={`url(#${sheenGradId})`} />

        {/* Dynamic inner liquid caustic spotlight */}
        <circle
          ref={specularSpotRef}
          cx={W / 2}
          cy={H / 2}
          r="0"
          fill={`url(#${auraGradId})`}
        />

        {/* Precision concentric guilloché security waves */}
        <g
          fill="none"
          stroke={
            isHeroLime
              ? "#B9FF00"
              : isAppLight
                ? "#006837"
                : "#B8FFDA"
          }
          strokeOpacity={isHeroLime ? "0.24" : isAppLight ? "0.22" : "0.25"}
          strokeWidth="0.9"
        >
          <ellipse cx="190" cy="120" rx="68" ry="44" />
          <ellipse cx="190" cy="120" rx="108" ry="70" />
          <ellipse cx="190" cy="120" rx="150" ry="96" />
          <ellipse cx="190" cy="120" rx="194" ry="124" />
          <path d="M-20 42 Q 190 10 400 42" />
          <path d="M-20 198 Q 190 230 400 198" />
        </g>

        {/* Sculpted Illuminated WALK Emblem revealed cleanly inside the liquid portal */}
        <g transform="translate(108, 22) scale(0.41)">
          <path
            d={WALK_BRAND_EMBLEM_PATH}
            fill={
              isHeroLime
                ? "#B9FF00"
                : isAppLight
                  ? "#005A32"
                  : "#E4FFF1"
            }
            fillOpacity={isHeroLime ? "0.34" : isAppLight ? "0.26" : "0.32"}
            fillRule="evenodd"
            clipRule="evenodd"
          />
        </g>

        {/* HERO-LIME EXCLUSIVE: Exact pixel-aligned inverted neon-lime contours for dramatic X-ray duality */}
        {isHeroLime && (
          <g>
            {/* Top-left glowing WALK emblem (aligned to p-7 h-11 w-11) */}
            <g transform="translate(15.5, 15.5) scale(0.11)">
              <path
                d={WALK_BRAND_EMBLEM_PATH}
                fill="#B9FF00"
                fillRule="evenodd"
                clipRule="evenodd"
              />
            </g>

            {/* Top-right glowing contactless NFC waves (aligned to p-7 h-7 w-7) */}
            <g
              transform="translate(338, 21) scale(0.875)"
              fill="none"
              stroke="#B9FF00"
              strokeWidth="2.15"
              strokeLinecap="round"
            >
              <path d="M8.5 16.2a6.2 6.2 0 0 1 0-8.4" />
              <path d="M12.1 18.8a9.8 9.8 0 0 1 0-13.6" />
              <path d="M15.8 21.2a13.2 13.2 0 0 1 0-18.4" />
            </g>

            {/* Left-center glowing circuit chip traces (aligned to centered 50x36 EMV chip) */}
            <g transform="translate(21, 106.5)">
              <rect
                x="0"
                y="0"
                width="37.5"
                height="27"
                rx="6"
                fill="#0A140C"
                stroke="#B9FF00"
                strokeWidth="1.2"
              />
              <path
                d="M0 9H12.5M25 9H37.5M0 18H12.5M25 18H37.5M12.5 0V27M25 0V27"
                stroke="#B9FF00"
                strokeOpacity="0.85"
                strokeWidth="1"
              />
              <rect
                x="12.5"
                y="9"
                width="12.5"
                height="9"
                rx="2"
                fill="none"
                stroke="#EEFFA6"
                strokeWidth="1.05"
              />
            </g>

            {/* Bottom-left luminous micro-label */}
            <text
              x="21"
              y="216"
              fill="#B9FF00"
              fillOpacity="0.94"
              fontSize="8.6"
              fontWeight="700"
              letterSpacing="1.8"
              fontFamily="ui-sans-serif, system-ui, sans-serif"
            >
              VIRTUAL · FÍSICO
            </text>

            {/* Bottom-right glowing WALK geometric wordmark (aligned to p-7 h-6) */}
            <g transform="translate(273.7, 201) scale(0.391)" fill="#B9FF00">
              <path d="M4 5H14.2L22.2 31.2L30.4 5H39.4L47.6 31.2L55.6 5H65.8L53.6 41H43.2L34.9 15.8L26.6 41H16.2L4 5Z" />
              <path d="M84.8 5H96L113.4 41H102.6L99.1 33.4H81.6L78.1 41H67.4L84.8 5ZM95.5 25.4L90.35 14.1L85.2 25.4H95.5Z" />
              <path d="M121 5H131.2V32.4H152.5V41H121V5Z" />
              <path d="M161 5H171.2V41H161V5Z" />
              <path d="M174.4 22.8L194.8 5H208.2L187.4 22.6L210.2 41H196.4L174.4 22.8Z" />
            </g>
          </g>
        )}
      </g>

      {/* ==================== ORGANIC LIQUID MENISCUS SPECULAR RIM ==================== */}
      <g mask={`url(#${rimMaskId})`}>
        <rect x="0" y="0" width={W} height={H} fill={`url(#${rimGradId})`} />
      </g>
    </svg>
  );
});
