import { useId } from "react";
import { WALK_BRAND_EMBLEM_PATH } from "@/components/brand/WalkBrandMark";
import { CARD_ACCENT_HEX } from "@/lib/design-tokens";
import type { CardAccent, CardDesignVariant, CardMaterial } from "@/lib/types";

interface WalkCardArtworkProps {
  variant: CardDesignVariant;
  material: CardMaterial;
  accent: CardAccent;
  parallaxX?: number;
  parallaxY?: number;
}

/**
 * Distinct integrated SVG artwork and tactile material micro-texture for each
 * of the 5 WALK card visual editions. Every edition owns a bespoke geometric
 * composition rather than simple color swapping.
 */
export function WalkCardArtwork({
  variant,
  material,
  accent,
  parallaxX = 0,
  parallaxY = 0,
}: WalkCardArtworkProps) {
  const uid = useId().replace(/:/g, "");
  const accentHex = CARD_ACCENT_HEX[accent];

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
    >
      {/* Material micro-texture overlay (subtle, calibrated roughness without noise) */}
      <svg
        viewBox="0 0 400 252"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full"
      >
        <defs>
          {material === "brushed_metal" && (
            <pattern
              id={`brushed-${uid}`}
              width="40"
              height="4"
              patternUnits="userSpaceOnUse"
            >
              <line
                x1="0"
                y1="1"
                x2="40"
                y2="1"
                stroke="#FFFFFF"
                strokeOpacity="0.045"
                strokeWidth="0.6"
              />
              <line
                x1="0"
                y1="3"
                x2="40"
                y2="3"
                stroke="#000000"
                strokeOpacity="0.06"
                strokeWidth="0.5"
              />
            </pattern>
          )}
          {material === "carbon" && (
            <pattern
              id={`carbon-${uid}`}
              width="12"
              height="12"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <rect width="6" height="6" fill="#FFFFFF" fillOpacity="0.032" />
              <rect
                x="6"
                y="6"
                width="6"
                height="6"
                fill="#FFFFFF"
                fillOpacity="0.02"
              />
            </pattern>
          )}
          {material === "matte_titanium" && (
            <pattern
              id={`matte-${uid}`}
              width="18"
              height="18"
              patternUnits="userSpaceOnUse"
            >
              <circle cx="3" cy="4" r="0.6" fill="#FFFFFF" fillOpacity="0.04" />
              <circle cx="12" cy="13" r="0.5" fill="#FFFFFF" fillOpacity="0.035" />
            </pattern>
          )}
          {material === "platinum_plated" && (
            <linearGradient
              id={`platinum-${uid}`}
              x1="0%"
              y1="0%"
              x2="100%"
              y2="100%"
            >
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.22" />
              <stop offset="32%" stopColor="#E2E8F0" stopOpacity="0.04" />
              <stop offset="56%" stopColor="#FFFFFF" stopOpacity="0.28" />
              <stop offset="82%" stopColor="#94A3B8" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.18" />
            </linearGradient>
          )}
        </defs>

        {material === "brushed_metal" && (
          <rect width="400" height="252" fill={`url(#brushed-${uid})`} />
        )}
        {material === "carbon" && (
          <rect width="400" height="252" fill={`url(#carbon-${uid})`} />
        )}
        {material === "matte_titanium" && (
          <rect width="400" height="252" fill={`url(#matte-${uid})`} />
        )}
        {material === "platinum_plated" && (
          <rect width="400" height="252" fill={`url(#platinum-${uid})`} />
        )}
      </svg>

      {/* Parallax-shifted bespoke edition artwork */}
      <div
        className="absolute -inset-3 transition-transform duration-200 ease-out will-change-transform"
        style={{
          transform: `translate3d(${parallaxX}px, ${parallaxY}px, 0)`,
        }}
      >
        {/* 1. WALK FOREST — Signature: deep satin forest, embossed WALK stride & circulation flows */}
        {variant === "walk_forest" && (
          <svg
            viewBox="0 0 420 268"
            fill="none"
            preserveAspectRatio="xMidYMid slice"
            className="h-full w-full"
          >
            <defs>
              <radialGradient id={`forest-glow-${uid}`} cx="78%" cy="22%" r="55%">
                <stop offset="0%" stopColor="#00A653" stopOpacity="0.32" />
                <stop offset="55%" stopColor="#006A36" stopOpacity="0.1" />
                <stop offset="100%" stopColor="#003328" stopOpacity="0" />
              </radialGradient>
              <linearGradient id={`forest-ribbon-${uid}`} x1="0%" y1="100%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#008542" stopOpacity="0.05" />
                <stop offset="50%" stopColor="#4FE08C" stopOpacity="0.34" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.1" />
              </linearGradient>
            </defs>

            <rect width="420" height="268" fill={`url(#forest-glow-${uid})`} />

            {/* Satin geometric circulation contours */}
            {Array.from({ length: 7 }).map((_, i) => (
              <path
                key={i}
                d={`M ${-25 + i * 18} 275 C ${88 + i * 14} 195, ${185 + i * 16} 92, ${325 + i * 18} -15`}
                stroke={`url(#forest-ribbon-${uid})`}
                strokeWidth={i === 3 ? 1.5 : 0.95}
                strokeOpacity={0.34 + (i % 3) * 0.14}
              />
            ))}

            {/* Embossed translucent WALK brand emblem watermark */}
            <g opacity="0.14" transform="translate(166, -12) scale(0.68)">
              <path
                d={WALK_BRAND_EMBLEM_PATH}
                fill="#FFFFFF"
                fillRule="evenodd"
                clipRule="evenodd"
              />
            </g>
          </svg>
        )}

        {/* 2. WALK OBSIDIAN — Black: spot-varnish geometric facets, debossed monolith & edge shimmer */}
        {variant === "walk_obsidian" && (
          <svg
            viewBox="0 0 420 268"
            fill="none"
            preserveAspectRatio="xMidYMid slice"
            className="h-full w-full"
          >
            <defs>
              <linearGradient id={`obs-facet-a-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.08" />
                <stop offset="45%" stopColor="#FFFFFF" stopOpacity="0.015" />
                <stop offset="100%" stopColor="#000000" stopOpacity="0.22" />
              </linearGradient>
              <linearGradient id={`obs-edge-${uid}`} x1="0%" y1="100%" x2="100%" y2="0%">
                <stop offset="0%" stopColor={accentHex} stopOpacity="0" />
                <stop offset="52%" stopColor={accentHex} stopOpacity="0.45" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.25" />
              </linearGradient>
            </defs>

            {/* Spot-varnish diagonal architectural facets */}
            <polygon points="180,0 420,0 420,175 268,268" fill={`url(#obs-facet-a-${uid})`} />
            <polygon points="0,155 150,268 0,268" fill="#FFFFFF" fillOpacity="0.025" />

            {/* Subtle engraved precision chamfers */}
            <path d="M178 0L272 268" stroke="#FFFFFF" strokeOpacity="0.075" strokeWidth="1" />
            <path d="M235 0L342 268" stroke={`url(#obs-edge-${uid})`} strokeWidth="1.2" />

            {/* Debossed low-relief WALK monolith */}
            <g transform="translate(172, -6) scale(0.66)">
              {/* Shadow offset for deboss depth */}
              <path
                d={WALK_BRAND_EMBLEM_PATH}
                fill="#000000"
                fillOpacity="0.42"
                fillRule="evenodd"
                clipRule="evenodd"
                transform="translate(0, -3)"
              />
              {/* Specular rim of deboss */}
              <path
                d={WALK_BRAND_EMBLEM_PATH}
                fill="#FFFFFF"
                fillOpacity="0.08"
                stroke={accentHex}
                strokeOpacity="0.24"
                strokeWidth="3"
                fillRule="evenodd"
                clipRule="evenodd"
              />
            </g>
          </svg>
        )}

        {/* 3. WALK EMERALD — Digital: contemporary financial liquidity streams & luminous nodes */}
        {variant === "walk_emerald" && (
          <svg
            viewBox="0 0 420 268"
            fill="none"
            preserveAspectRatio="xMidYMid slice"
            className="h-full w-full"
          >
            <defs>
              <radialGradient id={`em-orb-${uid}`} cx="84%" cy="76%" r="54%">
                <stop offset="0%" stopColor="#19D83F" stopOpacity="0.34" />
                <stop offset="55%" stopColor="#008542" stopOpacity="0.1" />
                <stop offset="100%" stopColor="#003328" stopOpacity="0" />
              </radialGradient>
              <linearGradient id={`em-flow-${uid}`} x1="0%" y1="50%" x2="100%" y2="50%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.06" />
                <stop offset="55%" stopColor="#C4FFDA" stopOpacity="0.42" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.12" />
              </linearGradient>
            </defs>

            <rect width="420" height="268" fill={`url(#em-orb-${uid})`} />

            {/* Clean flowing liquidity waves */}
            <path
              d="M-20 198 C 80 122, 185 215, 290 128 C 345 82, 385 68, 440 42"
              stroke={`url(#em-flow-${uid})`}
              strokeWidth="2"
            />
            <path
              d="M-20 222 C 95 148, 198 236, 308 150 C 358 110, 392 92, 440 72"
              stroke={`url(#em-flow-${uid})`}
              strokeWidth="1.25"
              strokeOpacity="0.72"
            />
            <path
              d="M-20 246 C 110 174, 212 256, 326 174 C 370 140, 404 122, 440 105"
              stroke={`url(#em-flow-${uid})`}
              strokeWidth="0.9"
              strokeOpacity="0.45"
            />

            {/* Subtle digital connection nodes */}
            <circle cx="290" cy="128" r="3.4" fill="#D5FFE4" fillOpacity="0.82" />
            <circle cx="290" cy="128" r="9" stroke="#D5FFE4" strokeOpacity="0.28" strokeWidth="1" />
            <circle cx="352" cy="86" r="2.2" fill="#FFFFFF" fillOpacity="0.65" />

            {/* Geometric contour rings */}
            <circle cx="348" cy="194" r="78" stroke="#FFFFFF" strokeOpacity="0.1" strokeWidth="1" />
            <circle cx="348" cy="194" r="112" stroke="#FFFFFF" strokeOpacity="0.06" strokeWidth="1" />
          </svg>
        )}

        {/* 4. WALK PEARL — Minimal: pure architectural guilloché arcs & crisp contrast crest */}
        {variant === "walk_pearl" && (
          <svg
            viewBox="0 0 420 268"
            fill="none"
            preserveAspectRatio="xMidYMid slice"
            className="h-full w-full"
          >
            <defs>
              <radialGradient id={`pearl-halo-${uid}`} cx="18%" cy="18%" r="62%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.9" />
                <stop offset="100%" stopColor="#D7E6DE" stopOpacity="0" />
              </radialGradient>
            </defs>

            <rect width="420" height="268" fill={`url(#pearl-halo-${uid})`} />

            {/* Ultra-fine architectural concentric arcs */}
            <circle cx="342" cy="134" r="64" stroke="#003328" strokeOpacity="0.09" strokeWidth="0.9" />
            <circle cx="342" cy="134" r="96" stroke="#003328" strokeOpacity="0.075" strokeWidth="0.9" />
            <circle cx="342" cy="134" r="128" stroke="#008542" strokeOpacity="0.09" strokeWidth="0.9" />
            <circle cx="342" cy="134" r="160" stroke="#003328" strokeOpacity="0.055" strokeWidth="0.85" />

            {/* Crisp minimal architectural horizon lines */}
            <path d="M0 198H420" stroke="#003328" strokeOpacity="0.065" strokeWidth="0.8" />
            <path d="M235 0L168 268" stroke="#008542" strokeOpacity="0.08" strokeWidth="0.9" />

            {/* Subtle sculpted WALK monogram crest */}
            <g opacity="0.085" transform="translate(184, 10) scale(0.62)">
              <path
                d={WALK_BRAND_EMBLEM_PATH}
                fill="#003328"
                fillRule="evenodd"
                clipRule="evenodd"
              />
            </g>
          </svg>
        )}

        {/* 5. WALK PULSE — Limited Edition: experimental kinetic orbitals, metallic ticks & focal pulse */}
        {variant === "walk_pulse" && (
          <svg
            viewBox="0 0 420 268"
            fill="none"
            preserveAspectRatio="xMidYMid slice"
            className="h-full w-full"
          >
            <defs>
              <radialGradient id={`pulse-core-${uid}`} cx="74%" cy="54%" r="52%">
                <stop offset="0%" stopColor="#19D83F" stopOpacity="0.34" />
                <stop offset="42%" stopColor="#008542" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#0A0F0D" stopOpacity="0" />
              </radialGradient>
              <linearGradient id={`pulse-orbit-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.36" />
                <stop offset="50%" stopColor="#19D83F" stopOpacity="0.65" />
                <stop offset="100%" stopColor="#008542" stopOpacity="0.08" />
              </linearGradient>
            </defs>

            <rect width="420" height="268" fill={`url(#pulse-core-${uid})`} />

            {/* Intersecting global connectivity orbital ellipses */}
            <ellipse
              cx="305"
              cy="142"
              rx="132"
              ry="56"
              transform="rotate(-24 305 142)"
              stroke={`url(#pulse-orbit-${uid})`}
              strokeWidth="1.35"
            />
            <ellipse
              cx="305"
              cy="142"
              rx="116"
              ry="42"
              transform="rotate(28 305 142)"
              stroke="#FFFFFF"
              strokeOpacity="0.18"
              strokeWidth="1"
            />
            <circle
              cx="305"
              cy="142"
              r="72"
              stroke="#19D83F"
              strokeOpacity="0.22"
              strokeWidth="0.9"
              strokeDasharray="3 5"
            />

            {/* Precision metallic vector beams */}
            <path d="M135 268L305 142L420 56" stroke="#FFFFFF" strokeOpacity="0.12" strokeWidth="1" />
            <path d="M210 0L305 142L375 268" stroke="#19D83F" strokeOpacity="0.18" strokeWidth="1" />

            {/* Luminous pulse focal node */}
            <circle cx="305" cy="142" r="5" fill="#19D83F" />
            <circle cx="305" cy="142" r="14" stroke="#19D83F" strokeOpacity="0.45" strokeWidth="1.1" />
            <circle cx="215" cy="186" r="2.4" fill="#FFFFFF" fillOpacity="0.7" />
            <circle cx="366" cy="96" r="2.4" fill="#7BF7A0" fillOpacity="0.8" />
          </svg>
        )}
      </div>
    </div>
  );
}
