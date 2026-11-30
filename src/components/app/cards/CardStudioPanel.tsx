"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Image as ImageIcon,
  Lock,
  Palette,
  Sparkles,
  Trash2,
  Type,
  Upload,
} from "lucide-react";
import { WalkCard } from "@/components/cards/WalkCard";
import {
  AlertBanner,
  Button,
  Card,
} from "@/components/ui/primitives";
import {
  CARD_ART_GALLERY,
  CARD_COLOR_PRESETS,
  CARD_COLOR_PRESET_LIST,
  CARD_CUSTOM_ICONS,
  CARD_FUNCTION_SPECS,
  CARD_NETWORK_SPECS,
  CARD_PLAN_CATALOG,
  CARD_PLAN_LIST,
  calculateCardCustomizationUpdatePricing,
} from "@/lib/card-catalog";
import { processCardImageUpload } from "@/lib/card-image-upload";
import { CARD_MATERIAL_META } from "@/lib/design-tokens";
import { formatMinorMoney } from "@/lib/money";
import type {
  AccountSummary,
  CardColorPreset,
  CardCustomIcon,
  CardCustomIconPosition,
  CardFunction,
  CardMaterial,
  CardNetwork,
  CardPlanTier,
  CardRecord,
  CurrencyCode,
} from "@/lib/types";
import { cn } from "@/lib/utils";

interface CardStudioPanelProps {
  card: CardRecord;
  accounts: AccountSummary[];
  currency: CurrencyCode;
  saving: boolean;
  onApplyCustomization: (
    cardId: string,
    payload: {
      network: CardNetwork;
      cardFunction: CardFunction;
      planTier: CardPlanTier;
      colorPreset: CardColorPreset;
      tier: CardRecord["tier"];
      material: CardMaterial;
      accent: CardRecord["accent"];
      customText: string | null;
      customIcon: CardCustomIcon | null;
      customIconPosition: CardCustomIconPosition;
      customImageData: string | null;
      customImageOpacity: number;
      paymentAccountId: string;
    }
  ) => Promise<void>;
}

type StudioTab = "cor" | "rede" | "texto_icone" | "imagem";

