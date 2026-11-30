"use client";

import Link from "next/link";
import { ArrowRight, SlidersHorizontal, UserPlus, Wallet } from "lucide-react";
import { EditorialReveal, ScrollProgressLine } from "./WalkBelowHeroMotion";
import { WalkSpotlightCard } from "./WalkSpotlightCard";

const REAL_ONBOARDING_FLOW = [
  {
    step: "Passo 1",
    icon: UserPlus,
    title: "Cria a tua conta WALK",
    description:
      "Regista-te com o teu e-mail, valida o código de verificação e configura o PIN de 4 dígitos para acesso rápido ao dispositivo.",
    detail: "Registo + PIN protegido",
  },
  {
    step: "Passo 2",
    icon: Wallet,
    title: "Carrega a conta e cria o cartão",
    description:
      "Acede às contas em EUR, USD, GBP e MZN, escolhe entre cartão físico, virtual ou descartável e define limites diários e mensais.",
    detail: "4 moedas · 3 formatos",
  },
  {
    step: "Passo 3",
    icon: SlidersHorizontal,
    title: "Acompanha cada operação na app",
    description:
      "Consulta movimentos em ledger de dupla entrada, gere beneficiários e orçamentos e controla o cartão em tempo real.",
    detail: "Ledger auditável em tempo real",
  },
] as const;

/**
 * Section D — Connected 3-Step Real Product Flow (#como-funciona).
 * Architectural editorial progression with an animated horizontal connecting
 * track on desktop and clean vertical rhythm on mobile.
 */
export function WalkHowItWorksSection() {
  return (
    <section
      id="como-funciona"
      aria-labelledby="como-funciona-heading"
      data-testid="walk-section-how-it-works"
      className="scroll-mt-20 w-full max-w-full overflow-x-clip border-t border-[#E3E8E5] bg-[#FAFBF9] text-[#141716]"
    >
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
        <EditorialReveal className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="inline-flex items-center rounded-full border border-[#008542]/20 bg-[#E6F4E8] px-3.5 py-1 text-[11.5px] font-semibold tracking-[0.12em] uppercase text-[#006B35]">
              Como funciona
            </p>
            <h2
              id="como-funciona-heading"
              className="mt-4 text-[clamp(1.9rem,4.6vw,2.95rem)] font-bold leading-[1.08] tracking-[-0.03em] text-[#111413]"
            >
              Como funciona o cartão WALK
            </h2>
            <p className="mt-3 max-w-xl text-[15px] sm:text-[16px] leading-[1.6] text-[#525E58]">
              Da abertura da conta ao acompanhamento diário das tuas operações —
              exatamente o percurso real que encontras na aplicação.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              href="/registar"
              className="group/cta inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-[#080A08] px-6 text-sm font-semibold text-[#F5F7F6] transition-all hover:bg-[#191E1B] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#006B35]"
            >
              <span>Obter o cartão</span>
              <ArrowRight
                className="h-4 w-4 text-[#B9FF00] transition-transform duration-200 group-hover/cta:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
            <Link
              href="/entrar"
              className="inline-flex min-h-[46px] items-center justify-center rounded-full border border-[#006B35]/35 bg-[#E6F4E8] px-5 text-sm font-semibold text-[#005B2D] transition-colors hover:border-[#006B35] hover:bg-[#D8EEDC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#006B35]"
            >
              Já tenho conta · Entrar
            </Link>
            <Link
              href="/entrar?demo=1"
              className="inline-flex min-h-[46px] items-center justify-center rounded-full border border-[#CFD8D2] bg-[#FAFBF9] px-5 text-sm font-semibold text-[#1E2521] transition-colors hover:border-[#141716]/40 hover:bg-[#EEF2EF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#006B35]"
            >
              Testar conta demo
            </Link>
          </div>
        </EditorialReveal>

        {/* Connected 3-Step Visual Timeline */}
        <div className="relative mt-10 lg:mt-12">
          {/* Desktop Animated Connecting Track behind step nodes */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-[6%] right-[6%] top-7 hidden h-[2px] bg-[#E2E8E4] md:block"
          >
            <ScrollProgressLine className="h-full w-full bg-gradient-to-r from-[#050505] via-[#008542] to-[#B7FF32]" />
          </div>

          <ol className="grid grid-cols-1 gap-8 md:grid-cols-3 md:gap-8 lg:gap-10">
            {REAL_ONBOARDING_FLOW.map((item, idx) => {
              const Icon = item.icon;
              return (
                <EditorialReveal key={item.title} delay={idx * 0.1}>
                  <li className="group/step relative flex h-full flex-col">
                    {/* Node Header */}
                    <div className="flex items-center gap-3.5">
                      <span
                        className="relative z-10 flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#080A08] text-[#B9FF00] shadow-[0_12px_28px_rgba(5,12,8,0.16)] transition-transform duration-300 group-hover/step:scale-105"
                        aria-hidden="true"
                      >
                        <Icon className="h-5 w-5" strokeWidth={2} />
                      </span>
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#006B35]">
                          {item.step}
                        </span>
                        <p className="text-xs font-medium text-[#606B65]">
                          {item.detail}
                        </p>
                      </div>
                    </div>

                    {/* Step Narrative */}
                    <WalkSpotlightCard
                      as="div"
                      spotlightTone="mint-light"
                      className="mt-6 flex-1 rounded-[22px] border border-[#E2E7E4] bg-[#F4F6F5] p-6 hover:border-[#008542]/40"
                    >
                      <h3 className="text-lg font-bold tracking-[-0.02em] text-[#111413]">
                        {item.title}
                      </h3>
                      <p className="mt-2.5 text-sm leading-[1.65] text-[#4E5953]">
                        {item.description}
                      </p>
                    </WalkSpotlightCard>
                  </li>
                </EditorialReveal>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}
