import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeftRight,
  ArrowRight,
  CreditCard,
  ShieldCheck,
} from "lucide-react";
import { WalkLandingScenery } from "@/components/public/WalkLandingScenery";
import { WalkHeroCard3D } from "@/components/public/WalkHeroCard3D";
import { WalkStackedCards3D } from "@/components/public/WalkStackedCards3D";
import { WalkLandingReveal } from "@/components/public/WalkLandingMotion";

export const metadata: Metadata = {
  title: "WALK Fintech — O teu dinheiro. O teu mundo. WALK.",
  description:
    "Plataforma fintech multimoeda para gerir contas em EUR, USD, GBP e MZN, cartões virtuais e físicos configuráveis, câmbio transparente e segurança de conta.",
  openGraph: {
    siteName: "WALK Fintech",
    locale: "pt_PT",
    type: "website",
    title: "WALK Fintech — O teu dinheiro. O teu mundo. WALK.",
    description:
      "Movimenta dinheiro entre fronteiras, gere os teus cartões virtuais e físicos e assume o controlo total das tuas finanças com a WALK.",
    images: [
      {
        url: "/icon-512.png",
        width: 512,
        height: 512,
        alt: "WALK Fintech",
      },
    ],
  },
};

const PRODUCT_INDICATORS = [
  {
    value: "4 moedas",
    label: "EUR, USD, GBP e MZN",
  },
  {
    value: "Dupla entrada",
    label: "Ledger contabilístico real",
  },
  {
    value: "60s",
    label: "Cotações de câmbio validadas",
  },
  {
    value: "2 formatos",
    label: "Cartões virtuais e físicos",
  },
];

const CAPABILITY_PILLARS = [
  "Contas Multimoeda",
  "Ledger Auditável",
  "Cartões Instantâneos",
  "Câmbio Transparente",
  "Sessões Seguras",
  "Controlo em Tempo Real",
];

const CORE_FEATURES = [
  {
    icon: ShieldCheck,
    title: "Segurança da conta",
    description:
      "Sessões HttpOnly assinadas, verificação de e-mail por código e controlo ativo dos dispositivos ligados à conta.",
  },
  {
    icon: ArrowLeftRight,
    title: "Movimentação multimoeda",
    description:
      "Gere saldos em EUR, USD, GBP e MZN com cotações validadas e transferências registadas em ledger de dupla entrada.",
  },
  {
    icon: CreditCard,
    title: "Gestão de cartões",
    description:
      "Emite cartões virtuais e físicos, define limites diários e mensais e congela ou reativa pagamentos a qualquer momento.",
  },
];

const CURRENCY_BADGES = ["EUR", "USD", "GBP", "MZN"] as const;

