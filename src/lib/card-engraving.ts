import type { CSSProperties } from "react";

/** Light card faces (lime, gold, quartz, platinum) vs dark ones (forest, obsidian, pulse). */
export type CardEngravingSurface = "light" | "dark";

/**
 * Engraved card numbering, shared by every card face.
 *
 * One recipe for the app cards, the landing hero and the studio preview, so the
 * three cannot drift apart the way the chip did. Callers keep their own
 * typography (size, tracking, tabular-nums); only the fill and the lips live
 * here.
 *
 * The vertical gradient fills the cut with the card's own ink, and the lips come
 * from `drop-shadow`. `text-shadow` must not be used: it paints behind the
 * glyph but on top of a background-clipped fill, which hollows the digits and
 * lets the card surface show through the letterform.
 */
export function engravedNumberStyle({
  ink,
  surface,
}: {
  /** The card's primary text colour — the ink the digits are cut into. */
  ink: string;
  surface: CardEngravingSurface;
}): CSSProperties {
  return {
    backgroundImage:
      surface === "light"
        ? `linear-gradient(180deg, ${ink} 0%, ${ink} 46%, color-mix(in srgb, ${ink} 78%, transparent) 100%)`
        : `linear-gradient(180deg, ${ink} 0%, ${ink} 42%, color-mix(in srgb, ${ink} 84%, transparent) 100%)`,
    WebkitBackgroundClip: "text",
    backgroundClip: "text",
    color: "transparent",
    WebkitTextFillColor: "transparent",
    filter:
      surface === "light"
        ? "drop-shadow(0 0.5px 0 rgba(255, 255, 255, 0.55)) drop-shadow(0 -0.5px 0 rgba(15, 15, 15, 0.2))"
        : "drop-shadow(0 1px 0 rgba(0, 0, 0, 0.55)) drop-shadow(0 -0.5px 0 rgba(255, 255, 255, 0.14))",
  };
}
