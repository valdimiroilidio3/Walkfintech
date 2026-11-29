"use client";

import { useState, type MouseEvent } from "react";
import { cn } from "@/lib/utils";
import type {
  CardAccent,
  CardMaterial,
  CardStatus,
  CardTier,
  CurrencyCode,
} from "@/lib/types";
import { WalkLogo } from "@/components/brand/WalkLogo";

export interface WalkCardVisualProps {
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
  kind?: "virtual" | "physical";
  interactive?: boolean;
  flipped?: boolean;
  compact?: boolean;
  className?: string;
}

const TIER_LABELS: Record<CardTier, string> = {
  walk_plus: "WALK PLUS",
  walk_premium: "WALK PREMIUM",
  walk_dark: "WALK DARK",
  walk_black: "WALK BLACK",
};

const SURFACE_STYLES: Record<CardTier, string> = {
  walk_plus:
    "bg-gradient-to-br from-[#F7FAF8] via-[#FFFFFF] to-[#E6F1EB] text-[#0F0F0F] border border-[#D4E2DA]",
  walk_premium:
    "bg-gradient-to-br from-[#004435] via-[#003328] to-[#001D17] text-white border border-white/15",
  walk_dark:
    "bg-gradient-to-br from-[#171E1C] via-[#0E1311] to-[#060908] text-white border border-white/10",
  walk_black:
    "bg-gradient-to-br from-[#111111] via-[#080808] to-[#000000] text-white border border-[#24382C]",
};

const ACCENT_HEX: Record<CardAccent, string> = {
  emerald: "#008542",
  forest: "#166534",
  silver: "#CBD5E1",
  obsidian: "#52525B",
};

const MATERIAL_OVERLAY: Record<CardMaterial, string> = {
  polymer: "opacity-15",
  brushed_metal: "opacity-30",
  matte_titanium: "opacity-25",
  carbon: "opacity-40",
};

