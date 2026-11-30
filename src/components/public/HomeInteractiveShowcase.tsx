"use client";

import { useState } from "react";
import { ChevronDown, Eye, EyeOff, RotateCw } from "lucide-react";
import { WalkCard } from "@/components/cards/WalkCard";
import { WalkVariantSelector } from "@/components/cards/WalkCardSelector";
import {
  CARD_MATERIAL_META,
  getCardVariantSpec,
} from "@/lib/design-tokens";
import type { CardDesignVariant } from "@/lib/types";
import { cn } from "@/lib/utils";

export function HomeCardShowcase() {
  const [selectedVariant, setSelectedVariant] =
    useState<CardDesignVariant>("walk_forest");
  const [flipped, setFlipped] = useState(false);
  const [maskSensitive, setMaskSensitive] = useState(false);

  const current = getCardVariantSpec(selectedVariant);
  const materialMeta = CARD_MATERIAL_META[current.defaultMaterial];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
      <div className="lg:col-span-6 flex flex-col items-center justify-center rounded-3xl bg-[#07140D] p-7 sm:p-11 border border-white/10 space-y-6">
        <div className="flex w-full items-center justify-between gap-2 text-xs text-white/70">
          <span className="rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 font-semibold text-white/90">
            {current.name} · {current.edition}
          </span>
          <span className="font-mono text-[11px] text-white/55">
            {materialMeta.label}
          </span>
        </div>

        <WalkCard
          tier={current.id}
          material={current.defaultMaterial}
          accent={current.defaultAccent}
          holderName="TITULAR DEMO"
          last4="0000"
          expiryDisplay="09/30"
          label={`${current.name} · DEMO`}
          currency="EUR"
          kind={current.recommendedKind === "virtual" ? "virtual" : "physical"}
          flipped={flipped}
          maskSensitive={maskSensitive}
        />

        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => setFlipped((v) => !v)}
            aria-pressed={flipped}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/18 bg-white/[0.08] px-4 text-xs font-semibold text-white hover:bg-white/[0.15] transition-colors"
          >
            <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
            {flipped ? "Ver frente" : "Ver verso"}
          </button>

          <button
            type="button"
            onClick={() => setMaskSensitive((v) => !v)}
            aria-pressed={maskSensitive}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/18 bg-white/[0.08] px-4 text-xs font-semibold text-white hover:bg-white/[0.15] transition-colors"
          >
            {maskSensitive ? (
              <>
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                Mostrar dígitos demo
              </>
            ) : (
              <>
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                Ocultar dígitos
              </>
            )}
          </button>
        </div>

        <p className="text-xs text-white/60 text-center max-w-sm">
          Move o ponteiro sobre o cartão para explorar a profundidade 3D e os
          reflexos de material, ou usa os controlos para alternar frente e verso.
        </p>
      </div>

      <div className="lg:col-span-6 space-y-5">
        <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#0F0F0F]">
          Cinco edições originais. Controlo total no teu bolso.
        </h2>
        <p className="text-sm sm:text-base text-[#48524D] leading-relaxed">
          {current.description}
        </p>

        <WalkVariantSelector
          selectedVariant={selectedVariant}
          tone="light"
          onSelect={(variant) => {
            setSelectedVariant(variant);
            setFlipped(false);
          }}
        />

        <p className="text-xs text-[#6C7872] pt-1">
          * Conceitos visuais configuráveis na aplicação de demonstração WALK,
          sem implicar níveis bancários comerciais ou emissão física real.
          Números exibidos são fictícios e não funcionais.
        </p>
      </div>
    </div>
  );
}

