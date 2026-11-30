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
 * Signature vivid mint hue from the official WALK Fintech emblem.
 */
export const WALK_BRAND_MINT_HEX = "#56F1A3";

/**
 * Official WALK Fintech brand emblem vector geometry (400×400 coordinate grid,
 * even-odd cutout eyes for clean rendering on both solid tiles and metallic card surfaces).
 */
export const WALK_BRAND_EMBLEM_PATH =
  "M161.8 80.4 C164.3 79.7 167.4 79.6 169.5 79.9 C171.5 80.3 172.6 81.2 174 82.5 C175.4 83.7 176.8 85.3 177.9 87.6 C179 89.9 180.2 90.9 180.8 96.5 C181.5 102.2 182.6 111.6 181.7 121.5 C180.8 131.3 177.6 144.3 175.5 155.7 C179.9 150.5 185.3 143.2 188.5 140 C191.7 136.7 192.7 137 194.7 136.2 C196.7 135.4 198.8 134.9 200.5 134.9 C202.2 135 203.8 135.7 204.8 136.6 C205.9 137.6 206.5 139.1 206.8 140.6 C207.1 142 207.3 142.9 206.7 145.4 C206.2 147.9 204.7 152.2 203.6 155.7 C207.6 155.1 211.8 153.4 215.5 153.9 C219.2 154.3 222.3 156.8 225.7 158.3 C223.6 148.7 220.5 138.4 219.2 129.5 C218 120.5 218.2 110 218.2 104.5 C218.2 99 218.5 99.5 219.2 96.6 C219.9 93.6 221.2 89.4 222.5 86.9 C223.7 84.5 225 83.2 226.5 82 C228 80.8 229.7 80.1 231.5 79.8 C233.3 79.5 235.4 79.7 237.4 80.2 C239.4 80.7 241.3 81.6 243.6 83 C245.8 84.4 248.1 86 250.9 88.6 C253.6 91.2 256.1 93.3 260 98.5 C263.9 103.8 270.5 112.9 274.4 120.1 C278.4 127.3 281.1 133.1 283.8 141.7 C286.5 150.2 289.2 160.6 290.8 171.5 C292.4 182.5 293.1 196.2 293.4 207.5 C293.8 218.8 293.6 229.4 292.8 239.5 C292 249.6 290.5 261.1 288.8 268.4 C287 275.6 285.3 278.3 282.4 282.9 C279.5 287.5 276 291.9 271.5 296 C267 300.1 260.9 304.4 255.2 307.7 C249.6 311 243.4 313.8 237.4 315.8 C231.4 317.8 226.6 319 219.5 319.8 C212.4 320.6 201.1 320.6 194.5 320.6 C187.9 320.6 185.1 320.5 179.6 319.6 C174.2 318.8 167.8 317.6 161.9 315.6 C156 313.5 149.7 310.5 144.2 307.3 C138.7 304.1 133.2 300.2 129 296.5 C124.9 292.8 122 289.5 119.2 285.3 C116.4 281.1 114.1 279 112.1 271.4 C110.2 263.8 108.2 249.8 107.2 239.5 C106.3 229.2 106.3 219.7 106.5 209.6 C106.7 199.4 107.2 188.2 108.3 178.5 C109.4 168.9 111.1 159.9 113.2 151.6 C115.4 143.3 118.2 135.7 121.3 128.8 C124.3 121.8 127.3 116.4 131.6 110.1 C135.9 103.7 143.2 94.9 147.1 90.6 C151 86.3 152.3 85.9 154.7 84.2 C157.2 82.5 159.4 81.1 161.8 80.4 Z M159.8 193.4 C157.7 194.1 154.5 194.9 151.9 197.4 C149.3 200 146.1 204.6 144.1 208.6 C142.2 212.6 141 216.6 140.2 221.5 C139.4 226.5 139 233.2 139.2 238.5 C139.4 243.8 140.1 248.5 141.5 253.1 C142.8 257.7 145.2 262.9 147.3 266.2 C149.4 269.6 152.1 271.9 154 273.5 C155.9 275 157.3 275.2 158.7 275.7 C160.1 276.1 161 276.1 162.5 276 C164 275.9 165.9 275.6 167.5 275 C169 274.4 169.9 274.3 171.8 272.3 C173.7 270.4 176.8 267 178.8 263.3 C180.8 259.6 182.6 255.6 183.7 250.3 C184.7 245 185.3 237.3 185.1 231.5 C185 225.7 184.2 220.4 182.8 215.6 C181.4 210.8 179.2 206.2 176.8 202.7 C174.5 199.2 170.8 196.3 168.7 194.8 C166.6 193.2 165.9 193.6 164.4 193.3 C162.9 193.1 161.9 192.7 159.8 193.4 Z M235.6 193.3 C233.5 193.3 232.6 194 231.2 194.7 C229.8 195.4 229 195.3 227.1 197.6 C225.2 199.9 221.7 204 219.7 208.2 C217.7 212.4 216.2 217.8 215.4 222.7 C214.5 227.6 214.4 232.7 214.6 237.5 C214.8 242.3 215.1 246.6 216.4 251.2 C217.6 255.9 220 261.7 222.1 265.4 C224.3 269 226.6 271.5 229.2 273.3 C231.8 275.1 235.1 275.8 237.5 276 C239.9 276.3 241.6 275.5 243.3 274.8 C245 274.1 245.7 274.2 247.6 272.1 C249.5 270 252.8 266.4 254.8 262.3 C256.8 258.1 258.6 252.4 259.6 247.3 C260.6 242.2 260.9 236.9 260.6 231.5 C260.3 226.1 259.3 219.6 257.8 214.6 C256.3 209.7 254 205.1 251.7 201.8 C249.4 198.4 246.5 196 243.8 194.6 C241.2 193.2 237.7 193.3 235.6 193.3 Z";