export default function HomePage() {
  return (
    <div className="relative overflow-x-clip bg-[#07140D] text-white">
      {/* Continuous dark-emerald depth pools, sweeping green curve and star accents */}
      <WalkLandingScenery />

      <div className="relative z-10">
        {/* B. HERO PRINCIPAL — Asymmetric 2-column visual architecture */}
        <section className="mx-auto max-w-[1140px] px-5 sm:px-6 lg:px-8 pt-10 pb-14 sm:pt-14 sm:pb-16 lg:pt-16 lg:pb-20">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-8">
            {/* Left Copy Column */}
            <div className="lg:col-span-6">
              <h1 className="text-[2.45rem] sm:text-[3.2rem] lg:text-[3.55rem] font-bold tracking-[-0.025em] leading-[1.09] text-white">
                O teu dinheiro.
                <br />
                O teu{" "}
                <span className="relative inline-block whitespace-nowrap">
                  <span className="relative z-10">mundo.</span>
                  {/* Expressive thin green hand-drawn oval highlight echoing the reference */}
                  <svg
                    viewBox="0 0 210 74"
                    fill="none"
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-x-3 -inset-y-2 h-[calc(100%+16px)] w-[calc(100%+24px)]"
                  >
                    <path
                      d="M18 46C12 22 66 8 124 10C178 12 204 28 196 47C188 65 130 69 72 65C26 62 7 49 20 30"
                      stroke="#19D83F"
                      strokeWidth="2.3"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
                <br />
                WALK.
              </h1>

              <p className="mt-5 max-w-[430px] text-[15px] sm:text-base leading-[1.68] text-[#A8B6AC]">
                Movimenta dinheiro entre fronteiras, gere os teus cartões
                virtuais e físicos e assume o controlo total das tuas finanças
                com a WALK.
              </p>

              {/* Primary CTA */}
              <div className="mt-7 flex flex-wrap items-center gap-4">
                <Link
                  href="/registar"
                  className="inline-flex h-12 items-center justify-center gap-2.5 rounded-full bg-[#19D83F] px-7 text-sm font-semibold text-[#07140D] shadow-[0_12px_32px_rgba(25,216,63,0.28)] hover:bg-[#22E448] active:scale-[0.98] transition-all"
                >
                  <span>Começar agora</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>

              {/* Compact Secondary Trust Strip (honest product scope, zero fabricated numbers) */}
              <div className="mt-8 flex items-center gap-3.5">
                <div className="flex items-center -space-x-2" aria-hidden="true">
                  {CURRENCY_BADGES.map((code, index) => (
                    <span
                      key={code}
                      className={`inline-flex h-9 w-9 items-center justify-center rounded-full border text-[10px] font-mono font-bold tracking-tight ${
                        index === 0
                          ? "border-[#19D83F]/70 bg-[#143321] text-[#19D83F]"
                          : "border-white/20 bg-[#10241A] text-white/90"
                      }`}
                    >
                      {code}
                    </span>
                  ))}
                </div>
                <div className="text-xs leading-snug">
                  <p className="font-semibold text-white">
                    4 moedas nativas · Ambiente demo
                  </p>
                  <p className="text-[#A8B6AC]">
                    Dados sintéticos ·{" "}
                    <Link
                      href="/entrar?demo=1"
                      className="text-[#19D83F] hover:underline font-medium"
                    >
                      Explorar demonstração
                    </Link>
                  </p>
                </div>
              </div>
            </div>

            {/* Right Dominant 3D Card Over Vibrant Green Circle */}
            <div className="lg:col-span-6">
              <WalkHeroCard3D />
            </div>
          </div>
        </section>

        {/* C. FAIXA DE INDICADORES — 4 balanced verifiable capabilities in dark-emerald surface */}
        <section
          aria-label="Indicadores da plataforma WALK"
          className="mx-auto max-w-[1140px] px-5 sm:px-6 lg:px-8"
        >
          <WalkLandingReveal>
            <div className="rounded-[22px] border border-white/[0.06] bg-[#10241A]/85 px-6 py-8 sm:px-10 sm:py-9 backdrop-blur-md shadow-[0_24px_60px_rgba(2,9,5,0.48)]">
              <dl className="grid grid-cols-2 gap-x-6 gap-y-7 text-center lg:grid-cols-4">
                {PRODUCT_INDICATORS.map((item) => (
                  <div key={item.value} className="flex flex-col items-center gap-1.5">
                    <dt className="order-2 text-xs font-medium text-[#19D83F]">
                      {item.label}
                    </dt>
                    <dd className="order-1 text-xl sm:text-2xl lg:text-[1.85rem] font-bold tracking-tight text-white">
                      {item.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </WalkLandingReveal>
        </section>

        {/* D. FAIXA DISCRETA DE PILARES (matching low-contrast rhythm without inventing partners) */}
        <section
          aria-label="Pilares técnicos da plataforma WALK"
          className="mx-auto max-w-[1140px] px-5 sm:px-6 lg:px-8 py-12 sm:py-14"
        >
          <ul className="flex flex-wrap items-center justify-center gap-x-8 gap-y-4 sm:justify-between">
            {CAPABILITY_PILLARS.map((pillar) => (
              <li
                key={pillar}
                className="text-[13px] sm:text-sm font-semibold tracking-tight text-[#A8B6AC]/45 transition-colors duration-200 hover:text-[#A8B6AC]/80"
              >
                {pillar}
              </li>
            ))}
          </ul>
        </section>

        {/* E. SECÇÃO DE FUNCIONALIDADES — Centered title + 3 core features in one desktop row */}
        <section
          id="funcionalidades"
          className="mx-auto max-w-[1140px] px-5 sm:px-6 lg:px-8 py-12 sm:py-16"
        >
          <WalkLandingReveal>
            <h2 className="mx-auto max-w-2xl text-center text-2xl sm:text-3xl lg:text-[2.15rem] font-bold tracking-[-0.02em] text-white">
              Tudo o que precisas para gerir o teu dinheiro.
            </h2>
          </WalkLandingReveal>

          <div className="mt-12 grid grid-cols-1 gap-8 md:grid-cols-3 lg:gap-10">
            {CORE_FEATURES.map((feature, index) => {
              const Icon = feature.icon;
              return (
                <WalkLandingReveal key={feature.title} delay={index * 0.08}>
                  <article className="flex items-start gap-4">
                    <div
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#19D83F]/20 bg-[#152E21] text-[#19D83F]"
                      aria-hidden="true"
                    >
                      <Icon className="h-5 w-5" strokeWidth={1.9} />
                    </div>
                    <div>
                      <h3 className="text-base font-semibold text-white">
                        {feature.title}
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-[#A8B6AC]">
                        {feature.description}
                      </p>
                    </div>
                  </article>
                </WalkLandingReveal>
              );
            })}
          </div>
        </section>

        {/* F. SECÇÃO DO CARTÃO EM DESTAQUE — Left text & CTA + Right 3D stacked cards */}
        <section
          id="cartoes"
          className="mx-auto max-w-[1140px] px-5 sm:px-6 lg:px-8 py-16 sm:py-24"
        >
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-8">
            <WalkLandingReveal className="lg:col-span-5">
              <h2 className="text-3xl sm:text-4xl lg:text-[2.6rem] font-bold tracking-[-0.02em] leading-[1.12] text-white">
                O teu cartão.
                <br />
                O teu controlo.
              </h2>

              <p className="mt-4 max-w-md text-[15px] leading-[1.68] text-[#A8B6AC]">
                Escolhe entre cartões virtuais para compras online e cartões
                físicos para o dia a dia. Define limites diários e mensais,
                controla pagamentos internacionais e contactless e congela o
                cartão num toque.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-4">
                <Link
                  href="/cartoes"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#19D83F] px-6 text-sm font-semibold text-[#07140D] shadow-[0_10px_28px_rgba(25,216,63,0.22)] hover:bg-[#22E448] active:scale-[0.98] transition-all"
                >
                  <span>Configurar cartão</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/app/cartoes"
                  className="inline-flex h-11 items-center text-sm font-medium text-[#A8B6AC] hover:text-[#19D83F] transition-colors"
                >
                  Gerir na aplicação
                </Link>
              </div>
            </WalkLandingReveal>

            <div className="lg:col-span-7">
              <WalkStackedCards3D />
            </div>
          </div>
        </section>

        {/* G. SEGURANÇA & CTA FINAL COMPACTO */}
        <section
          id="seguranca"
          className="mx-auto max-w-[1140px] px-5 sm:px-6 lg:px-8 pb-20 sm:pb-24"
        >
          <WalkLandingReveal>
            <div className="rounded-[24px] border border-white/[0.07] bg-[#10241A]/85 p-7 sm:p-10 lg:p-12 backdrop-blur-md shadow-[0_24px_64px_rgba(2,9,5,0.45)]">
              <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
                <div className="max-w-xl">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#19D83F]">
                    Segurança & transparência
                  </p>
                  <h2 className="mt-2.5 text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-white">
                    Pronto para experimentar a WALK?
                  </h2>
                  <p className="mt-3 text-sm sm:text-[15px] leading-relaxed text-[#A8B6AC]">
                    Autenticação com sessões HttpOnly revogáveis, verificação de
                    e-mail por código e movimentos registados em ledger
                    contabilístico de dupla entrada.{" "}
                    <Link
                      href="/seguranca"
                      className="text-[#19D83F] hover:underline font-medium"
                    >
                      Ver detalhes de segurança
                    </Link>
                    .
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <Link
                    href="/registar"
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#19D83F] px-7 text-sm font-semibold text-[#07140D] shadow-[0_12px_30px_rgba(25,216,63,0.25)] hover:bg-[#22E448] active:scale-[0.98] transition-all"
                  >
                    <span>Criar conta WALK</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/entrar"
                    className="inline-flex h-12 items-center justify-center rounded-full border border-[#19D83F]/75 px-6 text-sm font-semibold text-[#19D83F] hover:bg-[#19D83F] hover:text-[#07140D] transition-colors"
                  >
                    Aceder à conta
                  </Link>
                </div>
              </div>
            </div>
          </WalkLandingReveal>
        </section>
      </div>
    </div>
  );
}
