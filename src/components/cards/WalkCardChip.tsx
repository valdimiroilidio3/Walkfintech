import { useId } from "react";
import { WALK_BRAND_EMBLEM_PATH } from "@/components/brand/WalkBrandMark";
import type { WalkChipFinish } from "@/lib/design-tokens";
import { cn } from "@/lib/utils";

interface WalkCardChipProps {
  finish?: WalkChipFinish;
  compact?: boolean;
  specularX?: number;
  className?: string;
}

const CHIP_PALETTES: Record<
  WalkChipFinish,
  {
    stop1: string;
    stop2: string;
    stop3: string;
    stroke: string;
    line: string;
    mark: string;
  }
> = {
  "satin-gold": {
    stop1: "#E4D3A5",
    stop2: "#C4AF78",
    stop3: "#8E7A4A",
    stroke: "rgba(255, 245, 214, 0.55)",
    line: "rgba(56, 44, 18, 0.45)",
    mark: "rgba(42, 33, 14, 0.52)",
  },
  "brushed-silver": {
    stop1: "#F1F5F3",
    stop2: "#CFDAD4",
    stop3: "#99ACA2",
    stroke: "rgba(255, 255, 255, 0.72)",
    line: "rgba(24, 42, 34, 0.36)",
    mark: "rgba(0, 51, 40, 0.48)",
  },
  "titanium-dark": {
    stop1: "#6A7470",
    stop2: "#454D4A",
    stop3: "#252B28",
    stroke: "rgba(220, 232, 226, 0.38)",
    line: "rgba(8, 12, 10, 0.62)",
    mark: "rgba(220, 238, 228, 0.42)",
  },
  "dual-pulse": {
    stop1: "#CFDCD4",
    stop2: "#8FA899",
    stop3: "#2B4A3A",
    stroke: "rgba(180, 250, 205, 0.55)",
    line: "rgba(6, 24, 15, 0.52)",
    mark: "rgba(25, 216, 63, 0.72)",
  },
};

/**
 * Sculpted metallic EMV contact chip with ISO 7816 pad geometry,
 * directional brushed sheen, and a micro-etched WALK kinetic mark.
 */
export function WalkCardChip({
  finish = "satin-gold",
  compact = false,
  specularX = 50,
  className,
}: WalkCardChipProps) {
  const uid = useId().replace(/:/g, "");
  const p = CHIP_PALETTES[finish];
  const glintPos = Math.min(88, Math.max(12, Math.round(specularX)));

  return (
    <svg
      width={compact ? 38 : 48}
      height={compact ? 29 : 36}
      viewBox="0 0 46 35"
      fill="none"
      aria-hidden="true"
      className={cn(
        "shrink-0 drop-shadow-[0_2px_4px_rgba(0,0,0,0.42)]",
        className
      )}
    >
      <defs>
        <linearGradient
          id={`chip-base-${uid}`}
          x1="0%"
          y1="0%"
          x2="100%"
          y2="100%"
        >
          <stop offset="0%" stopColor={p.stop1} />
          <stop offset="52%" stopColor={p.stop2} />
          <stop offset="100%" stopColor={p.stop3} />
        </linearGradient>
        <linearGradient
          id={`chip-sheen-${uid}`}
          x1="0%"
          y1="0%"
          x2="100%"
          y2="20%"
        >
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.12" />
          <stop
            offset={`${Math.max(0, glintPos - 18)}%`}
            stopColor="#FFFFFF"
            stopOpacity="0.04"
          />
          <stop
            offset={`${glintPos}%`}
            stopColor="#FFFFFF"
            stopOpacity="0.52"
          />
          <stop
            offset={`${Math.min(100, glintPos + 18)}%`}
            stopColor="#FFFFFF"
            stopOpacity="0.05"
          />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.16" />
        </linearGradient>
      </defs>

      {/* Recessed milled pocket shadow around chip */}
      <rect
        x="0.3"
        y="0.3"
        width="45.4"
        height="34.4"
        rx="6.6"
        fill="rgba(0,0,0,0.28)"
      />

      {/* Outer sculpted body */}
      <rect
        x="0.75"
        y="0.75"
        width="44.5"
        height="33.5"
        rx="6.25"
        fill={`url(#chip-base-${uid})`}
        stroke={p.stroke}
        strokeWidth="1.15"
      />
      <rect
        x="0.75"
        y="0.75"
        width="44.5"
        height="33.5"
        rx="6.25"
        fill={`url(#chip-sheen-${uid})`}
      />

      {/* ISO 7816 symmetrical contact pad channels */}
      <path
        d="M1 12.2H15.5M1 22.8H15.5M30.5 12.2H45M30.5 22.8H45"
        stroke={p.line}
        strokeWidth="1"
      />
      <path
        d="M15.5 1V10.5C15.5 11.4 16.2 12.2 17.2 12.2H28.8C29.8 12.2 30.5 11.4 30.5 10.5V1"
        stroke={p.line}
        strokeWidth="1"
      />
      <path
        d="M15.5 34V24.5C15.5 23.6 16.2 22.8 17.2 22.8H28.8C29.8 22.8 30.5 23.6 30.5 24.5V34"
        stroke={p.line}
        strokeWidth="1"
      />
      <rect
        x="15.5"
        y="12.2"
        width="15"
        height="10.6"
        rx="2.4"
        stroke={p.line}
        strokeWidth="1"
      />

      {/* Micro-etched official WALK emblem inside the central contact plate */}
      <g transform="translate(17.4, 11.9) scale(0.028)">
        <path
          d={WALK_BRAND_EMBLEM_PATH}
          fill={p.mark}
          fillRule="evenodd"
          clipRule="evenodd"
        />
      </g>
    </svg>
  );
}
