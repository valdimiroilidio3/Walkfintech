"use client";

import { WalkCard, type WalkCardProps } from "./WalkCard";

export type WalkCardVisualProps = WalkCardProps;

/**
 * Backwards-compatible adapter preserving existing WalkCardVisual imports
 * across Dashboard, Cards, and public showcases while rendering the upgraded
 * 3D WALK card architecture.
 */
export function WalkCardVisual(props: WalkCardVisualProps) {
  return <WalkCard {...props} />;
}
