"use client";

import { useMemo, useRef, useState } from "react";
import {
  Check,
  CreditCard,
  Image as ImageIcon,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Trash2,
  Upload,
} from "lucide-react";
import { WalkCard } from "@/components/cards/WalkCard";
import {
  AlertBanner,
  Button,
  Modal,
} from "@/components/ui/primitives";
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
import { processCardImageUpload } from "@/lib/card-image-upload";
import { CARD_MATERIAL_META } from "@/lib/design-tokens";
import { formatMinorMoney } from "@/lib/money";
import type {
  AccountSummary,
  CardColorPreset,
  CardCustomIcon,
  CardCustomIconPosition,
  CardFunction,
  CardKind,
  CardMaterial,
  CardNetwork,
  CardPlanTier,
} from "@/lib/types";
import { cn } from "@/lib/utils";

export interface CreateCardSubmitPayload {
  accountId: string;
  paymentAccountId: string;
  label: string;
  holderName?: string;
  tier: "walk_forest" | "walk_obsidian" | "walk_emerald" | "walk_pearl" | "walk_pulse";
  kind: CardKind;
  network: CardNetwork;
  cardFunction: CardFunction;
  planTier: CardPlanTier;
  colorPreset: CardColorPreset;
  customText: string | null;
  customIcon: CardCustomIcon | null;
  customIconPosition: CardCustomIconPosition;
  customImageData: string | null;
  customImageOpacity: number;
  material: CardMaterial;
  accent: "emerald" | "forest" | "silver" | "obsidian";
  monthlyLimitMinor: number;
  dailyLimitMinor: number;
  shippingCity?: string;
}

interface CreateCardModalProps {
  open: boolean;
  onClose: () => void;
  accounts: AccountSummary[];
  defaultHolderName: string;
  saving: boolean;
  error: string | null;
  onSubmit: (payload: CreateCardSubmitPayload) => Promise<void>;
}

