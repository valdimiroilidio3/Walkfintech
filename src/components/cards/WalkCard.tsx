"use client";

import { useState, type MouseEvent } from "react";
import { useReducedMotion } from "framer-motion";
import {
  getCardVariantSpec,
  WALK_BRAND_TOKENS,
} from "@/lib/design-tokens";
import { getCardColorPreset } from "@/lib/card-catalog";
import type {
  CardAccent,
  CardColorPreset,
  CardCustomIcon,
  CardCustomIconPosition,
  CardFunction,
  CardKind,
  CardMaterial,
  CardNetwork,
  CardPlanTier,
  CardStatus,
  CardStudioDesign,
  CardTier,
  CurrencyCode,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import { WalkCardFace } from "./WalkCardFace";

export interface WalkCardProps {
  tier: CardTier;
  material: CardMaterial;
  accent: CardAccent;
  holderName: string;
  last4: string;
  expiryDisplay: string;
  label?: string;
  status?: CardStatus;
  isExpired?: boolean;
  currency?: CurrencyCode;
  kind?: CardKind;
  network?: CardNetwork;
  cardFunction?: CardFunction;
  planTier?: CardPlanTier;
  colorPreset?: CardColorPreset;
  customText?: string | null;
  customIcon?: CardCustomIcon | null;
  customIconPosition?: CardCustomIconPosition;
  customImageData?: string | null;
  customImageOpacity?: number;
  studioDesign?: CardStudioDesign | null;
  studioMode?: boolean;
  showcase?: boolean;
  contactlessEnabled?: boolean;
  disposableUsesCount?: number;
  interactive?: boolean;
  flipped?: boolean;
  maskSensitive?: boolean;
  compact?: boolean;
  className?: string;
}

/**
 * Flagship 3D WALK Bank Card Component.
 * Combines pure CSS 3D perspective, subtle physical lateral edge thickness,
 * coherent front & back faces, dynamic contact + projected shadows, controlled
 * pointer-reactive specular reflections, internal artwork parallax, and strict
 * `prefers-reduced-motion` accessibility compliance — without heavy WebGL bloat.
 */
export function WalkCard({
  tier,
  material,
  accent,
  holderName,
  last4,
  expiryDisplay,
  label,
  status = "active",
  isExpired = false,
  currency,
  kind = "physical",
  network,
  cardFunction = "debit",
  planTier,
  colorPreset,
  customText,
  customIcon,
  customIconPosition = "top-right",
  customImageData,
  customImageOpacity = 85,
  studioDesign,
  studioMode = false,
  showcase = false,
  contactlessEnabled = true,
  disposableUsesCount = 0,
  interactive = true,
  flipped = false,
  maskSensitive = false,
  compact = false,
  className,
}: WalkCardProps) {
  const prefersReducedMotion = useReducedMotion();
  const effectiveColorPreset = studioDesign?.colorPreset ?? colorPreset;
  const spec = getCardVariantSpec(tier);
  const preset = getCardColorPreset(effectiveColorPreset);
  const isLightSurface = preset ? preset.isLightSurface : spec.isLightSurface;
  const edgeCoreColor = preset ? preset.edgeCoreColor : spec.edgeCoreColor;

  const [hovered, setHovered] = useState(false);
  const [tilt, setTilt] = useState({
    rx: 0,
    ry: 0,
    gx: 50,
    gy: 22,
    px: 0,
    py: 0,
  });

  const canTilt = interactive && !prefersReducedMotion;
  const isMutedCard =
    status === "frozen" || status === "cancelled" || isExpired;

  function handleMouseMove(e: MouseEvent<HTMLDivElement>) {
    if (!canTilt) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const ny = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    const centeredX = nx - 0.5;
    const centeredY = ny - 0.5;

    const tiltScale = showcase ? 0.55 : 1;
    setTilt({
      rx: Number(
        (-centeredY * WALK_BRAND_TOKENS.depth3d.maxTiltXDeg * 2 * tiltScale).toFixed(2)
      ),
      ry: Number(
        (centeredX * WALK_BRAND_TOKENS.depth3d.maxTiltYDeg * 2 * tiltScale).toFixed(2)
      ),
      gx: Math.round(nx * 100),
      gy: Math.round(ny * 100),
      px: Number(
        (-centeredX * WALK_BRAND_TOKENS.depth3d.parallaxArtworkPx * 2 * tiltScale).toFixed(2)
      ),
      py: Number(
        (-centeredY * WALK_BRAND_TOKENS.depth3d.parallaxArtworkPx * 2 * tiltScale).toFixed(2)
      ),
    });
  }

  function handleMouseEnter() {
    if (!canTilt) return;
    setHovered(true);
  }

  function handleMouseLeave() {
    setHovered(false);
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 22, px: 0, py: 0 });
  }

  const liftY = canTilt && hovered ? -WALK_BRAND_TOKENS.depth3d.hoverLiftPx : 0;
  const rotateY = (canTilt ? tilt.ry : 0) + (flipped ? 180 : 0);
  const rotateX = canTilt ? tilt.rx : 0;

  const cardShadow = isLightSurface
    ? hovered && canTilt
      ? WALK_BRAND_TOKENS.shadows.cardElevatedLight
      : WALK_BRAND_TOKENS.shadows.cardLight
    : hovered && canTilt
      ? WALK_BRAND_TOKENS.shadows.cardElevatedDark
      : WALK_BRAND_TOKENS.shadows.cardDark;

  return (
    <div
      data-walk-card="true"
      data-variant={spec.id}
      data-showcase={showcase ? "true" : "false"}
      data-flipped={flipped ? "true" : "false"}
      data-reduced-motion={prefersReducedMotion ? "true" : "false"}
      className={cn(
        "relative select-none mx-auto max-w-full",
        studioMode
          ? "w-full"
          : showcase
            ? "w-[min(100%,460px)] sm:w-[min(100%,490px)] lg:w-[min(100%,510px)]"
            : compact
              ? "w-[min(100%,380px)]"
              : "w-[min(100%,410px)]",
        className
      )}
      style={{ perspective: `${WALK_BRAND_TOKENS.depth3d.perspectivePx}px` }}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {/* Projected contact shadow beneath the physical card */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-4 -bottom-2.5 h-6 rounded-full transition-transform duration-300 ease-out"
        style={{
          background: isLightSurface
            ? "rgba(0, 42, 30, 0.16)"
            : "rgba(0, 0, 0, 0.45)",
          filter: "blur(10px)",
          transform: `translate3d(${-tilt.ry * 0.45}px, ${hovered && canTilt ? 4 : 0}px, 0) scaleX(${
            hovered && canTilt ? 0.94 : 0.97
          })`,
        }}
      />

      {/* 3D Rotating Physical Card Assembly */}
      <div
        className={cn(
          "relative aspect-[1.586/1] w-full [transform-style:preserve-3d]",
          prefersReducedMotion
            ? "transition-none"
            : "transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
          isMutedCard && "saturate-50 opacity-85"
        )}
        style={{
          borderRadius: WALK_BRAND_TOKENS.radii.card,
          transform: `translateY(${liftY}px) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`,
          boxShadow: cardShadow,
        }}
      >
        {/* Subtle physical lateral core thickness slab (creates tactile edge depth) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit]"
          style={{
            backgroundColor: edgeCoreColor,
            transform: `translateZ(-${WALK_BRAND_TOKENS.depth3d.edgeThicknessPx}px)`,
            opacity: 0.92,
          }}
        />

        {/* FRONT FACE */}
        <WalkCardFace
          side="front"
          spec={spec}
          material={material}
          accent={accent}
          holderName={holderName}
          last4={last4}
          expiryDisplay={expiryDisplay}
          label={label}
          status={status}
          isExpired={isExpired}
          currency={currency}
          kind={kind}
          network={network}
          cardFunction={cardFunction}
          planTier={planTier}
          colorPreset={colorPreset}
          customText={customText}
          customIcon={customIcon}
          customIconPosition={customIconPosition}
          customImageData={customImageData}
          customImageOpacity={customImageOpacity}
          studioDesign={studioDesign}
          contactlessEnabled={contactlessEnabled}
          disposableUsesCount={disposableUsesCount}
          maskSensitive={maskSensitive}
          compact={compact}
          showcase={showcase}
          hideLabel={showcase || studioMode}
          interactive={canTilt}
          specularX={tilt.gx}
          specularY={tilt.gy}
          parallaxX={canTilt ? tilt.px : 0}
          parallaxY={canTilt ? tilt.py : 0}
        />

        {/* BACK FACE */}
        <WalkCardFace
          side="back"
          spec={spec}
          material={material}
          accent={accent}
          holderName={holderName}
          last4={last4}
          expiryDisplay={expiryDisplay}
          label={label}
          status={status}
          isExpired={isExpired}
          currency={currency}
          kind={kind}
          network={network}
          cardFunction={cardFunction}
          planTier={planTier}
          colorPreset={colorPreset}
          studioDesign={studioDesign}
          contactlessEnabled={contactlessEnabled}
          disposableUsesCount={disposableUsesCount}
          maskSensitive={maskSensitive}
          compact={compact}
          showcase={showcase}
          hideLabel={showcase || studioMode}
          interactive={false}
        />
      </div>
    </div>
  );
}
