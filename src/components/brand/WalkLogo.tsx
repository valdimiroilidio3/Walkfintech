import { cn } from "@/lib/utils";
import { WalkBrandMark } from "./WalkBrandMark";

interface WalkLogoProps {
  variant?: "dark" | "light" | "auto";
  size?: "sm" | "md" | "lg" | "xl";
  showMark?: boolean;
  className?: string;
}

const sizeMap = {
  sm: "h-5",
  md: "h-6",
  lg: "h-8",
  xl: "h-10",
};

const markSizeMap = {
  sm: 24,
  md: 28,
  lg: 36,
  xl: 44,
};

/**
 * Official WALK Fintech logo lockup combining the signature WALK emblem icon
 * with the geometric uppercase WALK wordmark.
 */
export function WalkLogo({
  variant = "dark",
  size = "md",
  showMark = true,
  className,
}: WalkLogoProps) {
  const fillClass =
    variant === "light"
      ? "fill-white"
      : variant === "auto"
      ? "fill-walk-ink"
      : "fill-[#0F0F0F]";

  const wordmark = (
    <svg
      viewBox="0 0 218 46"
      role="img"
      aria-label="WALK"
      className={cn(
        sizeMap[size],
        "w-auto select-none",
        fillClass,
        !showMark && className
      )}
    >
      {/* W */}
      <path d="M4 5H14.2L22.2 31.2L30.4 5H39.4L47.6 31.2L55.6 5H65.8L53.6 41H43.2L34.9 15.8L26.6 41H16.2L4 5Z" />
      {/* A */}
      <path d="M84.8 5H96L113.4 41H102.6L99.1 33.4H81.6L78.1 41H67.4L84.8 5ZM95.5 25.4L90.35 14.1L85.2 25.4H95.5Z" />
      {/* L */}
      <path d="M121 5H131.2V32.4H152.5V41H121V5Z" />
      {/* K with signature diagonal split */}
      <path d="M161 5H171.2V41H161V5Z" />
      <path d="M174.4 22.8L194.8 5H208.2L187.4 22.6L210.2 41H196.4L174.4 22.8Z" />
    </svg>
  );

  if (!showMark) {
    return wordmark;
  }

  return (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <WalkBrandMark
        variant={variant === "light" ? "avatar" : "primary"}
        size={markSizeMap[size]}
        decorative
      />
      {wordmark}
    </span>
  );
}
