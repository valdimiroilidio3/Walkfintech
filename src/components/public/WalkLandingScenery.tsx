"use client";

/**
 * Full-page ambient emerald scenery for sections below the cinematic hero.
 * Uses pure static GPU-friendly SVG gradients and subtle hairline curves
 * (zero heavy CSS blur filters, zero continuous animation loops).
 */
export function WalkLandingScenery() {
  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 1440 2200"
        fill="none"
        preserveAspectRatio="xMidYMin slice"
        className="absolute inset-0 h-full w-full"
      >
        <defs>
          <radialGradient id="walk-ambient-mid-left" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#00C978" stopOpacity="0.14" />
            <stop offset="55%" stopColor="#06130F" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#020806" stopOpacity="0" />
          </radialGradient>

          <radialGradient id="walk-ambient-cards-right" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#00F58A" stopOpacity="0.16" />
            <stop offset="50%" stopColor="#00C978" stopOpacity="0.07" />
            <stop offset="100%" stopColor="#020806" stopOpacity="0" />
          </radialGradient>

          <linearGradient id="walk-curve-flow" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#00F58A" stopOpacity="0.22" />
            <stop offset="50%" stopColor="#00C978" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#020806" stopOpacity="0" />
          </linearGradient>
        </defs>

        <circle cx="190" cy="860" r="460" fill="url(#walk-ambient-mid-left)" />
        <circle cx="1140" cy="1560" r="540" fill="url(#walk-ambient-cards-right)" />

        <path
          d="M 1180 180 C 980 420, 620 510, 320 690 C 60 845, -40 1050, 210 1245 C 460 1440, 920 1485, 1180 1765 C 1320 1915, 1340 2070, 1210 2200"
          stroke="url(#walk-curve-flow)"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
