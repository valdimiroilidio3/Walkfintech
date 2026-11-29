"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { WalkCardVisual } from "@/components/cards/WalkCardVisual";
import { WALK_CARD_TIERS } from "@/components/public/LandingVisuals";
import { cn } from "@/lib/utils";

export function HomeCardShowcase() {
  const [selected, setSelected] = useState(1);
  const current = WALK_CARD_TIERS[selected];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
      <div className="lg:col-span-6 flex flex-col items-center justify-center rounded-3xl bg-[#0B1210] p-8 sm:p-12 border border-white/10">
        <WalkCardVisual
          tier={current.tier}
          material={current.material}
          accent={current.accent}
          holderName="TITULAR WALK"
          last4="4821"
          expiryDisplay="09/29"
          label={`${current.name} · DEMO`}
          kind="physical"
        />
        <p className="mt-6 text-xs text-white/60 text-center">
          Move o cursor sobre o cartão para explorar a perspetiva e o acabamento.
        </p>
      </div>

      <div className="lg:col-span-6 space-y-4">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#008542]">
          WALK Card · Acabamentos Configuráveis
        </p>
        <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#0F0F0F]">
          Design de precisão.{" "}
          <span className="font-serif italic font-normal text-[#003328]">
            Controlo total no teu bolso.
          </span>
        </h2>
        <p className="text-sm sm:text-base text-[#4A5550] leading-relaxed">
          Explora os quatro acabamentos configuráveis de cartões virtuais e
          físicos na aplicação autenticada — com bloqueio instantâneo, limites
          mensais e controlo de pagamentos online e internacionais.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          {WALK_CARD_TIERS.map((item, idx) => (
            <button
              key={item.tier}
              type="button"
              onClick={() => setSelected(idx)}
              aria-pressed={selected === idx}
              className={cn(
                "text-left rounded-2xl border p-4 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008542]",
                selected === idx
                  ? "border-[#008542] bg-[#E8F5EE]/70 shadow-walk-xs"
                  : "border-[#E3E9E6] bg-white hover:border-[#C9D3CE]"
              )}
            >
              <p className="text-sm font-bold text-[#0F0F0F]">{item.name}</p>
              <p className="mt-1 text-xs text-[#4A5550] leading-relaxed">
                {item.materialLabel} · {item.tagline}
              </p>
            </button>
          ))}
        </div>

        <p className="text-xs text-[#6C7872] pt-1">
          * Variantes configuráveis em ambiente de demonstração. A emissão
          física real depende de parceiros emissores licenciados.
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
    a: "Na secção Cartões da aplicação podes criar e configurar cartões virtuais ou físicos de demonstração nos acabamentos WALK Plus, WALK Premium, WALK Dark e WALK Black. Podes congelar/descongelar instantaneamente, definir limites diários e mensais e controlar canais (online, contactless, internacional e ATM). Por segurança, apenas os últimos 4 dígitos são apresentados e nunca é guardado CVV em texto simples.",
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
