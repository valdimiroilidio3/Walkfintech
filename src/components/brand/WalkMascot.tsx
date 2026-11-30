import { cn } from "@/lib/utils";

/**
 * Official 3-color palette for the WALK Mascot (strictly <= 3 colors, zero gradients):
 * 1. Forest (#003328) — primary form & linework
 * 2. Emerald (#008542) — focal accent / visor / stride mark
 * 3. Mineral Mist (#E9EFEA) — negative space & light highlight
 */
export const WALK_MASCOT_PALETTE = [
  "#003328",
  "#008542",
  "#E9EFEA",
] as const;

interface WalkMascotProps {
  className?: string;
  size?: "sm" | "md" | "lg";
  label?: string;
}

const SIZE_CLASSES = {
  sm: "h-12 w-12",
  md: "h-24 w-24",
  lg: "h-36 w-36",
};

/**
 * Minimal geometric WALK mascot — a poised, forward-stepping pocket-wallet
 * companion rendered with strictly 3 flat colors and zero gradients or glow.
 */
export function WalkMascot({
  className,
  size = "md",
  label = "Mascote WALK",
}: WalkMascotProps) {
  return (
    <svg
      viewBox="0 0 120 120"
      role="img"
      aria-label={label}
      className={cn(SIZE_CLASSES[size], "select-none", className)}
      fill="none"
    >
      {/* Mineral base shadow disc */}
      <ellipse cx="60" cy="108" rx="34" ry="6" fill="#E9EFEA" />

      {/* Striding legs */}
      <path
        d="M48 86L40 103"
        stroke="#003328"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <path
        d="M70 86L80 101"
        stroke="#003328"
        strokeWidth="7"
        strokeLinecap="round"
      />

      {/* Rounded architectural body */}
      <rect x="24" y="22" width="72" height="68" rx="22" fill="#003328" />

      {/* Upper pocket fold (accent emerald — 2nd color) */}
      <path
        d="M24 42C24 30.954 32.954 22 44 22H76C87.046 22 96 30.954 96 42V45H24V42Z"
        fill="#008542"
      />

      {/* Crisp visor band (3rd color — mineral mist) */}
      <rect x="34" y="50" width="52" height="24" rx="12" fill="#E9EFEA" />

      {/* Friendly calm eyes */}
      <circle cx="50" cy="62" r="4.5" fill="#003328" />
      <circle cx="70" cy="62" r="4.5" fill="#003328" />

      {/* Subtle confident smile */}
      <path
        d="M55 68.5C57.5 70.5 62.5 70.5 65 68.5"
        stroke="#008542"
        strokeWidth="2.8"
        strokeLinecap="round"
      />

      {/* Diagonal notch echoing WALK K geometry */}
      <path d="M84 29L90 35L84 41H78L84 35L78 29H84Z" fill="#E9EFEA" />
    </svg>
  );
}

/**
 * Full top-half editorial illustration for the single-screen Login view.
 * Built strictly with the same 3-color flat palette (#003328, #008542, #E9EFEA)
 * over the neutral canvas — no gradients, no sparkles, no blur halos.
 */
export function WalkLoginArtwork({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 360 230"
      role="img"
      aria-label="Ilustração editorial WALK"
      className={cn("w-full max-w-[340px] h-auto select-none", className)}
      fill="none"
    >
      {/* Calm architectural backdrop shapes (strictly Mineral Mist #E9EFEA) */}
      <rect x="26" y="22" width="308" height="176" rx="28" fill="#E9EFEA" />
      <rect x="44" y="42" width="112" height="68" rx="14" fill="#003328" />

      {/* Minimal card geometry lines inside top-left card */}
      <rect x="56" y="56" width="20" height="14" rx="3" fill="#008542" />
      <rect x="56" y="88" width="46" height="6" rx="3" fill="#E9EFEA" />
      <rect x="110" y="88" width="28" height="6" rx="3" fill="#008542" />

      {/* Clean horizon path line */}
      <path
        d="M44 176H316"
        stroke="#003328"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* Currency / coin step discs (strictly 3 colors) */}
      <circle cx="282" cy="74" r="24" fill="#008542" />
      <circle cx="282" cy="74" r="14" fill="#E9EFEA" />
      <circle cx="282" cy="74" r="5" fill="#003328" />

      <circle cx="242" cy="112" r="13" fill="#003328" />
      <circle cx="242" cy="112" r="5" fill="#E9EFEA" />

      {/* Center WALK Mascot standing cleanly on the horizon line */}
      <g transform="translate(120, 62)">
        <path
          d="M48 92L40 112"
          stroke="#003328"
          strokeWidth="7"
          strokeLinecap="round"
        />
        <path
          d="M70 92L80 110"
          stroke="#003328"
          strokeWidth="7"
          strokeLinecap="round"
        />
        <rect x="24" y="26" width="72" height="70" rx="22" fill="#003328" />
        <path
          d="M24 46C24 34.954 32.954 26 44 26H76C87.046 26 96 34.954 96 46V49H24V46Z"
          fill="#008542"
        />
        <rect x="34" y="54" width="52" height="24" rx="12" fill="#E9EFEA" />
        <circle cx="50" cy="66" r="4.5" fill="#003328" />
        <circle cx="70" cy="66" r="4.5" fill="#003328" />
        <path
          d="M55 72.5C57.5 74.5 62.5 74.5 65 72.5"
          stroke="#008542"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <path d="M84 33L90 39L84 45H78L84 39L78 33H84Z" fill="#E9EFEA" />
      </g>
    </svg>
  );
}