export function CreateCardModal({
  open,
  onClose,
  accounts,
  defaultHolderName,
  saving,
  error,
  onSubmit,
}: CreateCardModalProps) {
  const defaultAccountId = accounts[0]?.id ?? "";

  const [kind, setKind] = useState<CardKind>("physical");
  const [network, setNetwork] = useState<CardNetwork>("visa");
  const [cardFunction, setCardFunction] = useState<CardFunction>("debit");
  const [planTier, setPlanTier] = useState<CardPlanTier>("standard");
  const [colorPreset, setColorPreset] = useState<CardColorPreset>("classic_forest");
  const [label, setLabel] = useState("WALK Clássico");
  const [holderName, setHolderName] = useState(defaultHolderName);
  const [customText, setCustomText] = useState("");
  const [customIcon, setCustomIcon] = useState<CardCustomIcon | null>(null);
  const [customIconPosition, setCustomIconPosition] =
    useState<CardCustomIconPosition>("top-right");
  const [customImageData, setCustomImageData] = useState<string | null>(null);
  const [customImageOpacity, setCustomImageOpacity] = useState(85);
  const [accountId, setAccountId] = useState(defaultAccountId);
  const [paymentAccountId, setPaymentAccountId] = useState(defaultAccountId);
  const [shippingCity, setShippingCity] = useState("Lisboa");
  const [monthlyLimitEur, setMonthlyLimitEur] = useState(2500);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const effectiveAccountId = accountId || defaultAccountId;
  const effectivePaymentAccountId = paymentAccountId || effectiveAccountId;
  const linkedAccount = accounts.find((a) => a.id === effectiveAccountId);
  const paymentAccount = accounts.find((a) => a.id === effectivePaymentAccountId);

  const planSpec = CARD_PLAN_CATALOG[planTier];
  const presetSpec = CARD_COLOR_PRESETS[colorPreset] ?? CARD_COLOR_PRESETS.classic_forest;
  const effectiveMaterial: CardMaterial =
    kind === "disposable"
      ? "polymer"
      : presetSpec.family === "metal"
        ? "brushed_metal"
        : presetSpec.family === "ultra"
          ? "platinum_plated"
          : planSpec.defaultMaterial;

  const eligibleColors = useMemo(
    () =>
      CARD_COLOR_PRESET_LIST.filter((c) => c.allowedPlans.includes(planTier)),
    [planTier]
  );

  const pricing = useMemo(
    () =>
      calculateCardIssuancePricing({
        planTier,
        kind,
        customText: customText.trim() || null,
        customIcon,
        customImageData,
      }),
    [planTier, kind, customText, customIcon, customImageData]
  );

  const insufficientEur =
    paymentAccount?.currency === "EUR" &&
    pricing.totalFeeEurMinor > 0 &&
    paymentAccount.availableMinor < pricing.totalFeeEurMinor;

  function handlePlanChange(nextPlan: CardPlanTier) {
    setPlanTier(nextPlan);
    const nextSpec = CARD_PLAN_CATALOG[nextPlan];
    if (!CARD_COLOR_PRESETS[colorPreset].allowedPlans.includes(nextPlan)) {
      setColorPreset(nextSpec.defaultColorPreset);
    }
    if (
      label.startsWith("WALK ") &&
      (label.includes("Clássico") ||
        label.includes("Plus") ||
        label.includes("Premium") ||
        label.includes("Metal") ||
        label.includes("Ultra") ||
        label.includes("Especial") ||
        label.includes("Descartável"))
    ) {
      setLabel(
        kind === "disposable"
          ? "WALK Descartável"
          : `WALK ${nextSpec.name}`
      );
    }
  }

  function handleKindChange(nextKind: CardKind) {
    setKind(nextKind);
    if (nextKind === "disposable") {
      setLabel("WALK Descartável");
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

  async function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!effectiveAccountId) return;
    await onSubmit({
      accountId: effectiveAccountId,
      paymentAccountId: effectivePaymentAccountId,
      label: label.trim() || `WALK ${planSpec.name}`,
      holderName: holderName.trim() || defaultHolderName,
      tier: presetSpec.defaultVariant,
      kind,
      network,
      cardFunction,
      planTier,
      colorPreset,
      customText: customText.trim() || null,
      customIcon,
      customIconPosition,
      customImageData,
      customImageOpacity,
      material: effectiveMaterial,
      accent: presetSpec.defaultAccent,
      monthlyLimitMinor: Math.max(50, monthlyLimitEur) * 100,
      dailyLimitMinor: Math.max(20, Math.round(monthlyLimitEur * 0.35)) * 100,
      shippingCity: kind === "physical" ? shippingCity.trim() || "Lisboa" : undefined,
    });
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Criar & Personalizar Novo Cartão WALK"
      description="Escolhe formato (físico, virtual ou descartável), rede Visa/Mastercard, débito ou crédito, plano, cor e personalização."
      size="lg"
    >
      <form onSubmit={handleFormSubmit} className="space-y-6 max-h-[75vh] overflow-y-auto pr-1">
        {error && <AlertBanner tone="danger" title={error} />}
        {uploadError && <AlertBanner tone="danger" title={uploadError} />}

        {/* Live 3D Card Stage + Price Summary */}
        <div className="rounded-2xl border border-walk-border bg-gradient-to-br from-[#021E17] via-[#042A20] to-[#081310] p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
          <div className="md:col-span-6 flex justify-center">
            <WalkCard
              tier={presetSpec.defaultVariant}
              material={effectiveMaterial}
              accent={presetSpec.defaultAccent}
              holderName={(holderName || defaultHolderName || "TITULAR WALK").toUpperCase()}
              last4="8842"
              expiryDisplay="11/30"
              label={label || `WALK ${planSpec.name}`}
              currency={linkedAccount?.currency ?? "EUR"}
              kind={kind}
              network={network}
              cardFunction={cardFunction}
              planTier={planTier}
              colorPreset={colorPreset}
              customText={customText.trim() || null}
              customIcon={customIcon}
              customIconPosition={customIconPosition}
              customImageData={customImageData}
              customImageOpacity={customImageOpacity}
              minimalFace
              compact
            />
          </div>

          <div className="md:col-span-6 text-white space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-mono uppercase tracking-[0.14em] text-[#7CF0B2] text-[10px]">
                Checkout transparente WALK
              </span>
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-semibold">
                {CARD_NETWORK_SPECS[network].name} ·{" "}
                {CARD_FUNCTION_SPECS[cardFunction].label}
              </span>
            </div>

            <div className="space-y-1.5 rounded-xl bg-white/8 border border-white/10 p-3">
              {pricing.items.map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between gap-2 text-[11px]"
                >
                  <span className="text-white/80">{item.label}</span>
                  <span className="font-mono font-semibold text-white shrink-0">
                    {item.amountEurMinor === 0
                      ? "Grátis"
                      : formatMinorMoney(item.amountEurMinor, "EUR")}
                  </span>
                </div>
              ))}
              <div className="pt-2 mt-1 border-t border-white/15 flex items-center justify-between text-sm font-bold">
                <span>Total a pagar agora</span>
                <span className="font-mono text-[#7CF0B2]">
                  {pricing.totalFeeEurMinor === 0
                    ? "0,00 €"
                    : formatMinorMoney(pricing.totalFeeEurMinor, "EUR")}
                </span>
              </div>
            </div>

            <p className="text-[11px] text-white/70">
              Material:{" "}
              <strong className="text-white">
                {CARD_MATERIAL_META[effectiveMaterial]?.label}
              </strong>{" "}
              · Cor: <strong className="text-white">{presetSpec.name}</strong>
            </p>
          </div>
        </div>

        {/* 1. FORMATO DO CARTÃO */}
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-walk-ink-muted mb-2">
            1. Formato do Cartão
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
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
                  onClick={() => handleKindChange(fmt.id)}
                  className={cn(
                    "rounded-xl border p-3 text-left transition-all",
                    active
                      ? "border-walk-green bg-walk-green/10 ring-1 ring-walk-green/30"
                      : "border-walk-border bg-walk-surface-alt hover:border-walk-border-strong"
                  )}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-walk-ink">
                      <Icon className="h-3.5 w-3.5 text-walk-green" />
                      {fmt.name}
                    </span>
                    {active && <Check className="h-3.5 w-3.5 text-walk-green" />}
                  </div>
                  <p className="mt-1 text-[11px] text-walk-ink-secondary leading-snug">
                    {fmt.tagline}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. REDE (VISA / MASTERCARD) & FUNÇÃO (DÉBITO / CRÉDITO) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-walk-ink-muted mb-2">
              2. Rede (Visa ou Mastercard)
            </p>
            <div className="grid grid-cols-2 gap-2">
              {(["visa", "mastercard"] as const).map((net) => (
                <button
                  key={net}
                  type="button"
                  onClick={() => setNetwork(net)}
                  className={cn(
                    "rounded-xl border px-3 py-2.5 text-xs font-bold transition-all flex items-center justify-between",
                    network === net
                      ? "border-walk-green bg-walk-green/10 text-walk-ink ring-1 ring-walk-green/25"
                      : "border-walk-border bg-walk-surface-alt text-walk-ink-secondary"
                  )}
                >
                  <span>{CARD_NETWORK_SPECS[net].name}</span>
                  {network === net && <Check className="h-3.5 w-3.5 text-walk-green" />}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-walk-ink-muted mb-2">
              3. Modalidade (Débito ou Crédito)
            </p>
            <div className="grid grid-cols-2 gap-2">
              {(["debit", "credit"] as const).map((fn) => (
                <button
                  key={fn}
                  type="button"
                  onClick={() => setCardFunction(fn)}
                  className={cn(
                    "rounded-xl border px-3 py-2.5 text-xs font-bold transition-all flex items-center justify-between",
                    cardFunction === fn
                      ? "border-walk-green bg-walk-green/10 text-walk-ink ring-1 ring-walk-green/25"
                      : "border-walk-border bg-walk-surface-alt text-walk-ink-secondary"
                  )}
                >
                  <span>{CARD_FUNCTION_SPECS[fn].label}</span>
                  {cardFunction === fn && <Check className="h-3.5 w-3.5 text-walk-green" />}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 4. PLANO & EDIÇÃO */}
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-walk-ink-muted mb-2">
            4. Plano WALK & Material (Referência Portugal)
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {CARD_PLAN_LIST.map((p) => {
              const active = planTier === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handlePlanChange(p.id)}
                  className={cn(
                    "rounded-xl border p-2.5 text-left transition-all",
                    active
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
                  <p className="mt-0.5 text-[10px] text-walk-ink-muted line-clamp-1">
                    {p.materialSummary}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* 5. CORES DISPONÍVEIS NO PLANO (INCLUINDO TODAS AS CORES DO CARTÃO CLÁSSICO) */}
        <div>
          <div className="flex items-baseline justify-between mb-2">
            <p className="text-xs font-bold uppercase tracking-wider text-walk-ink-muted">
              5. Cor do Cartão ({eligibleColors.length} opções disponíveis em {planSpec.name})
            </p>
            <span className="text-[11px] text-walk-ink-muted">
              Cores do Cartão Clássico sempre incluídas
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {eligibleColors.map((preset) => {
              const selected = colorPreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setColorPreset(preset.id)}
                  className={cn(
                    "flex items-center gap-2 rounded-xl border p-2 text-left transition-all",
                    selected
                      ? "border-walk-green bg-walk-green/10 ring-1 ring-walk-green/30"
                      : "border-walk-border bg-walk-surface hover:border-walk-border-strong"
                  )}
                >
                  <span
                    className="h-6 w-8 rounded-md shrink-0 border border-black/15 flex items-center justify-center"
                    style={{ background: preset.surfaceGradient }}
                  >
                    {selected && (
                      <Check
                        className={cn(
                          "h-3 w-3",
                          preset.isLightSurface ? "text-walk-ink" : "text-white"
                        )}
                      />
                    )}
                  </span>
                  <span className="text-[11px] font-semibold text-walk-ink truncate">
                    {preset.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 6. PERSONALIZAÇÃO AVANÇADA (NOME, ÍCONE, IMAGEM COMPLETA) */}
        <div className="rounded-2xl border border-walk-border bg-walk-surface-alt/60 p-4 space-y-4">
          <p className="text-xs font-bold uppercase tracking-wider text-walk-ink">
            6. Personalização Avançada (Texto, Ícone & Imagem no Cartão Inteiro)
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="create-custom-text"
                className="flex justify-between text-xs font-semibold text-walk-ink mb-1"
              >
                <span>Texto / Nome gravado</span>
                <span className="font-mono text-[10px] text-walk-ink-muted">
                  {planSpec.customTextFeeEurMinor === 0
                    ? "Grátis"
                    : `+${formatMinorMoney(planSpec.customTextFeeEurMinor, "EUR")}`}
                </span>
              </label>
              <input
                id="create-custom-text"
                type="text"
                maxLength={24}
                value={customText}
                onChange={(e) => setCustomText(e.target.value)}
                placeholder="Ex.: VIAGENS EUROPA"
                className="h-9 w-full rounded-xl border border-walk-border bg-walk-surface px-3 text-xs uppercase tracking-wider text-walk-ink"
              />
            </div>

            <div>
              <label
                htmlFor="create-custom-icon"
                className="flex justify-between text-xs font-semibold text-walk-ink mb-1"
              >
                <span>Ícone gravado</span>
                <span className="font-mono text-[10px] text-walk-ink-muted">
                  {planSpec.customIconFeeEurMinor === 0
                    ? "Grátis"
                    : `+${formatMinorMoney(planSpec.customIconFeeEurMinor, "EUR")}`}
                </span>
              </label>
              <div className="flex gap-2">
                <select
                  id="create-custom-icon"
                  value={customIcon ?? ""}
                  onChange={(e) =>
                    setCustomIcon((e.target.value || null) as CardCustomIcon | null)
                  }
                  className="h-9 flex-1 rounded-xl border border-walk-border bg-walk-surface px-2.5 text-xs text-walk-ink"
                >
                  <option value="">Sem ícone</option>
                  {CARD_CUSTOM_ICONS.map((ic) => (
                    <option key={ic.id} value={ic.id}>
                      {ic.label}
                    </option>
                  ))}
                </select>
                {customIcon && (
                  <select
                    aria-label="Posição do ícone"
                    value={customIconPosition}
                    onChange={(e) =>
                      setCustomIconPosition(e.target.value as CardCustomIconPosition)
                    }
                    className="h-9 rounded-xl border border-walk-border bg-walk-surface px-2 text-xs text-walk-ink"
                  >
                    <option value="top-right">Topo</option>
                    <option value="center">Centro</option>
                    <option value="bottom-left">Base</option>
                  </select>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-walk-ink flex items-center gap-1.5">
                <ImageIcon className="h-3.5 w-3.5 text-walk-green" />
                Imagem completa no cartão inteiro
              </span>
              <span className="font-mono text-[10px] text-walk-ink-muted">
                {planSpec.customImageFeeEurMinor === 0
                  ? "Grátis"
                  : `+${formatMinorMoney(planSpec.customImageFeeEurMinor, "EUR")}`}
              </span>
            </div>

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
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="h-3.5 w-3.5" />
                Carregar foto
              </Button>
              {CARD_ART_GALLERY.map((art) => (
                <button
                  key={art.id}
                  type="button"
                  onClick={() => setCustomImageData(art.id)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-medium transition-all",
                    customImageData === art.id
                      ? "border-walk-green bg-walk-green/10 text-walk-ink"
                      : "border-walk-border bg-walk-surface text-walk-ink-secondary"
                  )}
                >
                  <span
                    className="h-3.5 w-5 rounded-sm"
                    style={{ background: art.previewGradient }}
                  />
                  {art.label}
                </button>
              ))}
              {customImageData && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setCustomImageData(null)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remover
                </Button>
              )}
            </div>

            {customImageData && (
              <div className="flex items-center gap-3 text-xs pt-1">
                <span className="text-walk-ink-secondary">Opacidade:</span>
                <input
                  type="range"
                  min={30}
                  max={100}
                  step={5}
                  value={customImageOpacity}
                  onChange={(e) => setCustomImageOpacity(Number(e.target.value))}
                  className="flex-1 accent-[#008542]"
                />
                <span className="font-mono font-semibold text-walk-ink w-10 text-right">
                  {customImageOpacity}%
                </span>
              </div>
            )}
          </div>
        </div>

        {/* 7. IDENTIFICAÇÃO, CONTA, MORADA & PAGAMENTO */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="create-card-label"
              className="block text-xs font-semibold text-walk-ink mb-1"
            >
              Nome do cartão na carteira
            </label>
            <input
              id="create-card-label"
              type="text"
              required
              minLength={2}
              maxLength={40}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="h-10 w-full rounded-xl border border-walk-border bg-walk-surface px-3 text-sm text-walk-ink"
            />
          </div>

          <div>
            <label
              htmlFor="create-holder-name"
              className="block text-xs font-semibold text-walk-ink mb-1"
            >
              Nome impresso do titular
            </label>
            <input
              id="create-holder-name"
              type="text"
              minLength={2}
              maxLength={42}
              value={holderName}
              onChange={(e) => setHolderName(e.target.value)}
              className="h-10 w-full rounded-xl border border-walk-border bg-walk-surface px-3 text-sm uppercase text-walk-ink"
            />
          </div>

          <div>
            <label
              htmlFor="create-linked-account"
              className="block text-xs font-semibold text-walk-ink mb-1"
            >
              Conta associada ao cartão
            </label>
            <select
              id="create-linked-account"
              value={effectiveAccountId}
              onChange={(e) => {
                setAccountId(e.target.value);
                setPaymentAccountId(e.target.value);
              }}
              className="h-10 w-full rounded-xl border border-walk-border bg-walk-surface px-3 text-sm text-walk-ink"
            >
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.currency} · Disponível{" "}
                  {formatMinorMoney(acc.availableMinor, acc.currency)}
                </option>
              ))}
            </select>
          </div>

          {pricing.totalFeeEurMinor > 0 ? (
            <div>
              <label
                htmlFor="create-payment-account"
                className="block text-xs font-semibold text-walk-ink mb-1"
              >
                Conta para pagar a emissão ({formatMinorMoney(pricing.totalFeeEurMinor, "EUR")})
              </label>
              <select
                id="create-payment-account"
                value={effectivePaymentAccountId}
                onChange={(e) => setPaymentAccountId(e.target.value)}
                className="h-10 w-full rounded-xl border border-walk-border bg-walk-surface px-3 text-sm text-walk-ink"
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.currency} · Disponível{" "}
                    {formatMinorMoney(acc.availableMinor, acc.currency)}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <label
                htmlFor="create-monthly-limit"
                className="block text-xs font-semibold text-walk-ink mb-1"
              >
                Limite mensal inicial (€ / equivalente)
              </label>
              <input
                id="create-monthly-limit"
                type="number"
                min={50}
                max={50000}
                step={50}
                value={monthlyLimitEur}
                onChange={(e) => setMonthlyLimitEur(Number(e.target.value))}
                className="h-10 w-full rounded-xl border border-walk-border bg-walk-surface px-3 text-sm font-mono text-walk-ink"
              />
            </div>
          )}

          {kind === "physical" && (
            <div className="sm:col-span-2">
              <label
                htmlFor="create-shipping-city"
                className="block text-xs font-semibold text-walk-ink mb-1"
              >
                Cidade / morada de entrega (envio conceptual demo)
              </label>
              <input
                id="create-shipping-city"
                type="text"
                maxLength={80}
                value={shippingCity}
                onChange={(e) => setShippingCity(e.target.value)}
                placeholder="Ex.: Lisboa, Porto, Coimbra, Maputo"
                className="h-10 w-full rounded-xl border border-walk-border bg-walk-surface px-3 text-sm text-walk-ink"
              />
            </div>
          )}
        </div>

        {insufficientEur && (
          <AlertBanner
            tone="warning"
            title="Saldo insuficiente na conta EUR selecionada"
            description="Adiciona fundos demo na página Contas ou escolhe um cartão Virtual/Descartável Standard (0,00 €)."
          />
        )}

        <div className="rounded-xl border border-walk-border bg-walk-info-bg/50 px-3.5 py-2.5 flex items-start gap-2 text-[11px] text-walk-ink-secondary">
          <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-walk-info" />
          <p>
            Ambiente conceptual transparente WALK: qualquer taxa de cartão ou
            personalização é debitada de forma atómica no ledger demo e fica
            visível no histórico de movimentos. Nunca são gerados PAN reais nem CVV.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-walk-border">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            type="submit"
            variant="primary"
            loading={saving}
            disabled={saving || accounts.length === 0 || insufficientEur}
          >
            {pricing.totalFeeEurMinor > 0
              ? `Confirmar pagamento (${formatMinorMoney(pricing.totalFeeEurMinor, "EUR")}) e emitir`
              : "Emitir cartão gratuitamente"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
