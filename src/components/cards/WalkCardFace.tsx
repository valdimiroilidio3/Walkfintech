import type { RefObject } from "react";
import {
  WALK_BRAND_EMBLEM_PATH,
  WalkBrandMark,
} from "@/components/brand/WalkBrandMark";
import { WalkLogo } from "@/components/brand/WalkLogo";
import { WalkCardArtwork } from "./WalkCardArtwork";
import { WalkCardChip } from "./WalkCardChip";
import {
  WalkCardLiquidRevealOverlay,
  type WalkCardLiquidRevealHandle,
} from "./WalkCardLiquidRevealOverlay";
import {
  WalkCardCustomIconMark,
  WalkCardFullImageLayer,
  WalkCardNetworkBadge,
  WalkCardStudioOverlayLayers,
  WalkCardStudioPatternLayer,
} from "./WalkCardCustomLayers";
import {
  CARD_PLAN_CATALOG,
  getCardColorPreset,
} from "@/lib/card-catalog";
import { resolveWatermarkLayer } from "@/lib/card-studio";
import {
  CARD_MATERIAL_META,
  type WalkCardVariantSpec,
} from "@/lib/design-tokens";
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
  CurrencyCode,
} from "@/lib/types";
import { cn } from "@/lib/utils";

export interface WalkCardFaceProps {
  side: "front" | "back";
  spec: WalkCardVariantSpec;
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
  disposableUsesCount?: number;
  contactlessEnabled?: boolean;
  maskSensitive?: boolean;
  revealedPan?: string | null;
  revealedCvv?: string | null;
  isNumbersRevealed?: boolean;
  isDemoMode?: boolean;
  minimalFace?: boolean;
  compact?: boolean;
  showcase?: boolean;
  hideLabel?: boolean;
  living?: boolean;
  interactive?: boolean;
  specularX?: number;
  specularY?: number;
  parallaxX?: number;
  parallaxY?: number;
  liquidRevealRef?: RefObject<WalkCardLiquidRevealHandle | null>;
  liquidRevealEnabled?: boolean;
}

/**
 * Coherent Front and Back physical faces for every WALK card edition, color preset,
 * plan tier, network (Visa / Mastercard), debit/credit function, and personalization layer.
 * Never generates or displays real full PANs or plaintext CVVs.
 */
