"use client";

import Link from "next/link";
import {
  ArrowLeftRight,
  ArrowUpRight,
  CreditCard,
  Globe,
  Layers,
  PieChart,
  ReceiptText,
  ShieldCheck,
  Users,
} from "lucide-react";
import { WALK_BRAND_EMBLEM_PATH } from "@/components/brand/WalkBrandMark";
import { EditorialReveal } from "./WalkBelowHeroMotion";

const REAL_ACCOUNT_MODULES = [
  { href: "/contas", label: "Contas multimoeda", icon: Globe },
  { href: "/pagamentos", label: "Transferências e pagamentos", icon: ArrowLeftRight },
  { href: "/viagens", label: "Viagens e câmbio", icon: PieChart },
  { href: "/seguranca", label: "Sessões e PIN", icon: ShieldCheck },
] as const;

/**
 * Section B — Asymmetric Editorial Benefits Bento (#funcionalidades).
 * Replaces repetitive 3-equal-card grids with a curated 4-panel asymmetric
 * composition over a luminous #F4F6F5 canvas, anchoring high-contrast obsidian
 * and crisp mineral-white surfaces with bespoke SVG visual craftsmanship.
 */
export function WalkEditorialBenefitsSection() {
  return (
    <section
      id="funcionalidades"
      aria-labelledby="walk-benefits-heading"
      data-testid="walk-section-benefits"
      className="scroll-mt-20 w-full max-w-full overflow-x-clip bg-[#F4F6F5] text-[#141716]"
    >
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8 py-10 sm:py-14 lg:py-16">
        {/* Editorial Section Header */}
        <EditorialReveal className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-[#008542]/20 bg-[#E6F4E8] px-3.5 py-1 text-[11.5px] font-semibold tracking-[0.12em] uppercase text-[#006B35]">
              <span>Vantagens WALK</span>
            </p>
            <h2
              id="walk-benefits-heading"
              className="mt-3.5 text-[clamp(2rem,4.6vw,3.15rem)] font-bold leading-[1.06] tracking-[-0.032em] text-[#111413]"
            >
              Por que escolher a WALK?
            </h2>
          </div>
          <p className="max-w-md text-[15px] sm:text-[16px] leading-[1.6] text-[#4E5953]">
            Uma experiência financeira moderna, clara e desenhada para o teu dia
            a dia — sem atrito visual nem operações escondidas.
          </p>
        </EditorialReveal>

        {/* Asymmetric 12-Column Editorial Bento Grid */}
        <div className="mt-8 lg:mt-10 grid grid-cols-1 gap-5 lg:grid-cols-12 lg:gap-6">
          {/* PANEL 1 (Featured Anchor, 7 cols): Deep Obsidian Card Showcase */}
          <EditorialReveal delay={0.04} className="lg:col-span-7">
            <article className="group relative flex h-full min-h-[330px] sm:min-h-[355px] flex-col justify-between overflow-hidden rounded-[26px] border border-white/[0.10] bg-[#070908] p-6 sm:p-8 text-[#F5F7F6] shadow-[0_24px_60px_rgba(5,10,7,0.20)] transition-transform duration-300 ease-out hover:-translate-y-1">
              {/* Subtle top-right SVG radial emerald luminance (zero CSS blur classes) */}
              <svg
                aria-hidden="true"
                viewBox="0 0 640 420"
                fill="none"
                className="pointer-events-none absolute inset-0 h-full w-full select-none"
                preserveAspectRatio="xMaxYMax slice"
              >
                <defs>
                  <radialGradient id="walk-bento-card-glow" cx="76%" cy="88%" r="54%">
                    <stop offset="0%" stopColor="#B7FF32" stopOpacity="0.26" />
                    <stop offset="48%" stopColor="#00F58A" stopOpacity="0.09" />
                    <stop offset="100%" stopColor="#070908" stopOpacity="0" />
                  </radialGradient>
                </defs>
                <rect width="640" height="420" fill="url(#walk-bento-card-glow)" />
              </svg>

              <div className="relative z-10 max-w-md">
                <span
                  className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-[#B7FF32]/25 bg-[#121712] text-[#B7FF32]"
                  aria-hidden="true"
                >
                  <CreditCard className="h-5 w-5" strokeWidth={1.9} />
                </span>
                <h3 className="mt-5 text-2xl sm:text-[1.75rem] font-bold tracking-[-0.025em] text-[#F5F7F6]">
                  Gestão completa do cartão
                </h3>
                <p className="mt-3 text-sm sm:text-[15px] leading-[1.65] text-[#A2ABA6]">
                  Cria cartões virtuais, descartáveis ou físicos diretamente na
                  app. Define limites diários e mensais, ativa ou pausa compras
                  online e contactless e congela o cartão num instante.
                </p>
              </div>

              {/* Bespoke Sculpted Dark-Emerald WALK Card rising cleanly from the bottom */}
              <div
                aria-hidden="true"
                className="relative z-10 mt-8 flex justify-end pt-2"
              >
                <div
                  className="w-full max-w-[360px] aspect-[1.85/1] -mb-14 sm:-mb-16 rounded-[22px] p-5 sm:p-6 transition-transform duration-500 ease-out group-hover:-translate-y-2.5 group-hover:-rotate-1"
                  style={{
                    background:
                      "linear-gradient(132deg, #162218 0%, #0A110C 48%, #15351A 82%, #2B6D22 100%)",
                    border: "1px solid rgba(183, 255, 50, 0.34)",
                    boxShadow:
                      "0 28px 60px rgba(0, 0, 0, 0.72), inset 0 1px 0 rgba(255, 255, 255, 0.16)",
                    transform: "rotate(-4deg)",
                  }}
                >
                  <div className="flex items-start justify-between">
                    <svg
                      viewBox="70 50 260 300"
                      className="h-8 w-8 sm:h-9 sm:w-9 text-[#B7FF32]"
                      fill="none"
                    >
                      <path
                        d={WALK_BRAND_EMBLEM_PATH}
                        fill="currentColor"
                        fillRule="evenodd"
                        clipRule="evenodd"
                      />
                    </svg>
                    <svg
                      viewBox="0 0 24 24"
                      className="h-5 w-5 text-[#F5F7F6]/80"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                    >
                      <path d="M8.5 16.2a6.2 6.2 0 0 1 0-8.4" />
                      <path d="M12.1 18.8a9.8 9.8 0 0 1 0-13.6" />
                      <path d="M15.8 21.2a13.2 13.2 0 0 1 0-18.4" />
                    </svg>
                  </div>

                  <div className="mt-6 flex items-center justify-between">
                    <span className="rounded-full border border-[#B7FF32]/30 bg-[#B7FF32]/12 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#B7FF32]">
                      Virtual · Físico · Descartável
                    </span>
                    <span className="text-xs font-bold tracking-[0.14em] text-[#F5F7F6]/85">
                      WALK
                    </span>
                  </div>
                </div>
              </div>
            </article>
          </EditorialReveal>

          {/* PANEL 2 (5 cols): Luminous Light Card — 4 Currencies Orbital Globe */}
          <EditorialReveal delay={0.1} className="lg:col-span-5">
            <article className="group relative flex h-full min-h-[330px] sm:min-h-[355px] flex-col justify-between overflow-hidden rounded-[26px] border border-[#DCE2DF] bg-[#FAFBF9] p-6 sm:p-8 shadow-[0_18px_48px_rgba(14,26,20,0.06)] transition-all duration-300 ease-out hover:-translate-y-1 hover:border-[#B7D6BF]">
              <div>
                <span
                  className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#E6F4E8] text-[#006B35]"
                  aria-hidden="true"
                >
                  <Globe className="h-5 w-5" strokeWidth={1.9} />
                </span>
                <h3 className="mt-5 text-xl sm:text-[1.45rem] font-bold tracking-[-0.02em] text-[#111413]">
                  Quatro moedas, sem complicações
                </h3>
                <p className="mt-2.5 text-sm leading-[1.65] text-[#525E58]">
                  Mantém saldos em EUR, USD, GBP e MZN na mesma conta e converte
                  com cotações validadas de 60 segundos antes de confirmar.
                </p>
              </div>

              {/* Sculptural Editorial Orbital Globe SVG */}
              <div
                aria-hidden="true"
                className="relative mt-6 flex items-center justify-center pt-2"
              >
                <div className="relative flex h-[176px] w-full max-w-[260px] items-center justify-center transition-transform duration-500 ease-out group-hover:scale-[1.03]">
                  <svg
                    viewBox="0 0 260 176"
                    fill="none"
                    className="h-full w-full"
                  >
                    <defs>
                      <radialGradient id="walk-globe-sphere" cx="42%" cy="34%" r="62%">
                        <stop offset="0%" stopColor="#1D3D27" />
                        <stop offset="52%" stopColor="#0C1710" />
                        <stop offset="100%" stopColor="#050806" />
                      </radialGradient>
                      <linearGradient id="walk-orbit-ring" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#00F58A" stopOpacity="0.18" />
                        <stop offset="50%" stopColor="#B7FF32" stopOpacity="0.9" />
                        <stop offset="100%" stopColor="#00F58A" stopOpacity="0.18" />
                      </linearGradient>
                    </defs>

                    <circle
                      cx="130"
                      cy="90"
                      r="60"
                      fill="url(#walk-globe-sphere)"
                      stroke="#1F3B28"
                      strokeWidth="1"
                    />
                    {/* Crisp meridian & latitude architecture */}
                    <ellipse cx="130" cy="90" rx="28" ry="60" stroke="#00F58A" strokeOpacity="0.22" strokeWidth="1" />
                    <ellipse cx="130" cy="90" rx="48" ry="60" stroke="#00F58A" strokeOpacity="0.14" strokeWidth="1" />
                    <ellipse cx="130" cy="90" rx="60" ry="20" stroke="#00F58A" strokeOpacity="0.2" strokeWidth="1" />
                    <path d="M74 68 Q 130 82 186 68" stroke="#00F58A" strokeOpacity="0.16" strokeWidth="1" />
                    <path d="M74 112 Q 130 98 186 112" stroke="#00F58A" strokeOpacity="0.16" strokeWidth="1" />
                    {/* Sweeping WALK orbital ring */}
                    <ellipse
                      cx="130"
                      cy="92"
                      rx="108"
                      ry="28"
                      transform="rotate(-11 130 92)"
                      stroke="url(#walk-orbit-ring)"
                      strokeWidth="1.6"
                    />
                    <circle cx="38" cy="108" r="3.5" fill="#B7FF32" />
                    <circle cx="224" cy="76" r="3.5" fill="#00F58A" />
                  </svg>

                  {/* 4 Real Supported Currencies Floating Chips */}
                  <span className="absolute left-1 top-3 rounded-full border border-[#DCE2DF] bg-[#FAFBF9] px-2.5 py-1 font-mono text-[11px] font-bold text-[#141716] shadow-walk-xs">
                    EUR
                  </span>
                  <span className="absolute right-1 top-2 rounded-full border border-[#DCE2DF] bg-[#FAFBF9] px-2.5 py-1 font-mono text-[11px] font-bold text-[#141716] shadow-walk-xs">
                    USD
                  </span>
                  <span className="absolute left-3 bottom-1 rounded-full border border-[#DCE2DF] bg-[#FAFBF9] px-2.5 py-1 font-mono text-[11px] font-bold text-[#141716] shadow-walk-xs">
                    GBP
                  </span>
                  <span className="absolute right-2 bottom-2 rounded-full border border-[#008542]/25 bg-[#050505] px-2.5 py-1 font-mono text-[11px] font-bold text-[#B7FF32] shadow-walk-xs">
                    MZN
                  </span>
                </div>
              </div>
            </article>
          </EditorialReveal>

          {/* PANEL 3 (5 cols): Clean Light Card — Auditable Double-Entry Ledger */}
          <EditorialReveal delay={0.14} className="lg:col-span-5">
            <article className="group flex h-full flex-col justify-between rounded-[28px] border border-[#DCE2DF] bg-[#FAFBF9] p-7 sm:p-8 shadow-[0_18px_48px_rgba(14,26,20,0.05)] transition-all duration-300 ease-out hover:-translate-y-1 hover:border-[#B7D6BF]">
              <div>
                <span
                  className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#E6F4E8] text-[#006B35]"
                  aria-hidden="true"
                >
                  <Layers className="h-5 w-5" strokeWidth={1.9} />
                </span>
                <h3 className="mt-5 text-xl font-bold tracking-[-0.02em] text-[#111413]">
                  Movimentos em ledger de dupla entrada
                </h3>
                <p className="mt-2.5 text-sm leading-[1.65] text-[#525E58]">
                  Cada transferência, pagamento ou conversão é registada com
                  referência única, estado auditável e consistência de saldo.
                </p>
              </div>

              {/* Clean Architectural Ledger Anatomy Visual (zero invented personal balances) */}
              <div
                aria-hidden="true"
                className="mt-7 space-y-2.5 rounded-2xl border border-[#E5EAE7] bg-[#F2F5F3] p-4"
              >
                <div className="flex items-center justify-between rounded-xl bg-[#FAFBF9] px-3.5 py-2.5 border border-[#E5EAE7]">
                  <div className="flex items-center gap-2.5">
                    <ReceiptText className="h-4 w-4 text-[#006B35]" />
                    <span className="text-xs font-semibold text-[#141716]">
                      Registo contabilístico
                    </span>
                  </div>
                  <span className="rounded-full bg-[#E6F4E8] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#006B35]">
                    Débito = Crédito
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-[#FAFBF9] px-3.5 py-2.5 border border-[#E5EAE7]">
                  <div className="flex items-center gap-2.5">
                    <Users className="h-4 w-4 text-[#006B35]" />
                    <span className="text-xs font-semibold text-[#141716]">
                      Comprovativo e referência
                    </span>
                  </div>
                  <span className="font-mono text-[10px] font-medium text-[#525E58]">
                    Histórico exportável
                  </span>
                </div>
              </div>
            </article>
          </EditorialReveal>

          {/* PANEL 4 (7 cols): Refined Mineral Surface — Complete Account Modules */}
          <EditorialReveal delay={0.18} className="lg:col-span-7">
            <article className="group flex h-full flex-col justify-between rounded-[28px] border border-[#D4E2D8] bg-[#EAF1EC] p-7 sm:p-8 shadow-[0_18px_48px_rgba(14,26,20,0.05)] transition-all duration-300 ease-out hover:-translate-y-1 hover:border-[#A8CCB2]">
              <div className="max-w-xl">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#006B35]">
                  Tudo na mesma aplicação
                </p>
                <h3 className="mt-2.5 text-xl sm:text-[1.5rem] font-bold tracking-[-0.02em] text-[#111413]">
                  Controlo diário reunido numa interface previsível
                </h3>
                <p className="mt-2.5 text-sm sm:text-[15px] leading-[1.65] text-[#45534B]">
                  Organiza orçamentos mensais, guarda beneficiários frequentes,
                  acompanha notificações de atividade e gere as tuas definições
                  de privacidade sem alternar entre plataformas.
                </p>
              </div>

              <div className="mt-7 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {REAL_ACCOUNT_MODULES.map((mod) => {
                  const Icon = mod.icon;
                  return (
                    <Link
                      key={mod.href}
                      href={mod.href}
                      className="flex min-h-[50px] items-center justify-between gap-3 rounded-2xl border border-[#D6E1DA] bg-[#FAFBF9] px-4 py-3 text-sm font-semibold text-[#141716] transition-all duration-200 hover:border-[#006B35]/40 hover:bg-[#050505] hover:text-[#F5F7F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#006B35]"
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <Icon className="h-4 w-4 shrink-0 text-[#008542]" aria-hidden="true" />
                        <span>{mod.label}</span>
                      </span>
                      <ArrowUpRight className="h-4 w-4 shrink-0 opacity-60" aria-hidden="true" />
                    </Link>
                  );
                })}
              </div>
            </article>
          </EditorialReveal>
        </div>
      </div>
    </section>
  );
}