export const LANDING_FAQ_ITEMS = [
  {
    id: "o-que-e-a-walk",
    q: "O que é a WALK e movimenta dinheiro real?",
    a: "A WALK é uma plataforma fintech multimoeda construída com ledger contabilístico real de dupla entrada em EUR, USD, GBP e MZN. Esta instância opera em ambiente de demonstração integrada com dados sintéticos isolados — não movimenta fundos reais nem afirma ser um banco licenciado. Operações comerciais reais dependem de licenciamento e parceiros bancários autorizados.",
  },
  {
    id: "como-criar-conta",
    q: "Como criar uma conta ou testar a demonstração?",
    a: "Clica em «Abrir conta» para criar uma conta própria em /registar e percorrer o onboarding guiado em 6 etapas a partir de saldo zero. Se preferires experimentar imediatamente com contas e histórico preenchidos nas 4 moedas, usa a opção «Explorar conta demo» em /entrar?demo=1.",
  },
  {
    id: "como-funcionam-cartoes",
    q: "Como funcionam os cartões WALK?",
    a: "Na secção Cartões da aplicação podes criar e configurar cartões virtuais ou físicos de demonstração nas edições WALK Forest, WALK Obsidian, WALK Emerald, WALK Pearl e WALK Pulse. Podes congelar/descongelar instantaneamente, definir limites diários e mensais e controlar canais (online, contactless, internacional e ATM). Por segurança, apenas os últimos 4 dígitos são apresentados e nunca é guardado CVV em texto simples.",
  },
  {
    id: "que-operacoes-disponiveis",
    q: "Que operações financeiras estão disponíveis na aplicação?",
    a: "Estão disponíveis contas multimoeda (EUR, USD, GBP, MZN), transferências com chave de idempotência anti-duplicação, gestão de beneficiários, conversão de câmbio com cotação validada de 60 segundos, pagamentos de serviços, orçamentos mensais, estatísticas de 6 meses, comprovativos e exportação de extratos em CSV e JSON.",
  },
  {
    id: "como-gerir-seguranca",
    q: "Como funciona a segurança e a privacidade da minha conta?",
    a: "As palavras-passe utilizam hash scrypt com salt único; as sessões são cookies HttpOnly assinados com HMAC-SHA256 que podes consultar e revogar por dispositivo em Perfil ou Segurança. Existe proteção CSRF, rate-limiting, suporte estruturado a Passkeys WebAuthn, consentimentos independentes de métricas técnicas e comunicações, exportação de dados em JSON e encerramento real de conta.",
  },
  {
    id: "como-contactar-suporte",
    q: "Como contactar o suporte ou esclarecer dúvidas?",
    a: "Podes consultar o Centro de Ajuda em /ajuda ou enviar uma mensagem através do formulário dedicado em /contacto. Dentro da aplicação autenticada encontras também a área /app/ajuda para registo de pedidos de apoio.",
  },
];

export function HomeFaqAccordion() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="divide-y divide-[#E3E9E6] rounded-2xl border border-[#E3E9E6] bg-white shadow-walk-xs">
      {LANDING_FAQ_ITEMS.map((item, idx) => {
        const open = openIndex === idx;
        const panelId = `faq-panel-${item.id}`;
        const buttonId = `faq-trigger-${item.id}`;
        return (
          <div key={item.id}>
            <h3 className="m-0">
              <button
                id={buttonId}
                type="button"
                onClick={() => setOpenIndex(open ? null : idx)}
                aria-expanded={open}
                aria-controls={panelId}
                className="flex min-h-[60px] w-full items-center justify-between gap-4 px-5 sm:px-6 py-4 text-left hover:bg-[#F6F8F7]/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#008542]"
              >
                <span className="text-sm sm:text-base font-semibold text-[#0F0F0F]">
                  {item.q}
                </span>
                <ChevronDown
                  className={cn(
                    "h-5 w-5 shrink-0 text-[#003328] transition-transform duration-200",
                    open && "rotate-180 text-[#008542]"
                  )}
                  aria-hidden="true"
                />
              </button>
            </h3>
            <div
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              hidden={!open}
              className="px-5 sm:px-6 pb-5 text-sm leading-relaxed text-[#4A5550]"
            >
              {item.a}
            </div>
          </div>
        );
      })}
    </div>
  );
}
