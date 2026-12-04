import { useId } from "react";
import { WALK_BRAND_EMBLEM_PATH } from "@/components/brand/WalkBrandMark";
import type { WalkChipFinish } from "@/lib/design-tokens";
import { cn } from "@/lib/utils";

interface WalkCardChipProps {
  finish?: WalkChipFinish;
  compact?: boolean;
  /** Grows the plate on large cards without changing its geometry. */
  showcase?: boolean;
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
    stop1: "#E9D9AC",
    stop2: "#B9A268",
    stop3: "#7C6838",
    stroke: "rgba(255, 245, 214, 0.55)",
    line: "rgba(56, 44, 18, 0.45)",
    mark: "rgba(42, 33, 14, 0.52)",
  },
  "brushed-silver": {
    stop1: "#E9F1EC",
    stop2: "#C4D4CB",
    stop3: "#8CA398",
    stroke: "rgba(255, 255, 255, 0.62)",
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
 * Sculpted metallic EMV contact chip.
 *
 * Reads as a milled metal insert rather than a flat sticker: a recessed pocket
 * in the card, a darker side-wall that gives the plate real thickness, a
 * chamfered bevel (lit top-left, shadowed bottom-right), a pointer-driven
 * satin glint, and ISO 7816 contact channels cut as engraved grooves — each
 * channel gets a light lip underneath the dark cut. All geometry stays inside
 * the original footpring, so the card layout never shifts.
 */
export function WalkCardChip({
  finish = "satin-gold",
  compact = false,
  showcase = false,
  specularX = 50,
  className,
}: WalkCardChipProps) {
  const uid = useId().replace(/:/g, "");
  const p = CHIP_PALETTES[finish];
  const glintPos = Math.min(88, Math.max(12, Math.round(specularX)));

  return (
    <svg
      viewBox="0 0 46 35"
      fill="none"
      aria-hidden="true"
      className={cn(
        "shrink-0 drop-shadow-[0_2px_4px_rgba(0,0,0,0.42)]",
        compact ? "h-[29px] w-[38px]" : "h-[36px] w-[48px]",
        showcase && "sm:h-[51px] sm:w-[67px]",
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

        {/* Chamfered bevel: light catches the top-left face, shadow falls on
            the bottom-right, which is what makes the plate read as sculpted. */}
        <linearGradient
          id={`chip-bevel-${uid}`}
          x1="6%"
          y1="0%"
          x2="94%"
          y2="100%"
        >
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.42" />
          <stop offset="34%" stopColor="#FFFFFF" stopOpacity="0.08" />
          <stop offset="58%" stopColor="#000000" stopOpacity="0.04" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.30" />
        </linearGradient>

        {/* Pointer-driven satin glint, kept diagonal so it reads as brushed metal */}
        <linearGradient
          id={`chip-sheen-${uid}`}
          x1="0%"
          y1="0%"
          x2="100%"
          y2="30%"
        >
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.10" />
          <stop
            offset={`${Math.max(0, glintPos - 20)}%`}
            stopColor="#FFFFFF"
            stopOpacity="0.03"
          />
          <stop offset={`${glintPos}%`} stopColor="#FFFFFF" stopOpacity="0.46" />
          <stop
            offset={`${Math.min(100, glintPos + 20)}%`}
            stopColor="#FFFFFF"
            stopOpacity="0.04"
          />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.14" />
        </linearGradient>

        <clipPath id={`chip-clip-${uid}`}>
          <rect x="1" y="1" width="44" height="32.6" rx="6.2" />
        </clipPath>
      </defs>

      {/* Milled pocket recessed into the card surface */}
      <rect
        x="0"
        y="0.55"
        width="46"
        height="34.45"
        rx="7"
        fill="rgba(0,0,0,0.36)"
      />
      {/* Dark rim: guarantees the insert separates from a card of the same
          metal (gold on gold, silver on platinum) instead of melting into it. */}
      <rect
        x="0.45"
        y="0.45"
        width="45.1"
        height="34.1"
        rx="6.85"
        fill="none"
        stroke="rgba(0,0,0,0.38)"
        strokeWidth="1"
      />
      <rect
        x="0.35"
        y="0.35"
        width="45.3"
        height="34.3"
        rx="6.9"
        fill="none"
        stroke="rgba(255,255,255,0.10)"
        strokeWidth="0.7"
      />

      {/* Side wall (thickness) then top face of the plate */}
      <rect x="1" y="1.35" width="44" height="32.6" rx="6.2" fill={p.stop3} />
      <rect
        x="1"
        y="1"
        width="44"
        height="32.6"
        rx="6.2"
        fill={`url(#chip-base-${uid})`}
      />
      <rect
        x="1"
        y="1"
        width="44"
        height="32.6"
        rx="6.2"
        fill={`url(#chip-bevel-${uid})`}
      />
      <rect
        x="1"
        y="1"
        width="44"
        height="32.6"
        rx="6.2"
        fill={`url(#chip-sheen-${uid})`}
      />

      {/* Machined outer rim + inner shoulder */}
      <rect
        x="1.35"
        y="1.35"
        width="43.3"
        height="31.9"
        rx="5.9"
        fill="none"
        stroke={p.stroke}
        strokeWidth="0.7"
      />
      <rect
        x="2.15"
        y="2.15"
        width="41.7"
        height="30.3"
        rx="5.1"
        fill="none"
        stroke="rgba(0,0,0,0.20)"
        strokeWidth="0.6"
      />

      {/* ISO 7816 contact channels, cut as engraved grooves (light lip below,
          dark cut above) instead of flat printed lines. */}
      <g clipPath={`url(#chip-clip-${uid})`}>
        {/* Continuous verticals leave the centre column as one unbroken pad;
            the side columns are split in two. That is the iconic 6+1 contact
            layout — a boxed centre would read as a window grille instead. */}
        <g
          fill="none"
          stroke="rgba(255,255,255,0.22)"
          strokeWidth="0.6"
          transform="translate(0 0.5)"
        >
          <path d="M15.4 1.6V33.4M30.6 1.6V33.4" />
          <path d="M1.6 11.6H15.4M30.6 11.6H44.4M1.6 23.4H15.4M30.6 23.4H44.4" />
        </g>
        <g fill="none" stroke={p.line} strokeWidth="0.8">
          <path d="M15.4 1.6V33.4M30.6 1.6V33.4" />
          <path d="M1.6 11.6H15.4M30.6 11.6H44.4M1.6 23.4H15.4M30.6 23.4H44.4" />
        </g>
      </g>

      {/* Specular top hairline and shadowed bottom lip of the plate */}
      <path
        d="M3.6 1.75H42.4"
        stroke="rgba(255,255,255,0.55)"
        strokeWidth="0.65"
        strokeLinecap="round"
      />
      <path
        d="M3.6 33.3H42.4"
        stroke="rgba(0,0,0,0.38)"
        strokeWidth="0.7"
        strokeLinecap="round"
      />

      {/* Micro-etched official WALK emblem inside the central contact plate */}
      <g transform="translate(18.85 12.7) scale(0.032)">
        <path
          d={WALK_BRAND_EMBLEM_PATH}
          fill="rgba(0,0,0,0.30)"
          fillRule="evenodd"
          clipRule="evenodd"
          transform="translate(0, 26)"
        />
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
