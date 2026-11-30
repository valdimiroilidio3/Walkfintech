"use client";

import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { useReducedMotion } from "framer-motion";
import {
  Compass,
  Crosshair,
  EyeOff,
  Grid2x2,
  Maximize2,
  Move,
  RotateCw,
  Trash2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { WalkCard } from "@/components/cards/WalkCard";
import {
  CARD_RESERVED_ZONES,
  CARD_SAFE_PRINT_AREA,
  clampNumber,
  clampToSafeStudioPosition,
  clampWatermarkPosition,
  resolveWatermarkLayer,
  roundCoord,
  snapWithAlignmentGuides,
} from "@/lib/card-studio";
import type {
  CardRecord,
  CardStudioDesign,
  CurrencyCode,
} from "@/lib/types";
import { cn } from "@/lib/utils";

export type StudioSelectedLayer = "text" | "icon" | "watermark" | null;

export interface CardStudioStageProps {
  card: CardRecord;
  currency?: CurrencyCode;
  design: CardStudioDesign;
  selectedLayer: StudioSelectedLayer;
  onSelectLayer: (layer: StudioSelectedLayer) => void;
  onPreviewChange: (next: CardStudioDesign) => void;
  onCommitChange: (next: CardStudioDesign) => void;
  onAnnounce?: (message: string) => void;
  disabled?: boolean;
}

const ZOOM_LEVELS = [0.85, 1, 1.12, 1.24] as const;

export function CardStudioStage({
  card,
  currency,
  design,
  selectedLayer,
  onSelectLayer,
  onPreviewChange,
  onCommitChange,
  onAnnounce,
  disabled = false,
}: CardStudioStageProps) {
  const prefersReducedMotion = useReducedMotion();
  const overlayRef = useRef<HTMLDivElement | null>(null);

  const [flipped, setFlipped] = useState(false);
  const [zoomIndex, setZoomIndex] = useState<number>(1); // 1.0 (100%)
  const [showGuides, setShowGuides] = useState(false);
  const [sensorSupported, setSensorSupported] = useState(false);
  const [sensorEnabled, setSensorEnabled] = useState(false);
  const [sensorTilt, setSensorTilt] = useState<{ rx: number; ry: number } | null>(
    null
  );
  const [activeGuides, setActiveGuides] = useState<{
    v: number | null;
    h: number | null;
    zoneNotice: string | null;
  }>({ v: null, h: null, zoneNotice: null });

  // Detect optional mobile device-orientation tilt support safely on client
  useEffect(() => {
    if (typeof window === "undefined" || prefersReducedMotion) return;
    const isCoarsePointer = window.matchMedia?.("(pointer: coarse)").matches;
    if (isCoarsePointer && "DeviceOrientationEvent" in window) {
      setSensorSupported(true);
    }
  }, [prefersReducedMotion]);

  // Listen to device orientation strictly when explicitly opted in by user
  useEffect(() => {
    if (!sensorEnabled || prefersReducedMotion || typeof window === "undefined") {
      setSensorTilt(null);
      return;
    }

    const onOrientation = (ev: DeviceOrientationEvent) => {
      if (typeof ev.beta !== "number" || typeof ev.gamma !== "number") return;
      // Neutral holding angle ~42deg beta; clamp gently to ±5.5deg for crisp legibility
      const rx = clampNumber(((ev.beta - 42) / 35) * 5.5, -5.5, 5.5);
      const ry = clampNumber((ev.gamma / 35) * 6.5, -6.5, 6.5);
      setSensorTilt({ rx: Number(rx.toFixed(2)), ry: Number(ry.toFixed(2)) });
    };

    window.addEventListener("deviceorientation", onOrientation);
    return () => {
      window.removeEventListener("deviceorientation", onOrientation);
    };
  }, [sensorEnabled, prefersReducedMotion]);

  async function toggleSensorTilt() {
    if (prefersReducedMotion || typeof window === "undefined") return;
    if (sensorEnabled) {
      setSensorEnabled(false);
      setSensorTilt(null);
      onAnnounce?.("Inclinação por sensor desativada.");
      return;
    }

    const orientationCtor = window.DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<"granted" | "denied">;
    };

    if (typeof orientationCtor?.requestPermission === "function") {
      try {
        const result = await orientationCtor.requestPermission();
        if (result !== "granted") {
          onAnnounce?.(
            "Autorização do sensor de movimento não concedida pelo dispositivo."
          );
          return;
        }
      } catch {
        onAnnounce?.("Não foi possível ativar o sensor de movimento.");
        return;
      }
    }

    setSensorEnabled(true);
    onAnnounce?.("Inclinação subtil por sensor ativada.");
  }

  const [interaction, setInteraction] = useState<{
    mode: "drag" | "resize";
    layer: "text" | "icon" | "watermark";
    startClientX: number;
    startClientY: number;
    originX: number;
    originY: number;
    originScale: number;
    latestDesign: CardStudioDesign;
  } | null>(null);

  const zoom = ZOOM_LEVELS[zoomIndex] ?? 1;
  const zoomPercent = Math.round(zoom * 100);
  const isInteracting = interaction !== null;
  const guidesVisible = !flipped && (showGuides || isInteracting);
  const effectiveWatermark = resolveWatermarkLayer(design.watermarkLayer);
  const hasFullImage = Boolean(
    design.imageLayer?.imageData && design.imageLayer.imageData.trim().length > 0
  );

  function buildMovedDesign(
    base: CardStudioDesign,
    layer: "text" | "icon" | "watermark",
    rawX: number,
    rawY: number
  ): {
    next: CardStudioDesign;
    vGuide: number | null;
    hGuide: number | null;
    avoidedZone: string | null;
  } {
    const snapped = snapWithAlignmentGuides(rawX, rawY);

    if (layer === "watermark") {
      const currentWm = resolveWatermarkLayer(base.watermarkLayer);
      const placed = clampWatermarkPosition(snapped.x, snapped.y);
      return {
        next: {
          ...base,
          watermarkLayer: {
            ...currentWm,
            visible: true,
            x: placed.x,
            y: placed.y,
          },
        },
        vGuide: placed.x === snapped.x ? snapped.verticalGuide : null,
        hGuide: placed.y === snapped.y ? snapped.horizontalGuide : null,
        avoidedZone: null,
      };
    }

    const placed = clampToSafeStudioPosition(snapped.x, snapped.y, layer);

    if (layer === "text" && base.textLayer) {
      return {
        next: {
          ...base,
          textLayer: {
            ...base.textLayer,
            x: placed.x,
            y: placed.y,
          },
        },
        vGuide: placed.x === snapped.x ? snapped.verticalGuide : null,
        hGuide: placed.y === snapped.y ? snapped.horizontalGuide : null,
        avoidedZone: placed.avoidedZone,
      };
    }

    if (layer === "icon" && base.iconLayer) {
      return {
        next: {
          ...base,
          iconLayer: {
            ...base.iconLayer,
            x: placed.x,
            y: placed.y,
          },
        },
        vGuide: placed.x === snapped.x ? snapped.verticalGuide : null,
        hGuide: placed.y === snapped.y ? snapped.horizontalGuide : null,
        avoidedZone: placed.avoidedZone,
      };
    }

    return { next: base, vGuide: null, hGuide: null, avoidedZone: null };
  }

  function startDrag(
    e: ReactPointerEvent<HTMLDivElement>,
    layer: "text" | "icon" | "watermark"
  ) {
    if (disabled || flipped) return;
    e.stopPropagation();
    e.preventDefault();
    onSelectLayer(layer);

    const originX =
      layer === "text"
        ? design.textLayer?.x ?? 50
        : layer === "icon"
          ? design.iconLayer?.x ?? 50
          : effectiveWatermark.x;
    const originY =
      layer === "text"
        ? design.textLayer?.y ?? 64
        : layer === "icon"
          ? design.iconLayer?.y ?? 50
          : effectiveWatermark.y;
    const originScale =
      layer === "watermark"
        ? effectiveWatermark.scale
        : design.iconLayer?.scale ?? 1;

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // jsdom / non-capturable pointer fallback
    }

    setInteraction({
      mode: "drag",
      layer,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX,
      originY,
      originScale,
      latestDesign: design,
    });
  }

  function startIconResize(e: ReactPointerEvent<HTMLButtonElement>) {
    if (disabled || flipped || !design.iconLayer) return;
    e.stopPropagation();
    e.preventDefault();
    onSelectLayer("icon");

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // fallback
    }

    setInteraction({
      mode: "resize",
      layer: "icon",
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX: design.iconLayer.x,
      originY: design.iconLayer.y,
      originScale: design.iconLayer.scale,
      latestDesign: design,
    });
  }

  function startWatermarkResize(e: ReactPointerEvent<HTMLButtonElement>) {
    if (disabled || flipped || !effectiveWatermark.visible) return;
    e.stopPropagation();
    e.preventDefault();
    onSelectLayer("watermark");

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // fallback
    }

    setInteraction({
      mode: "resize",
      layer: "watermark",
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX: effectiveWatermark.x,
      originY: effectiveWatermark.y,
      originScale: effectiveWatermark.scale,
      latestDesign: design,
    });
  }

  function handlePointerMove(e: ReactPointerEvent<HTMLElement>) {
    if (!interaction || !overlayRef.current) return;
    const rect = overlayRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const dxPct = ((e.clientX - interaction.startClientX) / rect.width) * 100;
    const dyPct = ((e.clientY - interaction.startClientY) / rect.height) * 100;

    if (interaction.mode === "resize" && interaction.layer === "icon" && design.iconLayer) {
      const deltaScale = (dxPct + dyPct) * 0.015;
      const nextScale = roundCoord(
        clampNumber(interaction.originScale + deltaScale, 0.65, 1.8)
      );
      const nextDesign: CardStudioDesign = {
        ...design,
        iconLayer: {
          ...design.iconLayer,
          scale: nextScale,
        },
      };
      setInteraction((prev) =>
        prev ? { ...prev, latestDesign: nextDesign } : null
      );
      onPreviewChange(nextDesign);
      return;
    }

    if (interaction.mode === "resize" && interaction.layer === "watermark") {
      const deltaScale = (dxPct + dyPct) * 0.014;
      const nextScale = roundCoord(
        clampNumber(interaction.originScale + deltaScale, 0.55, 1.55)
      );
      const nextDesign: CardStudioDesign = {
        ...design,
        watermarkLayer: {
          ...effectiveWatermark,
          scale: nextScale,
        },
      };
      setInteraction((prev) =>
        prev ? { ...prev, latestDesign: nextDesign } : null
      );
      onPreviewChange(nextDesign);
      return;
    }

    const moved = buildMovedDesign(
      design,
      interaction.layer,
      interaction.originX + dxPct,
      interaction.originY + dyPct
    );
    setActiveGuides({
      v: moved.vGuide,
      h: moved.hGuide,
      zoneNotice: moved.avoidedZone
        ? "Área reservada protegida (chip, marca ou rede)."
        : null,
    });
    setInteraction((prev) =>
      prev ? { ...prev, latestDesign: moved.next } : null
    );
    onPreviewChange(moved.next);
  }

  function handlePointerEnd() {
    if (!interaction) return;
    const finalDesign = interaction.latestDesign;
    setInteraction(null);
    setActiveGuides({ v: null, h: null, zoneNotice: null });
    onCommitChange(finalDesign);
  }

  function handleLayerKeyDown(
    e: ReactKeyboardEvent<HTMLDivElement>,
    layer: "text" | "icon" | "watermark"
  ) {
    if (disabled || flipped) return;
    const step = e.shiftKey ? 5 : 1;

    if (e.key === "Escape") {
      e.preventDefault();
      onSelectLayer(null);
      return;
    }

    if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      removeLayer(layer);
      return;
    }

    if (
      layer === "icon" &&
      design.iconLayer &&
      (e.key === "+" || e.key === "=" || e.key === "-")
    ) {
      e.preventDefault();
      const delta = e.key === "-" ? -0.1 : 0.1;
      const nextScale = roundCoord(
        clampNumber(design.iconLayer.scale + delta, 0.65, 1.8)
      );
      onCommitChange({
        ...design,
        iconLayer: { ...design.iconLayer, scale: nextScale },
      });
      onAnnounce?.(`Tamanho do ícone ajustado para ${Math.round(nextScale * 100)}%.`);
      return;
    }

    if (
      layer === "watermark" &&
      (e.key === "+" || e.key === "=" || e.key === "-")
    ) {
      e.preventDefault();
      const delta = e.key === "-" ? -0.1 : 0.1;
      const nextScale = roundCoord(
        clampNumber(effectiveWatermark.scale + delta, 0.55, 1.55)
      );
      onCommitChange({
        ...design,
        watermarkLayer: { ...effectiveWatermark, scale: nextScale },
      });
      onAnnounce?.(
        `Tamanho do emblema de fundo ajustado para ${Math.round(nextScale * 100)}%.`
      );
      return;
    }

    const currentX =
      layer === "text"
        ? design.textLayer?.x
        : layer === "icon"
          ? design.iconLayer?.x
          : effectiveWatermark.x;
    const currentY =
      layer === "text"
        ? design.textLayer?.y
        : layer === "icon"
          ? design.iconLayer?.y
          : effectiveWatermark.y;
    if (currentX === undefined || currentY === undefined) return;

    let nextX = currentX;
    let nextY = currentY;
    if (e.key === "ArrowLeft") nextX -= step;
    else if (e.key === "ArrowRight") nextX += step;
    else if (e.key === "ArrowUp") nextY -= step;
    else if (e.key === "ArrowDown") nextY += step;
    else return;

    e.preventDefault();
    if (layer === "watermark") {
      const placed = clampWatermarkPosition(nextX, nextY);
      onCommitChange({
        ...design,
        watermarkLayer: {
          ...effectiveWatermark,
          visible: true,
          x: placed.x,
          y: placed.y,
        },
      });
      onAnnounce?.(
        `Emblema de fundo movido para ${Math.round(placed.x)}% horizontal, ${Math.round(placed.y)}% vertical.`
      );
      return;
    }

    const placed = clampToSafeStudioPosition(nextX, nextY, layer);
    if (layer === "text" && design.textLayer) {
      onCommitChange({
        ...design,
        textLayer: { ...design.textLayer, x: placed.x, y: placed.y },
      });
      onAnnounce?.(`Texto movido para ${Math.round(placed.x)}% horizontal, ${Math.round(placed.y)}% vertical.`);
    } else if (layer === "icon" && design.iconLayer) {
      onCommitChange({
        ...design,
        iconLayer: { ...design.iconLayer, x: placed.x, y: placed.y },
      });
      onAnnounce?.(`Ícone movido para ${Math.round(placed.x)}% horizontal, ${Math.round(placed.y)}% vertical.`);
    }
  }

  function centerLayer(layer: "text" | "icon" | "watermark") {
    if (layer === "text" && design.textLayer) {
      const placed = clampToSafeStudioPosition(50, 64, "text");
      onCommitChange({
        ...design,
        textLayer: { ...design.textLayer, x: placed.x, y: placed.y, align: "center" },
      });
      onAnnounce?.("Texto centrado na faixa segura.");
    } else if (layer === "icon" && design.iconLayer) {
      const placed = clampToSafeStudioPosition(50, 50, "icon");
      onCommitChange({
        ...design,
        iconLayer: { ...design.iconLayer, x: placed.x, y: placed.y },
      });
      onAnnounce?.("Ícone centrado exatamente no centro do cartão.");
    } else if (layer === "watermark") {
      onCommitChange({
        ...design,
        watermarkLayer: {
          ...effectiveWatermark,
          visible: true,
          x: 50,
          y: 50,
        },
      });
      onAnnounce?.("Emblema de fundo centrado exatamente no centro do cartão (50%, 50%).");
    }
  }

  function removeLayer(layer: "text" | "icon" | "watermark") {
    if (layer === "text") {
      onCommitChange({ ...design, textLayer: null });
      onSelectLayer(null);
      onAnnounce?.("Texto personalizado removido.");
    } else if (layer === "icon") {
      onCommitChange({ ...design, iconLayer: null });
      onSelectLayer(null);
      onAnnounce?.("Ícone personalizado removido.");
    } else {
      onCommitChange({
        ...design,
        watermarkLayer: { ...effectiveWatermark, visible: false },
      });
      onSelectLayer(null);
      onAnnounce?.("Emblema de fundo ocultado.");
    }
  }

  return (
    <section
      aria-label="Pré-visualização interativa do cartão"
      data-testid="card-studio-stage"
      className="relative flex flex-col justify-between rounded-[24px] lg:rounded-[28px] overflow-hidden border border-white/10 bg-[#0A0F0D] text-white shadow-[0_24px_64px_-28px_rgba(0,0,0,0.6)] min-w-0 w-full"
    >
      {/* Subtle architectural studio overhead lighting (inspired by WALK dark studio aesthetic) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 75% 58% at 50% 18%, rgba(25, 216, 63, 0.14) 0%, rgba(0, 133, 66, 0.05) 38%, transparent 72%), radial-gradient(ellipse 90% 60% at 50% 100%, rgba(255, 255, 255, 0.04) 0%, transparent 65%)",
        }}
      />

      {/* Top Stage Controls Bar (always accessible even when zoomed) */}
      <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 px-3.5 py-3 sm:px-5 sm:py-3.5 border-b border-white/[0.08] bg-black/25 backdrop-blur-md">
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            aria-pressed={flipped}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.06] px-2.5 sm:px-3 text-xs font-medium text-white/90 hover:bg-white/[0.12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#19D83F] transition-colors"
          >
            <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{flipped ? "Frente" : "Verso"}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowGuides((g) => !g)}
            aria-pressed={showGuides}
            disabled={flipped}
            className={cn(
              "inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border px-2.5 sm:px-3 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#19D83F] transition-colors disabled:opacity-40",
              showGuides
                ? "border-[#19D83F]/60 bg-[#19D83F]/15 text-[#86EFAC]"
                : "border-white/12 bg-white/[0.06] text-white/85 hover:bg-white/[0.12]"
            )}
          >
            <Grid2x2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Guias de impressão</span>
            <span className="sm:hidden">Guias</span>
          </button>

          {sensorSupported && !prefersReducedMotion && (
            <button
              type="button"
              data-testid="studio-sensor-tilt-toggle"
              onClick={() => void toggleSensorTilt()}
              aria-pressed={sensorEnabled}
              className={cn(
                "inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border px-2.5 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#19D83F] transition-colors",
                sensorEnabled
                  ? "border-[#19D83F]/60 bg-[#19D83F]/15 text-[#86EFAC]"
                  : "border-white/12 bg-white/[0.06] text-white/85 hover:bg-white/[0.12]"
              )}
            >
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sensor 3D</span>
            </button>
          )}
        </div>

        {/* Zoom Controls */}
        <div
          className="flex items-center gap-1 rounded-xl border border-white/12 bg-white/[0.05] p-0.5"
          role="group"
          aria-label="Controlo de zoom da pré-visualização"
        >
          <button
            type="button"
            aria-label="Reduzir zoom"
            disabled={zoomIndex <= 0}
            onClick={() => setZoomIndex((z) => Math.max(0, z - 1))}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-white/80 hover:bg-white/10 disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#19D83F]"
          >
            <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <span
            data-testid="studio-zoom-value"
            className="min-w-[44px] text-center font-mono text-[11px] font-semibold tabular-nums text-white/90"
          >
            {zoomPercent}%
          </span>
          <button
            type="button"
            aria-label="Aumentar zoom"
            disabled={zoomIndex >= ZOOM_LEVELS.length - 1}
            onClick={() =>
              setZoomIndex((z) => Math.min(ZOOM_LEVELS.length - 1, z + 1))
            }
            className="flex h-7 w-7 items-center justify-center rounded-lg text-white/80 hover:bg-white/10 disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#19D83F]"
          >
            <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          {zoomIndex !== 1 && (
            <button
              type="button"
              aria-label="Repor zoom para 100%"
              onClick={() => setZoomIndex(1)}
              className="flex h-7 px-2 items-center justify-center rounded-lg text-[11px] font-medium text-[#86EFAC] hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#19D83F]"
            >
              <Maximize2 className="h-3 w-3 mr-1" aria-hidden="true" />
              100%
            </button>
          )}
        </div>
      </div>

      {/* Central Dominant Card Preview Area */}
      <div
        className="relative z-10 flex-1 flex flex-col items-center justify-center px-3.5 py-6 sm:px-7 sm:py-10 lg:px-10 lg:py-12 min-h-[260px] sm:min-h-[380px] lg:min-h-[520px] overflow-hidden"
        onClick={() => onSelectLayer(null)}
      >
        {/* Subtle studio pedestal floor reflection */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-10 bottom-6 h-16 rounded-full opacity-55"
          style={{
            background:
              "radial-gradient(ellipse at center, rgba(25, 216, 63, 0.16) 0%, rgba(0, 0, 0, 0) 70%)",
            filter: "blur(18px)",
          }}
        />

        {/* Dominant Fluid Card Frame: Full width on mobile, 560px–700px on desktop */}
        <div
          data-testid="card-studio-preview-frame"
          className={cn(
            "relative w-full max-w-[680px] xl:max-w-[700px]",
            prefersReducedMotion
              ? "transition-none"
              : "transition-transform duration-200 ease-out"
          )}
          style={{
            transform: `scale(${zoom})`,
            transformOrigin: "center center",
          }}
        >
          <WalkCard
            tier={card.tier}
            material={design.material}
            accent={card.accent}
            holderName={card.holderName}
            last4={card.last4}
            expiryDisplay={card.expiryDisplay}
            label={card.label}
            status={card.status}
            currency={currency}
            kind={card.kind}
            network={design.network}
            cardFunction={design.cardFunction}
            planTier={design.planTier}
            colorPreset={design.colorPreset}
            studioDesign={design}
            studioMode
            minimalFace
            interactive={!isInteracting && selectedLayer === null}
            sensorTilt={isInteracting ? null : sensorTilt}
            flipped={flipped}
            disposableUsesCount={card.disposableUsesCount}
          />

          {/* Interactive Direct-Manipulation Overlay (Front Face Only) */}
          {!flipped && (
            <div
              ref={overlayRef}
              data-testid="card-studio-interactive-overlay"
              className="absolute inset-0 z-20 rounded-[18px]"
              style={{ aspectRatio: "1.586 / 1" }}
            >
              {/* Safe Print Area & Reserved Functional Zones Overlay */}
              {guidesVisible && (
                <div
                  aria-hidden="true"
                  data-testid="card-studio-safe-guides"
                  className="pointer-events-none absolute inset-0 rounded-[inherit] overflow-hidden"
                >
                  {/* Safe print margin boundary */}
                  <div
                    className="absolute rounded-xl border border-dashed border-[#19D83F]/60"
                    style={{
                      left: `${CARD_SAFE_PRINT_AREA.x1}%`,
                      top: `${CARD_SAFE_PRINT_AREA.y1}%`,
                      width: `${CARD_SAFE_PRINT_AREA.x2 - CARD_SAFE_PRINT_AREA.x1}%`,
                      height: `${CARD_SAFE_PRINT_AREA.y2 - CARD_SAFE_PRINT_AREA.y1}%`,
                    }}
                  />

                  {/* Reserved zones (brand, EMV chip, network mark) */}
                  {CARD_RESERVED_ZONES.map((zone) => (
                    <div
                      key={zone.id}
                      className="absolute rounded-lg border border-amber-300/45 bg-amber-400/[0.08] flex items-end justify-start p-1"
                      style={{
                        left: `${zone.x1}%`,
                        top: `${zone.y1}%`,
                        width: `${zone.x2 - zone.x1}%`,
                        height: `${zone.y2 - zone.y1}%`,
                      }}
                    >
                      <span className="rounded bg-black/65 px-1 py-0.5 text-[8px] font-medium uppercase tracking-wider text-amber-200 leading-none">
                        {zone.label}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Snap-to-center alignment hairlines */}
              {activeGuides.v !== null && (
                <div
                  aria-hidden="true"
                  data-testid="studio-guide-vertical"
                  className="pointer-events-none absolute inset-y-2 w-[1.5px] -translate-x-1/2 bg-[#19D83F] shadow-[0_0_8px_#19D83F]"
                  style={{ left: `${activeGuides.v}%` }}
                />
              )}
              {activeGuides.h !== null && (
                <div
                  aria-hidden="true"
                  data-testid="studio-guide-horizontal"
                  className="pointer-events-none absolute inset-x-2 h-[1.5px] -translate-y-1/2 bg-[#19D83F] shadow-[0_0_8px_#19D83F]"
                  style={{ top: `${activeGuides.h}%` }}
                />
              )}

              {/* Draggable & Selectable Background WALK Emblem Handle */}
              {!hasFullImage && effectiveWatermark.visible && (
                <div
                  role="button"
                  tabIndex={disabled ? -1 : 0}
                  data-testid="studio-handle-watermark"
                  aria-label="Emblema WALK de fundo. Arrasta ou usa as setas do teclado para reposicionar, + e - para redimensionar, Delete para ocultar."
                  aria-pressed={selectedLayer === "watermark"}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectLayer("watermark");
                  }}
                  onPointerDown={(e) => startDrag(e, "watermark")}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerEnd}
                  onPointerCancel={handlePointerEnd}
                  onKeyDown={(e) => handleLayerKeyDown(e, "watermark")}
                  className={cn(
                    "absolute -translate-x-1/2 -translate-y-1/2 rounded-2xl touch-none cursor-grab active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#19D83F]",
                    selectedLayer === "watermark"
                      ? "ring-2 ring-dashed ring-[#19D83F] bg-[#19D83F]/[0.07]"
                      : "hover:ring-1 hover:ring-white/35"
                  )}
                  style={{
                    left: `${effectiveWatermark.x}%`,
                    top: `${effectiveWatermark.y}%`,
                    width: `${Math.round(33 * effectiveWatermark.scale)}%`,
                    height: `${Math.round(58 * effectiveWatermark.scale)}%`,
                  }}
                >
                  {selectedLayer === "watermark" && !disabled && (
                    <>
                      <button
                        type="button"
                        data-testid="studio-resize-watermark"
                        aria-label="Arrastar para redimensionar emblema de fundo"
                        onPointerDown={startWatermarkResize}
                        onPointerMove={handlePointerMove}
                        onPointerUp={handlePointerEnd}
                        onPointerCancel={handlePointerEnd}
                        onClick={(e) => e.stopPropagation()}
                        className="absolute -bottom-1.5 -right-1.5 h-4 w-4 rounded-full bg-[#19D83F] border-2 border-[#0A0F0D] shadow cursor-nwse-resize touch-none"
                      />
                      <div
                        className="absolute -top-9 left-1/2 -translate-x-1/2 flex items-center gap-1 rounded-full bg-[#0A0F0D]/90 border border-white/15 px-1.5 py-0.5 shadow-lg whitespace-nowrap"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          aria-label="Centrar emblema de fundo"
                          onClick={() => centerLayer("watermark")}
                          className="p-1 text-white/80 hover:text-[#19D83F] rounded-full"
                          title="Centrar (50%, 50%)"
                        >
                          <Crosshair className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          aria-label="Ocultar emblema de fundo"
                          onClick={() => removeLayer("watermark")}
                          className="p-1 text-white/80 hover:text-amber-300 rounded-full"
                          title="Ocultar"
                        >
                          <EyeOff className="h-3 w-3" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* Draggable & Selectable ICON Layer Handle */}
              {design.iconLayer && (
                <div
                  role="button"
                  tabIndex={disabled ? -1 : 0}
                  data-testid="studio-handle-icon"
                  aria-label="Ícone personalizado no cartão. Arrasta ou usa as setas do teclado para reposicionar, + e - para redimensionar, Delete para remover."
                  aria-pressed={selectedLayer === "icon"}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectLayer("icon");
                  }}
                  onPointerDown={(e) => startDrag(e, "icon")}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerEnd}
                  onPointerCancel={handlePointerEnd}
                  onKeyDown={(e) => handleLayerKeyDown(e, "icon")}
                  className={cn(
                    "absolute -translate-x-1/2 -translate-y-1/2 rounded-full touch-none cursor-grab active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#19D83F]",
                    selectedLayer === "icon"
                      ? "ring-2 ring-[#19D83F] ring-offset-2 ring-offset-black/40 bg-[#19D83F]/10"
                      : "hover:ring-2 hover:ring-white/50"
                  )}
                  style={{
                    left: `${design.iconLayer.x}%`,
                    top: `${design.iconLayer.y}%`,
                    width: `calc(max(38px, 10.5%) * ${design.iconLayer.scale})`,
                    height: `calc(max(38px, 16.5%) * ${design.iconLayer.scale})`,
                  }}
                >
                  {selectedLayer === "icon" && !disabled && (
                    <>
                      {/* Resize corner grip */}
                      <button
                        type="button"
                        data-testid="studio-resize-icon"
                        aria-label="Arrastar para redimensionar ícone"
                        onPointerDown={startIconResize}
                        onPointerMove={handlePointerMove}
                        onPointerUp={handlePointerEnd}
                        onPointerCancel={handlePointerEnd}
                        onClick={(e) => e.stopPropagation()}
                        className="absolute -bottom-1.5 -right-1.5 h-4 w-4 rounded-full bg-[#19D83F] border-2 border-[#0A0F0D] shadow cursor-nwse-resize touch-none"
                      />
                      {/* Floating mini action bar */}
                      <div
                        className="absolute -top-9 left-1/2 -translate-x-1/2 flex items-center gap-1 rounded-full bg-[#0A0F0D]/90 border border-white/15 px-1.5 py-0.5 shadow-lg whitespace-nowrap"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          aria-label="Centrar ícone"
                          onClick={() => centerLayer("icon")}
                          className="p-1 text-white/80 hover:text-[#19D83F] rounded-full"
                          title="Centrar"
                        >
                          <Crosshair className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          aria-label="Remover ícone"
                          onClick={() => removeLayer("icon")}
                          className="p-1 text-white/80 hover:text-red-400 rounded-full"
                          title="Remover"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* Draggable & Selectable TEXT Layer Handle */}
              {design.textLayer && (
                <div
                  role="button"
                  tabIndex={disabled ? -1 : 0}
                  data-testid="studio-handle-text"
                  aria-label={`Texto personalizado «${design.textLayer.content}». Arrasta ou usa as setas do teclado para reposicionar, Delete para remover.`}
                  aria-pressed={selectedLayer === "text"}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectLayer("text");
                  }}
                  onPointerDown={(e) => startDrag(e, "text")}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerEnd}
                  onPointerCancel={handlePointerEnd}
                  onKeyDown={(e) => handleLayerKeyDown(e, "text")}
                  className={cn(
                    "absolute -translate-x-1/2 -translate-y-1/2 min-w-[26%] max-w-[76%] min-h-[11%] px-3 py-1 rounded-lg touch-none cursor-grab active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#19D83F]",
                    selectedLayer === "text"
                      ? "ring-2 ring-[#19D83F] bg-[#19D83F]/10"
                      : "hover:ring-1 hover:ring-white/50"
                  )}
                  style={{
                    left: `${design.textLayer.x}%`,
                    top: `${design.textLayer.y}%`,
                  }}
                >
                  {selectedLayer === "text" && !disabled && (
                    <div
                      className="absolute -top-9 left-1/2 -translate-x-1/2 flex items-center gap-1 rounded-full bg-[#0A0F0D]/90 border border-white/15 px-1.5 py-0.5 shadow-lg whitespace-nowrap"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        aria-label="Centrar texto"
                        onClick={() => centerLayer("text")}
                        className="p-1 text-white/80 hover:text-[#19D83F] rounded-full"
                        title="Centrar"
                      >
                        <Crosshair className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        aria-label="Remover texto"
                        onClick={() => removeLayer("text")}
                        className="p-1 text-white/80 hover:text-red-400 rounded-full"
                        title="Remover"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Stage Helper Strip */}
      <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-5 border-t border-white/[0.08] bg-black/25 text-[11px] text-white/65">
        <div className="flex items-center gap-2 min-w-0">
          <Move className="h-3.5 w-3.5 text-[#19D83F] shrink-0" aria-hidden="true" />
          <span className="truncate">
            {activeGuides.zoneNotice
              ? activeGuides.zoneNotice
              : flipped
                ? "Verso de pré-visualização · volta à frente para posicionar elementos"
                : selectedLayer === "text"
                  ? "Texto selecionado · arrasta no cartão ou usa as setas do teclado"
                  : selectedLayer === "icon"
                    ? "Ícone selecionado · arrasta para mover ou puxa o ponto verde para redimensionar"
                    : selectedLayer === "watermark"
                      ? "Emblema de fundo selecionado · arrasta para mover, redimensiona ou centra (50% · 50%)"
                      : "Arrasta o emblema de fundo, ícone ou texto diretamente sobre o cartão"}
          </span>
        </div>
        <span className="font-mono text-[10.5px] text-white/50 shrink-0 tabular-nums">
          ISO 7810 · 1.586:1
        </span>
      </div>
    </section>
  );
}