export function WalkCardFace({
  side,
  spec,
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
  disposableUsesCount = 0,
  contactlessEnabled = true,
  maskSensitive = false,
  revealedPan = null,
  revealedCvv = null,
  isNumbersRevealed = false,
  isDemoMode = false,
  minimalFace,
  compact = false,
  showcase = false,
  hideLabel = false,
  living = false,
  interactive = true,
  specularX = 50,
  specularY = 22,
  parallaxX = 0,
  parallaxY = 0,
  liquidRevealRef,
  liquidRevealEnabled = false,
}: WalkCardFaceProps) {
  const effectiveColorPreset = studioDesign?.colorPreset ?? colorPreset;
  const effectivePlanTier = studioDesign?.planTier ?? planTier;
  const effectiveMaterial = studioDesign?.material ?? material;
  const effectiveNetwork = studioDesign?.network ?? network;
  const effectiveCardFunction = studioDesign?.cardFunction ?? cardFunction;
  const effectiveImageData =
    studioDesign !== undefined && studioDesign !== null
      ? studioDesign.imageLayer?.imageData ?? null
      : customImageData;
  const effectiveImageOpacity =
    studioDesign?.imageLayer?.opacity ?? customImageOpacity;
  const effectiveImageScale = studioDesign?.imageLayer?.scale ?? 1;
  const effectiveImageOffsetX = studioDesign?.imageLayer?.offsetX ?? 0;
  const effectiveImageOffsetY = studioDesign?.imageLayer?.offsetY ?? 0;
  const effectiveWatermark = resolveWatermarkLayer(studioDesign?.watermarkLayer);

  const preset = getCardColorPreset(effectiveColorPreset);
  const hasFullImage = Boolean(
    effectiveImageData && effectiveImageData.trim().length > 0
  );
  const useStudioOverlay = Boolean(studioDesign);

  // Merge colorPreset styling over the base variant spec when selected
  const effectiveIsLight = hasFullImage
    ? false
    : preset
      ? preset.isLightSurface
      : spec.isLightSurface;
  const surfaceGradient = preset ? preset.surfaceGradient : spec.surfaceGradient;
  const backGradient = preset ? preset.backGradient : spec.backGradient;
  const borderColor = preset ? preset.borderColor : spec.borderColor;
  const topHighlightColor = preset ? preset.topHighlightColor : spec.topHighlightColor;
  const specularColor = preset ? preset.specularColor : spec.specularColor;
  const chipFinish = preset ? preset.chipFinish : spec.chipFinish;
  const textPrimary = hasFullImage
    ? "#FFFFFF"
    : preset
      ? preset.textPrimary
      : spec.textPrimary;
  const textSecondary = hasFullImage
    ? "rgba(244, 250, 246, 0.88)"
    : preset
      ? preset.textSecondary
      : spec.textSecondary;
  const textMuted = hasFullImage
    ? "rgba(220, 236, 226, 0.74)"
    : preset
      ? preset.textMuted
      : spec.textMuted;

  const sheenOpacity = CARD_MATERIAL_META[effectiveMaterial]?.sheenOpacity ?? 0.72;
  const isMinimalFace = minimalFace ?? showcase;
  const visibleLast4 = maskSensitive ? "••••" : last4;
  const visibleExpiry = maskSensitive ? "••/••" : expiryDisplay;
  const hasAuthorizedPan = Boolean(
    !maskSensitive && revealedPan && revealedPan.trim().length > 0
  );
  const showIllustrative16Digits = Boolean(
    isNumbersRevealed && !maskSensitive && !hasAuthorizedPan
  );
  const authorizedPanDisplay = hasAuthorizedPan
    ? revealedPan!.trim()
    : showIllustrative16Digits
      ? isDemoMode
        ? `4242 4242 4242 ${visibleLast4}`
        : "4000 0000 0000 0000"
      : `•••• •••• •••• ${visibleLast4}`;
  const authorizedCvvDisplay =
    !maskSensitive && revealedCvv && revealedCvv.trim().length > 0
      ? `CVV ${revealedCvv.trim()}`
      : "CVV •••";
  const showDemoRevealIndicator = showIllustrative16Digits;
  const demoRevealLabel = isDemoMode
    ? "Demo · Referência visual"
    : "Referência visual";

  const kindBadge =
    kind === "disposable"
      ? "DESCARTÁVEL"
      : kind === "virtual"
        ? "VIRTUAL"
        : "FÍSICO";

  const planBadge = effectivePlanTier
    ? CARD_PLAN_CATALOG[effectivePlanTier].name.toUpperCase()
    : spec.badgeText;

  const isMetallicMaterial =
    effectiveMaterial === "brushed_metal" ||
    effectiveMaterial === "matte_titanium" ||
    effectiveMaterial === "platinum_plated";

  if (side === "back") {
    const isPhysicalCard = kind === "physical";
    const isDisposableCard = kind === "disposable";

    return (
      <div
        data-card-side="back"
        data-card-variant={spec.id}
        data-card-kind={kind}
        data-card-material={effectiveMaterial}
        data-color-preset={effectiveColorPreset ?? undefined}
        className="absolute inset-0 overflow-hidden rounded-[inherit] flex flex-col justify-between font-sans [backface-visibility:hidden]"
        style={{
          background: backGradient,
          border: `1px solid ${borderColor}`,
          color: textPrimary,
          backfaceVisibility: "hidden",
          WebkitBackfaceVisibility: "hidden",
          transform: "rotateY(180deg)",
        }}
      >
        {/* Subtle material micro-texture & finish matching the front */}
        <WalkCardArtwork
          variant={spec.id}
          material={effectiveMaterial}
          accent={accent}
          parallaxX={0}
          parallaxY={0}
        />

        {/* Subtle top rim highlight matching the front */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px z-10"
          style={{
            background: `linear-gradient(90deg, transparent, ${topHighlightColor}, transparent)`,
          }}
        />

        {/* Metallic inner specular rim for metal/titanium/platinum editions */}
        {isMetallicMaterial && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-[1px] rounded-[inherit] z-10"
            style={{
              boxShadow: effectiveIsLight
                ? "inset 0 1px 0 rgba(255,255,255,0.65), inset 0 -1px 0 rgba(0,35,24,0.12)"
                : "inset 0 1px 0 rgba(255,255,255,0.22), inset 0 -1px 0 rgba(0,0,0,0.45)",
            }}
          />
        )}

        {/* Top header strip */}
        <div className="relative z-10 px-5 sm:px-6 pt-3.5 flex items-center justify-between text-[9px] font-mono uppercase tracking-[0.16em]">
          <span style={{ color: textMuted }}>
            {planBadge}
            {effectiveNetwork
              ? ` · ${effectiveNetwork.toUpperCase()} ${effectiveCardFunction === "credit" ? "CRÉDITO" : "DÉBITO"}`
              : ""}
          </span>
          <span style={{ color: textMuted }}>
            {kindBadge}
            {currency ? ` · ${currency}` : ""}
          </span>
        </div>

        {/* Physical-only: Recessed Brushed Magnetic Stripe */}
        {isPhysicalCard ? (
          <div
            aria-hidden="true"
            data-testid="walk-card-back-magstripe"
            className="relative z-10 mt-2 h-9 sm:h-10 w-full"
            style={{
              background: effectiveIsLight
                ? "linear-gradient(180deg, #1E2723 0%, #111614 55%, #1A231F 100%)"
                : "linear-gradient(180deg, #060807 0%, #0D110F 50%, #050706 100%)",
              borderTop: "1px solid rgba(255,255,255,0.08)",
              borderBottom: "1px solid rgba(255,255,255,0.1)",
              boxShadow: "inset 0 2px 4px rgba(0,0,0,0.45)",
            }}
          />
        ) : null}

        {/* Back middle & footer */}
        <div className="relative z-10 px-5 sm:px-6 py-3 flex-1 flex flex-col justify-between gap-2.5">
          {isPhysicalCard ? (
            /* Physical Card: Signature Strip + Protected CVV */
            <div className="flex items-center justify-between gap-2.5">
              <div
                data-testid="walk-card-back-signature"
                className="h-8 flex-1 rounded-md px-3 flex items-center justify-between overflow-hidden"
                style={{
                  background: effectiveIsLight
                    ? "rgba(0, 51, 40, 0.08)"
                    : "rgba(255, 255, 255, 0.12)",
                  border: `1px solid ${borderColor}`,
                }}
              >
                <span
                  className="truncate text-[9.5px] font-mono tracking-[0.14em]"
                  style={{ color: textSecondary }}
                >
                  ASSINATURA AUTORIZADA · WALK
                </span>
              </div>

              <div
                data-testid="walk-card-back-cvv"
                className="h-8 px-3 rounded-md flex items-center gap-1.5 font-mono text-xs font-semibold shrink-0 tabular-nums motion-safe:transition-[opacity,filter] motion-safe:duration-200"
                style={{
                  background: effectiveIsLight
                    ? "#003328"
                    : "rgba(255, 255, 255, 0.14)",
                  color: "#FFFFFF",
                  border: `1px solid ${borderColor}`,
                }}
              >
                <span className="text-[9px] uppercase tracking-[0.12em] opacity-75">
                  CVV
                </span>
                <span>{authorizedCvvDisplay}</span>
              </div>
            </div>
          ) : (
            /* Virtual / Disposable Card: Clean Digital Security Module (no magstripe, no signature) */
            <div
              data-testid="walk-card-back-digital-panel"
              className="my-auto rounded-lg px-3.5 py-2.5 flex items-center justify-between gap-3"
              style={{
                background: effectiveIsLight
                  ? "rgba(0, 51, 40, 0.07)"
                  : "rgba(255, 255, 255, 0.09)",
                border: `1px solid ${borderColor}`,
              }}
            >
              <div className="min-w-0">
                <p
                  className="text-[9px] font-mono uppercase tracking-[0.14em]"
                  style={{ color: textMuted }}
                >
                  {isDisposableCard ? "Uso único" : "Cartão digital"}
                </p>
                <p
                  className="truncate text-[10.5px] font-mono tracking-[0.1em] mt-0.5"
                  style={{ color: textSecondary }}
                >
                  {isDisposableCard
                    ? `AUTO-ROTAÇÃO · ${disposableUsesCount} REGENERAÇÕES`
                    : "PROTEÇÃO DIGITAL · 3D SECURE"}
                </p>
              </div>

              <div
                data-testid="walk-card-back-cvv"
                className="h-8 px-3 rounded-md flex items-center gap-1.5 font-mono text-xs font-semibold shrink-0 tabular-nums motion-safe:transition-[opacity,filter] motion-safe:duration-200"
                style={{
                  background: effectiveIsLight
                    ? "#003328"
                    : "rgba(255, 255, 255, 0.14)",
                  color: "#FFFFFF",
                  border: `1px solid ${borderColor}`,
                }}
              >
                <span className="text-[9px] uppercase tracking-[0.12em] opacity-75">
                  CVV
                </span>
                <span>{authorizedCvvDisplay}</span>
              </div>
            </div>
          )}

          <div className="flex items-end justify-between gap-3">
            <p
              className="text-[9.5px] font-mono uppercase tracking-[0.14em]"
              style={{ color: textMuted }}
            >
              {isDemoMode
                ? "Cartão demo · uso ilustrativo"
                : "WALK · ambiente seguro"}
            </p>
            <div className="flex items-center gap-2 shrink-0">
              {effectiveNetwork && (
                <WalkCardNetworkBadge
                  network={effectiveNetwork}
                  isLightSurface={effectiveIsLight}
                  compact
                  labelColor={textSecondary}
                />
              )}
              <WalkBrandMark
                variant="card"
                size={20}
                decorative
                className="opacity-75 shrink-0"
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // FRONT FACE
  return (
    <div
      data-card-side="front"
      data-card-variant={spec.id}
      data-card-kind={kind}
      data-card-material={effectiveMaterial}
      data-color-preset={effectiveColorPreset ?? undefined}
      className={cn(
        "absolute inset-0 overflow-hidden rounded-[inherit] flex flex-col justify-between font-sans [backface-visibility:hidden] [container-type:inline-size]",
        showcase
          ? "p-5 sm:p-7"
          : compact
            ? "p-4 sm:p-5"
            : "p-5 sm:p-6"
      )}
      style={{
        background: surfaceGradient,
        border: `1px solid ${borderColor}`,
        color: textPrimary,
        backfaceVisibility: "hidden",
        WebkitBackfaceVisibility: "hidden",
        transform: "rotateY(0deg)",
      }}
    >
      {/* Integrated bespoke edition artwork + subtle material micro-texture */}
      <WalkCardArtwork
        variant={spec.id}
        material={effectiveMaterial}
        accent={accent}
        parallaxX={parallaxX}
        parallaxY={parallaxY}
      />

      {/* Sculpted WALK emblem watermark — dead-centered (50%, 50%) by default, movable/editable in Card Studio */}
      {!hasFullImage && effectiveWatermark.visible && (
        <div
          aria-hidden="true"
          data-testid="walk-card-brand-watermark"
          data-watermark-x={effectiveWatermark.x}
          data-watermark-y={effectiveWatermark.y}
          data-watermark-scale={effectiveWatermark.scale}
          className="pointer-events-none absolute z-[2] select-none flex items-center justify-center"
          style={{
            left: `${effectiveWatermark.x}%`,
            top: `${effectiveWatermark.y}%`,
            height: `${Math.round(62 * effectiveWatermark.scale)}%`,
            aspectRatio: "260 / 300",
            opacity:
              (effectiveIsLight ? 0.085 : 0.115) *
              (effectiveWatermark.opacity / 100),
            transform: `translate3d(calc(-50% + ${(parallaxX * 0.75).toFixed(
              2
            )}px), calc(-50% + ${(parallaxY * 0.75).toFixed(2)}px), 0)`,
          }}
        >
          <svg
            viewBox="70 50 260 300"
            preserveAspectRatio="xMidYMid meet"
            fill="none"
            className="h-full w-full"
          >
            {/* Subtle recessed deboss depth offset */}
            {!effectiveIsLight && (
              <path
                d={WALK_BRAND_EMBLEM_PATH}
                fill="#000000"
                fillOpacity="0.48"
                fillRule="evenodd"
                clipRule="evenodd"
                transform="translate(0, 3)"
              />
            )}
            <path
              d={WALK_BRAND_EMBLEM_PATH}
              fill={effectiveIsLight ? "#003328" : "#FFFFFF"}
              fillRule="evenodd"
              clipRule="evenodd"
            />
          </svg>
        </div>
      )}

      {/* Full-card custom image or art gallery skin (when configured) */}
      {hasFullImage && effectiveImageData && (
        <WalkCardFullImageLayer
          imageData={effectiveImageData}
          opacity={effectiveImageOpacity}
          scale={effectiveImageScale}
          offsetX={effectiveImageOffsetX}
          offsetY={effectiveImageOffsetY}
          isLightSurface={effectiveIsLight}
        />
      )}

      {/* Card Studio surface pattern overlay (when configured) */}
      {studioDesign && studioDesign.pattern !== "none" && (
        <WalkCardStudioPatternLayer
          pattern={studioDesign.pattern}
          isLightSurface={effectiveIsLight}
        />
      )}

      {/* Legacy static custom icon overlay for center / bottom-left positions (top-right renders inline in header for collision-free alignment) */}
      {!useStudioOverlay && customIcon && customIconPosition !== "top-right" && (
        <WalkCardCustomIconMark
          icon={customIcon}
          position={customIconPosition}
          isLightSurface={effectiveIsLight}
          compact={compact}
        />
      )}

      {/* Studio normalized positioned text & icon layers (when studioDesign is active) */}
      {useStudioOverlay && studioDesign && (
        <WalkCardStudioOverlayLayers
          textLayer={studioDesign.textLayer}
          iconLayer={studioDesign.iconLayer}
          isLightSurface={effectiveIsLight}
        />
      )}

      {/* Desktop Fine-Pointer Strong Organic Liquid Cursor Reveal Layer */}
      {liquidRevealEnabled && (
        <WalkCardLiquidRevealOverlay
          ref={liquidRevealRef}
          variant={effectiveIsLight ? "app-light" : "app-dark"}
          disabled={!liquidRevealEnabled}
          className={cn(
            "z-[7]",
            hasFullImage && "mix-blend-screen opacity-90"
          )}
        />
      )}

      {/* Controlled pointer-reactive specular catchlight (activates subtly on hover only — never constant glare) */}
      {interactive && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-[7] transition-opacity duration-300"
            style={{
              opacity: showcase
                ? living
                  ? sheenOpacity * 0.68
                  : sheenOpacity * 0.24
                : sheenOpacity,
              background: `radial-gradient(circle at ${specularX}% ${specularY}%, ${specularColor} 0%, transparent 58%)`,
            }}
          />
          {showcase && living && (
            <div
              aria-hidden="true"
              data-testid="walk-card-anisotropic-sheen"
              className="pointer-events-none absolute inset-0 z-[7] transition-opacity duration-300"
              style={{
                background: `linear-gradient(${Math.round(
                  115 + (specularX - 50) * 0.35
                )}deg, transparent ${Math.max(
                  12,
                  Math.round(specularX - 28)
                )}%, ${
                  effectiveIsLight
                    ? "rgba(255,255,255,0.32)"
                    : "rgba(255,255,255,0.11)"
                } ${Math.round(specularX)}%, transparent ${Math.min(
                  88,
                  Math.round(specularX + 28)
                )}%)`,
              }}
            />
          )}
        </>
      )}

      {/* Machined top bevel specular hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 z-[8] h-[1.5px]"
        style={{
          background: `linear-gradient(90deg, transparent 4%, ${topHighlightColor} 50%, transparent 96%)`,
        }}
      />

      {/* Sculpted chamfered inner rim reflection (enhanced metallic edge for brushed metal / titanium / platinum) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[8] rounded-[inherit]"
        style={{
          boxShadow: effectiveIsLight
            ? "inset 0 1px 0 rgba(255,255,255,0.95), inset 1px 0 0 rgba(255,255,255,0.55), inset 0 -1.5px 0 rgba(0,51,40,0.12)"
            : isMetallicMaterial
              ? "inset 0 1.5px 0 rgba(255,255,255,0.34), inset 1px 0 0 rgba(255,255,255,0.16), inset 0 -1.5px 0 rgba(0,0,0,0.52)"
              : "inset 0 1px 0 rgba(255,255,255,0.24), inset 1px 0 0 rgba(255,255,255,0.09), inset 0 -1.5px 0 rgba(0,0,0,0.45)",
        }}
      />

      {/* TOP ROW — Pure Sculpted WALK Mark (+ minimal caption only on non-showcase cards) */}
      <div className="relative z-10 flex items-start justify-between gap-2.5">
        <div className="min-w-0">
          {/* Brand lockup: emblem sized to the wordmark's cap height so the two
              read as one mark, not as two competing logos. */}
          <div className="flex items-center gap-2">
            <WalkBrandMark
              variant="card"
              size={showcase ? 22 : compact ? 16 : 18}
              decorative
              className={effectiveIsLight ? "text-[#008542]" : "text-white"}
            />
            <WalkLogo
              variant={effectiveIsLight ? "dark" : "light"}
              size="sm"
              showMark={false}
              className={showcase ? "h-[21px]" : compact ? "h-4" : "h-[18px]"}
            />
          </div>
          {!isMinimalFace && (
            /* Edition label: two tiers instead of one loud line — plan first,
               instrument and currency demoted behind a hairline. */
            <p className="mt-2.5 flex items-center gap-2 min-w-0 text-[8.5px] uppercase">
              <span
                className="shrink-0 font-semibold tracking-[0.2em]"
                style={{ color: textSecondary }}
              >
                {planBadge}
              </span>
              <span
                aria-hidden="true"
                className="h-2 w-px shrink-0 rounded-full"
                style={{ background: textMuted, opacity: 0.4 }}
              />
              <span
                className="truncate font-medium tracking-[0.14em]"
                style={{ color: textMuted }}
              >
                {kindBadge}
                {currency ? ` · ${currency}` : ""}
              </span>
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {kind === "disposable" && status === "active" && (
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider border",
                effectiveIsLight
                  ? "bg-emerald-100 text-emerald-900 border-emerald-300"
                  : "bg-[#19D83F]/20 text-emerald-100 border-[#19D83F]/45"
              )}
            >
              Uso Único
            </span>
          )}
          {kind === "virtual" && status === "active" && !compact && (
            <span
              data-testid="walk-card-virtual-pill"
              className={cn(
                "rounded-full px-2 py-0.5 text-[8.5px] font-semibold uppercase tracking-[0.14em] border",
                effectiveIsLight
                  ? "bg-[#003328]/8 text-[#003328] border-[#003328]/20"
                  : "bg-white/10 text-white/85 border-white/20"
              )}
            >
              Virtual
            </span>
          )}
          {status === "cancelled" && (
            <span className="rounded-full bg-red-600/25 px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider text-red-100 border border-red-400/35">
              Cancelado
            </span>
          )}
          {status !== "cancelled" && isExpired && (
            <span className="rounded-full bg-zinc-700/60 px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider text-zinc-100 border border-white/25">
              Expirado
            </span>
          )}
          {status === "frozen" && !isExpired && (
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider border",
                effectiveIsLight
                  ? "bg-amber-100 text-amber-900 border-amber-300"
                  : "bg-amber-500/25 text-amber-100 border-amber-400/40"
              )}
            >
              Bloqueado
            </span>
          )}

          {/* Refined inline top-right engraved custom icon (aligned with NFC, never overlaps text/digits) */}
          {!useStudioOverlay && customIcon && customIconPosition === "top-right" && (
            <WalkCardCustomIconMark
              icon={customIcon}
              position="top-right"
              isLightSurface={effectiveIsLight}
              compact={compact}
              inline
            />
          )}

          {/* Precision Contactless mark — three concentric waves opening right,
              optically centred against the WALK emblem instead of a faint,
              top-hugging scribble in the corner. */}
          {contactlessEnabled && (
            <span
              data-testid="walk-card-contactless"
              className={cn(
                "inline-flex shrink-0 self-center items-center justify-center",
                showcase
                  ? "h-6 w-6"
                  : compact
                    ? "h-5 w-5"
                    : "h-[22px] w-[22px]"
              )}
              style={{
                color: textPrimary,
                opacity: effectiveIsLight ? 0.58 : 0.72,
              }}
              aria-hidden="true"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-full w-full"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              >
                <path d="M8.2 7.9A5.2 5.2 0 0 1 8.2 16.1" />
                <path d="M10.79 4.59A9.4 9.4 0 0 1 10.79 19.41" />
                <path d="M13.38 1.28A13.6 13.6 0 0 1 13.38 22.72" />
              </svg>
            </span>
          )}
        </div>
      </div>

      {/* MIDDLE ROW — Sculpted Metallic EMV Chip + Consistently Spaced Monospaced Card Number */}
      <div className="relative z-10 flex flex-col gap-2 min-w-0">
        <div className="flex items-center justify-between gap-3 min-w-0">
          <div className="shrink-0">
            <WalkCardChip
              finish={chipFinish}
              compact={compact}
              specularX={specularX}
            />
          </div>
          <div className="min-w-0 text-right">
            <p
              data-testid="walk-card-digits"
              data-pan-revealed={Boolean(!maskSensitive && revealedPan) ? "true" : "false"}
              data-masked={maskSensitive ? "true" : "false"}
              className={cn(
                "font-mono font-semibold tabular-nums whitespace-nowrap min-w-0 motion-safe:transition-[opacity,filter,transform] motion-safe:duration-200",
                maskSensitive && "opacity-85",
                showcase
                  ? "text-sm min-[380px]:text-[15.5px] sm:text-[18.5px] tracking-[0.14em] sm:tracking-[0.2em]"
                  : compact
                    ? "text-[11px] min-[360px]:text-xs sm:text-sm tracking-[0.11em] min-[375px]:tracking-[0.15em] sm:tracking-[0.18em]"
                    : "text-xs min-[375px]:text-sm sm:text-base tracking-[0.14em] sm:tracking-[0.2em]"
              )}
              style={{
                /* Engraved numbering: a vertical metal gradient fills the cut
                   and the lips come from drop-shadow (text-shadow would paint
                   over a background-clipped fill and hollow the digits). */
                backgroundImage: effectiveIsLight
                  ? `linear-gradient(180deg, ${textPrimary} 0%, ${textPrimary} 46%, color-mix(in srgb, ${textPrimary} 78%, transparent) 100%)`
                  : `linear-gradient(180deg, ${textPrimary} 0%, ${textPrimary} 42%, color-mix(in srgb, ${textPrimary} 84%, transparent) 100%)`,
                WebkitBackgroundClip: "text",
                backgroundClip: "text",
                color: "transparent",
                WebkitTextFillColor: "transparent",
                filter: effectiveIsLight
                  ? "drop-shadow(0 0.5px 0 rgba(255, 255, 255, 0.55)) drop-shadow(0 -0.5px 0 rgba(15, 15, 15, 0.2))"
                  : "drop-shadow(0 1px 0 rgba(0, 0, 0, 0.55)) drop-shadow(0 -0.5px 0 rgba(255, 255, 255, 0.14))",
              }}
            >
              {authorizedPanDisplay}
            </p>
            {showDemoRevealIndicator && (
              <p
                data-testid="walk-card-demo-protected-badge"
                className="mt-0.5 text-[9px] font-mono uppercase tracking-[0.14em]"
                style={{ color: textSecondary }}
              >
                {demoRevealLabel}
              </p>
            )}
          </div>
        </div>

        {!useStudioOverlay && customText && customText.trim().length > 0 && (
          <p
            data-testid="walk-card-custom-text"
            className={cn(
              "truncate font-mono uppercase tracking-[0.22em] font-semibold",
              showcase ? "text-[10.5px]" : compact ? "text-[8.5px]" : "text-[10px]"
            )}
            style={{
              color: textSecondary,
              textShadow: effectiveIsLight
                ? "none"
                : "0 1px 2px rgba(0,0,0,0.4)",
            }}
          >
            {customText}
          </p>
        )}
      </div>

      {/* BOTTOM ROW — Clean Single-Line Holder Name, Monospaced Expiry & Pure Payment Network Mark */}
      <div className="relative z-10 flex items-end justify-between gap-3 min-w-0">
        <div className="min-w-0 flex-1">
          {!isMinimalFace && (
            <p
              className="text-[8.5px] font-medium uppercase tracking-[0.18em] truncate"
              style={{ color: textMuted }}
            >
              {hideLabel || !label ? "Titular" : label}
            </p>
          )}
          <p
            data-testid="walk-card-holder"
            className={cn(
              "whitespace-nowrap truncate font-semibold tracking-[0.12em] uppercase leading-tight",
              showcase
                ? "text-xs sm:text-[14px]"
                : compact
                  ? "text-[11px] sm:text-xs mt-0.5"
                  : "text-xs sm:text-[13px] mt-0.5"
            )}
            style={{
              color: textPrimary,
              textShadow: effectiveIsLight
                ? "none"
                : "0 1px 2px rgba(0, 0, 0, 0.25)",
            }}
          >
            {holderName}
          </p>
        </div>

        <div className="flex items-end gap-3.5 sm:gap-4 shrink-0">
          <div className="text-right">
            <p
              className={cn(
                "font-medium uppercase tracking-[0.16em]",
                showcase ? "text-[8.5px] sm:text-[9px]" : "text-[8.5px]"
              )}
              style={{ color: textSecondary }}
            >
              Val.
            </p>
            <p
              data-testid="walk-card-expiry"
              className={cn(
                "font-mono font-semibold tabular-nums mt-0.5 leading-tight",
                showcase ? "text-xs sm:text-[13.5px]" : "text-xs"
              )}
              style={{ color: textPrimary }}
            >
              {visibleExpiry}
            </p>
          </div>

          {effectiveNetwork ? (
            <WalkCardNetworkBadge
              network={effectiveNetwork}
              cardFunction={effectiveCardFunction}
              isLightSurface={effectiveIsLight}
              compact={compact}
              minimal={isMinimalFace}
              labelColor={textSecondary}
            />
          ) : (
            <div
              className="flex h-7 w-7 items-center justify-center rounded-lg"
              style={{
                background: effectiveIsLight
                  ? "rgba(0, 51, 40, 0.08)"
                  : "rgba(255, 255, 255, 0.08)",
                border: `1px solid ${borderColor}`,
              }}
              aria-hidden="true"
            >
              <WalkBrandMark
                variant="card"
                size={16}
                decorative
                className={effectiveIsLight ? "text-[#003328]" : "text-white/90"}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
