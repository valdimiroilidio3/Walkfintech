"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Check,
  CreditCard,
  Eye,
  EyeOff,
  LayoutDashboard,
  Lock,
  Moon,
  PieChart,
  Plus,
  Send,
  ShieldCheck,
  Smartphone,
  Sun,
  User,
  Utensils,
  Wallet,
} from "lucide-react";
import { CurrencyBadge } from "@/components/brand/CurrencyBadge";
import { WalkLogo } from "@/components/brand/WalkLogo";
import { WalkCardVisual } from "@/components/cards/WalkCardVisual";
import { cn } from "@/lib/utils";
import type { CardAccent, CardMaterial, CardTier } from "@/lib/types";

export interface WalkCardTierSpec {
  tier: CardTier;
  name: string;
  material: CardMaterial;
  materialLabel: string;
  accent: CardAccent;
  tagline: string;
  description: string;
  highlights: string[];
  kindLabel: string;
}

export const WALK_CARD_TIERS: WalkCardTierSpec[] = [
  {
    tier: "walk_plus",
    name: "WALK Plus",
    material: "polymer",
    materialLabel: "Polímero minimalista",
    accent: "emerald",
    tagline: "Essencial no dia a dia",
    description:
      "Design luminoso em branco suave, ideal para gerir pagamentos do dia a dia em versão virtual ou física no ambiente WALK.",
    highlights: [
      "Emissão virtual instantânea em modo demo",
      "Congelamento e desbloqueio num toque",
      "Limites diários e mensais editáveis",
      "Apenas últimos 4 dígitos visíveis",
    ],
    kindLabel: "Virtual ou Físico (Demo)",
  },
  {
    tier: "walk_premium",
    name: "WALK Premium",
    material: "brushed_metal",
    materialLabel: "Metal escovado verde-floresta",
    accent: "emerald",
    tagline: "Assinatura multimoeda WALK",
    description:
      "Acabamento em verde-floresta profundo associado diretamente às tuas contas EUR, USD, GBP e MZN.",
    highlights: [
      "Ligação direta a qualquer conta multimoeda",
      "Controlo de pagamentos online e internacionais",
      "Acompanhamento em tempo real do gasto mensal",
      "Pré-visualização 3D interativa na aplicação",
    ],
    kindLabel: "Físico Metal / Virtual (Demo)",
  },
  {
    tier: "walk_dark",
    name: "WALK Dark",
    material: "matte_titanium",
    materialLabel: "Titânio mate obsidiana",
    accent: "emerald",
    tagline: "Minimalismo técnico escuro",
    description:
      "Superfície escura de baixo reflexo com grafismo topográfico WALK e controlos granulares de segurança.",
    highlights: [
      "Ativação independente de contactless e ATM",
      "Registo auditável de cada alteração de estado",
      "Zero armazenamento de CVV em texto simples",
      "Cancelamento imediato a partir da app",
    ],
    kindLabel: "Físico / Virtual (Demo)",
  },
  {
    tier: "walk_black",
    name: "WALK Black",
    material: "carbon",
    materialLabel: "Carbono preto de contraste",
    accent: "silver",
    tagline: "Máxima sobriedade visual",
    description:
      "Acabamento em carbono preto com detalhes prateados, pensado para utilizadores que preferem estética discreta e controlo total.",
    highlights: [
      "Gestão multi-cartão lado a lado no dashboard",
      "Separação de limites por cartão dedicado",
      "Integração com movimentos e categorias",
      "Configurável gratuitamente em modo demo",
    ],
    kindLabel: "Conceito Físico / Virtual (Demo)",
  },
];

/* ============================================================================
 * 1. HERO COMPOSITION (Inspired by image-4.jpeg + Real WALK Dashboard)
 * ========================================================================== */