/**
 * Official WALK Fintech Brand Mark across 6 cohesive adaptations:
 * - `avatar`: Official black squircle icon tile with vivid mint emblem (#56F1A3)
 * - `primary`: Rounded dark brand emblem tile for light headers and surfaces
 * - `negative`: Vivid mint emblem silhouette directly on deep dark / forest backdrops
 * - `mono`: Single-color `currentColor` mark with negative-space eyes for print & stamps
 * - `compact`: Tightly framed emblem optimized for 16px–20px micro contexts
 * - `card`: Precision etched silhouette tuned for 3D card surfaces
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

  // Framed black icon tile matching the official WALK Fintech icon & favicon
  if (variant === "avatar" || variant === "primary") {
    return (
      <svg
        width={px}
        height={px}
        viewBox="0 0 400 400"
        fill="none"
        className={cn("shrink-0 select-none", className)}
        {...ariaProps}
      >
        <rect width="400" height="400" rx="92" fill="#000000" />
        <rect
          x="6"
          y="6"
          width="388"
          height="388"
          rx="86"
          stroke={WALK_BRAND_MINT_HEX}
          strokeOpacity={variant === "avatar" ? "0.24" : "0.14"}
          strokeWidth="12"
        />
        <path
          d={WALK_BRAND_EMBLEM_PATH}
          fill={WALK_BRAND_MINT_HEX}
          fillRule="evenodd"
          clipRule="evenodd"
        />
      </svg>
    );
  }

  // Tighter viewBox centered on the emblem silhouette for unframed & micro usages
  if (variant === "compact") {
    return (
      <svg
        width={px}
        height={px}
        viewBox="70 50 260 300"
        fill="none"
        className={cn("shrink-0 select-none", className)}
        {...ariaProps}
      >
        <path
          d={WALK_BRAND_EMBLEM_PATH}
          fill="currentColor"
          fillRule="evenodd"
          clipRule="evenodd"
        />
      </svg>
    );
  }

  if (variant === "card") {
    return (
      <svg
        width={px}
        height={px}
        viewBox="70 50 260 300"
        fill="none"
        className={cn("shrink-0 select-none", className)}
        {...ariaProps}
      >
        <path
          d={WALK_BRAND_EMBLEM_PATH}
          fill="currentColor"
          fillRule="evenodd"
          clipRule="evenodd"
        />
      </svg>
    );
  }

  if (variant === "mono") {
    return (
      <svg
        width={px}
        height={px}
        viewBox="60 40 280 320"
        fill="none"
        className={cn("shrink-0 select-none", className)}
        {...ariaProps}
      >
        <path
          d={WALK_BRAND_EMBLEM_PATH}
          fill="currentColor"
          fillRule="evenodd"
          clipRule="evenodd"
        />
      </svg>
    );
  }

  // negative: Vivid mint emblem directly on deep dark / forest backdrops
  return (
    <svg
      width={px}
      height={px}
      viewBox="60 40 280 320"
      fill="none"
      className={cn("shrink-0 select-none", className)}
      {...ariaProps}
    >
      <path
        d={WALK_BRAND_EMBLEM_PATH}
        fill={WALK_BRAND_MINT_HEX}
        fillRule="evenodd"
        clipRule="evenodd"
      />
    </svg>
  );
}
