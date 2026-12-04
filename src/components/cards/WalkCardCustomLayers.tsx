import { WalkBrandMark } from "@/components/brand/WalkBrandMark";
import type {
  CardCustomIcon,
  CardCustomIconPosition,
  CardFunction,
  CardNetwork,
  CardStudioIconLayer,
  CardStudioPattern,
  CardStudioTextColor,
  CardStudioTextLayer,
} from "@/lib/types";
import { cn } from "@/lib/utils";

/* -------------------------------------------------------------------------- */
/* 1. Network Badge (Visa / Mastercard) + Debit / Credit Function Tag         */
/* -------------------------------------------------------------------------- */

export function WalkCardNetworkBadge({
  network,
  cardFunction = "debit",
  isLightSurface = false,
  compact = false,
  minimal = false,
  labelColor,
}: {
  network: CardNetwork;
  cardFunction?: CardFunction;
  isLightSurface?: boolean;
  compact?: boolean;
  minimal?: boolean;
  /** Matches the card's own micro-label colour (e.g. the "VAL." caption). */
  labelColor?: string;
}) {
  const fnLabel = cardFunction === "credit" ? "CRÉDITO" : "DÉBITO";

  return (
    <div
      data-testid="walk-card-network-badge"
      data-network={network}
      data-card-function={cardFunction}
      className="flex flex-col items-end gap-[3px] shrink-0"
    >
      {/* The function is a caption, not a badge: same hairline microtype as
          "VAL.", so the network mark below it stays a pure brand signature. */}
      {!minimal && (
        <span
          className={cn(
            "font-medium uppercase leading-none tracking-[0.16em]",
            compact ? "text-[7.5px]" : "text-[8.5px]",
            !labelColor &&
              (isLightSurface ? "text-[#003328]/62" : "text-white/62")
          )}
          style={labelColor ? { color: labelColor } : undefined}
        >
          {fnLabel}
        </span>
      )}

      {network === "visa" ? (
        <div
          className="flex items-center"
          aria-label={`Rede Visa ${cardFunction === "credit" ? "Crédito" : "Débito"}`}
        >
          <span
            className={cn(
              "font-sans font-black italic tracking-[-0.04em] leading-none select-none",
              minimal
                ? "text-[20px] sm:text-[22px]"
                : compact
                  ? "text-[15px]"
                  : "text-[18px]",
              isLightSurface ? "text-[#142688]" : "text-white/95"
            )}
            style={
              isLightSurface
                ? undefined
                : { textShadow: "0 1px 3px rgba(0,0,0,0.38)" }
            }
          >
            VISA
          </span>
        </div>
      ) : (
        <div
          className="flex items-center gap-1"
          aria-label={`Rede Mastercard ${cardFunction === "credit" ? "Crédito" : "Débito"}`}
        >
          <svg
            viewBox="0 0 36 22"
            className={
              minimal
                ? "h-[22px] w-[35px] drop-shadow-[0_1px_2px_rgba(0,0,0,0.28)]"
                : compact
                  ? "h-4 w-6"
                  : "h-[19px] w-[30px]"
            }
            aria-hidden="true"
          >
            <circle cx="13" cy="11" r="9.5" fill="#EB001B" />
            <circle cx="23" cy="11" r="9.5" fill="#F79E1B" fillOpacity="0.92" />
            <path
              d="M18 3.65a9.5 9.5 0 0 0 0 14.7 9.5 9.5 0 0 0 0-14.7Z"
              fill="#FF5F00"
            />
          </svg>
          {!minimal && (
            <span
              className={cn(
                "font-sans font-semibold tracking-tight leading-none select-none",
                compact ? "text-[8.5px]" : "text-[9.5px]",
                isLightSurface ? "text-[#0F172A]" : "text-white/95"
              )}
            >
              mastercard
            </span>
          )}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. Engraved Custom Card Icon Overlay                                       */
/* -------------------------------------------------------------------------- */

export function CustomIconGlyph({
  icon,
  className,
}: {
  icon: CardCustomIcon;
  className?: string;
}) {
  if (icon === "walk") {
    return <WalkBrandMark variant="card" size={24} decorative className={className} />;
  }

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.45"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {icon === "star" && (
        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
      )}
      {icon === "plane" && (
        <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />
      )}
      {icon === "bolt" && <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />}
      {icon === "crown" && (
        <path d="m2 4 3 12h14l3-12-6 7-4-7-4 7-6-7zm3 16h14" />
      )}
      {icon === "compass" && (
        <>
          <circle cx="12" cy="12" r="10" />
          <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
        </>
      )}
      {icon === "mountain" && (
        <>
          <path d="m8 3 4 8 5-5 5 15H2L8 3z" />
          <path d="M4.14 15.08c2.62-1.57 5.24-1.43 7.86.42 2.74 1.94 5.49 2 8.23.19" />
        </>
      )}
      {icon === "flame" && (
        <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
      )}
      {icon === "diamond" && (
        <>
          <path d="M6 3h12l4 6-10 13L2 9Z" />
          <path d="M11 3 8 9l4 13 4-13-3-6" />
          <path d="M2 9h20" />
        </>
      )}
      {icon === "globe" && (
        <>
          <circle cx="12" cy="12" r="10" />
          <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
          <path d="M2 12h20" />
        </>
      )}
      {icon === "shield" && (
        <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
      )}
      {icon === "music" && (
        <>
          <path d="M9 18V5l12-2v13" />
          <circle cx="6" cy="18" r="3" />
          <circle cx="18" cy="16" r="3" />
        </>
      )}
      {icon === "coffee" && (
        <>
          <path d="M17 8h1a4 4 0 1 1 0 8h-1" />
          <path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z" />
          <line x1="6" x2="6" y1="2" y2="4" />
          <line x1="10" x2="10" y1="2" y2="4" />
          <line x1="14" x2="14" y1="2" y2="4" />
        </>
      )}
      {icon === "heart" && (
        <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
      )}
      {icon === "leaf" && (
        <>
          <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
          <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
        </>
      )}
      {icon === "sparkles" && (
        <>
          <path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z" />
          <path d="M5 3v4" />
          <path d="M19 17v4" />
          <path d="M3 5h4" />
          <path d="M17 19h4" />
        </>
      )}
      {icon === "briefcase" && (
        <>
          <rect width="20" height="14" x="2" y="7" rx="2" ry="2" />
          <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
        </>
      )}
      {icon === "camera" && (
        <>
          <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
          <circle cx="12" cy="13" r="3" />
        </>
      )}
      {icon === "gamepad" && (
        <>
          <line x1="6" x2="10" y1="12" y2="12" />
          <line x1="8" x2="8" y1="10" y2="14" />
          <line x1="15" x2="15.01" y1="13" y2="13" />
          <line x1="18" x2="18.01" y1="11" y2="11" />
          <rect width="20" height="12" x="2" y="6" rx="2" />
        </>
      )}
      {icon === "home" && (
        <>
          <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
          <polyline points="9 22 9 12 15 12 15 22" />
        </>
      )}
    </svg>
  );
}

export function WalkCardCustomIconMark({
  icon,
  position = "top-right",
  isLightSurface = false,
  compact = false,
  inline = false,
}: {
  icon: CardCustomIcon;
  position?: CardCustomIconPosition;
  isLightSurface?: boolean;
  compact?: boolean;
  inline?: boolean;
}) {
  const posClasses = inline
    ? "relative shrink-0"
    : position === "center"
      ? "absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
      : position === "bottom-left"
        ? compact
          ? "absolute left-4 bottom-12"
          : "absolute left-6 bottom-16"
        : compact
          ? "absolute right-10 top-4"
          : "absolute right-12 sm:right-14 top-5 sm:top-6";

  const frameClasses =
    position === "center" && !inline
      ? compact
        ? "h-14 w-14"
        : "h-20 w-20"
      : compact
        ? "h-[22px] w-[22px]"
        : "h-6 w-6 sm:h-[26px] sm:w-[26px]";

  const glyphClasses =
    position === "center" && !inline
      ? "h-full w-full"
      : compact
        ? "h-3 w-3"
        : "h-3.5 w-3.5";

  return (
    <div
      data-testid="walk-card-custom-icon"
      data-icon={icon}
      data-engraved="true"
      aria-hidden="true"
      className={cn(
        "pointer-events-none z-[6] flex items-center justify-center rounded-full",
        posClasses,
        frameClasses,
        position === "center" && !inline
          ? isLightSurface
            ? "opacity-[0.14] text-[#003328]"
            : "opacity-[0.15] text-white"
          : isLightSurface
            ? "bg-[#003328]/[0.04] text-[#003328]/65 border border-[#003328]/[0.12]"
            : "bg-white/[0.045] text-white/[0.72] border border-white/[0.13]"
      )}
      style={
        position === "center" && !inline
          ? undefined
          : {
              boxShadow: isLightSurface
                ? "inset 0 1px 0 rgba(255,255,255,0.65)"
                : "inset 0 1px 0 rgba(255,255,255,0.16), 0 1px 2px rgba(0,0,0,0.22)",
            }
      }
    >
      <CustomIconGlyph icon={icon} className={glyphClasses} />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. Full-Card Custom Image / Built-In Art Skin Layer                        */
/* -------------------------------------------------------------------------- */

export function WalkCardFullImageLayer({
  imageData,
  opacity = 85,
  scale = 1,
  offsetX = 0,
  offsetY = 0,
  isLightSurface = false,
}: {
  imageData: string;
  opacity?: number;
  scale?: number;
  offsetX?: number;
  offsetY?: number;
  isLightSurface?: boolean;
}) {
  const clampedOpacity = Math.max(0.25, Math.min(1, opacity / 100));
  const clampedScale = Math.max(1, Math.min(2, scale));
  const transformStyle = `translate(${offsetX}%, ${offsetY}%) scale(${clampedScale})`;

  if (imageData.startsWith("art:")) {
    return (
      <div
        data-testid="walk-card-custom-image"
        data-image-mode="gallery"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[2] overflow-hidden rounded-[inherit]"
        style={{ opacity: clampedOpacity }}
      >
        <div
          className="h-full w-full"
          style={{ transform: transformStyle, transformOrigin: "center" }}
        >
        {imageData === "art:emerald_silk" && (
          <svg viewBox="0 0 420 264" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
            <defs>
              <linearGradient id="art-es-bg" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#022C22" />
                <stop offset="50%" stopColor="#008542" />
                <stop offset="100%" stopColor="#052E16" />
              </linearGradient>
              <linearGradient id="art-es-wave" x1="0%" y1="100%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#56F1A3" stopOpacity="0.1" />
                <stop offset="50%" stopColor="#A7F3D0" stopOpacity="0.6" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.18" />
              </linearGradient>
            </defs>
            <rect width="420" height="264" fill="url(#art-es-bg)" />
            <path d="M-30 220 C 90 90, 210 260, 450 50 L 450 280 L -30 280 Z" fill="url(#art-es-wave)" opacity="0.55" />
            <path d="M-30 160 C 120 40, 250 220, 450 10" stroke="#A7F3D0" strokeWidth="2.5" strokeOpacity="0.5" fill="none" />
            <path d="M-30 190 C 130 70, 270 245, 450 40" stroke="#FFFFFF" strokeWidth="1.2" strokeOpacity="0.35" fill="none" />
          </svg>
        )}

        {imageData === "art:lisbon_lines" && (
          <svg viewBox="0 0 420 264" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
            <defs>
              <linearGradient id="art-lb-bg" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#0F172A" />
                <stop offset="52%" stopColor="#1E3A8A" />
                <stop offset="100%" stopColor="#0E7490" />
              </linearGradient>
              <pattern id="art-lb-tile" width="44" height="44" patternUnits="userSpaceOnUse">
                <path d="M22 0 L44 22 L22 44 L0 22 Z" fill="none" stroke="#93C5FD" strokeOpacity="0.28" strokeWidth="1" />
                <circle cx="22" cy="22" r="6" fill="none" stroke="#BAE6FD" strokeOpacity="0.32" strokeWidth="1" />
                <circle cx="22" cy="22" r="2" fill="#E0F2FE" fillOpacity="0.4" />
              </pattern>
            </defs>
            <rect width="420" height="264" fill="url(#art-lb-bg)" />
            <rect width="420" height="264" fill="url(#art-lb-tile)" />
          </svg>
        )}

        {imageData === "art:obsidian_gold" && (
          <svg viewBox="0 0 420 264" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
            <defs>
              <linearGradient id="art-og-bg" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#09090B" />
                <stop offset="55%" stopColor="#1C1917" />
                <stop offset="100%" stopColor="#29200C" />
              </linearGradient>
              <linearGradient id="art-og-gold" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.7" />
                <stop offset="50%" stopColor="#D4AF37" stopOpacity="0.5" />
                <stop offset="100%" stopColor="#92400E" stopOpacity="0.15" />
              </linearGradient>
            </defs>
            <rect width="420" height="264" fill="url(#art-og-bg)" />
            <polygon points="210,-10 430,-10 430,275 120,275" fill="url(#art-og-gold)" opacity="0.32" />
            <path d="M-20 230 L 380 -20" stroke="#FDE047" strokeWidth="1.6" strokeOpacity="0.55" />
            <path d="M40 270 L 430 20" stroke="#D4AF37" strokeWidth="1" strokeOpacity="0.4" />
          </svg>
        )}

        {imageData === "art:aurora_mesh" && (
          <svg viewBox="0 0 420 264" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
            <defs>
              <radialGradient id="art-au-1" cx="20%" cy="25%" r="65%">
                <stop offset="0%" stopColor="#34D399" stopOpacity="0.72" />
                <stop offset="100%" stopColor="#0F172A" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="art-au-2" cx="85%" cy="75%" r="65%">
                <stop offset="0%" stopColor="#818CF8" stopOpacity="0.75" />
                <stop offset="100%" stopColor="#0F172A" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="420" height="264" fill="#090D1F" />
            <rect width="420" height="264" fill="url(#art-au-1)" />
            <rect width="420" height="264" fill="url(#art-au-2)" />
            <path d="M-20 140 Q 120 40, 240 130 T 450 90" stroke="#A7F3D0" strokeWidth="2" strokeOpacity="0.4" fill="none" />
          </svg>
        )}

        {imageData === "art:botanical_leaf" && (
          <svg viewBox="0 0 420 264" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
            <defs>
              <linearGradient id="art-bt-bg" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#022C22" />
                <stop offset="55%" stopColor="#065F46" />
                <stop offset="100%" stopColor="#047857" />
              </linearGradient>
            </defs>
            <rect width="420" height="264" fill="url(#art-bt-bg)" />
            <g stroke="#A7F3D0" strokeOpacity="0.32" fill="#34D399" fillOpacity="0.14" strokeWidth="1.5">
              <path d="M320 270 C 310 180, 360 95, 435 55 C 390 140, 380 205, 395 270 Z" />
              <path d="M240 270 C 260 155, 315 70, 390 15 C 330 110, 310 180, 325 270 Z" />
              <path d="M-20 40 C 50 55, 115 95, 155 160 C 90 135, 30 110, -20 110 Z" />
            </g>
          </svg>
        )}

        </div>

        {/* Adaptive contrast scrim so card digits & holder name stay legible */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(4,10,8,0.34) 0%, rgba(4,10,8,0.12) 48%, rgba(4,10,8,0.52) 100%)",
          }}
        />
      </div>
    );
  }

  // Uploaded photo (base64 data:image/...)
  return (
    <div
      data-testid="walk-card-custom-image"
      data-image-mode="upload"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[2] overflow-hidden rounded-[inherit]"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={imageData}
        alt=""
        className="h-full w-full object-cover object-center"
        style={{
          opacity: clampedOpacity,
          transform: transformStyle,
          transformOrigin: "center",
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          background: isLightSurface
            ? "linear-gradient(180deg, rgba(255,255,255,0.28) 0%, rgba(15,23,20,0.14) 45%, rgba(15,23,20,0.52) 100%)"
            : "linear-gradient(180deg, rgba(4,10,8,0.42) 0%, rgba(4,10,8,0.18) 45%, rgba(4,10,8,0.62) 100%)",
        }}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. Card Studio Surface Pattern Layer                                       */
/* -------------------------------------------------------------------------- */

export function WalkCardStudioPatternLayer({
  pattern,
  isLightSurface = false,
}: {
  pattern: CardStudioPattern;
  isLightSurface?: boolean;
}) {
  if (!pattern || pattern === "none") return null;

  const strokePrimary = isLightSurface ? "#003328" : "#19D83F";
  const strokeSubtle = isLightSurface ? "#0F172A" : "#FFFFFF";

  return (
    <div
      data-testid="walk-card-studio-pattern"
      data-pattern={pattern}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[3] overflow-hidden rounded-[inherit]"
    >
      {pattern === "walk_lines" && (
        <svg viewBox="0 0 420 264" preserveAspectRatio="none" className="h-full w-full">
          <g fill="none" stroke={strokePrimary} strokeOpacity={isLightSurface ? 0.16 : 0.24} strokeWidth="1.2">
            <path d="M-20 220 C 80 140, 210 190, 440 42" />
            <path d="M-20 242 C 95 162, 225 208, 440 66" />
            <path d="M-20 264 C 110 184, 240 226, 440 90" />
            <path d="M40 -10 L 430 170" stroke={strokeSubtle} strokeOpacity={isLightSurface ? 0.1 : 0.12} />
          </g>
        </svg>
      )}

      {pattern === "radial_glow" && (
        <div
          className="h-full w-full"
          style={{
            background: isLightSurface
              ? "radial-gradient(circle at 78% 22%, rgba(0, 168, 89, 0.22) 0%, rgba(0, 168, 89, 0.05) 38%, transparent 72%)"
              : "radial-gradient(circle at 78% 22%, rgba(25, 216, 63, 0.34) 0%, rgba(25, 216, 63, 0.08) 38%, transparent 72%)",
          }}
        />
      )}

      {pattern === "geometric_grid" && (
        <svg viewBox="0 0 420 264" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
          <defs>
            <pattern id="walk-studio-grid" width="28" height="28" patternUnits="userSpaceOnUse">
              <path
                d="M 28 0 L 0 0 0 28"
                fill="none"
                stroke={strokeSubtle}
                strokeOpacity={isLightSurface ? 0.12 : 0.11}
                strokeWidth="0.9"
              />
              <circle cx="0" cy="0" r="1.2" fill={strokePrimary} fillOpacity={isLightSurface ? 0.22 : 0.3} />
            </pattern>
          </defs>
          <rect width="420" height="264" fill="url(#walk-studio-grid)" />
        </svg>
      )}

      {pattern === "diagonal_sheen" && (
        <div
          className="h-full w-full"
          style={{
            background: isLightSurface
              ? "linear-gradient(124deg, transparent 22%, rgba(0, 133, 66, 0.12) 44%, rgba(255, 255, 255, 0.55) 50%, rgba(0, 133, 66, 0.06) 58%, transparent 78%)"
              : "linear-gradient(124deg, transparent 22%, rgba(25, 216, 63, 0.14) 44%, rgba(255, 255, 255, 0.2) 50%, rgba(25, 216, 63, 0.07) 58%, transparent 78%)",
          }}
        />
      )}

      {pattern === "topographic" && (
        <svg viewBox="0 0 420 264" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
          <g fill="none" stroke={strokeSubtle} strokeOpacity={isLightSurface ? 0.14 : 0.16} strokeWidth="1">
            <path d="M-20 70 Q 85 20, 195 75 T 445 55" />
            <path d="M-20 105 Q 95 55, 210 110 T 445 92" />
            <path d="M-20 140 Q 105 90, 220 145 T 445 128" />
            <path d="M-20 175 Q 115 125, 230 180 T 445 164" />
            <path d="M-20 210 Q 125 160, 240 215 T 445 200" stroke={strokePrimary} strokeOpacity={isLightSurface ? 0.2 : 0.26} />
          </g>
        </svg>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 5. Normalized Positioned Studio Text & Icon Overlays                       */
/* -------------------------------------------------------------------------- */

function resolveStudioLayerColor(
  color: CardStudioTextColor,
  isLightSurface: boolean
): string {
  if (color === "auto") {
    return isLightSurface ? "#003328" : "#FFFFFF";
  }
  return color;
}

export function WalkCardStudioOverlayLayers({
  textLayer,
  iconLayer,
  isLightSurface = false,
}: {
  textLayer: CardStudioTextLayer | null;
  iconLayer: CardStudioIconLayer | null;
  isLightSurface?: boolean;
}) {
  if (!textLayer && !iconLayer) return null;

  const textSizeMap = {
    sm: "clamp(9px, 2.35cqw, 16px)",
    md: "clamp(11px, 3.05cqw, 22px)",
    lg: "clamp(13px, 3.85cqw, 28px)",
  } as const;

  return (
    <div
      data-testid="walk-card-studio-layers"
      className="pointer-events-none absolute inset-0 z-[12] overflow-hidden rounded-[inherit]"
    >
      {iconLayer && (
        <div
          data-testid="walk-card-custom-icon"
          data-icon={iconLayer.icon}
          data-studio-icon="true"
          aria-hidden="true"
          className="absolute -translate-x-1/2 -translate-y-1/2 flex items-center justify-center rounded-full"
          style={{
            left: `${iconLayer.x}%`,
            top: `${iconLayer.y}%`,
            width: `calc(clamp(26px, 8.8cqw, 62px) * ${iconLayer.scale})`,
            height: `calc(clamp(26px, 8.8cqw, 62px) * ${iconLayer.scale})`,
            color: resolveStudioLayerColor(iconLayer.color, isLightSurface),
            backgroundColor: isLightSurface
              ? "rgba(0, 51, 40, 0.08)"
              : "rgba(255, 255, 255, 0.11)",
            border: isLightSurface
              ? "1px solid rgba(0, 51, 40, 0.18)"
              : "1px solid rgba(255, 255, 255, 0.22)",
            backdropFilter: "blur(3px)",
          }}
        >
          <CustomIconGlyph
            icon={iconLayer.icon}
            className="h-[58%] w-[58%]"
          />
        </div>
      )}

      {textLayer && textLayer.content.trim().length > 0 && (
        <div
          data-testid="walk-card-custom-text"
          data-studio-text="true"
          className="absolute -translate-x-1/2 -translate-y-1/2 max-w-[78%] px-1.5"
          style={{
            left: `${textLayer.x}%`,
            top: `${textLayer.y}%`,
            textAlign: textLayer.align,
            color: resolveStudioLayerColor(textLayer.color, isLightSurface),
            fontSize: textSizeMap[textLayer.size],
            textShadow: isLightSurface
              ? "none"
              : "0 1px 3px rgba(0, 0, 0, 0.45)",
          }}
        >
          <span className="block truncate font-mono uppercase tracking-[0.2em] font-semibold leading-tight">
            {textLayer.content}
          </span>
        </div>
      )}
    </div>
  );
}