export function WalkCardVisual({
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
  interactive = true,
  flipped = false,
  compact = false,
  className,
}: WalkCardVisualProps) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 25 });
  const isLightSurface = tier === "walk_plus";
  const accentColor = ACCENT_HEX[accent];

  function handleMouseMove(e: MouseEvent<HTMLDivElement>) {
    if (!interactive) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    const px = nx - 0.5;
    const py = ny - 0.5;
    setTilt({
      rx: -py * 10,
      ry: px * 12,
      gx: Math.round(nx * 100),
      gy: Math.round(ny * 100),
    });
  }

  function handleMouseLeave() {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 25 });
  }

  const isMutedCard =
    status === "frozen" || status === "cancelled" || isExpired;

  return (
    <div
      className={cn(
        "relative select-none [perspective:1200px]",
        compact ? "w-full max-w-[320px]" : "w-full max-w-[380px]",
        className
      )}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      <div
        className={cn(
          "relative aspect-[1.586/1] w-full rounded-[1.15rem] shadow-walk-card transition-transform duration-300 ease-out [transform-style:preserve-3d]",
          isMutedCard && "saturate-50 opacity-85"
        )}
        style={{
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry + (flipped ? 180 : 0)}deg)`,
        }}
      >
        {/* FRONT FACE */}
        <div
          className={cn(
            "absolute inset-0 overflow-hidden rounded-[1.15rem] p-5 sm:p-6 flex flex-col justify-between [backface-visibility:hidden]",
            SURFACE_STYLES[tier]
          )}
        >
          {/* Subtle Apple-inspired specular sheen that follows pointer gently */}
          {interactive && (
            <div
              className="pointer-events-none absolute inset-0 transition-opacity duration-300"
              style={{
                background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, ${
                  isLightSurface
                    ? "rgba(255,255,255,0.65)"
                    : "rgba(255,255,255,0.13)"
                } 0%, transparent 56%)`,
              }}
              aria-hidden="true"
            />
          )}
          {/* Topographic luxury wave pattern inspired by WALK card identity */}
          <svg
            viewBox="0 0 400 250"
            className={cn(
              "pointer-events-none absolute inset-0 h-full w-full",
              MATERIAL_OVERLAY[material]
            )}
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {Array.from({ length: 14 }).map((_, i) => (
              <path
                key={i}
                d={`M ${-40 + i * 14} 260 C ${90 + i * 10} 180, ${130 + i * 12} 60, ${260 + i * 16} -20`}
                fill="none"
                stroke={isLightSurface ? "#003328" : accentColor}
                strokeWidth="1.15"
                strokeOpacity={0.28 + (i % 4) * 0.1}
              />
            ))}
          </svg>

          {/* Subtle metallic edge highlight */}
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px]"
            style={{
              background: `linear-gradient(90deg, transparent, ${accentColor}, transparent)`,
            }}
          />

          {/* Top Row: WALK Logo + Contactless */}
          <div className="relative z-10 flex items-start justify-between">
            <div>
              <WalkLogo variant={isLightSurface ? "dark" : "light"} size="sm" />
              <p
                className={cn(
                  "mt-1 text-[10px] font-semibold tracking-[0.2em] uppercase",
                  isLightSurface ? "text-[#003328]/70" : "text-white/60"
                )}
              >
                {TIER_LABELS[tier]} · {kind === "virtual" ? "VIRTUAL" : "FÍSICO"}
                {currency ? ` · ${currency}` : ""}
              </p>
            </div>

            <div className="flex items-center gap-2">
              {status === "cancelled" && (
                <span className="rounded-full bg-red-500/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-red-200 border border-red-400/30">
                  Cancelado
                </span>
              )}
              {status !== "cancelled" && isExpired && (
                <span className="rounded-full bg-zinc-500/30 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-100 border border-white/25">
                  Expirado
                </span>
              )}
              {status === "frozen" && !isExpired && (
                <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-200 border border-amber-400/30">
                  Bloqueado
                </span>
              )}
              {/* Contactless symbol */}
              <svg
                viewBox="0 0 24 24"
                className={cn(
                  "h-5 w-5",
                  isLightSurface ? "text-[#003328]/70" : "text-white/75"
                )}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M8.5 16.5a6.5 6.5 0 0 1 0-9" />
                <path d="M12 19a10 10 0 0 1 0-14" />
                <path d="M15.5 21.5a13.5 13.5 0 0 1 0-19" />
              </svg>
            </div>
          </div>

          {/* Middle Row: EMV Chip + Masked PAN */}
          <div className="relative z-10 flex items-center justify-between gap-4">
            <div
              className={cn(
                "h-8 w-11 rounded-md border flex items-center justify-center",
                isLightSurface
                  ? "border-[#B9C8BF] bg-gradient-to-br from-[#E2E8E5] to-[#C8D4CE]"
                  : "border-white/25 bg-gradient-to-br from-[#D6C79C]/80 to-[#8F7C4D]/80"
              )}
              aria-hidden="true"
            >
              <div className="h-4 w-7 border-y border-black/25 grid grid-cols-3">
                <span className="border-r border-black/20" />
                <span className="border-r border-black/20" />
                <span />
              </div>
            </div>
            <p
              className={cn(
                "font-mono text-sm sm:text-base tracking-[0.22em] tabular-nums",
                isLightSurface ? "text-[#0F0F0F]" : "text-white/95"
              )}
            >
              •••• •••• •••• {last4}
            </p>
          </div>

          {/* Bottom Row: Holder, Expiry, Network mark */}
          <div className="relative z-10 flex items-end justify-between">
            <div className="min-w-0">
              <p
                className={cn(
                  "text-[9px] uppercase tracking-[0.16em]",
                  isLightSurface ? "text-[#4A5550]" : "text-white/50"
                )}
              >
                {label || "TITULAR · MODO DEMO"}
              </p>
              <p className="truncate text-xs sm:text-sm font-semibold tracking-wider uppercase mt-0.5">
                {holderName}
              </p>
            </div>
            <div className="flex items-end gap-4 shrink-0">
              <div className="text-right">
                <p
                  className={cn(
                    "text-[9px] uppercase tracking-[0.14em]",
                    isLightSurface ? "text-[#4A5550]" : "text-white/50"
                  )}
                >
                  VAL.
                </p>
                <p className="font-mono text-xs tabular-nums">{expiryDisplay}</p>
              </div>
              <div className="flex items-center -space-x-2" aria-hidden="true">
                <span
                  className="h-5 w-5 rounded-full opacity-90"
                  style={{ backgroundColor: accentColor }}
                />
                <span
                  className={cn(
                    "h-5 w-5 rounded-full opacity-75",
                    isLightSurface ? "bg-[#003328]" : "bg-white/75"
                  )}
                />
              </div>
            </div>
          </div>
        </div>

        {/* BACK FACE (Never exposes PAN/CVV; transparent security note) */}
        <div
          className={cn(
            "absolute inset-0 overflow-hidden rounded-[1.15rem] flex flex-col justify-between [backface-visibility:hidden] [transform:rotateY(180deg)]",
            SURFACE_STYLES[tier]
          )}
        >
          <div className="mt-5 h-10 w-full bg-black/80" />
          <div className="px-6 py-3 flex-1 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-3">
              <div className="h-8 flex-1 rounded bg-white/15 px-3 flex items-center text-[11px] font-mono tracking-widest opacity-80">
                ASSINATURA AUTORIZADA · WALK
              </div>
              <div className="h-8 px-3 rounded bg-white/10 border border-white/15 flex items-center font-mono text-xs">
                CVV •••
              </div>
            </div>
            <p className="text-[10px] leading-relaxed opacity-70">
              Cartão conceptual em ambiente de demonstração WALK. Por segurança,
              números completos e códigos CVV não são gerados nem armazenados em
              texto simples. Emissão real sujeita a prestador licenciado.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
