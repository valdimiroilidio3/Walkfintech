import { cn } from "@/lib/utils";

interface WalkLogoProps {
  variant?: "dark" | "light";
  size?: "sm" | "md" | "lg";
  className?: string;
}

/**
 * Official WALK italic geometric wordmark with signature #008542 green upward K-arm.
 */
export function WalkLogo({
  variant = "dark",
  size = "md",
  className,
}: WalkLogoProps) {
  const heights = {
    sm: "h-5",
    md: "h-6",
    lg: "h-8",
  };
  const primaryFill = variant === "light" ? "#FFFFFF" : "#0F0F0F";

  return (
    <span
      className={cn("inline-flex items-center select-none", className)}
      aria-label="WALK"
    >
      <svg
        viewBox="0 0 132 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={cn(heights[size], "w-auto")}
        role="img"
        aria-hidden="true"
      >
        {/* W */}
        <path
          d="M5.5 5H11.4L14.3 20.4L19.4 5H24.6L28.5 20.4L33.2 5H39.1L31.4 27H25.7L21.9 12.6L16.5 27H10.8L5.5 5Z"
          fill={primaryFill}
        />
        {/* A */}
        <path
          d="M48.5 5H54.9L61.2 27H55.2L53.9 22.1H45.8L43.6 27H37.6L48.5 5ZM52.6 17.5L50.8 10.6L47.7 17.5H52.6Z"
          fill={primaryFill}
        />
        {/* L */}
        <path
          d="M68.2 5H74.1L70.7 22.1H80.8L79.8 27H63.8L68.2 5Z"
          fill={primaryFill}
        />
        {/* K stem */}
        <path
          d="M87.4 5H93.3L88.9 27H83L87.4 5Z"
          fill={primaryFill}
        />
        {/* K iconic WALK Green forward-motion diagonal */}
        <path
          d="M93.8 15.9L105.6 5H113.4L100.6 16.4L109.6 27H102.2L94.4 17.4L93.8 15.9Z"
          fill="#008542"
        />
        {/* Subtle forward accent dot */}
        <circle cx="119" cy="24.2" r="2.6" fill="#008542" />
      </svg>
    </span>
  );
}
