"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, CreditCard, RefreshCw, Smartphone } from "lucide-react";
import { WalkCard } from "@/components/cards/WalkCard";
import {
  CARD_ART_GALLERY,
  CARD_COLOR_PRESETS,
  CARD_COLOR_PRESET_LIST,
  CARD_CUSTOM_ICONS,
  CARD_FORMAT_LIST,
  CARD_FUNCTION_SPECS,
  CARD_NETWORK_SPECS,
  CARD_PLAN_CATALOG,
  CARD_PLAN_LIST,
  calculateCardIssuancePricing,
} from "@/lib/card-catalog";
import { CARD_MATERIAL_META } from "@/lib/design-tokens";
import { formatMinorMoney } from "@/lib/money";
import type {
  CardColorPreset,
  CardCustomIcon,
  CardFunction,
  CardKind,
  CardMaterial,
  CardNetwork,
  CardPlanTier,
} from "@/lib/types";
import { cn } from "@/lib/utils";

export function PublicCardStudioPreview() {
  const [kind, setKind] = useState<CardKind>("physical");
  const [network, setNetwork] = useState<CardNetwork>("visa");
  const [cardFunction, setCardFunction] = useState<CardFunction>("debit");
  const [planTier, setPlanTier] = useState<CardPlanTier>("premium");
  const [colorPreset, setColorPreset] = useState<CardColorPreset>("midnight_blue");
  const [customText, setCustomText] = useState("LISBOA · GLOBAL");
  const [customIcon, setCustomIcon] = useState<CardCustomIcon | null>("walk");
  const [customImageData, setCustomImageData] = useState<string | null>(null);
  const [flipped, setFlipped] = useState(false);

  const planSpec = CARD_PLAN_CATALOG[planTier];
  const presetSpec =
    CARD_COLOR_PRESETS[colorPreset] ?? CARD_COLOR_PRESETS.classic_forest;
  const effectiveMaterial: CardMaterial =
    kind === "disposable"
      ? "polymer"
      : presetSpec.family === "metal"
        ? "brushed_metal"
        : presetSpec.family === "ultra"
          ? "platinum_plated"
          : planSpec.defaultMaterial;

  const eligibleColors = CARD_COLOR_PRESET_LIST.filter((c) =>
    c.allowedPlans.includes(planTier)
  );

  const pricing = calculateCardIssuancePricing({
    planTier,
    kind,
    customText: customText.trim() || null,
    customIcon,
    customImageData,
  });

  function handlePlanSelect(nextPlan: CardPlanTier) {
    setPlanTier(nextPlan);
    if (!CARD_COLOR_PRESETS[colorPreset].allowedPlans.includes(nextPlan)) {
      setColorPreset(CARD_PLAN_CATALOG[nextPlan].defaultColorPreset);
    }
  }

  return (
    <div className="rounded-3xl border border-walk-border bg-walk-surface p-6 sm:p-8 shadow-walk-md grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left: Live 3D Card Stage */}
      <div className="lg:col-span-5 space-y-4">
        <div className="rounded-2xl bg-gradient-to-br from-[#021E17] via-[#042C21] to-[#081310] p-6 sm:p-7 flex flex-col items-center gap-4">
          <WalkCard
            tier={presetSpec.defaultVariant}
            material={effectiveMaterial}
            accent={presetSpec.defaultAccent}
            holderName="DANIEL COSTA"
            last4={kind === "disposable" ? "3164" : "4821"}
            expiryDisplay="09/30"
            label={`WALK ${planSpec.name}`}
            currency="EUR"
            kind={kind}
            network={network}
            cardFunction={cardFunction}
            planTier={planTier}
            colorPreset={colorPreset}
            customText={customText.trim() || null}
            customIcon={customIcon}
            customIconPosition="top-right"
            customImageData={customImageData}
            customImageOpacity={85}
            disposableUsesCount={2}
            flipped={flipped}
          />

          <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] text-white/85">
            <button
              type="button"
              onClick={() => setFlipped((v) => !v)}
              className="rounded-full border border-white/20 bg-white/10 hover:bg-white/15 px-3 py-1 font-semibold transition-colors"
            >
              {flipped ? "Ver frente do cartão" : "Virar cartão (3D)"}
            </button>
            <span className="rounded-full bg-white/10 px-3 py-1">
              {CARD_NETWORK_SPECS[network].name} ·{" "}
              {CARD_FUNCTION_SPECS[cardFunction].label}
            </span>
          </div>
        </div>

        {/* Live Pricing Box */}
        <div className="rounded-2xl border border-walk-border bg-walk-surface-alt p-4 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-walk-ink">
              Simulador de preço transparente
            </span>
            <span className="font-mono font-extrabold text-walk-green-text text-sm">
              {pricing.totalFeeEurMinor === 0
                ? "0,00 €"
                : formatMinorMoney(pricing.totalFeeEurMinor, "EUR")}
            </span>
          </div>
          <p className="text-[11px] text-walk-ink-secondary">
            Plano <strong>{planSpec.name}</strong> ({planSpec.billingLabel}) ·{" "}
            {CARD_MATERIAL_META[effectiveMaterial]?.label} · Cor{" "}
            <strong>{presetSpec.name}</strong>.
          </p>
          <div className="pt-2 flex flex-wrap gap-2">
            <Link
              href="/entrar?next=/app/cartoes"
              className="inline-flex items-center gap-1.5 rounded-full bg-walk-green px-4 py-2 text-xs font-semibold text-white hover:bg-walk-green-hover transition-colors"
            >
              Personalizar na app <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/precos"
              className="inline-flex items-center rounded-full border border-walk-border bg-walk-surface px-4 py-2 text-xs font-semibold text-walk-ink hover:bg-walk-surface-muted transition-colors"
            >
              Ver todos os planos
            </Link>
          </div>
        </div>
      </div>

      {/* Right: Interactive Controls */}
      <div className="lg:col-span-7 space-y-5">
        {/* Format + Network + Debit/Credit */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {CARD_FORMAT_LIST.map((fmt) => {
            const active = kind === fmt.id;
            const Icon =
              fmt.id === "disposable"
                ? RefreshCw
                : fmt.id === "virtual"
                  ? Smartphone
                  : CreditCard;
            return (
              <button
                key={fmt.id}
                type="button"
                onClick={() => setKind(fmt.id)}
                className={cn(
                  "rounded-xl border p-2.5 text-left transition-all",
                  active
                    ? "border-walk-green bg-walk-green/10 ring-1 ring-walk-green/25"
                    : "border-walk-border bg-walk-surface-alt hover:border-walk-border-strong"
                )}
              >
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-walk-ink">
                  <Icon className="h-3.5 w-3.5 text-walk-green" />
                  {fmt.name}
                </span>
                <p className="text-[10px] text-walk-ink-muted mt-0.5 line-clamp-2">
                  {fmt.tagline}
                </p>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {(["visa", "mastercard"] as const).map((net) => (
            <button
              key={net}
              type="button"
              onClick={() => setNetwork(net)}
              className={cn(
                "rounded-xl border px-3 py-2 text-xs font-bold transition-all",
                network === net
                  ? "border-walk-green bg-walk-green/10 text-walk-ink"
                  : "border-walk-border bg-walk-surface-alt text-walk-ink-secondary"
              )}
            >
              {CARD_NETWORK_SPECS[net].name}
            </button>
          ))}
          {(["debit", "credit"] as const).map((fn) => (
            <button
              key={fn}
              type="button"
              onClick={() => setCardFunction(fn)}
              className={cn(
                "rounded-xl border px-3 py-2 text-xs font-bold transition-all",
                cardFunction === fn
                  ? "border-walk-green bg-walk-green/10 text-walk-ink"
                  : "border-walk-border bg-walk-surface-alt text-walk-ink-secondary"
              )}
            >
              {CARD_FUNCTION_SPECS[fn].label}
            </button>
          ))}
        </div>

        {/* Plans */}
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-walk-ink-muted mb-2">
            Plano de conta (referência Portugal)
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {CARD_PLAN_LIST.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handlePlanSelect(p.id)}
                className={cn(
                  "rounded-xl border p-2.5 text-left transition-all",
                  planTier === p.id
                    ? "border-walk-green bg-walk-green/10 ring-1 ring-walk-green/25"
                    : "border-walk-border bg-walk-surface-alt hover:border-walk-border-strong"
                )}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-bold text-walk-ink">{p.name}</span>
                  <span className="text-[10px] font-mono font-semibold text-walk-green-text">
                    {p.billingLabel}
                  </span>
                </div>
                <p className="text-[10px] text-walk-ink-muted mt-0.5 truncate">
                  {p.materialSummary}
                </p>
              </button>
            ))}
          </div>
        </div>

        {/* Colors */}
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-walk-ink-muted mb-2">
            Cores disponíveis em {planSpec.name} (inclui Cartão Clássico)
          </p>
          <div className="flex flex-wrap gap-2">
            {eligibleColors.map((preset) => {
              const selected = colorPreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setColorPreset(preset.id)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-all",
                    selected
                      ? "border-walk-green bg-walk-green/10 text-walk-ink"
                      : "border-walk-border bg-walk-surface-alt text-walk-ink-secondary"
                  )}
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-black/20 flex items-center justify-center"
                    style={{ background: preset.surfaceGradient }}
                  >
                    {selected && (
                      <Check
                        className={cn(
                          "h-2.5 w-2.5",
                          preset.isLightSurface ? "text-walk-ink" : "text-white"
                        )}
                      />
                    )}
                  </span>
                  {preset.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom text, icon & full-card image preview */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <div>
            <label
              htmlFor="pub-custom-text"
              className="block text-[11px] font-semibold text-walk-ink mb-1"
            >
              Nome / texto gravado
            </label>
            <input
              id="pub-custom-text"
              type="text"
              maxLength={24}
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              placeholder="Escreve algo..."
              className="h-9 w-full rounded-xl border border-walk-border bg-walk-surface-alt px-2.5 text-xs uppercase text-walk-ink"
            />
          </div>

          <div>
            <label
              htmlFor="pub-custom-icon"
              className="block text-[11px] font-semibold text-walk-ink mb-1"
            >
              Ícone gravado
            </label>
            <select
              id="pub-custom-icon"
              value={customIcon ?? ""}
              onChange={(e) =>
                setCustomIcon((e.target.value || null) as CardCustomIcon | null)
              }
              className="h-9 w-full rounded-xl border border-walk-border bg-walk-surface-alt px-2.5 text-xs text-walk-ink"
            >
              <option value="">Sem ícone</option>
              {CARD_CUSTOM_ICONS.map((ic) => (
                <option key={ic.id} value={ic.id}>
                  {ic.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="pub-custom-art"
              className="block text-[11px] font-semibold text-walk-ink mb-1"
            >
              Imagem no cartão inteiro
            </label>
            <select
              id="pub-custom-art"
              value={customImageData ?? ""}
              onChange={(e) => setCustomImageData(e.target.value || null)}
              className="h-9 w-full rounded-xl border border-walk-border bg-walk-surface-alt px-2.5 text-xs text-walk-ink"
            >
              <option value="">Cor sólida / metálica</option>
              {CARD_ART_GALLERY.map((art) => (
                <option key={art.id} value={art.id}>
                  {art.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </div>
  );
}
