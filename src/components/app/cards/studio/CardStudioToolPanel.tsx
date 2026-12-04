"use client";

import { useRef, useState, type ChangeEvent } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Check,
  Crosshair,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Info,
  Lock,
  Palette,
  Shapes,
  Sparkles,
  Trash2,
  Type,
  Upload,
} from "lucide-react";
import { CustomIconGlyph } from "@/components/cards/WalkCardCustomLayers";
import { Button } from "@/components/ui/primitives";
import {
  CARD_ART_GALLERY,
  CARD_COLOR_PRESETS,
  CARD_CUSTOM_ICONS,
  CARD_FUNCTION_SPECS,
  CARD_NETWORK_SPECS,
  CARD_PLAN_CATALOG,
  CARD_PLAN_LIST,
  CARD_STUDIO_PATTERNS,
  CARD_STUDIO_TEXT_COLORS,
  type CardPricingBreakdown,
} from "@/lib/card-catalog";
import {
  CARD_TEXT_MAX_LENGTH,
  clampToSafeStudioPosition,
  clampWatermarkPosition,
  containsSensitiveCardPattern,
  ICON_SAFE_PRESETS,
  resolveWatermarkLayer,
  TEXT_SAFE_PRESETS,
} from "@/lib/card-studio";
import { processCardImageUpload } from "@/lib/card-image-upload";
import { formatMinorMoney } from "@/lib/money";
import type {
  AccountSummary,
  CardColorPreset,
  CardCustomIcon,
  CardPlanTier,
  CardStudioDesign,
  CardStudioTextAlign,
  CardStudioTextColor,
  CardStudioTextSize,
  CurrencyCode,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import type { StudioSelectedLayer } from "./CardStudioStage";

export type StudioToolTab = "aparencia" | "texto" | "icones" | "imagem" | "ia";

export interface CardStudioToolPanelProps {
  activeTab: StudioToolTab;
  onTabChange: (tab: StudioToolTab) => void;
  design: CardStudioDesign;
  onCommitDesign: (next: CardStudioDesign) => void;
  onSelectLayer: (layer: StudioSelectedLayer) => void;
  pricing: CardPricingBreakdown;
  accounts: AccountSummary[];
  paymentAccountId: string;
  onPaymentAccountChange: (accountId: string) => void;
  currency: CurrencyCode;
  disabled?: boolean;
}

const TOOL_TABS: Array<{
  id: StudioToolTab;
  label: string;
  icon: typeof Palette;
}> = [
  { id: "aparencia", label: "Aparência", icon: Palette },
  { id: "texto", label: "Texto", icon: Type },
  { id: "icones", label: "Ícones", icon: Shapes },
  { id: "imagem", label: "Imagem", icon: ImageIcon },
  { id: "ia", label: "IA", icon: Sparkles },
];

export function CardStudioToolPanel({
  activeTab,
  onTabChange,
  design,
  onCommitDesign,
  onSelectLayer,
  pricing,
  accounts,
  paymentAccountId,
  onPaymentAccountChange,
  currency,
  disabled = false,
}: CardStudioToolPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [textWarning, setTextWarning] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [pendingUpload, setPendingUpload] = useState<{
    dataUrl: string;
    fileName: string;
    sizeKb: number;
  } | null>(null);
  const [aiPrompt, setAiPrompt] = useState("");
  const [planChangeNotice, setPlanChangeNotice] = useState<{
    planName: string;
    billingLabel: string;
  } | null>(null);

  function handleSelectPlan(planTier: CardPlanTier) {
    const plan = CARD_PLAN_CATALOG[planTier];
    const currentPreset = CARD_COLOR_PRESETS[design.colorPreset];
    const nextColorPreset = currentPreset.allowedPlans.includes(planTier)
      ? design.colorPreset
      : plan.defaultColorPreset;
    const nextPresetSpec = CARD_COLOR_PRESETS[nextColorPreset];

    setPlanChangeNotice(null);
    onCommitDesign({
      ...design,
      planTier,
      colorPreset: nextColorPreset,
      material: nextPresetSpec.defaultMaterial,
    });
  }

  function handleSelectColor(presetId: CardColorPreset) {
    const spec = CARD_COLOR_PRESETS[presetId];
    const compatiblePlan = spec.allowedPlans.includes(design.planTier)
      ? design.planTier
      : spec.allowedPlans[0];
    setPlanChangeNotice(
      compatiblePlan === design.planTier
        ? null
        : {
            planName: CARD_PLAN_CATALOG[compatiblePlan].name,
            billingLabel: CARD_PLAN_CATALOG[compatiblePlan].billingLabel,
          }
    );
    onCommitDesign({
      ...design,
      colorPreset: presetId,
      planTier: compatiblePlan,
      material: spec.defaultMaterial,
    });
  }

  // The chosen colour can silently move the card to another plan; keep that
  // consequence visible next to the swatches instead of only in the price.
  const selectedColorPreset = CARD_COLOR_PRESETS[design.colorPreset];
  const selectedPlanSpec = CARD_PLAN_CATALOG[design.planTier];

  function handleTextContentChange(raw: string) {
    const sliced = raw.slice(0, CARD_TEXT_MAX_LENGTH);
    if (containsSensitiveCardPattern(sliced)) {
      setTextWarning(
        "Por segurança, não insiras números de cartão (PAN), CVV ou códigos PIN no texto."
      );
      return;
    }
    setTextWarning(null);

    if (!sliced.trim()) {
      onCommitDesign({ ...design, textLayer: null });
      onSelectLayer(null);
      return;
    }

    const existing = design.textLayer;
    onCommitDesign({
      ...design,
      textLayer: existing
        ? { ...existing, content: sliced }
        : {
            content: sliced,
            x: 50,
            y: 64,
            size: "md",
            align: "center",
            color: "auto",
          },
    });
    onSelectLayer("text");
  }

  function updateTextProps(
    patch: Partial<{
      size: CardStudioTextSize;
      align: CardStudioTextAlign;
      color: CardStudioTextColor;
      x: number;
      y: number;
    }>
  ) {
    if (!design.textLayer) return;
    const nextX = patch.x ?? design.textLayer.x;
    const nextY = patch.y ?? design.textLayer.y;
    const placed = clampToSafeStudioPosition(nextX, nextY, "text");
    onCommitDesign({
      ...design,
      textLayer: {
        ...design.textLayer,
        ...patch,
        x: placed.x,
        y: placed.y,
      },
    });
    onSelectLayer("text");
  }

  function handleSelectIcon(icon: CardCustomIcon) {
    const existing = design.iconLayer;
    onCommitDesign({
      ...design,
      iconLayer: existing
        ? { ...existing, icon }
        : {
            icon,
            x: 50,
            y: 50,
            scale: 1,
            color: "auto",
          },
    });
    onSelectLayer("icon");
  }

  function updateWatermarkProps(
    patch: Partial<{
      visible: boolean;
      x: number;
      y: number;
      scale: number;
      opacity: number;
    }>
  ) {
    const current = resolveWatermarkLayer(design.watermarkLayer);
    const pos = clampWatermarkPosition(
      patch.x ?? current.x,
      patch.y ?? current.y
    );
    onCommitDesign({
      ...design,
      watermarkLayer: {
        ...current,
        ...patch,
        x: pos.x,
        y: pos.y,
      },
    });
    if (patch.visible === false) {
      onSelectLayer(null);
    } else {
      onSelectLayer("watermark");
    }
  }

  function updateIconProps(
    patch: Partial<{
      scale: number;
      color: CardStudioTextColor;
      x: number;
      y: number;
    }>
  ) {
    if (!design.iconLayer) return;
    const nextX = patch.x ?? design.iconLayer.x;
    const nextY = patch.y ?? design.iconLayer.y;
    const placed = clampToSafeStudioPosition(nextX, nextY, "icon");
    onCommitDesign({
      ...design,
      iconLayer: {
        ...design.iconLayer,
        ...patch,
        x: placed.x,
        y: placed.y,
      },
    });
    onSelectLayer("icon");
  }

  async function handleFileSelected(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploadError(null);
    setUploadingImage(true);
    try {
      const dataUrl = await processCardImageUpload(file);
      const estimatedBytes = Math.round((dataUrl.length * 3) / 4);
      setPendingUpload({
        dataUrl,
        fileName: file.name,
        sizeKb: Math.max(1, Math.round(estimatedBytes / 1024)),
      });
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : "Não foi possível processar a imagem selecionada."
      );
      setPendingUpload(null);
    } finally {
      setUploadingImage(false);
    }
  }

  function applyPendingUpload() {
    if (!pendingUpload) return;
    onCommitDesign({
      ...design,
      imageLayer: {
        imageData: pendingUpload.dataUrl,
        opacity: design.imageLayer?.opacity ?? 88,
        scale: 1,
        offsetX: 0,
        offsetY: 0,
      },
    });
    setPendingUpload(null);
    setUploadError(null);
  }

  function handleSelectGalleryArt(artId: string) {
    setPendingUpload(null);
    setUploadError(null);
    onCommitDesign({
      ...design,
      imageLayer: {
        imageData: artId,
        opacity: design.imageLayer?.opacity ?? 90,
        scale: 1,
        offsetX: 0,
        offsetY: 0,
      },
    });
  }

  function updateImageProps(
    patch: Partial<{
      opacity: number;
      scale: number;
      offsetX: number;
      offsetY: number;
    }>
  ) {
    if (!design.imageLayer) return;
    onCommitDesign({
      ...design,
      imageLayer: {
        ...design.imageLayer,
        ...patch,
      },
    });
  }

  return (
    <aside
      aria-label="Ferramentas de personalização do cartão"
      data-testid="card-studio-tool-panel"
      className="flex flex-col rounded-[24px] border border-walk-border bg-walk-surface text-walk-ink shadow-[0_8px_30px_-18px_rgba(0,0,0,0.12)] min-w-0 w-full overflow-hidden"
    >
      {/* Category Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Categorias criativas"
        className="grid grid-cols-5 gap-1 p-2 border-b border-walk-border bg-walk-surface-alt/70"
      >
        {TOOL_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`studio-tab-${tab.id}`}
              aria-selected={active}
              aria-controls={`studio-panel-${tab.id}`}
              onClick={() => onTabChange(tab.id)}
              className={cn(
                "flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 rounded-xl px-1.5 py-2 text-[11px] sm:text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green",
                active
                  ? "bg-walk-surface text-walk-ink shadow-sm ring-1 ring-walk-border"
                  : "text-walk-ink-secondary hover:text-walk-ink hover:bg-walk-muted/60"
              )}
            >
              <Icon
                className={cn(
                  "h-3.5 w-3.5 shrink-0",
                  active ? "text-walk-green-text" : "text-walk-ink-muted"
                )}
                aria-hidden="true"
              />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Scrollable Tool Body */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5 max-h-none lg:max-h-[calc(100dvh-230px)]">
        {/* A. APARÊNCIA */}
        {activeTab === "aparencia" && (
          <div
            role="tabpanel"
            id="studio-panel-aparencia"
            aria-labelledby="studio-tab-aparencia"
            className="space-y-5"
          >
            {/* Color & Finish Swatches */}
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-walk-ink-secondary">
                  Cores e acabamentos suportados
                </h2>
                <span className="min-w-0 text-right">
                  <span className="block text-[11px] font-semibold text-walk-ink truncate">
                    {selectedColorPreset.name}
                  </span>
                  <span className="block text-[10px] text-walk-ink-muted truncate">
                    {selectedColorPreset.familyLabel}
                  </span>
                </span>
              </div>

              <div className="grid grid-cols-6 gap-2.5">
                {Object.values(CARD_COLOR_PRESETS).map((preset) => {
                  const selected = design.colorPreset === preset.id;
                  const included = preset.allowedPlans.includes(design.planTier);
                  const requiredPlan =
                    CARD_PLAN_CATALOG[
                      preset.allowedPlans.includes(design.planTier)
                        ? design.planTier
                        : preset.allowedPlans[0]
                    ];
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => handleSelectColor(preset.id)}
                      title={
                        included
                          ? `${preset.name} · ${preset.familyLabel} · incluído no plano ${selectedPlanSpec.name}`
                          : `${preset.name} · ${preset.familyLabel} · requer plano ${requiredPlan.name}`
                      }
                      aria-label={`${preset.name} (${preset.familyLabel})`}
                      aria-pressed={selected}
                      data-testid={`studio-color-${preset.id}`}
                      className={cn(
                        "group relative flex h-10 w-full items-center justify-center rounded-full border transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green disabled:opacity-50",
                        selected
                          ? "ring-2 ring-walk-green ring-offset-2 ring-offset-walk-surface scale-105 border-walk-green"
                          : "border-walk-border hover:scale-105"
                      )}
                      style={{ background: preset.surfaceGradient }}
                    >
                      {selected && (
                        <Check
                          className={cn(
                            "h-4 w-4 drop-shadow",
                            preset.isLightSurface ? "text-[#003328]" : "text-white"
                          )}
                          aria-hidden="true"
                        />
                      )}
                      {!included && (
                        <span
                          className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full border border-walk-surface bg-walk-ink text-white shadow-walk-xs"
                          aria-hidden="true"
                        >
                          <Lock className="h-2.5 w-2.5" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              <div role="status" aria-live="polite" className="space-y-1.5">
                {planChangeNotice && (
                  <div className="flex items-start gap-2 rounded-xl border border-amber-300/70 bg-amber-50 px-2.5 py-2 text-[11.5px] font-medium leading-snug text-amber-900">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      Esta cor muda o plano para{" "}
                      <strong className="font-bold">{planChangeNotice.planName}</strong>{" "}
                      · {planChangeNotice.billingLabel}
                    </span>
                  </div>
                )}
                <div className="flex items-start gap-2 rounded-xl border border-walk-green/30 bg-walk-green-soft/60 px-2.5 py-2 text-[11.5px] font-medium leading-snug text-walk-green-text">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Incluído no plano {selectedPlanSpec.name}</span>
                </div>
              </div>
              <p className="text-[11px] text-walk-ink-muted leading-relaxed">
                Cores Clássicas (Verde Floresta, Preto Obsidiana, Branco Pérola, Esmeralda) são gratuitas. Acabamentos Metal, Ultra e Edição Especial ajustam o plano automaticamente.
              </p>
            </div>

            {/* Studio Surface Patterns */}
            <div className="space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-walk-ink-secondary">
                Padrão de superfície
              </h2>
              <div className="grid grid-cols-2 gap-2">
                {CARD_STUDIO_PATTERNS.map((pat) => {
                  const active = design.pattern === pat.id;
                  return (
                    <button
                      key={pat.id}
                      type="button"
                      disabled={disabled}
                      onClick={() =>
                        onCommitDesign({ ...design, pattern: pat.id })
                      }
                      aria-pressed={active}
                      data-testid={`studio-pattern-${pat.id}`}
                      className={cn(
                        "rounded-xl border p-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green disabled:opacity-50",
                        active
                          ? "border-walk-green bg-walk-green-soft/60"
                          : "border-walk-border bg-walk-surface hover:bg-walk-muted/50"
                      )}
                    >
                      <p className="text-xs font-semibold text-walk-ink">
                        {pat.label}
                      </p>
                      <p className="text-[10.5px] text-walk-ink-muted mt-0.5 leading-snug">
                        {pat.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Plan & Material Tier */}
            <div className="space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-walk-ink-secondary">
                Material e plano WALK
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {CARD_PLAN_LIST.map((plan) => {
                  const active = design.planTier === plan.id;
                  return (
                    <button
                      key={plan.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => handleSelectPlan(plan.id)}
                      aria-pressed={active}
                      className={cn(
                        "rounded-xl border px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green disabled:opacity-50",
                        active
                          ? "border-walk-green bg-walk-green-soft/60"
                          : "border-walk-border bg-walk-surface hover:bg-walk-muted/50"
                      )}
                    >
                      <p className="text-xs font-bold text-walk-ink">
                        {plan.name}
                      </p>
                      <p className="text-[10px] text-walk-ink-muted truncate mt-0.5">
                        {plan.billingLabel}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Network & Debit/Credit Function */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-walk-ink-secondary">
                  Rede
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {(["visa", "mastercard"] as const).map((net) => (
                    <button
                      key={net}
                      type="button"
                      disabled={disabled}
                      onClick={() =>
                        onCommitDesign({ ...design, network: net })
                      }
                      aria-pressed={design.network === net}
                      className={cn(
                        "rounded-xl border py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green disabled:opacity-50",
                        design.network === net
                          ? "border-walk-green bg-walk-green-soft/70 text-walk-ink"
                          : "border-walk-border text-walk-ink-secondary hover:bg-walk-muted/50"
                      )}
                    >
                      {CARD_NETWORK_SPECS[net].name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-walk-ink-secondary">
                  Modalidade
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {(["debit", "credit"] as const).map((fn) => (
                    <button
                      key={fn}
                      type="button"
                      disabled={disabled}
                      onClick={() =>
                        onCommitDesign({ ...design, cardFunction: fn })
                      }
                      aria-pressed={design.cardFunction === fn}
                      className={cn(
                        "rounded-xl border py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green disabled:opacity-50",
                        design.cardFunction === fn
                          ? "border-walk-green bg-walk-green-soft/70 text-walk-ink"
                          : "border-walk-border text-walk-ink-secondary hover:bg-walk-muted/50"
                      )}
                    >
                      {CARD_FUNCTION_SPECS[fn].label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* B. TEXTO PERSONALIZADO */}
        {activeTab === "texto" && (
          <div
            role="tabpanel"
            id="studio-panel-texto"
            aria-labelledby="studio-tab-texto"
            className="space-y-5"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="studio-text-input"
                  className="text-xs font-bold uppercase tracking-wider text-walk-ink-secondary"
                >
                  Texto gravado no cartão
                </label>
                <span className="font-mono text-[11px] text-walk-ink-muted tabular-nums">
                  {design.textLayer?.content.length ?? 0}/{CARD_TEXT_MAX_LENGTH}
                </span>
              </div>
              <input
                id="studio-text-input"
                data-testid="studio-text-input"
                type="text"
                maxLength={CARD_TEXT_MAX_LENGTH}
                disabled={disabled}
                value={design.textLayer?.content ?? ""}
                onChange={(e) => handleTextContentChange(e.target.value)}
                placeholder="Ex.: WALK COIMBRA · VIAGENS"
                className="w-full rounded-xl border border-walk-border bg-walk-surface-alt px-3.5 py-2.5 text-sm font-mono uppercase tracking-wider text-walk-ink placeholder:text-walk-ink-muted/70 placeholder:normal-case placeholder:tracking-normal focus:border-walk-green focus:outline-none focus:ring-2 focus:ring-walk-green/25"
              />
              {textWarning ? (
                <p
                  role="alert"
                  className="text-xs font-medium text-red-600 dark:text-red-400"
                >
                  {textWarning}
                </p>
              ) : (
                <p className="text-[11px] text-walk-ink-muted">
                  Arrasta diretamente no cartão ou ajusta abaixo dentro da margem segura de impressão.
                </p>
              )}
            </div>

            {design.textLayer && (
              <>
                {/* Size & Alignment */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-walk-ink-secondary">
                      Tamanho
                    </p>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: "sm", label: "P" },
                          { id: "md", label: "M" },
                          { id: "lg", label: "G" },
                        ] as const
                      ).map((sz) => (
                        <button
                          key={sz.id}
                          type="button"
                          disabled={disabled}
                          aria-pressed={design.textLayer?.size === sz.id}
                          onClick={() => updateTextProps({ size: sz.id })}
                          className={cn(
                            "rounded-xl border py-2 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green",
                            design.textLayer?.size === sz.id
                              ? "border-walk-green bg-walk-green-soft/70 text-walk-ink"
                              : "border-walk-border text-walk-ink-secondary hover:bg-walk-muted/50"
                          )}
                        >
                          {sz.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-walk-ink-secondary">
                      Alinhamento
                    </p>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: "left", label: "Esquerda", icon: AlignLeft },
                          { id: "center", label: "Centro", icon: AlignCenter },
                          { id: "right", label: "Direita", icon: AlignRight },
                        ] as const
                      ).map((al) => {
                        const Icon = al.icon;
                        return (
                          <button
                            key={al.id}
                            type="button"
                            disabled={disabled}
                            aria-label={`Alinhar texto à ${al.label.toLowerCase()}`}
                            aria-pressed={design.textLayer?.align === al.id}
                            onClick={() => updateTextProps({ align: al.id })}
                            className={cn(
                              "flex items-center justify-center rounded-xl border py-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green",
                              design.textLayer?.align === al.id
                                ? "border-walk-green bg-walk-green-soft/70 text-walk-ink"
                                : "border-walk-border text-walk-ink-secondary hover:bg-walk-muted/50"
                            )}
                          >
                            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Color Swatches */}
                <div className="space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-walk-ink-secondary">
                    Cor do texto
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {CARD_STUDIO_TEXT_COLORS.map((col) => {
                      const active = design.textLayer?.color === col.id;
                      return (
                        <button
                          key={col.id}
                          type="button"
                          disabled={disabled}
                          title={col.label}
                          aria-label={`Cor do texto: ${col.label}`}
                          aria-pressed={active}
                          onClick={() => updateTextProps({ color: col.id })}
                          className={cn(
                            "h-8 w-8 rounded-full border transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green",
                            active
                              ? "ring-2 ring-walk-green ring-offset-2 ring-offset-walk-surface scale-105 border-walk-green"
                              : "border-walk-border hover:scale-105"
                          )}
                          style={{ background: col.swatchHex }}
                        />
                      );
                    })}
                  </div>
                </div>

                {/* Safe Position Presets + Fine Sliders */}
                <div className="space-y-2.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-walk-ink-secondary">
                    Posição na área segura
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {TEXT_SAFE_PRESETS.map((pos) => (
                      <button
                        key={pos.id}
                        type="button"
                        disabled={disabled}
                        onClick={() =>
                          updateTextProps({
                            x: pos.x,
                            y: pos.y,
                            align: pos.align,
                          })
                        }
                        className="rounded-xl border border-walk-border px-2.5 py-1.5 text-xs font-medium text-walk-ink-secondary hover:text-walk-ink hover:bg-walk-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green"
                      >
                        {pos.label}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <label className="space-y-1">
                      <span className="flex justify-between text-[11px] text-walk-ink-muted">
                        <span>Horizontal</span>
                        <span className="font-mono tabular-nums">
                          {Math.round(design.textLayer.x)}%
                        </span>
                      </span>
                      <input
                        type="range"
                        min={21}
                        max={79}
                        value={Math.round(design.textLayer.x)}
                        disabled={disabled}
                        onChange={(e) =>
                          updateTextProps({ x: Number(e.target.value) })
                        }
                        className="w-full accent-walk-green"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="flex justify-between text-[11px] text-walk-ink-muted">
                        <span>Vertical</span>
                        <span className="font-mono tabular-nums">
                          {Math.round(design.textLayer.y)}%
                        </span>
                      </span>
                      <input
                        type="range"
                        min={16}
                        max={84}
                        value={Math.round(design.textLayer.y)}
                        disabled={disabled}
                        onChange={(e) =>
                          updateTextProps({ y: Number(e.target.value) })
                        }
                        className="w-full accent-walk-green"
                      />
                    </label>
                  </div>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={disabled}
                  onClick={() => {
                    onCommitDesign({ ...design, textLayer: null });
                    onSelectLayer(null);
                  }}
                  className="w-full text-red-600 dark:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remover texto personalizado
                </Button>
              </>
            )}
          </div>
        )}

        {/* C. ÍCONES E ELEMENTOS GRÁFICOS */}
        {activeTab === "icones" && (() => {
          const wm = resolveWatermarkLayer(design.watermarkLayer);
          return (
          <div
            role="tabpanel"
            id="studio-panel-icones"
            aria-labelledby="studio-tab-icones"
            className="space-y-5"
          >
            {/* Emblema WALK de fundo — centrado por defeito (50%, 50%) e editável/móvel */}
            <div className="rounded-2xl border border-walk-border bg-walk-surface-alt/70 p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-xs font-bold uppercase tracking-wider text-walk-ink-secondary">
                    Emblema de fundo WALK
                  </h2>
                  <p className="text-[11px] text-walk-ink-muted">
                    Centrado por defeito ou arrastável diretamente no cartão
                  </p>
                </div>
                <button
                  type="button"
                  disabled={disabled}
                  data-testid="studio-watermark-toggle"
                  onClick={() => updateWatermarkProps({ visible: !wm.visible })}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green",
                    wm.visible
                      ? "border-walk-green/40 bg-walk-green-soft text-walk-green-text"
                      : "border-walk-border bg-walk-surface text-walk-ink-muted"
                  )}
                >
                  {wm.visible ? (
                    <>
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      Visível
                    </>
                  ) : (
                    <>
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                      Oculto
                    </>
                  )}
                </button>
              </div>

              {wm.visible && (
                <div className="space-y-3 pt-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] tabular-nums text-walk-ink-muted">
                      Posição: {Math.round(wm.x)}% × {Math.round(wm.y)}%
                    </span>
                    <button
                      type="button"
                      disabled={disabled}
                      data-testid="studio-watermark-center"
                      onClick={() =>
                        updateWatermarkProps({ x: 50, y: 50, visible: true })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-walk-border bg-walk-surface px-2.5 py-1 text-[11px] font-semibold text-walk-ink hover:border-walk-green hover:text-walk-green-text transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green"
                    >
                      <Crosshair className="h-3 w-3" aria-hidden="true" />
                      Centro exato
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="flex justify-between text-[11px] font-medium text-walk-ink-secondary">
                        <span>Horizontal (X)</span>
                        <span className="font-mono tabular-nums text-walk-ink">
                          {Math.round(wm.x)}%
                        </span>
                      </span>
                      <input
                        type="range"
                        min={16}
                        max={84}
                        step={1}
                        disabled={disabled}
                        value={Math.round(wm.x)}
                        onChange={(e) =>
                          updateWatermarkProps({ x: Number(e.target.value) })
                        }
                        className="w-full accent-walk-green"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="flex justify-between text-[11px] font-medium text-walk-ink-secondary">
                        <span>Vertical (Y)</span>
                        <span className="font-mono tabular-nums text-walk-ink">
                          {Math.round(wm.y)}%
                        </span>
                      </span>
                      <input
                        type="range"
                        min={18}
                        max={82}
                        step={1}
                        disabled={disabled}
                        value={Math.round(wm.y)}
                        onChange={(e) =>
                          updateWatermarkProps({ y: Number(e.target.value) })
                        }
                        className="w-full accent-walk-green"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="flex justify-between text-[11px] font-medium text-walk-ink-secondary">
                        <span>Tamanho</span>
                        <span className="font-mono tabular-nums text-walk-ink">
                          {Math.round(wm.scale * 100)}%
                        </span>
                      </span>
                      <input
                        type="range"
                        min={55}
                        max={155}
                        step={5}
                        disabled={disabled}
                        value={Math.round(wm.scale * 100)}
                        onChange={(e) =>
                          updateWatermarkProps({
                            scale: Number(e.target.value) / 100,
                          })
                        }
                        className="w-full accent-walk-green"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="flex justify-between text-[11px] font-medium text-walk-ink-secondary">
                        <span>Intensidade</span>
                        <span className="font-mono tabular-nums text-walk-ink">
                          {wm.opacity}%
                        </span>
                      </span>
                      <input
                        type="range"
                        min={20}
                        max={100}
                        step={5}
                        disabled={disabled}
                        value={wm.opacity}
                        onChange={(e) =>
                          updateWatermarkProps({
                            opacity: Number(e.target.value),
                          })
                        }
                        className="w-full accent-walk-green"
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-walk-ink-secondary">
                  Biblioteca WALK e símbolos
                </h2>
                {design.iconLayer && (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      onCommitDesign({ ...design, iconLayer: null });
                      onSelectLayer(null);
                    }}
                    className="text-[11px] font-semibold text-red-600 dark:text-red-400 hover:underline"
                  >
                    Remover
                  </button>
                )}
              </div>

              <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
                {CARD_CUSTOM_ICONS.map((item) => {
                  const selected = design.iconLayer?.icon === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => handleSelectIcon(item.id)}
                      aria-label={item.label}
                      aria-pressed={selected}
                      data-testid={`studio-icon-${item.id}`}
                      className={cn(
                        "flex flex-col items-center justify-center gap-1 rounded-xl border p-2.5 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green disabled:opacity-50",
                        selected
                          ? "border-walk-green bg-walk-green-soft/75 text-walk-ink ring-1 ring-walk-green"
                          : "border-walk-border bg-walk-surface text-walk-ink-secondary hover:bg-walk-muted/60 hover:text-walk-ink"
                      )}
                    >
                      <CustomIconGlyph icon={item.id} className="h-5 w-5" />
                      <span className="text-[9.5px] font-medium truncate max-w-full">
                        {item.id === "walk" ? "WALK" : item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {design.iconLayer && (
              <>
                <label className="block space-y-1.5">
                  <span className="flex justify-between text-xs font-semibold text-walk-ink-secondary">
                    <span>Tamanho do ícone</span>
                    <span className="font-mono tabular-nums text-walk-ink">
                      {Math.round(design.iconLayer.scale * 100)}%
                    </span>
                  </span>
                  <input
                    type="range"
                    min={65}
                    max={180}
                    step={5}
                    disabled={disabled}
                    value={Math.round(design.iconLayer.scale * 100)}
                    onChange={(e) =>
                      updateIconProps({ scale: Number(e.target.value) / 100 })
                    }
                    className="w-full accent-walk-green"
                  />
                </label>

                <div className="space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-walk-ink-secondary">
                    Cor do ícone
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {CARD_STUDIO_TEXT_COLORS.map((col) => {
                      const active = design.iconLayer?.color === col.id;
                      return (
                        <button
                          key={col.id}
                          type="button"
                          disabled={disabled}
                          title={col.label}
                          aria-label={`Cor do ícone: ${col.label}`}
                          aria-pressed={active}
                          onClick={() => updateIconProps({ color: col.id })}
                          className={cn(
                            "h-8 w-8 rounded-full border transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green",
                            active
                              ? "ring-2 ring-walk-green ring-offset-2 ring-offset-walk-surface scale-105 border-walk-green"
                              : "border-walk-border hover:scale-105"
                          )}
                          style={{ background: col.swatchHex }}
                        />
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-walk-ink-secondary">
                    Posição segura
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {ICON_SAFE_PRESETS.map((pos) => (
                      <button
                        key={pos.id}
                        type="button"
                        disabled={disabled}
                        onClick={() => updateIconProps({ x: pos.x, y: pos.y })}
                        className="rounded-xl border border-walk-border px-2.5 py-1.5 text-xs font-medium text-walk-ink-secondary hover:text-walk-ink hover:bg-walk-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green"
                      >
                        {pos.label}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
          );
        })()}

        {/* D. IMAGENS E UPLOAD */}
        {activeTab === "imagem" && (
          <div
            role="tabpanel"
            id="studio-panel-imagem"
            aria-labelledby="studio-tab-imagem"
            className="space-y-5"
          >
            {/* Local File Upload */}
            <div className="space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-walk-ink-secondary">
                Carregar imagem do dispositivo
              </h2>
              <input
                ref={fileInputRef}
                data-testid="studio-image-file-input"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                disabled={disabled || uploadingImage}
                onChange={handleFileSelected}
                className="sr-only"
              />
              <button
                type="button"
                disabled={disabled || uploadingImage}
                onClick={() => fileInputRef.current?.click()}
                className="w-full rounded-2xl border-2 border-dashed border-walk-border bg-walk-surface-alt/60 hover:border-walk-green hover:bg-walk-green-soft/30 px-4 py-5 flex flex-col items-center justify-center gap-1.5 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green disabled:opacity-50"
              >
                <Upload
                  className="h-5 w-5 text-walk-green-text"
                  aria-hidden="true"
                />
                <span className="text-xs font-semibold text-walk-ink">
                  {uploadingImage
                    ? "A validar e otimizar imagem..."
                    : "Escolher PNG, JPEG ou WebP"}
                </span>
                <span className="text-[11px] text-walk-ink-muted">
                  Processamento local seguro · máx. 10 MB (otimizado para o cartão)
                </span>
              </button>

              {uploadError && (
                <div
                  role="alert"
                  data-testid="studio-upload-error"
                  className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-xs font-medium text-red-700 dark:text-red-300"
                >
                  {uploadError}
                </div>
              )}

              {/* Preview Before Applying */}
              {pendingUpload && (
                <div
                  data-testid="studio-upload-preview"
                  className="rounded-2xl border border-walk-green/40 bg-walk-green-soft/30 p-3 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-walk-ink truncate">
                      Pré-visualização: {pendingUpload.fileName}
                    </span>
                    <span className="font-mono text-[11px] text-walk-ink-muted shrink-0">
                      {pendingUpload.sizeKb} KB
                    </span>
                  </div>
                  <div className="aspect-[1.586/1] w-full overflow-hidden rounded-xl border border-walk-border bg-black/20">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={pendingUpload.dataUrl}
                      alt="Pré-visualização da imagem carregada"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      className="flex-1"
                      onClick={applyPendingUpload}
                    >
                      Aplicar ao cartão
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setPendingUpload(null)}
                    >
                      Cancelar
                    </Button>
                  </div>
                </div>
              )}
            </div>

            {/* WALK Curated Art Gallery */}
            <div className="space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-walk-ink-secondary">
                Galeria de arte WALK
              </h2>
              <div className="grid grid-cols-2 gap-2">
                {CARD_ART_GALLERY.map((art) => {
                  const selected = design.imageLayer?.imageData === art.id;
                  return (
                    <button
                      key={art.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => handleSelectGalleryArt(art.id)}
                      aria-pressed={selected}
                      data-testid={`studio-art-${art.id}`}
                      className={cn(
                        "group overflow-hidden rounded-xl border text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green disabled:opacity-50",
                        selected
                          ? "border-walk-green ring-1 ring-walk-green"
                          : "border-walk-border hover:border-walk-ink-muted"
                      )}
                    >
                      <div
                        className="h-12 w-full"
                        style={{ background: art.previewGradient }}
                      />
                      <div className="px-2.5 py-1.5 bg-walk-surface flex items-center justify-between gap-1">
                        <span className="text-[11px] font-semibold text-walk-ink truncate">
                          {art.label}
                        </span>
                        {selected && (
                          <Check
                            className="h-3.5 w-3.5 text-walk-green-text shrink-0"
                            aria-hidden="true"
                          />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Applied Image Adjustments (Contrast/Legibility, Scale, Alignment & Position) */}
            {design.imageLayer && (
              <div className="space-y-3 rounded-2xl border border-walk-border bg-walk-surface-alt/50 p-3.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-walk-ink-secondary">
                  Enquadramento, contraste e legibilidade
                </p>

                <div className="space-y-1.5">
                  <span className="block text-[11px] font-medium text-walk-ink-muted">
                    Contraste para legibilidade dos dados
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { label: "Alta legib.", opacity: 60 },
                      { label: "Equilibrado", opacity: 80 },
                      { label: "Imagem cheia", opacity: 100 },
                    ].map((preset) => {
                      const active = design.imageLayer?.opacity === preset.opacity;
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          disabled={disabled}
                          aria-pressed={active}
                          onClick={() =>
                            updateImageProps({ opacity: preset.opacity })
                          }
                          className={cn(
                            "min-h-[34px] rounded-xl border px-2 py-1 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green",
                            active
                              ? "border-walk-green bg-walk-green-soft text-walk-green-text"
                              : "border-walk-border bg-walk-surface text-walk-ink-secondary hover:border-walk-border-strong hover:text-walk-ink"
                          )}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="block space-y-1">
                  <span className="flex justify-between text-[11px] text-walk-ink-muted">
                    <span>Opacidade da imagem</span>
                    <span className="font-mono tabular-nums text-walk-ink">
                      {design.imageLayer.opacity}%
                    </span>
                  </span>
                  <input
                    type="range"
                    min={25}
                    max={100}
                    disabled={disabled}
                    value={design.imageLayer.opacity}
                    onChange={(e) =>
                      updateImageProps({ opacity: Number(e.target.value) })
                    }
                    className="w-full accent-walk-green"
                  />
                </label>

                <div className="space-y-1.5">
                  <span className="block text-[11px] font-medium text-walk-ink-muted">
                    Alinhamento rápido
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { label: "Topo", x: 0, y: -20 },
                      { label: "Centrar", x: 0, y: 0 },
                      { label: "Base", x: 0, y: 20 },
                    ].map((pos) => {
                      const active =
                        design.imageLayer?.offsetX === pos.x &&
                        design.imageLayer?.offsetY === pos.y;
                      return (
                        <button
                          key={pos.label}
                          type="button"
                          disabled={disabled}
                          aria-pressed={active}
                          onClick={() =>
                            updateImageProps({ offsetX: pos.x, offsetY: pos.y })
                          }
                          className={cn(
                            "min-h-[34px] rounded-xl border px-2 py-1 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green",
                            active
                              ? "border-walk-green bg-walk-green-soft text-walk-green-text"
                              : "border-walk-border bg-walk-surface text-walk-ink-secondary hover:border-walk-border-strong hover:text-walk-ink"
                          )}
                        >
                          {pos.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="block space-y-1">
                  <span className="flex justify-between text-[11px] text-walk-ink-muted">
                    <span>Escala / Recorte</span>
                    <span className="font-mono tabular-nums text-walk-ink">
                      {Math.round(design.imageLayer.scale * 100)}%
                    </span>
                  </span>
                  <input
                    type="range"
                    min={100}
                    max={200}
                    step={5}
                    disabled={disabled}
                    value={Math.round(design.imageLayer.scale * 100)}
                    onChange={(e) =>
                      updateImageProps({ scale: Number(e.target.value) / 100 })
                    }
                    className="w-full accent-walk-green"
                  />
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="space-y-1">
                    <span className="flex justify-between text-[11px] text-walk-ink-muted">
                      <span>Desvio X</span>
                      <span className="font-mono tabular-nums">
                        {design.imageLayer.offsetX}%
                      </span>
                    </span>
                    <input
                      type="range"
                      min={-35}
                      max={35}
                      disabled={disabled}
                      value={design.imageLayer.offsetX}
                      onChange={(e) =>
                        updateImageProps({ offsetX: Number(e.target.value) })
                      }
                      className="w-full accent-walk-green"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="flex justify-between text-[11px] text-walk-ink-muted">
                      <span>Desvio Y</span>
                      <span className="font-mono tabular-nums">
                        {design.imageLayer.offsetY}%
                      </span>
                    </span>
                    <input
                      type="range"
                      min={-35}
                      max={35}
                      disabled={disabled}
                      value={design.imageLayer.offsetY}
                      onChange={(e) =>
                        updateImageProps({ offsetY: Number(e.target.value) })
                      }
                      className="w-full accent-walk-green"
                    />
                  </label>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={disabled}
                  onClick={() =>
                    onCommitDesign({ ...design, imageLayer: null })
                  }
                  className="w-full text-red-600 dark:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remover imagem do cartão
                </Button>
              </div>
            )}
          </div>
        )}

        {/* E. CRIAÇÃO COM IA (Honest Unavailable State — Zero Fake Generation) */}
        {activeTab === "ia" && (
          <div
            role="tabpanel"
            id="studio-panel-ia"
            aria-labelledby="studio-tab-ia"
            data-testid="studio-ai-panel"
            className="space-y-4"
          >
            <div className="rounded-2xl border border-walk-border bg-walk-surface-alt/70 p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles
                    className="h-4 w-4 text-walk-ink-muted shrink-0"
                    aria-hidden="true"
                  />
                  <h2 className="text-sm font-bold text-walk-ink">
                    Criação visual com IA
                  </h2>
                </div>
                <span className="rounded-full border border-walk-border bg-walk-surface px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-walk-ink-secondary shrink-0">
                  Indisponível
                </span>
              </div>

              <p className="text-xs text-walk-ink-secondary leading-relaxed">
                A geração automática de fundos por inteligência artificial não está ligada a um serviço externo de geração de imagem neste ambiente. Para manter total transparência, a WALK não simula resultados falsos de IA.
              </p>

              <label className="block space-y-1.5">
                <span className="text-[11px] font-semibold text-walk-ink-muted">
                  Descrição conceptual (indisponível para geração)
                </span>
                <textarea
                  rows={3}
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="Ex.: «cartão preto minimalista com linhas verdes luminosas»"
                  aria-describedby="studio-ai-unavailable-note"
                  className="w-full resize-none rounded-xl border border-walk-border bg-walk-surface px-3 py-2 text-xs text-walk-ink placeholder:text-walk-ink-muted/70 focus:border-walk-green focus:outline-none"
                />
              </label>

              <Button
                type="button"
                variant="outline"
                disabled
                className="w-full"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Geração com IA indisponível neste ambiente
              </Button>

              <p
                id="studio-ai-unavailable-note"
                className="text-[11px] text-walk-ink-muted flex items-start gap-1.5"
              >
                <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Podes alcançar composições semelhantes agora mesmo com cores, padrões WALK e carregamento local de imagem.
                </span>
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onTabChange("aparencia")}
              >
                <Palette className="h-3.5 w-3.5" /> Cores e padrões
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onTabChange("imagem")}
              >
                <ImageIcon className="h-3.5 w-3.5" /> Galeria e upload
              </Button>
            </div>
          </div>
        )}

        {/* Transparent Pricing Summary (always visible when an upgrade/customization fee applies) */}
        <div className="rounded-2xl border border-walk-border bg-walk-surface-alt/60 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-walk-ink-secondary">
              Custo estimado ao guardar design
            </span>
            <span
              data-testid="studio-estimated-fee"
              className="font-mono font-bold tabular-nums text-walk-ink"
            >
              {pricing.totalFeeEurMinor > 0
                ? formatMinorMoney(pricing.totalFeeEurMinor, "EUR")
                : "Gratuito"}
            </span>
          </div>

          {pricing.items.length > 0 && (
            <ul className="space-y-1 border-t border-walk-border pt-2">
              {pricing.items.map((item) => (
                <li
                  key={item.label}
                  className="flex items-center justify-between gap-2 text-[11px] text-walk-ink-secondary"
                >
                  <span className="truncate">{item.label}</span>
                  <span className="font-mono tabular-nums shrink-0">
                    {formatMinorMoney(item.amountEurMinor, "EUR")}
                  </span>
                </li>
              ))}
            </ul>
          )}

          {pricing.totalFeeEurMinor > 0 && accounts.length > 0 && (
            <label className="block space-y-1 pt-1 border-t border-walk-border">
              <span className="text-[11px] font-semibold text-walk-ink-secondary">
                Conta para débito de demonstração ({currency})
              </span>
              <select
                value={paymentAccountId}
                disabled={disabled}
                onChange={(e) => onPaymentAccountChange(e.target.value)}
                className="w-full rounded-xl border border-walk-border bg-walk-surface px-2.5 py-2 text-xs text-walk-ink focus:border-walk-green focus:outline-none"
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.currency} · Disponível:{" "}
                    {formatMinorMoney(acc.availableMinor, acc.currency)}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      </div>
    </aside>
  );
}
