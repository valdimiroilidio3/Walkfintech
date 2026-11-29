import { cn } from "@/lib/utils";
import type { CurrencyCode } from "@/lib/types";

interface CurrencyBadgeProps {
  currency: CurrencyCode;
  size?: "sm" | "md" | "lg";
  className?: string;
}

/**
 * Clean geometric vector emblems for EUR, USD, GBP, and MZN (no emoji placeholders).
 */
export function CurrencyBadge({
  currency,
  size = "md",
  className,
}: CurrencyBadgeProps) {
  const dims = {
    sm: "h-7 w-7",
    md: "h-9 w-9",
    lg: "h-11 w-11",
  };

  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-black/10 shadow-walk-xs",
        dims[size],
        className
      )}
      aria-label={currency}
    >
      {currency === "EUR" && (
        <svg viewBox="0 0 36 36" className="h-full w-full" aria-hidden="true">
          <rect width="36" height="36" fill="#003399" />
          {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            const cx = 18 + Math.cos(rad) * 10.5;
            const cy = 18 + Math.sin(rad) * 10.5;
            return <circle key={deg} cx={cx} cy={cy} r="1.45" fill="#FFCC00" />;
          })}
        </svg>
      )}
      {currency === "USD" && (
        <svg viewBox="0 0 36 36" className="h-full w-full" aria-hidden="true">
          <rect width="36" height="36" fill="#FFFFFF" />
          {[0, 6, 12, 18, 24, 30].map((y) => (
            <rect key={y} y={y} width="36" height="3" fill="#B22234" />
          ))}
          <rect width="17" height="19" fill="#3C3B6E" />
          {[4, 8.5, 13].map((x) =>
            [4.5, 9.5, 14.5].map((y) => (
              <circle key={`${x}-${y}`} cx={x} cy={y} r="1.1" fill="#FFFFFF" />
            ))
          )}
        </svg>
      )}
      {currency === "GBP" && (
        <svg viewBox="0 0 36 36" className="h-full w-full" aria-hidden="true">
          <rect width="36" height="36" fill="#012169" />
          <path d="M0 0L36 36M36 0L0 36" stroke="#FFFFFF" strokeWidth="6" />
          <path d="M0 0L36 36M36 0L0 36" stroke="#C8102E" strokeWidth="2.6" />
          <path d="M18 0V36M0 18H36" stroke="#FFFFFF" strokeWidth="8.5" />
          <path d="M18 0V36M0 18H36" stroke="#C8102E" strokeWidth="4.8" />
        </svg>
      )}
      {currency === "MZN" && (
        <svg viewBox="0 0 36 36" className="h-full w-full" aria-hidden="true">
          <rect width="36" height="11" fill="#007168" />
          <rect y="11" width="36" height="2" fill="#FFFFFF" />
          <rect y="13" width="36" height="10" fill="#0F0F0F" />
          <rect y="23" width="36" height="2" fill="#FFFFFF" />
          <rect y="25" width="36" height="11" fill="#FCE100" />
          <polygon points="0,0 16,18 0,36" fill="#D21034" />
          <circle cx="6.2" cy="18" r="2.6" fill="#FCE100" />
        </svg>
      )}
    </span>
  );
}
