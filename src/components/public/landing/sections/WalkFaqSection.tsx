"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

const FAQ_ITEMS: readonly FaqItem[] = [
  {
    id: "demo-mode",
    question: "A WALK já processa pagamentos reais?",
    answer:
      "Atualmente a plataforma funciona em modo de demonstração (DEMO) e sandbox controlado. Os saldos, cartões e movimentos apresentados na conta de demonstração são ilustrativos e não envolvem movimentação financeira real.",
  },
  {
    id: "currencies",
    question: "Que moedas estão disponíveis na conta multimoeda?",
    answer:
      "Podes gerir saldos em EUR, USD, GBP e MZN diretamente na aplicação, com cálculo interno em unidades inteiras (cêntimos/minor units) e formatação local automática.",
  },
  {
    id: "cards",
    question: "Como funcionam os cartões virtuais e físicos WALK?",
    answer:
      "Na secção de Cartões podes emitir cartões virtuais para compras online, congelar ou descongelar instantaneamente, definir limites e personalizar o visual do cartão.",
  },
  {
    id: "security",
    question: "Como são protegidos os meus dados e a minha sessão?",
    answer:
      "As sessões utilizam cookies HttpOnly assinados, proteção CSRF por verificação de origem, bloqueio progressivo de PIN no servidor e suporte para autenticação biométrica WebAuthn.",
  },
  {
    id: "access",
    question: "Como posso testar a aplicação agora?",
    answer:
      "Podes criar uma conta em /registar ou entrar diretamente com a conta de demonstração em /entrar para explorar o painel, adicionar saldo demo, gerir cartões e simular transferências.",
  },
];

export function WalkFaqSection() {
  const [openId, setOpenId] = useState<string | null>(FAQ_ITEMS[0].id);

  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className="relative bg-[#050505] py-20 sm:py-24 px-5 sm:px-8 border-t border-white/[0.06]"
    >
      <div className="mx-auto max-w-3xl">
        <div className="text-center mb-12">
          <span className="inline-flex items-center rounded-full border border-[#56F1A3]/25 bg-[#56F1A3]/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-[#56F1A3]">
            FAQ
          </span>
          <h2
            id="faq-heading"
            className="mt-4 text-3xl sm:text-4xl font-semibold tracking-tight text-white"
          >
            Perguntas frequentes
          </h2>
          <p className="mt-3 text-sm sm:text-base text-white/65 max-w-xl mx-auto">
            Informação transparente sobre o funcionamento atual da WALK, moedas suportadas e segurança.
          </p>
        </div>

        <div className="space-y-3">
          {FAQ_ITEMS.map((item) => {
            const isOpen = openId === item.id;
            const panelId = `faq-panel-${item.id}`;
            const buttonId = `faq-button-${item.id}`;

            return (
              <div
                key={item.id}
                className="rounded-2xl border border-white/10 bg-[#0D110E] transition-colors hover:border-white/20"
              >
                <h3>
                  <button
                    id={buttonId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenId(isOpen ? null : item.id)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 sm:px-6 sm:py-5 text-left text-sm sm:text-base font-medium text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9FF00] rounded-2xl"
                  >
                    <span>{item.question}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#56F1A3] transition-transform duration-200 ${
                        isOpen ? "rotate-180" : ""
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                </h3>
                {isOpen && (
                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={buttonId}
                    className="px-5 pb-5 sm:px-6 text-sm leading-relaxed text-white/70"
                  >
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