export function HeroAppComposition() {
  const [hideDemoBalance, setHideDemoBalance] = useState(false);

  return (
    <div
      className="relative mx-auto w-full max-w-[520px] pt-2 pb-4"
      aria-label="Demonstração visual do cartão e da aplicação WALK"
    >
      {/* Subtle architectural halo */}
      <div
        className="pointer-events-none absolute -inset-4 rounded-[2.5rem] bg-gradient-to-br from-[#E8F5EE] via-transparent to-[#003328]/5 blur-2xl"
        aria-hidden="true"
      />

      {/* Real WALK App Panel Preview */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="relative rounded-[2rem] border border-[#DCE5DF] bg-white p-4 sm:p-5 shadow-[0_24px_60px_rgba(0,51,40,0.10)]"
      >
        {/* Top bar of preview */}
        <div className="flex items-center justify-between gap-2 pb-3.5">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#003328] text-[11px] font-bold text-white">
              DM
            </span>
            <div>
              <p className="text-xs font-bold text-[#0F0F0F] leading-none">
                WALK App
              </p>
              <p className="text-[10px] text-[#6C7872] mt-0.5">
                Visão consolidada · EUR
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#008542]/25 bg-[#E8F5EE] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#003328]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#008542]" />
            Demonstração
          </span>
        </div>

        {/* Sculptural Hero Balance Block (matches redesigned /app) */}
        <div className="walk-balance-hero rounded-2xl p-4 sm:p-5 text-white space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/65">
              Saldo de exemplo (Demo)
            </span>
            <button
              type="button"
              onClick={() => setHideDemoBalance((v) => !v)}
              aria-label={
                hideDemoBalance
                  ? "Mostrar valor de demonstração"
                  : "Ocultar valor de demonstração"
              }
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-white/80 hover:bg-white/20 transition-colors"
            >
              {hideDemoBalance ? (
                <Eye className="h-3.5 w-3.5" />
              ) : (
                <EyeOff className="h-3.5 w-3.5" />
              )}
            </button>
          </div>

          <p className="font-mono text-2xl sm:text-3xl font-extrabold tracking-tight tabular-nums">
            {hideDemoBalance ? "•••••• €" : "5.712,42 €"}
          </p>

          <div className="grid grid-cols-3 gap-2 pt-1">
            {[
              { icon: Send, label: "Enviar", primary: true },
              { icon: ArrowDownLeft, label: "Receber", primary: false },
              { icon: ArrowLeftRight, label: "Câmbio", primary: false },
            ].map((act) => (
              <div
                key={act.label}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded-xl py-2 text-[11px] font-semibold",
                  act.primary
                    ? "bg-[#008542] text-white"
                    : "bg-white/10 text-white/90"
                )}
              >
                <act.icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{act.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Floating Sculptural WALK Card (inspired by image-4.jpeg centerpiece) */}
        <div className="mt-4 flex justify-center">
          <WalkCardVisual
            tier="walk_premium"
            material="brushed_metal"
            accent="emerald"
            holderName="TITULAR DEMO WALK"
            last4="4821"
            expiryDisplay="09/29"
            label="WALK PREMIUM · DEMO"
            kind="physical"
            compact
            className="max-w-[330px]"
          />
        </div>

        {/* Crisp Recent Movement Sample (Demo) */}
        <div className="mt-4 rounded-2xl border border-[#E3E9E6] bg-[#F6F8F7]/80 divide-y divide-[#E3E9E6]">
          <div className="flex items-center justify-between px-3.5 py-2.5 text-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#E8F5EE] text-[#008542]">
                <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate font-semibold text-[#0F0F0F]">
                  Conversão EUR → MZN
                </p>
                <p className="text-[10px] text-[#6C7872]">
                  Câmbio · Exemplo de demonstração
                </p>
              </div>
            </div>
            <span className="font-mono font-bold text-[#008542] tabular-nums shrink-0">
              +18.375,00 MT
            </span>
          </div>

          <div className="flex items-center justify-between px-3.5 py-2.5 text-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-700">
                <Utensils className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate font-semibold text-[#0F0F0F]">
                  Restaurante Baixa
                </p>
                <p className="text-[10px] text-[#6C7872]">
                  Cartão •••• 4821 · Alimentação
                </p>
              </div>
            </div>
            <span className="font-mono font-bold text-[#0F0F0F] tabular-nums shrink-0">
              -24,80 €
            </span>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

/* ============================================================================
 * 2. FANNED MULTI-TIER CARDS SHOWCASE (Inspired by image-5.jpeg)
 * ========================================================================== */
export function FannedCardsShowcase() {
  const [selectedIdx, setSelectedIdx] = useState(1); // WALK Premium default
  const activeTier = WALK_CARD_TIERS[selectedIdx];

  return (
    <div className="space-y-8">
      {/* Deep WALK Forest Fanned Stage */}
      <div className="relative overflow-hidden rounded-[2rem] bg-[#003328] px-4 sm:px-8 lg:px-12 py-10 sm:py-14 text-white shadow-walk-md">
        {/* Subtle emerald ambient light */}
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_75%_65%_at_75%_20%,rgba(0,133,66,0.38),transparent_65%)]"
          aria-hidden="true"
        />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          {/* Left: Diagonal Fanned Stack (Desktop) + Focused Card */}
          <div className="lg:col-span-7 flex flex-col items-center">
            {/* Fanned visual deck on md+ screens inspired by image-5.jpeg */}
            <div
              className="hidden md:flex items-center justify-center relative h-[285px] w-full max-w-[540px]"
              aria-label="Coleção de cartões WALK em leque"
            >
              {WALK_CARD_TIERS.map((card, idx) => {
                const isSelected = idx === selectedIdx;
                const offset = idx - selectedIdx;
                const translateX = offset * 68;
                const translateY = Math.abs(offset) * 14 - (isSelected ? 10 : 0);
                const rotate = offset * 7;
                const zIndex = isSelected ? 30 : 20 - Math.abs(offset) * 5;
                const scale = isSelected ? 1.02 : 0.88;

                return (
                  <button
                    key={card.tier}
                    type="button"
                    onClick={() => setSelectedIdx(idx)}
                    aria-label={`Selecionar ${card.name}`}
                    aria-pressed={isSelected}
                    style={{
                      transform: `translateX(${translateX}px) translateY(${translateY}px) rotate(${rotate}deg) scale(${scale})`,
                      zIndex,
                    }}
                    className={cn(
                      "absolute w-[310px] text-left rounded-[1.15rem] transition-all duration-300 ease-walk focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white",
                      isSelected
                        ? "opacity-100"
                        : "opacity-80 hover:opacity-95"
                    )}
                  >
                    <WalkCardVisual
                      tier={card.tier}
                      material={card.material}
                      accent={card.accent}
                      holderName="TITULAR WALK"
                      last4={`48${20 + idx}`}
                      expiryDisplay="09/29"
                      label={`${card.name} · DEMO`}
                      kind="physical"
                      interactive={isSelected}
                      compact
                    />
                  </button>
                );
              })}
            </div>

            {/* Clean single focused card on mobile screens (no overflow) */}
            <div className="md:hidden w-full flex justify-center">
              <WalkCardVisual
                tier={activeTier.tier}
                material={activeTier.material}
                accent={activeTier.accent}
                holderName="TITULAR WALK"
                last4={`48${20 + selectedIdx}`}
                expiryDisplay="09/29"
                label={`${activeTier.name} · DEMO`}
                kind="physical"
                compact
              />
            </div>

            {/* Tier Selector Pills */}
            <div
              className="mt-6 flex flex-wrap items-center justify-center gap-2"
              role="tablist"
              aria-label="Variantes de cartão WALK"
            >
              {WALK_CARD_TIERS.map((card, idx) => {
                const active = idx === selectedIdx;
                return (
                  <button
                    key={card.tier}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedIdx(idx)}
                    className={cn(
                      "min-h-[40px] rounded-full px-4 py-1.5 text-xs font-semibold transition-colors",
                      active
                        ? "bg-[#008542] text-white shadow-walk-xs"
                        : "bg-white/10 text-white/80 hover:bg-white/20 hover:text-white"
                    )}
                  >
                    {card.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Active Card Details */}
          <div className="lg:col-span-5 space-y-5">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold text-[#8EE6B8]">
                {activeTier.kindLabel}
              </span>
              <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                {activeTier.name}
              </h3>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/60">
                {activeTier.materialLabel} · {activeTier.tagline}
              </p>
              <p className="text-sm text-white/80 leading-relaxed pt-1">
                {activeTier.description}
              </p>
            </div>

            <ul className="space-y-2.5 text-sm text-white/90">
              {activeTier.highlights.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#008542]/40 text-[#8EE6B8]">
                    <Check className="h-3 w-3" aria-hidden="true" />
                  </span>
                  <span className="text-xs sm:text-sm leading-relaxed">
                    {item}
                  </span>
                </li>
              ))}
            </ul>

            <div className="pt-2 flex flex-wrap gap-3">
              <Link
                href="/cartoes"
                className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-xs sm:text-sm font-semibold text-[#003328] hover:bg-[#E8F5EE] transition-colors"
              >
                Ver detalhes dos cartões
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/registar"
                className="inline-flex h-11 items-center gap-2 rounded-full border border-white/25 bg-white/5 px-5 text-xs sm:text-sm font-semibold text-white hover:bg-white/15 transition-colors"
              >
                Configurar na app
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* 4-Card Summary Grid Below (Desktop Grid, Stacked Mobile) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {WALK_CARD_TIERS.map((card, idx) => {
          const isSelected = idx === selectedIdx;
          return (
            <button
              key={card.tier}
              type="button"
              onClick={() => setSelectedIdx(idx)}
              className={cn(
                "text-left rounded-2xl border p-5 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008542]",
                isSelected
                  ? "border-[#008542] bg-[#E8F5EE]/65 shadow-walk-xs"
                  : "border-[#E3E9E6] bg-white hover:border-[#C9D3CE]"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-bold text-[#0F0F0F]">{card.name}</p>
                <span className="rounded-full bg-[#F6F8F7] border border-[#E3E9E6] px-2 py-0.5 text-[10px] font-semibold text-[#4A5550]">
                  Demo
                </span>
              </div>
              <p className="mt-1 text-xs font-medium text-[#007A3D]">
                {card.materialLabel}
              </p>
              <p className="mt-2 text-xs text-[#4A5550] leading-relaxed">
                {card.tagline}. Congelamento imediato e limites configuráveis.
              </p>
            </button>
          );
        })}
      </div>

      <p className="text-xs text-[#6C7872]">
        Nota transparente: os 4 acabamentos acima estão implementados na
        aplicação WALK em modo de demonstração. Não existe cobrança de anuidade
        nem emissão física comercial ativa nesta instância.
      </p>
    </div>
  );
}

/* ============================================================================
 * 3. FAITHFUL FEATURE VISUAL MOCKUPS (Matches redesigned /app pages)
 * ========================================================================== */
export function FeatureAppMockup({
  variant,
}: {
  variant: "movements" | "cards" | "analytics";
}) {
  if (variant === "movements") {
    return (
      <div
        className="rounded-3xl border border-[#E3E9E6] bg-[#F6F8F7] p-4 sm:p-6 shadow-walk-sm space-y-4"
        aria-label="Demonstração de saldos e movimentos na aplicação WALK"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-[#0F0F0F]">
            Contas e movimentos
          </span>
          <span className="rounded-full bg-white border border-[#E3E9E6] px-2.5 py-0.5 text-[10px] font-semibold text-[#4A5550]">
            Demonstração · Ledger
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {[
            { code: "EUR" as const, val: "3.250,00 €", sub: "Conta Euro" },
            { code: "MZN" as const, val: "42.000,00 MT", sub: "Conta Metical" },
          ].map((acc) => (
            <div
              key={acc.code}
              className="rounded-2xl border border-[#E3E9E6] bg-white p-3.5 space-y-2"
            >
              <div className="flex items-center gap-2">
                <CurrencyBadge currency={acc.code} size="sm" />
                <span className="text-xs font-bold text-[#0F0F0F]">
                  {acc.code}
                </span>
              </div>
              <div>
                <p className="font-mono text-sm font-bold text-[#0F0F0F] tabular-nums">
                  {acc.val}
                </p>
                <p className="text-[10px] text-[#6C7872]">{acc.sub}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-[#E3E9E6] bg-white divide-y divide-[#E3E9E6]">
          {[
            {
              title: "Transferência recebida",
              cat: "Rendimentos · Concluído",
              amount: "+1.850,00 €",
              credit: true,
            },
            {
              title: "Pagamento de serviços",
              cat: "Utilidades · Comprovativo PDF/TXT",
              amount: "-62,40 €",
              credit: false,
            },
            {
              title: "Conversão EUR → USD",
              cat: "Câmbio · Cotação validada",
              amount: "-250,00 €",
              credit: false,
            },
          ].map((row) => (
            <div
              key={row.title}
              className="flex items-center justify-between gap-3 px-4 py-3 text-xs"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
                    row.credit
                      ? "bg-[#E8F5EE] text-[#008542]"
                      : "bg-[#F6F8F7] text-[#4A5550]"
                  )}
                >
                  {row.credit ? (
                    <ArrowDownLeft className="h-3.5 w-3.5" />
                  ) : (
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-semibold text-[#0F0F0F]">
                    {row.title}
                  </p>
                  <p className="truncate text-[10px] text-[#6C7872]">
                    {row.cat}
                  </p>
                </div>
              </div>
              <span
                className={cn(
                  "font-mono font-bold tabular-nums shrink-0",
                  row.credit ? "text-[#008542]" : "text-[#0F0F0F]"
                )}
              >
                {row.amount}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (variant === "cards") {
    return (
      <div
        className="rounded-3xl border border-[#E3E9E6] bg-[#F6F8F7] p-4 sm:p-6 shadow-walk-sm space-y-4"
        aria-label="Demonstração de gestão de cartões na aplicação WALK"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-[#0F0F0F]">
            Controlo de cartão WALK
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F5EE] px-2.5 py-0.5 text-[10px] font-bold text-[#007A3D]">
            <ShieldCheck className="h-3 w-3" /> Ativo · Demo
          </span>
        </div>

        <div className="flex justify-center">
          <WalkCardVisual
            tier="walk_dark"
            material="matte_titanium"
            accent="emerald"
            holderName="TITULAR WALK"
            last4="9012"
            expiryDisplay="11/28"
            label="WALK DARK · VIRTUAL"
            kind="virtual"
            compact
          />
        </div>

        <div className="rounded-2xl border border-[#E3E9E6] bg-white p-4 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#6C7872]">Limite mensal configurado</span>
            <span className="font-mono font-bold text-[#0F0F0F] tabular-nums">
              645,00 € / 2.500,00 €
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-[#ECF1EE] overflow-hidden">
            <div className="h-full w-[26%] rounded-full bg-[#008542]" />
          </div>
          <div className="grid grid-cols-3 gap-2 pt-1 text-[11px] font-semibold">
            <div className="rounded-xl border border-[#008542]/25 bg-[#E8F5EE]/70 px-2.5 py-2 text-center text-[#003328]">
              Online: Ativo
            </div>
            <div className="rounded-xl border border-[#008542]/25 bg-[#E8F5EE]/70 px-2.5 py-2 text-center text-[#003328]">
              Contactless
            </div>
            <div className="rounded-xl border border-[#E3E9E6] bg-[#F6F8F7] px-2.5 py-2 text-center text-[#4A5550] flex items-center justify-center gap-1">
              <Lock className="h-3 w-3" /> Congelar
            </div>
          </div>
        </div>
      </div>
    );
  }

  // analytics pill bar chart preview matching /app/estatisticas
  const bars = [
    { label: "Jun", pct: 46, active: false },
    { label: "Jul", pct: 62, active: false },
    { label: "Ago", pct: 86, active: true },
    { label: "Set", pct: 52, active: false },
    { label: "Out", pct: 68, active: false },
    { label: "Nov", pct: 44, active: false },
  ];

  return (
    <div
      className="rounded-3xl border border-[#E3E9E6] bg-[#F6F8F7] p-4 sm:p-6 shadow-walk-sm space-y-4"
      aria-label="Demonstração de estatísticas financeiras na aplicação WALK"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-[#0F0F0F]">
            Atividade mensal (6 meses)
          </p>
          <p className="text-[11px] text-[#6C7872]">
            Derivada do ledger real · Sem dupla contagem FX
          </p>
        </div>
        <span className="rounded-full bg-white border border-[#E3E9E6] px-2.5 py-0.5 text-[10px] font-semibold text-[#4A5550]">
          Demonstração
        </span>
      </div>

      <div className="rounded-2xl border border-[#E3E9E6] bg-white p-4 sm:p-5 space-y-4">
        <div className="flex items-baseline justify-between">
          <div>
            <p className="text-[11px] text-[#6C7872]">Despesas de exemplo (Ago)</p>
            <p className="font-mono text-2xl font-extrabold text-[#0F0F0F] tabular-nums">
              1.210,00 €
            </p>
          </div>
          <div className="inline-flex rounded-xl bg-[#F6F8F7] p-1 text-[11px] font-semibold">
            <span className="rounded-lg bg-white px-2.5 py-1 text-[#0F0F0F] shadow-walk-xs">
              Despesas
            </span>
            <span className="px-2.5 py-1 text-[#6C7872]">Receitas</span>
          </div>
        </div>

        {/* Pill-rounded vertical bars matching redesigned /app/estatisticas */}
        <div className="grid grid-cols-6 items-end gap-2.5 h-36 pt-3">
          {bars.map((bar) => (
            <div
              key={bar.label}
              className="flex flex-col items-center gap-2 h-full justify-end"
            >
              <div
                style={{ height: `${bar.pct}%` }}
                className={cn(
                  "w-full max-w-[34px] rounded-full transition-all",
                  bar.active ? "bg-[#008542]" : "bg-[#CBEAD8]"
                )}
              />
              <span
                className={cn(
                  "text-[11px] font-semibold px-2 py-0.5 rounded-full",
                  bar.active
                    ? "bg-[#008542] text-white"
                    : "text-[#6C7872]"
                )}
              >
                {bar.label}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 4. INTERACTIVE MOBILE APP SHOWCASE (Inspired by image-6.jpeg)
 *    Shows real redesigned WALK Mobile App in BOTH Light and Dark mode!
 * ========================================================================== */
type MobileTab = "inicio" | "cartoes" | "atividade";

export function MobileAppPreviewShowcase() {
  const [activeTab, setActiveTab] = useState<MobileTab>("inicio");
  const [darkPreview, setDarkPreview] = useState(false);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
      {/* Left: Editorial copy + interactive screen & theme controls */}
      <div className="lg:col-span-6 space-y-6">
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#008542]">
            Experiência Mobile & Desktop
          </p>
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0F0F0F]">
            A mesma clareza no telemóvel, de dia ou de noite.
          </h2>
          <p className="text-sm sm:text-base text-[#4A5550] leading-relaxed">
            A aplicação autenticada WALK adapta-se a ecrãs móveis com navegação
            inferior compacta, ocultação instantânea de saldos, gestão de cartões
            e modo claro ou escuro guardado nas tuas preferências.
          </p>
        </div>

        {/* Interactive Screen Switcher */}
        <div className="space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#6C7872]">
            Explorar ecrãs da aplicação
          </p>
          <div
            className="grid grid-cols-3 gap-2"
            role="tablist"
            aria-label="Ecrãs da demonstração móvel WALK"
          >
            {(
              [
                { id: "inicio", label: "Início", icon: LayoutDashboard },
                { id: "cartoes", label: "Cartões", icon: CreditCard },
                { id: "atividade", label: "Atividade", icon: PieChart },
              ] as const
            ).map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    "flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-all",
                    selected
                      ? "border-[#008542] bg-[#E8F5EE] text-[#003328]"
                      : "border-[#E3E9E6] bg-white text-[#4A5550] hover:border-[#C9D3CE] hover:text-[#0F0F0F]"
                  )}
                >
                  <tab.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Live Light / Dark Mode Preview Switch */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E3E9E6] bg-[#F6F8F7] px-4 py-3">
          <div>
            <p className="text-xs font-bold text-[#0F0F0F]">
              Pré-visualizar tema da aplicação
            </p>
            <p className="text-[11px] text-[#6C7872]">
              Alterna entre o Modo Claro e o Modo Escuro da WALK App
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDarkPreview((v) => !v)}
            aria-pressed={darkPreview}
            className="inline-flex h-10 items-center gap-2 rounded-full border border-[#C9D3CE] bg-white px-4 text-xs font-semibold text-[#0F0F0F] hover:bg-[#E8F5EE] transition-colors"
          >
            {darkPreview ? (
              <>
                <Sun className="h-3.5 w-3.5 text-amber-500" /> Modo Claro
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5 text-[#003328]" /> Modo Escuro
              </>
            )}
          </button>
        </div>

        <div className="pt-1 flex flex-wrap gap-3">
          <Link
            href="/entrar?demo=1"
            className="inline-flex h-11 items-center gap-2 rounded-full bg-[#008542] px-5 text-sm font-semibold text-white hover:bg-[#006E36] transition-colors"
          >
            Testar aplicação real em modo demo
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Right: Smartphone Mockup */}
      <div className="lg:col-span-6 flex justify-center">
        <div className="relative w-full max-w-[330px]">
          <div
            className={cn(
              "rounded-[2.75rem] border-[8px] border-[#0F0F0F] shadow-[0_30px_70px_rgba(0,51,40,0.22)] overflow-hidden transition-colors duration-200",
              darkPreview ? "bg-[#0A0F0D] text-[#F3F7F5]" : "bg-[#F6F8F7] text-[#0F0F0F]"
            )}
          >
            {/* Status bar */}
            <div
              className={cn(
                "flex items-center justify-between px-6 pt-3 pb-2 text-[10px] font-semibold",
                darkPreview ? "text-white/75" : "text-[#0F0F0F]/75"
              )}
            >
              <span>9:41</span>
              <span className="h-4 w-20 rounded-full bg-[#0F0F0F]" aria-hidden="true" />
              <span>DEMO</span>
            </div>

            {/* App Top Bar */}
            <div
              className={cn(
                "flex items-center justify-between px-4 py-2.5 border-b",
                darkPreview
                  ? "bg-[#111916] border-white/10"
                  : "bg-white border-[#E3E9E6]"
              )}
            >
              <WalkLogo variant={darkPreview ? "light" : "dark"} size="sm" />
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider",
                  darkPreview
                    ? "bg-[#009B4D]/20 text-[#4CE093]"
                    : "bg-[#E8F5EE] text-[#003328]"
                )}
              >
                Demo
              </span>
            </div>

            {/* Screen Body */}
            <div className="p-4 space-y-3.5 min-h-[370px]">
              {activeTab === "inicio" && (
                <>
                  <div className="walk-balance-hero rounded-2xl p-4 text-white space-y-3">
                    <p className="text-[10px] uppercase tracking-wider text-white/65">
                      Património demo (EUR)
                    </p>
                    <p className="font-mono text-2xl font-extrabold tabular-nums">
                      5.712,42 €
                    </p>
                    <div className="grid grid-cols-4 gap-1.5 text-[10px] font-semibold">
                      {[
                        { label: "Enviar", icon: Send, primary: true },
                        { label: "Receber", icon: ArrowDownLeft, primary: false },
                        { label: "Adic.", icon: Plus, primary: false },
                        { label: "Câmbio", icon: ArrowLeftRight, primary: false },
                      ].map((a) => (
                        <div
                          key={a.label}
                          className={cn(
                            "flex flex-col items-center gap-1 rounded-xl py-1.5",
                            a.primary ? "bg-[#008542]" : "bg-white/10"
                          )}
                        >
                          <a.icon className="h-3 w-3" />
                          <span>{a.label}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div
                    className={cn(
                      "rounded-2xl border p-3 space-y-2.5",
                      darkPreview
                        ? "bg-[#111916] border-white/10"
                        : "bg-white border-[#E3E9E6]"
                    )}
                  >
                    <p className="text-[11px] font-bold">Movimentos recentes</p>
                    {[
                      { name: "Honorários Cliente", amt: "+1.850,00 €", cr: true },
                      { name: "Supermercado", amt: "-54,20 €", cr: false },
                      { name: "Subscrição Cloud", amt: "-19,99 $", cr: false },
                    ].map((tx) => (
                      <div
                        key={tx.name}
                        className="flex items-center justify-between text-[11px]"
                      >
                        <span
                          className={
                            darkPreview ? "text-white/85" : "text-[#0F0F0F]"
                          }
                        >
                          {tx.name}
                        </span>
                        <span
                          className={cn(
                            "font-mono font-bold tabular-nums",
                            tx.cr
                              ? darkPreview
                                ? "text-[#4CE093]"
                                : "text-[#008542]"
                              : darkPreview
                                ? "text-white"
                                : "text-[#0F0F0F]"
                          )}
                        >
                          {tx.amt}
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {activeTab === "cartoes" && (
                <>
                  <WalkCardVisual
                    tier="walk_premium"
                    material="brushed_metal"
                    accent="emerald"
                    holderName="DANIEL MENDES"
                    last4="4821"
                    expiryDisplay="09/29"
                    label="WALK PREMIUM"
                    kind="physical"
                    interactive={false}
                    compact
                  />
                  <div
                    className={cn(
                      "rounded-2xl border p-3.5 space-y-2.5 text-[11px]",
                      darkPreview
                        ? "bg-[#111916] border-white/10"
                        : "bg-white border-[#E3E9E6]"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">Estado do cartão</span>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[10px] font-bold",
                          darkPreview
                            ? "bg-[#009B4D]/20 text-[#4CE093]"
                            : "bg-[#E8F5EE] text-[#008542]"
                        )}
                      >
                        Ativo
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="opacity-70">Gasto mensal</span>
                      <span className="font-mono font-bold">645 / 2.500 €</span>
                    </div>
                    <div
                      className={cn(
                        "h-1.5 rounded-full overflow-hidden",
                        darkPreview ? "bg-white/10" : "bg-[#ECF1EE]"
                      )}
                    >
                      <div className="h-full w-1/4 rounded-full bg-[#008542]" />
                    </div>
                  </div>
                </>
              )}

              {activeTab === "atividade" && (
                <>
                  <div
                    className={cn(
                      "rounded-2xl border p-3.5 space-y-3",
                      darkPreview
                        ? "bg-[#111916] border-white/10"
                        : "bg-white border-[#E3E9E6]"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold">
                        Despesas (6 meses)
                      </span>
                      <span className="font-mono text-xs font-bold text-[#008542]">
                        1.210,00 €
                      </span>
                    </div>
                    <div className="grid grid-cols-6 items-end gap-1.5 h-28 pt-2">
                      {[42, 58, 88, 50, 66, 40].map((h, i) => (
                        <div
                          key={i}
                          className="flex flex-col items-center gap-1 h-full justify-end"
                        >
                          <div
                            style={{ height: `${h}%` }}
                            className={cn(
                              "w-full rounded-full",
                              i === 2
                                ? "bg-[#008542]"
                                : darkPreview
                                  ? "bg-[#1E382C]"
                                  : "bg-[#CBEAD8]"
                            )}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                  <div
                    className={cn(
                      "rounded-2xl border p-3 space-y-2 text-[11px]",
                      darkPreview
                        ? "bg-[#111916] border-white/10"
                        : "bg-white border-[#E3E9E6]"
                    )}
                  >
                    <div className="flex justify-between">
                      <span className="opacity-75">Alimentação</span>
                      <span className="font-mono font-bold">34%</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="opacity-75">Viagens e transportes</span>
                      <span className="font-mono font-bold">28%</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="opacity-75">Subscrições</span>
                      <span className="font-mono font-bold">19%</span>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Compact 5-item Mobile Bottom Navigation (matches real AppShell) */}
            <div
              className={cn(
                "grid grid-cols-5 items-center border-t px-2 py-2 text-[9px] font-semibold",
                darkPreview
                  ? "bg-[#111916] border-white/10 text-white/60"
                  : "bg-white border-[#E3E9E6] text-[#6C7872]"
              )}
            >
              <button
                type="button"
                onClick={() => setActiveTab("inicio")}
                className={cn(
                  "flex flex-col items-center gap-0.5",
                  activeTab === "inicio" &&
                    (darkPreview ? "text-[#4CE093]" : "text-[#008542]")
                )}
              >
                <LayoutDashboard className="h-3.5 w-3.5" />
                <span>Início</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("cartoes")}
                className={cn(
                  "flex flex-col items-center gap-0.5",
                  activeTab === "cartoes" &&
                    (darkPreview ? "text-[#4CE093]" : "text-[#008542]")
                )}
              >
                <Wallet className="h-3.5 w-3.5" />
                <span>Cartões</span>
              </button>
              <div className="flex flex-col items-center gap-0.5">
                <span className="flex h-6 w-8 items-center justify-center rounded-xl bg-[#008542] text-white">
                  <Send className="h-3 w-3" />
                </span>
                <span>Enviar</span>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab("atividade")}
                className={cn(
                  "flex flex-col items-center gap-0.5",
                  activeTab === "atividade" &&
                    (darkPreview ? "text-[#4CE093]" : "text-[#008542]")
                )}
              >
                <PieChart className="h-3.5 w-3.5" />
                <span>Atividade</span>
              </button>
              <div className="flex flex-col items-center gap-0.5">
                <User className="h-3.5 w-3.5" />
                <span>Perfil</span>
              </div>
            </div>
          </div>

          <p className="mt-3 text-center text-[11px] text-[#6C7872] inline-flex items-center justify-center w-full gap-1.5">
            <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
            Interface fiel à WALK App · Valores ilustrativos de demonstração
          </p>
        </div>
      </div>
    </div>
  );
}
