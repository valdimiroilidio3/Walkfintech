"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { WalkCardVisual } from "@/components/cards/WalkCardVisual";
import { cn } from "@/lib/utils";
import type { CardAccent, CardMaterial, CardTier } from "@/lib/types";

const CARD_TIERS: Array<{
  tier: CardTier;
  name: string;
  material: CardMaterial;
  accent: CardAccent;
  subtitle: string;
}> = [
  {
    tier: "walk_plus",
    name: "WALK Plus",
    material: "polymer",
    accent: "emerald",
    subtitle: "Branco minimalista · Uso diário digital e físico",
  },
  {
    tier: "walk_premium",
    name: "WALK Premium",
    material: "brushed_metal",
    accent: "emerald",
    subtitle: "Verde floresta escovado · Controlo multimoeda",
  },
  {
    tier: "walk_dark",
    name: "WALK Dark",
    material: "matte_titanium",
    accent: "emerald",
    subtitle: "Titânio mate escuro · Acabamento topográfico",
  },
  {
    tier: "walk_black",
    name: "WALK Black",
    material: "carbon",
    accent: "silver",
    subtitle: "Carbono preto · Conceito de máxima exclusividade",
  },
];

export function HomeCardShowcase() {
  const [selected, setSelected] = useState(2);
  const current = CARD_TIERS[selected];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
      <div className="lg:col-span-6 flex flex-col items-center justify-center rounded-3xl bg-[#0B1210] p-8 sm:p-12 border border-white/10">
        <WalkCardVisual
          tier={current.tier}
          material={current.material}
          accent={current.accent}
          holderName="DANIEL MATOLA"
          last4="4821"
          expiryDisplay="09/29"
          label={`${current.name} · CONCEITO DEMO`}
          kind="physical"
        />
        <p className="mt-6 text-xs text-white/55 text-center">
          Move o cursor sobre o cartão para explorar a perspetiva e o acabamento.
        </p>
      </div>

      <div className="lg:col-span-6 space-y-4">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-walk-green">
          WALK Card · Categorias Conceptuais
        </p>
        <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-walk-ink">
          Design de precisão.{" "}
          <span className="font-serif italic font-normal text-walk-forest">
            Controlo total no teu bolso.
          </span>
        </h2>
        <p className="text-sm sm:text-base text-walk-ink-secondary leading-relaxed">
          Explora os quatro conceitos configuráveis de cartões virtuais e
          físicos na aplicação autenticada — com bloqueio instantâneo, limites
          mensais e controlo de pagamentos online e internacionais.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          {CARD_TIERS.map((item, idx) => (
            <button
              key={item.tier}
              type="button"
              onClick={() => setSelected(idx)}
              className={cn(
                "text-left rounded-2xl border p-4 transition-all",
                selected === idx
                  ? "border-walk-green bg-walk-green-soft/60 shadow-walk-xs"
                  : "border-walk-border bg-white hover:border-walk-border-strong"
              )}
            >
              <p className="text-sm font-bold text-walk-ink">{item.name}</p>
              <p className="mt-1 text-xs text-walk-ink-secondary leading-relaxed">
                {item.subtitle}
              </p>
            </button>
          ))}
        </div>

        <p className="text-xs text-walk-ink-muted pt-1">
          * Níveis e materiais configuráveis para demonstração. A emissão física
          real e carteiras digitais dependem de programas de emissão licenciados.
        </p>
      </div>
    </div>
  );
}

const FAQ_ITEMS = [
  {
    q: "A WALK já movimenta dinheiro real nesta plataforma?",
    a: "Não. Esta plataforma opera em ambiente de demonstração integrada com dados sintéticos isolados e ledger contabilístico real de dupla entrada, permitindo validar todos os fluxos sem risco financeiro. Operações reais dependem de licenciamento e parceiros bancários autorizados.",
  },
  {
    q: "Que moedas estão suportadas inicialmente?",
    a: "A arquitetura inicial suporta EUR (Euro), USD (Dólar Americano), GBP (Libra Esterlina) e MZN (Metical Moçambicano), preparada para expansão a novas moedas e corredores internacionais.",
  },
  {
    q: "Como são calculados os saldos e as conversões de câmbio?",
    a: "Todos os valores monetários são armazenados e calculados em unidades monetárias mínimas inteiras (cêntimos/centavos), nunca por aritmética decimal aproximada. Os saldos derivam sempre da soma dos lançamentos equilibrados no ledger e as cotações expiram após 60 segundos.",
  },
  {
    q: "Como funciona a proteção contra transferências duplicadas?",
    a: "Cada transferência e conversão utiliza uma chave única de idempotência validada no servidor. Se um pedido for reenviado devido a falha de rede ou clique repetido, o servidor devolve o resultado original sem voltar a debitar a conta.",
  },
  {
    q: "Posso testar tanto a conta de demonstração como criar uma conta nova a zero?",
    a: "Sim. Na página de início de sessão podes aceder imediatamente à conta de demonstração (daniel@walk.demo) com histórico coerente em 4 moedas, ou criar uma nova conta que percorre o onboarding completo a partir de saldo zero.",
  },
];

export function HomeFaqAccordion() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="divide-y divide-walk-border rounded-2xl border border-walk-border bg-white">
      {FAQ_ITEMS.map((item, idx) => {
        const open = openIndex === idx;
        return (
          <div key={item.q}>
            <button
              type="button"
              onClick={() => setOpenIndex(open ? null : idx)}
              aria-expanded={open}
              className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left hover:bg-walk-surface-alt/60 transition-colors"
            >
              <span className="text-sm sm:text-base font-semibold text-walk-ink">
                {item.q}
              </span>
              <ChevronDown
                className={cn(
                  "h-5 w-5 shrink-0 text-walk-forest transition-transform duration-200",
                  open && "rotate-180"
                )}
              />
            </button>
            {open && (
              <div className="px-6 pb-5 text-sm leading-relaxed text-walk-ink-secondary">
                {item.a}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