export function CardStudioPanel({
  card,
  accounts,
  currency,
  saving,
  onApplyCustomization,
}: CardStudioPanelProps) {
  const [tab, setTab] = useState<StudioTab>("cor");
  const [network, setNetwork] = useState<CardNetwork>(card.network ?? "visa");
  const [cardFunction, setCardFunction] = useState<CardFunction>(
    card.cardFunction ?? "debit"
  );
  const [planTier, setPlanTier] = useState<CardPlanTier>(
    card.planTier ?? "standard"
  );
  const [colorPreset, setColorPreset] = useState<CardColorPreset>(
    card.colorPreset ?? "classic_forest"
  );
  const [customText, setCustomText] = useState<string>(card.customText ?? "");
  const [customIcon, setCustomIcon] = useState<CardCustomIcon | null>(
    card.customIcon ?? null
  );
  const [customIconPosition, setCustomIconPosition] =
    useState<CardCustomIconPosition>(card.customIconPosition ?? "top-right");
  const [customImageData, setCustomImageData] = useState<string | null>(
    card.customImageData ?? null
  );
  const [customImageOpacity, setCustomImageOpacity] = useState<number>(
    card.customImageOpacity ?? 85
  );
  const [paymentAccountId, setPaymentAccountId] = useState<string>(
    card.accountId
  );
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync draft state when user switches selected card
  useEffect(() => {
    setNetwork(card.network ?? "visa");
    setCardFunction(card.cardFunction ?? "debit");
    setPlanTier(card.planTier ?? "standard");
    setColorPreset(card.colorPreset ?? "classic_forest");
    setCustomText(card.customText ?? "");
    setCustomIcon(card.customIcon ?? null);
    setCustomIconPosition(card.customIconPosition ?? "top-right");
    setCustomImageData(card.customImageData ?? null);
    setCustomImageOpacity(card.customImageOpacity ?? 85);
    setPaymentAccountId(card.accountId);
    setUploadError(null);
  }, [
    card.id,
    card.network,
    card.cardFunction,
    card.planTier,
    card.colorPreset,
    card.customText,
    card.customIcon,
    card.customIconPosition,
    card.customImageData,
    card.customImageOpacity,
    card.accountId,
  ]);

  const presetSpec = CARD_COLOR_PRESETS[colorPreset] ?? CARD_COLOR_PRESETS.classic_forest;
  const planSpec = CARD_PLAN_CATALOG[planTier];
  const effectiveMaterial: CardMaterial =
    card.kind === "disposable"
      ? "polymer"
      : presetSpec.family === "metal"
        ? "brushed_metal"
        : presetSpec.family === "ultra"
          ? "platinum_plated"
          : planSpec.defaultMaterial;

  const isDirty = useMemo(() => {
    return (
      network !== (card.network ?? "visa") ||
      cardFunction !== (card.cardFunction ?? "debit") ||
      planTier !== (card.planTier ?? "standard") ||
      colorPreset !== (card.colorPreset ?? "classic_forest") ||
      (customText.trim() || null) !== (card.customText ?? null) ||
      customIcon !== (card.customIcon ?? null) ||
      customIconPosition !== (card.customIconPosition ?? "top-right") ||
      (customImageData || null) !== (card.customImageData ?? null) ||
      customImageOpacity !== (card.customImageOpacity ?? 85)
    );
  }, [
    card,
    network,
    cardFunction,
    planTier,
    colorPreset,
    customText,
    customIcon,
    customIconPosition,
    customImageData,
    customImageOpacity,
  ]);

  const pricing = useMemo(
    () =>
      calculateCardCustomizationUpdatePricing({
        currentPlanTier: card.planTier ?? "standard",
        nextPlanTier: planTier,
        hadText: Boolean(card.customText),
        hasText: Boolean(customText.trim()),
        hadIcon: Boolean(card.customIcon),
        hasIcon: Boolean(customIcon),
        hadImage: Boolean(card.customImageData),
        hasImage: Boolean(customImageData),
      }),
    [card, planTier, customText, customIcon, customImageData]
  );

  function handleSelectPlan(nextPlan: CardPlanTier) {
    setPlanTier(nextPlan);
    const currentPresetSpec = CARD_COLOR_PRESETS[colorPreset];
    if (!currentPresetSpec.allowedPlans.includes(nextPlan)) {
      setColorPreset(CARD_PLAN_CATALOG[nextPlan].defaultColorPreset);
    }
  }

  function handleSelectColor(nextColor: CardColorPreset) {
    const target = CARD_COLOR_PRESETS[nextColor];
    setColorPreset(nextColor);
    // If color belongs to a higher plan than currently selected, auto-select its lowest eligible plan
    if (!target.allowedPlans.includes(planTier)) {
      setPlanTier(target.allowedPlans[0]);
    }
  }

  async function handleFileUpload(file: File | undefined) {
    if (!file) return;
    setUploadError(null);
    try {
      const dataUrl = await processCardImageUpload(file);
      setCustomImageData(dataUrl);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Erro ao processar a imagem."
      );
    }
  }

  async function handleSave() {
    await onApplyCustomization(card.id, {
      network,
      cardFunction,
      planTier,
      colorPreset,
      tier: presetSpec.defaultVariant,
      material: effectiveMaterial,
      accent: presetSpec.defaultAccent,
      customText: customText.trim() || null,
      customIcon,
      customIconPosition,
      customImageData: customImageData || null,
      customImageOpacity,
      paymentAccountId,
    });
  }

  const disabled = saving || card.status === "cancelled";

  const colorGroups: Array<{
    key: string;
    title: string;
    subtitle: string;
    items: typeof CARD_COLOR_PRESET_LIST;
  }> = [
    {
      key: "classic",
      title: "Cartão Clássico (Cores livres)",
      subtitle: "Incluído em Standard e todos os planos",
      items: CARD_COLOR_PRESET_LIST.filter((c) => c.family === "classic"),
    },
    {
      key: "plus_premium",
      title: "Plus & Premium",
      subtitle: "Verde Sálvia, Cinzento Ardósia, Azul Meia-Noite e Rosa",
      items: CARD_COLOR_PRESET_LIST.filter((c) => c.family === "plus_premium"),
    },
    {
      key: "metal",
      title: "Metal · Aço Inoxidável",
      subtitle: "Preto, Ouro, Bronze e Prata",
      items: CARD_COLOR_PRESET_LIST.filter((c) => c.family === "metal"),
    },
    {
      key: "ultra",
      title: "Ultra · Revestido a Platina",
      subtitle: "Platina Pura e Platina Escura",
      items: CARD_COLOR_PRESET_LIST.filter((c) => c.family === "ultra"),
    },
    {
      key: "special",
      title: "Edições Especiais",
      subtitle: "Cartões temáticos e comemorativos",
      items: CARD_COLOR_PRESET_LIST.filter((c) => c.family === "special"),
    },
  ];

  return (
    <Card padding="lg" className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-walk-ink flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-walk-green" />
            Estúdio de Personalização WALK
          </h2>
          <p className="text-xs text-walk-ink-secondary mt-0.5">
            Personaliza cor (incluindo Cartão Clássico), rede Visa/Mastercard,
            débito/crédito, plano, texto gravado, ícone ou imagem completa no cartão.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-walk-border bg-walk-surface-alt px-3 py-1 text-[11px] font-semibold text-walk-ink">
          {planSpec.name} · {CARD_MATERIAL_META[effectiveMaterial]?.label}
        </span>
      </div>

      {/* Live 3D Preview Banner inside Studio whenever changes are in progress */}
      <div className="rounded-2xl border border-walk-border bg-gradient-to-br from-[#021E17] via-[#042A20] to-[#081310] p-4 sm:p-5 flex flex-col md:flex-row items-center gap-5">
        <div className="w-full max-w-[300px] shrink-0">
          <WalkCard
            tier={presetSpec.defaultVariant}
            material={effectiveMaterial}
            accent={presetSpec.defaultAccent}
            holderName={card.holderName}
            last4={card.last4}
            expiryDisplay={card.expiryDisplay}
            label={card.label}
            status={card.status}
            currency={currency}
            kind={card.kind}
            network={network}
            cardFunction={cardFunction}
            planTier={planTier}
            colorPreset={colorPreset}
            customText={customText.trim() || null}
            customIcon={customIcon}
            customIconPosition={customIconPosition}
            customImageData={customImageData}
            customImageOpacity={customImageOpacity}
            disposableUsesCount={card.disposableUsesCount}
            compact
          />
        </div>

        <div className="flex-1 text-white space-y-2 text-xs w-full">
          <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#7CF0B2]">
            Pré-visualização em tempo real
          </p>
          <p className="text-sm font-bold">
            {presetSpec.name} · {CARD_NETWORK_SPECS[network].name}{" "}
            {CARD_FUNCTION_SPECS[cardFunction].label}
          </p>
          <p className="text-white/75 leading-relaxed">
            Plano <strong className="text-white">{planSpec.name}</strong> (
            {planSpec.billingLabel}) ·{" "}
            {CARD_MATERIAL_META[effectiveMaterial]?.label}.
            {customText.trim() ? ` Texto: "${customText.trim()}".` : ""}
            {customIcon ? ` Ícone ativo.` : ""}
            {customImageData ? ` Imagem completa aplicada.` : ""}
          </p>
          <div className="flex flex-wrap gap-1.5 pt-1">
            <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px]">
              Nome:{" "}
              {planSpec.customTextFeeEurMinor === 0
                ? "Grátis"
                : formatMinorMoney(planSpec.customTextFeeEurMinor, "EUR")}
            </span>
            <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px]">
              Ícone:{" "}
              {planSpec.customIconFeeEurMinor === 0
                ? "Grátis"
                : formatMinorMoney(planSpec.customIconFeeEurMinor, "EUR")}
            </span>
            <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px]">
              Imagem completa:{" "}
              {planSpec.customImageFeeEurMinor === 0
                ? "Grátis"
                : formatMinorMoney(planSpec.customImageFeeEurMinor, "EUR")}
            </span>
          </div>
        </div>
      </div>

      {/* Studio Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Ferramentas de personalização do cartão"
        className="grid grid-cols-2 sm:grid-cols-4 gap-2"
      >
        {(
          [
            { id: "cor", label: "Cores & Plano", icon: Palette },
            { id: "rede", label: "Rede & Função", icon: Lock },
            { id: "texto_icone", label: "Nome & Ícone", icon: Type },
            { id: "imagem", label: "Imagem no Cartão", icon: ImageIcon },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-all",
                active
                  ? "border-walk-green bg-walk-green/10 text-walk-ink ring-1 ring-walk-green/25"
                  : "border-walk-border bg-walk-surface-alt text-walk-ink-secondary hover:text-walk-ink"
              )}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: CORES & PLANO */}
      {tab === "cor" && (
        <div className="space-y-5">
          <div>
            <p className="text-xs font-semibold text-walk-ink mb-2">
              Plano do cartão (referência Portugal)
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {CARD_PLAN_LIST.map((p) => {
                const active = planTier === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => handleSelectPlan(p.id)}
                    className={cn(
                      "rounded-xl border p-2.5 text-left transition-all",
                      active
                        ? "border-walk-green bg-walk-green/10 ring-1 ring-walk-green/25"
                        : "border-walk-border bg-walk-surface-alt hover:border-walk-border-strong"
                    )}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold text-walk-ink">
                        {p.name}
                      </span>
                      <span className="text-[10px] font-mono font-semibold text-walk-green-text">
                        {p.billingLabel}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[10px] text-walk-ink-muted line-clamp-1">
                      {p.materialSummary}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-4">
            {colorGroups.map((group) => (
              <div key={group.key}>
                <div className="flex items-baseline justify-between gap-2 mb-2">
                  <p className="text-xs font-semibold text-walk-ink">
                    {group.title}
                  </p>
                  <span className="text-[11px] text-walk-ink-muted">
                    {group.subtitle}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {group.items.map((preset) => {
                    const selected = colorPreset === preset.id;
                    const includedInPlan = preset.allowedPlans.includes(planTier);
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        disabled={disabled}
                        onClick={() => handleSelectColor(preset.id)}
                        className={cn(
                          "flex items-center gap-2.5 rounded-xl border p-2 text-left transition-all",
                          selected
                            ? "border-walk-green bg-walk-green/10 ring-1 ring-walk-green/30"
                            : "border-walk-border bg-walk-surface hover:border-walk-border-strong"
                        )}
                      >
                        <span
                          className="h-7 w-10 shrink-0 rounded-md border border-black/15 shadow-xs flex items-center justify-center"
                          style={{ background: preset.surfaceGradient }}
                        >
                          {selected && (
                            <Check
                              className={cn(
                                "h-3.5 w-3.5",
                                preset.isLightSurface
                                  ? "text-walk-ink"
                                  : "text-white"
                              )}
                            />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-walk-ink truncate">
                            {preset.name}
                          </p>
                          <p className="text-[10px] text-walk-ink-muted">
                            {includedInPlan
                              ? "Incluído"
                              : `Ativa ${CARD_PLAN_CATALOG[preset.allowedPlans[0]].name}`}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: REDE (VISA / MASTERCARD) & FUNÇÃO (DÉBITO / CRÉDITO) */}
      {tab === "rede" && (
        <div className="space-y-4">
          <div>
            <p className="text-xs font-semibold text-walk-ink mb-2">
              Rede de pagamento do cartão
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(["visa", "mastercard"] as const).map((net) => {
                const spec = CARD_NETWORK_SPECS[net];
                const active = network === net;
                return (
                  <button
                    key={net}
                    type="button"
                    disabled={disabled}
                    onClick={() => setNetwork(net)}
                    className={cn(
                      "rounded-xl border p-3.5 text-left transition-all",
                      active
                        ? "border-walk-green bg-walk-green/10 ring-1 ring-walk-green/30"
                        : "border-walk-border bg-walk-surface-alt hover:border-walk-border-strong"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-walk-ink">
                        {spec.name}
                      </span>
                      {active && <Check className="h-4 w-4 text-walk-green" />}
                    </div>
                    <p className="mt-1 text-xs text-walk-ink-secondary">
                      {spec.tagline}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-walk-ink mb-2">
              Função: Débito ou Crédito
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(["debit", "credit"] as const).map((fn) => {
                const spec = CARD_FUNCTION_SPECS[fn];
                const active = cardFunction === fn;
                return (
                  <button
                    key={fn}
                    type="button"
                    disabled={disabled}
                    onClick={() => setCardFunction(fn)}
                    className={cn(
                      "rounded-xl border p-3.5 text-left transition-all",
                      active
                        ? "border-walk-green bg-walk-green/10 ring-1 ring-walk-green/30"
                        : "border-walk-border bg-walk-surface-alt hover:border-walk-border-strong"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-walk-ink">
                        Cartão de {spec.label}
                      </span>
                      {active && <Check className="h-4 w-4 text-walk-green" />}
                    </div>
                    <p className="mt-1 text-xs text-walk-ink-secondary">
                      {spec.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: TEXTO GRAVADO & ÍCONE */}
      {tab === "texto_icone" && (
        <div className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="studio-custom-text"
                className="text-xs font-semibold text-walk-ink"
              >
                Texto ou nome personalizado gravado no cartão (máx. 24 caracteres)
              </label>
              <span className="text-[11px] font-mono text-walk-ink-muted">
                {customText.length}/24 ·{" "}
                {planSpec.customTextFeeEurMinor === 0
                  ? "Incluído"
                  : `+${formatMinorMoney(planSpec.customTextFeeEurMinor, "EUR")}`}
              </span>
            </div>
            <div className="flex gap-2">
              <input
                id="studio-custom-text"
                type="text"
                maxLength={24}
                disabled={disabled}
                value={customText}
                onChange={(e) => setCustomText(e.target.value)}
                placeholder="Ex.: LISBOA · VIAGENS, EMPRESA, OU O TEU NOME"
                className="h-10 flex-1 rounded-xl border border-walk-border bg-walk-surface px-3 text-sm text-walk-ink uppercase tracking-wider"
              />
              {customText && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={disabled}
                  onClick={() => setCustomText("")}
                >
                  Limpar
                </Button>
              )}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-semibold text-walk-ink">
                Ícone gravado no cartão
              </p>
              <span className="text-[11px] font-mono text-walk-ink-muted">
                {planSpec.customIconFeeEurMinor === 0
                  ? "Incluído"
                  : `+${formatMinorMoney(planSpec.customIconFeeEurMinor, "EUR")}`}
              </span>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              <button
                type="button"
                disabled={disabled}
                onClick={() => setCustomIcon(null)}
                className={cn(
                  "rounded-xl border px-2.5 py-2 text-xs font-semibold transition-all",
                  customIcon === null
                    ? "border-walk-green bg-walk-green/10 text-walk-ink"
                    : "border-walk-border bg-walk-surface-alt text-walk-ink-secondary"
                )}
              >
                Sem ícone
              </button>
              {CARD_CUSTOM_ICONS.map((ic) => (
                <button
                  key={ic.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => setCustomIcon(ic.id)}
                  className={cn(
                    "rounded-xl border px-2.5 py-2 text-xs font-semibold transition-all truncate",
                    customIcon === ic.id
                      ? "border-walk-green bg-walk-green/10 text-walk-ink"
                      : "border-walk-border bg-walk-surface-alt text-walk-ink-secondary hover:text-walk-ink"
                  )}
                >
                  {ic.label}
                </button>
              ))}
            </div>

            {customIcon && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-xs text-walk-ink-secondary">Posição:</span>
                {(
                  [
                    ["top-right", "Canto superior"],
                    ["center", "Marca de água central"],
                    ["bottom-left", "Lateral inferior"],
                  ] as const
                ).map(([pos, label]) => (
                  <button
                    key={pos}
                    type="button"
                    disabled={disabled}
                    onClick={() => setCustomIconPosition(pos)}
                    className={cn(
                      "rounded-lg border px-2.5 py-1 text-xs font-medium",
                      customIconPosition === pos
                        ? "border-walk-green bg-walk-green/10 text-walk-ink"
                        : "border-walk-border bg-walk-surface-alt text-walk-ink-secondary"
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: IMAGEM COMPLETA NO CARTÃO INTEIRO */}
      {tab === "imagem" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-walk-ink">
                Personalizar com imagem em todo o cartão
              </p>
              <p className="text-[11px] text-walk-ink-secondary">
                Carrega a tua fotografia (PNG/JPEG/WebP) ou escolhe uma arte da
                galeria WALK.
              </p>
            </div>
            <span className="text-[11px] font-mono text-walk-ink-muted shrink-0">
              {planSpec.customImageFeeEurMinor === 0
                ? "Incluído no plano"
                : `+${formatMinorMoney(planSpec.customImageFeeEurMinor, "EUR")}`}
            </span>
          </div>

          {uploadError && (
            <AlertBanner tone="danger" title={uploadError} />
          )}

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                void handleFileUpload(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={disabled}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-3.5 w-3.5" />
              Carregar fotografia própria
            </Button>

            {customImageData && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={disabled}
                onClick={() => setCustomImageData(null)}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remover imagem
              </Button>
            )}
          </div>

          {/* Built-in Full-Card Art Gallery */}
          <div>
            <p className="text-xs font-semibold text-walk-ink mb-2">
              Ou escolhe da Galeria de Arte WALK
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {CARD_ART_GALLERY.map((art) => {
                const active = customImageData === art.id;
                return (
                  <button
                    key={art.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => setCustomImageData(art.id)}
                    className={cn(
                      "rounded-xl border p-2 text-left transition-all flex items-center gap-2.5",
                      active
                        ? "border-walk-green bg-walk-green/10 ring-1 ring-walk-green/30"
                        : "border-walk-border bg-walk-surface-alt hover:border-walk-border-strong"
                    )}
                  >
                    <span
                      className="h-7 w-10 rounded-md shrink-0 border border-black/15"
                      style={{ background: art.previewGradient }}
                    />
                    <span className="text-xs font-semibold text-walk-ink truncate">
                      {art.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {customImageData && (
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-walk-ink-secondary">
                  Intensidade / visibilidade da imagem
                </span>
                <span className="font-mono font-semibold text-walk-ink">
                  {customImageOpacity}%
                </span>
              </div>
              <input
                type="range"
                min={30}
                max={100}
                step={5}
                disabled={disabled}
                value={customImageOpacity}
                onChange={(e) => setCustomImageOpacity(Number(e.target.value))}
                className="w-full accent-[#008542]"
              />
            </div>
          )}
        </div>
      )}

      {/* Checkout & Apply Footer Bar */}
      <div className="pt-4 border-t border-walk-border space-y-3">
        {pricing.totalFeeEurMinor > 0 && (
          <div className="rounded-xl border border-walk-green/30 bg-walk-green/5 p-3.5 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-walk-ink">
                Resumo de pagamento de personalização / upgrade
              </span>
              <span className="font-mono font-bold text-walk-ink text-sm">
                {formatMinorMoney(pricing.totalFeeEurMinor, "EUR")}
              </span>
            </div>
            <ul className="space-y-1 text-walk-ink-secondary">
              {pricing.items.map((it) => (
                <li key={it.label} className="flex justify-between gap-2">
                  <span>{it.label}</span>
                  <span className="font-mono font-medium text-walk-ink">
                    {formatMinorMoney(it.amountEurMinor, "EUR")}
                  </span>
                </li>
              ))}
            </ul>
            <div className="pt-2 border-t border-walk-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <label
                htmlFor="studio-payment-account"
                className="text-[11px] font-semibold text-walk-ink-secondary"
              >
                Debitar na conta WALK:
              </label>
              <select
                id="studio-payment-account"
                value={paymentAccountId}
                onChange={(e) => setPaymentAccountId(e.target.value)}
                className="h-8 rounded-lg border border-walk-border bg-walk-surface px-2.5 text-xs font-medium text-walk-ink"
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.currency} · Disponível{" "}
                    {formatMinorMoney(acc.availableMinor, acc.currency)}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[11px] text-walk-ink-muted">
            {pricing.totalFeeEurMinor > 0
              ? "O valor é debitado de forma atómica na conta escolhida e registado no extrato."
              : "Sem custo adicional nesta personalização."}
          </p>
          <Button
            type="button"
            variant="primary"
            disabled={disabled || !isDirty}
            loading={saving}
            onClick={() => void handleSave()}
          >
            {pricing.totalFeeEurMinor > 0
              ? `Pagar ${formatMinorMoney(pricing.totalFeeEurMinor, "EUR")} e aplicar`
              : "Guardar personalização (Grátis)"}
          </Button>
        </div>
      </div>
    </Card>
  );
}
