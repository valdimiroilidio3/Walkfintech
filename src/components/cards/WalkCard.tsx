"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { useReducedMotion } from "framer-motion";
import {
  getCardVariantSpec,
  WALK_BRAND_TOKENS,
} from "@/lib/design-tokens";
import { getCardColorPreset } from "@/lib/card-catalog";
import { isDesktopLiquidPointer } from "@/lib/liquid-cursor-physics";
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
import type { WalkCardLiquidRevealHandle } from "./WalkCardLiquidRevealOverlay";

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
  revealedPan?: string | null;
  revealedCvv?: string | null;
  isNumbersRevealed?: boolean;
  isDemoMode?: boolean;
  minimalFace?: boolean;
  sensorTilt?: { rx: number; ry: number } | null;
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
  revealedPan = null,
  revealedCvv = null,
  isNumbersRevealed = false,
  isDemoMode = false,
  minimalFace,
  sensorTilt = null,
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
  const liquidRevealRef = useRef<WalkCardLiquidRevealHandle | null>(null);
  const [tilt, setTilt] = useState({
    rx: 0,
    ry: 0,
    gx: 50,
    gy: 22,
    px: 0,
    py: 0,
  });

  const canTilt = interactive && !prefersReducedMotion;
  const isHoverActive = Boolean(canTilt && hovered && !flipped);
  const isMutedCard =
    status === "frozen" || status === "cancelled" || isExpired;
  const canLiquidReveal = canTilt && !studioMode && !flipped && !isMutedCard;

  useEffect(() => {
    if (!canLiquidReveal) {
      liquidRevealRef.current?.clearPointer();
    }
  }, [canLiquidReveal]);

  function handlePointerMove(e: PointerEvent<HTMLDivElement>) {
    if (!canTilt || e.pointerType === "touch") return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const ny = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    const centeredX = nx - 0.5;
    const centeredY = ny - 0.5;

    // Restrained, precision 3D hover tilt that preserves 100% number legibility
    const maxRx = showcase ? 4.5 : WALK_BRAND_TOKENS.depth3d.maxTiltXDeg;
    const maxRy = showcase ? 6 : WALK_BRAND_TOKENS.depth3d.maxTiltYDeg;
    const parallaxScale = showcase ? 0.7 : 1;

    setHovered(true);
    setTilt({
      rx: Number((-centeredY * maxRx * 2).toFixed(2)),
      ry: Number((centeredX * maxRy * 2).toFixed(2)),
      gx: Math.round(nx * 100),
      gy: Math.round(ny * 100),
      px: Number(
        (
          -centeredX *
          WALK_BRAND_TOKENS.depth3d.parallaxArtworkPx *
          2 *
          parallaxScale
        ).toFixed(2)
      ),
      py: Number(
        (
          -centeredY *
          WALK_BRAND_TOKENS.depth3d.parallaxArtworkPx *
          2 *
          parallaxScale
        ).toFixed(2)
      ),
    });

    if (canLiquidReveal && isDesktopLiquidPointer(e.pointerType)) {
      liquidRevealRef.current?.setPointer(nx, ny);
    }
  }

  function handlePointerEnter(e: PointerEvent<HTMLDivElement>) {
    if (!canTilt || e.pointerType === "touch") return;
    setHovered(true);
    if (canLiquidReveal && isDesktopLiquidPointer(e.pointerType)) {
      const rect = e.currentTarget.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const nx = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
        const ny = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
        liquidRevealRef.current?.setPointer(nx, ny);
      }
    }
  }

  function handlePointerLeave() {
    setHovered(false);
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 22, px: 0, py: 0 });
    liquidRevealRef.current?.clearPointer();
  }

  const activeSensorRx =
    !prefersReducedMotion && sensorTilt ? sensorTilt.rx : 0;
  const activeSensorRy =
    !prefersReducedMotion && sensorTilt ? sensorTilt.ry : 0;
  const hasActiveSensor = Boolean(!prefersReducedMotion && sensorTilt && !hovered);
  const effectiveGx = hasActiveSensor
    ? Math.min(88, Math.max(12, 50 + activeSensorRy * 4))
    : tilt.gx;
  const effectiveGy = hasActiveSensor
    ? Math.min(88, Math.max(12, 22 - activeSensorRx * 3.5))
    : tilt.gy;
  const liftY =
    canTilt && hovered
      ? -(showcase ? 4 : WALK_BRAND_TOKENS.depth3d.hoverLiftPx)
      : 0;
  const rotateY =
    (canTilt ? tilt.ry : 0) + activeSensorRy + (flipped ? 180 : 0);
  const rotateX = (canTilt ? tilt.rx : 0) + activeSensorRx;

  const cardShadow = isLightSurface
    ? hovered && canTilt
      ? "0 32px 62px -18px rgba(0, 35, 24, 0.28), 0 12px 24px -8px rgba(0, 35, 24, 0.16)"
      : WALK_BRAND_TOKENS.shadows.cardLight
    : hovered && canTilt
      ? "0 38px 74px -18px rgba(0, 0, 0, 0.72), 0 14px 28px -10px rgba(0, 0, 0, 0.48)"
      : showcase
        ? "0 30px 60px -18px rgba(0, 0, 0, 0.68), 0 10px 22px -8px rgba(0, 0, 0, 0.44)"
        : WALK_BRAND_TOKENS.shadows.cardDark;

  const thicknessSlices = showcase
    ? [
        { z: -1.1, opacity: 0.96, color: edgeCoreColor },
        { z: -2.2, opacity: 0.92, color: isLightSurface ? "#C8D3CD" : "#27352F" },
        { z: -3.3, opacity: 0.88, color: edgeCoreColor },
        { z: -4.4, opacity: 0.82, color: isLightSurface ? "#9DAFA6" : "#070B09" },
      ]
    : [{ z: -WALK_BRAND_TOKENS.depth3d.edgeThicknessPx, opacity: 0.92, color: edgeCoreColor }];

  return (
    <div
      data-walk-card="true"
      data-variant={spec.id}
      data-showcase={showcase ? "true" : "false"}
      data-flipped={flipped ? "true" : "false"}
      data-reduced-motion={prefersReducedMotion ? "true" : "false"}
      className={cn(
        "relative select-none mx-auto max-w-full touch-pan-y",
        studioMode
          ? "w-full"
          : showcase
            ? "w-[min(100%,460px)] sm:w-[min(100%,490px)] lg:w-[min(100%,515px)]"
            : compact
              ? "w-[min(100%,380px)]"
              : "w-[min(100%,410px)]",
        className
      )}
      style={{
        perspective: `${showcase ? 1200 : WALK_BRAND_TOKENS.depth3d.perspectivePx}px`,
      }}
      onPointerMove={handlePointerMove}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onPointerCancel={handlePointerLeave}
    >
      {/* Grounded contact shadow */}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-x-5 rounded-full transition-transform duration-200 ease-out",
          showcase ? "-bottom-4 h-7" : "-bottom-2.5 h-6"
        )}
        style={{
          background: isLightSurface
            ? "radial-gradient(ellipse at center, rgba(0, 32, 22, 0.25) 0%, rgba(0, 32, 22, 0.07) 58%, transparent 80%)"
            : "radial-gradient(ellipse at center, rgba(0, 0, 0, 0.68) 0%, rgba(0, 0, 0, 0.30) 52%, transparent 78%)",
          filter: showcase ? "blur(14px)" : "blur(10px)",
          transform: `translate3d(${-tilt.ry * 0.7}px, ${
            (hovered && canTilt ? 5 : 0) + tilt.rx * 0.35
          }px, 0) scaleX(${hovered && canTilt ? 0.94 : 0.97})`,
        }}
      />

      {/* Subtle surface-tinted ambient floor bounce */}
      {showcase && (
        <div
          aria-hidden="true"
          data-testid="walk-card-ambient-reflection"
          className="pointer-events-none absolute -inset-x-4 -bottom-5 h-9 rounded-full opacity-40"
          style={{
            background: `radial-gradient(ellipse at ${tilt.gx}% 50%, ${edgeCoreColor} 0%, transparent 72%)`,
            filter: "blur(20px)",
          }}
        />
      )}

      {/* Desktop Fine-Pointer Synchronized Liquid Rim Halo (zero CSS blur-2xl/3xl) */}
      {canLiquidReveal && (
        <div
          aria-hidden="true"
          data-testid="walk-card-liquid-perimeter"
          className={cn(
            "pointer-events-none absolute -inset-[2px] rounded-[20px] hidden [@media(hover:hover)_and_(pointer:fine)]:block transition-opacity duration-300",
            hovered ? "opacity-90" : "opacity-0"
          )}
          style={{
            background: isLightSurface
              ? `radial-gradient(240px circle at ${tilt.gx}% ${tilt.gy}%, rgba(0, 168, 84, 0.55) 0%, rgba(101, 212, 153, 0.22) 45%, transparent 72%)`
              : `radial-gradient(260px circle at ${tilt.gx}% ${tilt.gy}%, rgba(101, 242, 168, 0.65) 0%, rgba(0, 168, 84, 0.28) 46%, transparent 74%)`,
            transform: `translateY(${liftY}px) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`,
          }}
        />
      )}

      {/* 3D Physical Card Container (steady at rest, subtle tilt on hover only) */}
      <div className="w-full [transform-style:preserve-3d]">
        {/* 3D Rotating Physical Card Assembly */}
        <div
          className={cn(
            "relative aspect-[1.586/1] w-full [transform-style:preserve-3d]",
            prefersReducedMotion
              ? "transition-none"
              : hovered
                ? "transition-transform duration-150 ease-out"
                : "transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
            isMutedCard && "saturate-50 opacity-85"
          )}
          style={{
            borderRadius: WALK_BRAND_TOKENS.radii.card,
            transform: `translateY(${liftY}px) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`,
            boxShadow: cardShadow,
          }}
        >
          {/* Multi-layer machined metallic lateral slab thickness (tactile 3D physical edge) */}
          {thicknessSlices.map((slice, idx) => (
            <div
              key={slice.z}
              aria-hidden="true"
              data-3d-thickness={idx === 0 ? "true" : undefined}
              className="pointer-events-none absolute inset-0 rounded-[inherit]"
              style={{
                backgroundColor: slice.color,
                transform: `translateZ(${slice.z}px)`,
                opacity: slice.opacity,
                backfaceVisibility: "hidden",
                WebkitBackfaceVisibility: "hidden",
              }}
            />
          ))}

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
            revealedPan={revealedPan}
            revealedCvv={revealedCvv}
            isNumbersRevealed={isNumbersRevealed}
            isDemoMode={isDemoMode}
            minimalFace={minimalFace}
            compact={compact}
            showcase={showcase}
            hideLabel={showcase || studioMode || Boolean(minimalFace)}
            living={isHoverActive}
            interactive={canTilt}
            specularX={effectiveGx}
            specularY={effectiveGy}
            parallaxX={canTilt ? tilt.px : 0}
            parallaxY={canTilt ? tilt.py : 0}
            liquidRevealRef={liquidRevealRef}
            liquidRevealEnabled={canLiquidReveal}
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
            revealedPan={revealedPan}
            revealedCvv={revealedCvv}
            isNumbersRevealed={isNumbersRevealed}
            minimalFace={minimalFace}
            compact={compact}
            showcase={showcase}
            hideLabel={showcase || studioMode || Boolean(minimalFace)}
            living={false}
            interactive={false}
          />
        </div>
      </div>
    </div>
  );
}
