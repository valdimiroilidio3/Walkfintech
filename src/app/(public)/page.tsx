import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeftRight,
  ArrowRight,
  CreditCard,
  ShieldCheck,
  SlidersHorizontal,
  UserPlus,
  Wallet,
} from "lucide-react";
import { WalkHeroSection } from "@/components/public/landing/WalkHeroSection";
import {
  PrimaryButton,
  SecondaryButton,
} from "@/components/public/landing/LandingButtons";
import { WalkLandingReveal } from "@/components/public/WalkLandingMotion";
import { WalkLandingScenery } from "@/components/public/WalkLandingScenery";
import { WalkStackedCards3D } from "@/components/public/WalkStackedCards3D";

export const metadata: Metadata = {
  title: "WALK Fintech — O teu dinheiro. O teu cartão. O teu controlo.",
  description:
    "Gere a tua conta multimoeda em EUR, USD, GBP e MZN, acompanha as tuas operações e utiliza o teu cartão WALK virtual ou físico diretamente na app.",
  openGraph: {
    siteName: "WALK Fintech",
    locale: "pt_PT",
    type: "website",
    title: "WALK Fintech — O teu dinheiro. O teu cartão. O teu controlo.",
    description:
      "Gere a tua conta multimoeda em EUR, USD, GBP e MZN, acompanha as tuas operações e utiliza o teu cartão WALK virtual ou físico diretamente na app.",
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

const HOW_IT_WORKS_STEPS = [
  {
    icon: UserPlus,
    title: "Cria a tua conta WALK",
    description:
      "Regista-te com o teu e-mail, configura o PIN de 4 dígitos para acesso rápido e acede às tuas contas multimoeda em EUR, USD, GBP e MZN.",
  },
  {
    icon: Wallet,
    title: "Carrega a conta e cria o cartão",
    description:
      "Adiciona saldo na app, escolhe entre cartão virtual ou físico WALK e define limites diários e mensais à medida do teu uso.",
  },
  {
    icon: SlidersHorizontal,
    title: "Acompanha cada operação na app",
    description:
      "Consulta movimentos em ledger de dupla entrada, ativa ou pausa compras online e contactless e gere o teu cartão a qualquer momento.",
  },
] as const;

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
] as const;

const CAPABILITY_PILLARS = [
  "Contas Multimoeda",
  "Ledger Auditável",
  "Cartões Configuráveis",
  "Câmbio Transparente",
  "Sessões Seguras",
  "Controlo na App",
] as const;

const CORE_FEATURES = [
  {
    icon: ShieldCheck,
    title: "Segurança da conta",
    description:
      "Sessões HttpOnly assinadas, PIN de 4 dígitos vinculado ao dispositivo, biometria WebAuthn quando suportada e gestão de sessões ativas.",
  },
  {
    icon: ArrowLeftRight,
    title: "Movimentação multimoeda",
    description:
      "Gere saldos em EUR, USD, GBP e MZN com cotações validadas de 60 segundos e transferências registadas em ledger de dupla entrada.",
  },
  {
    icon: CreditCard,
    title: "Gestão de cartões",
    description:
      "Emite cartões virtuais e físicos, define limites diários e mensais e congela ou reativa pagamentos a qualquer momento.",
  },
] as const;

export default function HomePage() {
  return (
    <div className="relative overflow-x-clip bg-[#050505] text-[#F5F7F6]">
      {/* A. HERO SECTION — Complete Single-Page WALK Fintech Experience */}
      <WalkHeroSection />

      {/* Below-the-fold sections over unified #050505 deep obsidian surface */}
      <div className="relative">
        <WalkLandingScenery />

        <div className="relative z-10">
          {/* A2. COMO FUNCIONA — Functional anchor target */}
          <section
            id="como-funciona"
            aria-labelledby="como-funciona-heading"
            className="scroll-mt-20 mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8 py-14 sm:py-20"
          >
            <WalkLandingReveal>
              <div className="max-w-2xl">
                <h2
                  id="como-funciona-heading"
                  className="text-2xl font-bold tracking-[-0.025em] text-[#F5F7F6] sm:text-3xl lg:text-[2.25rem]"
                >
                  Como funciona o cartão WALK
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[#A1A7A4] sm:text-[15px]">
                  Da abertura da conta ao acompanhamento diário das tuas
                  operações — tudo gerido na mesma aplicação.
                </p>
              </div>
            </WalkLandingReveal>

            <div className="mt-9 grid grid-cols-1 gap-5 md:grid-cols-3 lg:mt-11 lg:gap-6">
              {HOW_IT_WORKS_STEPS.map((step, index) => {
                const Icon = step.icon;
                return (
                  <WalkLandingReveal key={step.title} delay={index * 0.08}>
                    <article className="h-full rounded-[22px] border border-white/[0.09] bg-[#0E100E]/92 p-6 transition-colors duration-200 hover:border-[#B9FF00]/35">
                      <div
                        className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#B9FF00]/25 bg-[#050505] text-[#B9FF00]"
                        aria-hidden="true"
                      >
                        <Icon className="h-5 w-5" strokeWidth={1.9} />
                      </div>
                      <h3 className="mt-5 text-base font-semibold text-[#F5F7F6]">
                        {step.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#A1A7A4]">
                        {step.description}
                      </p>
                    </article>
                  </WalkLandingReveal>
                );
              })}
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/registar"
                className="inline-flex min-h-[48px] items-center justify-center rounded-full bg-[#B9FF00] px-6 text-sm font-bold text-[#050505] transition-colors hover:bg-[#CAFF3B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D8FF6B]"
              >
                Obter o cartão
              </Link>
              <Link
                href="/entrar"
                className="inline-flex min-h-[48px] items-center justify-center rounded-full border border-[#B9FF00]/40 bg-[#111510] px-6 text-sm font-semibold text-[#B9FF00] transition-colors hover:border-[#B9FF00] hover:bg-[#B9FF00]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9FF00]"
              >
                Já tenho conta · Entrar
              </Link>
              <Link
                href="/entrar?demo=1"
                className="inline-flex min-h-[48px] items-center justify-center rounded-full border border-white/[0.12] bg-[#141714] px-6 text-sm font-semibold text-[#F5F7F6] transition-colors hover:border-white/[0.24] hover:bg-[#1E211E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9FF00]"
              >
                Testar conta demo
              </Link>
            </div>
          </section>
          {/* B. INDICADORES VERIFICÁVEIS DA PLATAFORMA */}
          <section
            aria-label="Indicadores da plataforma WALK"
            className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8 pt-2"
          >
            <WalkLandingReveal>
              <div className="rounded-[24px] border border-[rgba(160,255,205,0.14)] bg-[#0B1A15]/88 px-5 py-7 sm:px-10 sm:py-9 backdrop-blur-md shadow-[0_24px_60px_rgba(0,0,0,0.52)]">
                <dl className="grid grid-cols-2 gap-x-6 gap-y-7 text-center lg:grid-cols-4">
                  {PRODUCT_INDICATORS.map((item) => (
                    <div
                      key={item.value}
                      className="flex flex-col items-center gap-1.5"
                    >
                      <dt className="order-2 text-xs font-medium text-[#00F58A]">
                        {item.label}
                      </dt>
                      <dd className="order-1 text-xl font-bold tracking-tight text-[#F5F8F6] tabular-nums sm:text-2xl lg:text-[1.85rem]">
                        {item.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            </WalkLandingReveal>
          </section>

          {/* C. PILARES TÉCNICOS */}
          <section
            aria-label="Pilares técnicos da plataforma WALK"
            className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8 py-12 sm:py-14"
          >
            <ul className="flex flex-wrap items-center justify-center gap-x-8 gap-y-4 sm:justify-between">
              {CAPABILITY_PILLARS.map((pillar) => (
                <li
                  key={pillar}
                  className="text-[13px] sm:text-sm font-semibold tracking-tight text-[#A1ADA7]/60 transition-colors duration-200 hover:text-[#A2FFC9]"
                >
                  {pillar}
                </li>
              ))}
            </ul>
          </section>

          {/* D. FUNCIONALIDADES PRINCIPAIS */}
          <section
            id="funcionalidades"
            className="scroll-mt-20 mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8 py-12 sm:py-16"
          >
            <WalkLandingReveal>
              <h2 className="mx-auto max-w-2xl text-center text-2xl font-bold tracking-[-0.02em] text-[#F5F8F6] sm:text-3xl lg:text-[2.2rem]">
                Tudo o que precisas para gerir o teu dinheiro.
              </h2>
            </WalkLandingReveal>

            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3 lg:mt-12 lg:gap-8">
              {CORE_FEATURES.map((feature, index) => {
                const Icon = feature.icon;
                return (
                  <WalkLandingReveal key={feature.title} delay={index * 0.08}>
                    <article className="h-full rounded-[22px] border border-[rgba(160,255,205,0.14)] bg-[#06130F]/90 p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-[rgba(160,255,205,0.28)]">
                      <div className="flex items-start gap-4">
                        <div
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[rgba(160,255,205,0.22)] bg-[#0B1A15] text-[#00F58A]"
                          aria-hidden="true"
                        >
                          <Icon className="h-5 w-5" strokeWidth={1.9} />
                        </div>
                        <div>
                          <h3 className="text-base font-semibold text-[#F5F8F6]">
                            {feature.title}
                          </h3>
                          <p className="mt-2 text-sm leading-relaxed text-[#A1ADA7]">
                            {feature.description}
                          </p>
                        </div>
                      </div>
                    </article>
                  </WalkLandingReveal>
                );
              })}
            </div>
          </section>

          {/* E. CARTÕES EM DESTAQUE — Texto + Stack 3D WALK */}
          <section
            id="cartoes"
            className="scroll-mt-20 mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8 py-16 sm:py-24"
          >
            <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-8">
              <WalkLandingReveal className="lg:col-span-5">
                <h2 className="text-3xl font-bold leading-[1.12] tracking-[-0.025em] text-[#F5F8F6] sm:text-4xl lg:text-[2.6rem]">
                  O teu cartão.
                  <br />
                  O teu controlo.
                </h2>

                <p className="mt-4 max-w-md text-[15px] leading-[1.68] text-[#A1ADA7]">
                  Escolhe entre cartões virtuais para compras online e cartões
                  físicos para o dia a dia. Define limites diários e mensais,
                  controla pagamentos internacionais e contactless e congela o
                  cartão num toque.
                </p>

                <div className="mt-7 flex flex-wrap items-center gap-4">
                  <PrimaryButton href="/cartoes" className="min-h-[46px] px-6 text-sm">
                    Configurar cartão
                  </PrimaryButton>
                  <Link
                    href="/app/cartoes"
                    className="inline-flex min-h-[46px] items-center gap-1.5 rounded-full px-2 text-sm font-medium text-[#A1ADA7] transition-colors hover:text-[#00F58A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F58A]"
                  >
                    <span>Gerir na aplicação</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </WalkLandingReveal>

              <div className="lg:col-span-7">
                <WalkStackedCards3D />
              </div>
            </div>
          </section>

          {/* F. SEGURANÇA & CONVERSÃO FINAL */}
          <section
            id="seguranca"
            className="scroll-mt-20 mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8 pb-20 sm:pb-24"
          >
            <WalkLandingReveal>
              <div className="rounded-[26px] border border-[rgba(160,255,205,0.16)] bg-gradient-to-br from-[#0B1A15] via-[#06130F] to-[#020806] p-7 sm:p-10 lg:p-12 shadow-[0_28px_68px_rgba(0,0,0,0.58)]">
                <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
                  <div className="max-w-xl">
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#00F58A]">
                      Segurança & transparência
                    </p>
                    <h2 className="mt-2.5 text-2xl font-bold tracking-[-0.02em] text-[#F5F8F6] sm:text-3xl">
                      Pronto para experimentar a WALK?
                    </h2>
                    <p className="mt-3 text-sm leading-relaxed text-[#A1ADA7] sm:text-[15px]">
                      Autenticação com sessões HttpOnly revogáveis, PIN de 4
                      dígitos protegido no servidor, verificação de e-mail por
                      código e movimentos em ledger contabilístico de dupla
                      entrada.{" "}
                      <Link
                        href="/seguranca"
                        className="font-medium text-[#00F58A] hover:underline"
                      >
                        Ver detalhes de segurança
                      </Link>
                      .
                    </p>
                  </div>

                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center shrink-0">
                    <PrimaryButton href="/registar">Criar conta</PrimaryButton>
                    <SecondaryButton href="/entrar">
                      Já tenho conta
                    </SecondaryButton>
                  </div>
                </div>
              </div>
            </WalkLandingReveal>
          </section>
        </div>
      </div>
    </div>
  );
}
