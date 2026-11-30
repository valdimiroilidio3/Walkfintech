import { cn } from "@/lib/utils";

export type WalkBrandMarkVariant =
  | "primary"
  | "avatar"
  | "mono"
  | "negative"
  | "compact"
  | "card";

export interface WalkBrandMarkProps {
  variant?: WalkBrandMarkVariant;
  size?: number | "xs" | "sm" | "md" | "lg" | "xl";
  className?: string;
  decorative?: boolean;
  label?: string;
}

const SIZE_PX: Record<Exclude<NonNullable<WalkBrandMarkProps["size"]>, number>, number> = {
  xs: 18,
  sm: 24,
  md: 32,
  lg: 44,
  xl: 64,
};

/**
 * Original geometric WALK Brand Mark ("Kinetic Stride / Orbital Link").
 * Designed on a strict 32x32 architectural grid: two interlocking forward-angled
 * directional vectors bridging a shared center node — communicating movement,
 * cross-border connectivity, and continuous financial flow without relying on
 * a plain typographic "W".
 */
export function WalkBrandMark({
  variant = "primary",
  size = "md",
  className,
  decorative = false,
  label = "Símbolo WALK Fintech",
}: WalkBrandMarkProps) {
  const px = typeof size === "number" ? size : SIZE_PX[size];
  const ariaProps = decorative
    ? { "aria-hidden": true as const }
    : { role: "img" as const, "aria-label": label };

  if (variant === "avatar") {
    return (
      <svg
        width={px}
        height={px}
        viewBox="0 0 36 36"
        fill="none"
        className={cn("shrink-0 select-none", className)}
        {...ariaProps}
      >
        <rect width="36" height="36" rx="10" fill="#003328" />
        <rect
          x="0.75"
          y="0.75"
          width="34.5"
          height="34.5"
          rx="9.25"
          stroke="#008542"
          strokeOpacity="0.45"
          strokeWidth="1.5"
        />
        {/* Grounded forward stride */}
        <path
          d="M7.5 11.2L12.6 25L18 14.4"
          stroke="#FFFFFF"
          strokeWidth="3.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Connected orbital velocity stride */}
        <path
          d="M18 14.4L23.4 25L28.5 11.2"
          stroke="#19D83F"
          strokeWidth="3.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="18" cy="10.2" r="2.1" fill="#19D83F" />
      </svg>
    );
  }

  if (variant === "compact") {
    return (
      <svg
        width={px}
        height={px}
        viewBox="0 0 24 24"
        fill="none"
        className={cn("shrink-0 select-none", className)}
        {...ariaProps}
      >
        <path
          d="M3.5 6.5L8 18L12 10.2L16 18L20.5 6.5"
          stroke="currentColor"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="12" cy="5.5" r="1.8" fill="#008542" />
      </svg>
    );
  }

  if (variant === "card") {
    return (
      <svg
        width={px}
        height={px}
        viewBox="0 0 32 32"
        fill="none"
        className={cn("shrink-0 select-none", className)}
        {...ariaProps}
      >
        {/* Sculpted card-surface chamfered emblem */}
        <path
          d="M4.2 8.2L9.8 23.6L16 12.2L22.2 23.6L27.8 8.2"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M9.8 23.6L16 17.4L22.2 23.6"
          stroke="currentColor"
          strokeOpacity="0.45"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="16" cy="7.4" r="2" fill="currentColor" />
      </svg>
    );
  }

  const leftStroke =
    variant === "mono"
      ? "currentColor"
      : variant === "negative"
        ? "#FFFFFF"
        : "#003328";

  const rightStroke =
    variant === "mono"
      ? "currentColor"
      : variant === "negative"
        ? "#19D83F"
        : "#008542";

  const accentDot =
    variant === "mono"
      ? "currentColor"
      : variant === "negative"
        ? "#19D83F"
        : "#008542";

  return (
    <svg
      width={px}
      height={px}
      viewBox="0 0 32 32"
      fill="none"
      className={cn("shrink-0 select-none", className)}
      {...ariaProps}
    >
      {/* Left ascending kinetic ribbon */}
      <path
        d="M4.5 9L10.2 23.5L16 12.5"
        stroke={leftStroke}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Right interlocking forward flow ribbon */}
      <path
        d="M16 12.5L21.8 23.5L27.5 9"
        stroke={rightStroke}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Directional circulation arc subtly uniting both strides */}
      <path
        d="M10.8 23.5C12.7 20.6 19.3 20.6 21.2 23.5"
        stroke={rightStroke}
        strokeOpacity={variant === "mono" ? 0.55 : 0.65}
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      {/* Precision focal circulation node */}
      <circle cx="16" cy="7.5" r="2.2" fill={accentDot} />
    </svg>
  );
}
