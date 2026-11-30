import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  Activity,
  ArrowLeftRight,
  CheckCircle2,
  CreditCard,
  KeyRound,
  Lock,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { CurrencyBadge } from "@/components/brand/CurrencyBadge";
import { WalkMascot } from "@/components/brand/WalkMascot";
import { HomeFaqAccordion } from "@/components/public/HomeInteractiveShowcase";
import {
  FannedCardsShowcase,
  FeatureAppMockup,
  HeroAppComposition,
  MobileAppPreviewShowcase,
} from "@/components/public/LandingVisuals";
import { PublicFxSimulator } from "@/components/public/PublicFxSimulator";

export const metadata: Metadata = {
  title: "WALK Fintech — O teu dinheiro. Mais possibilidades.",
  description:
    "Gere contas multimoeda em EUR, USD, GBP e MZN, cartões configuráveis, câmbio transparente, transferências idempotentes e estatísticas financeiras reais na plataforma WALK.",
  openGraph: {
    title: "WALK Fintech — O teu dinheiro. Mais possibilidades.",
    description:
      "Contas multimoeda com ledger de dupla entrada, cartões configuráveis, transferências e estatísticas reais num só lugar.",
    type: "website",
    locale: "pt_PT",
    siteName: "WALK Fintech",
  },
  twitter: {
    card: "summary_large_image",
    title: "WALK Fintech — O teu dinheiro. Mais possibilidades.",
    description:
      "Contas EUR, USD, GBP e MZN, cartões WALK, câmbio claro e controlo total na mesma aplicação.",
  },
};

export default function HomePage() {
  return (
    <div className="bg-[#F7F8F7] text-[#141716]">
      {/* =====================================================================
          1. HERO FULL SCREEN — Dark cinematic photography with matte-black WALK
             card & translucent emerald accents, HTML copy & WCAG contrast scrim
         ===================================================================== */}
      <section
        aria-labelledby="heading-hero"
        className="relative isolate flex min-h-[calc(100svh-5.75rem)] flex-col justify-between overflow-hidden bg-[#080C0A] text-[#F2F5F3]"
      >
        {/* Desktop Full-Screen Background Artwork (Card framed cleanly on right) */}
        <div
          className="pointer-events-none absolute inset-0 hidden lg:block"
          aria-hidden="true"
        >
          <Image
            src="/images/walk-hero-bg.jpg"
            alt=""
            fill
            priority
            sizes="100vw"
            className="object-cover object-right select-none"
          />
          {/* Subtle contrast scrim preserving crisp white copy on left & vivid card on right */}
          <div className="absolute inset-0 bg-gradient-to-r from-[#080C0A] via-[#080C0A]/78 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#080C0A]/90 via-transparent to-[#080C0A]/30" />
        </div>

        {/* Hero Foreground Content */}
        <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 flex-col justify-center px-4 sm:px-6 lg:px-8 pt-10 pb-6 sm:pt-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-8">
            <div className="lg:col-span-6 space-y-7">
              <div className="space-y-4">
                <h1
                  id="heading-hero"
                  className="text-4xl sm:text-5xl lg:text-[4rem] font-extrabold tracking-tight text-[#F7F8F7] leading-[1.03]"
                >
                  O teu dinheiro.{" "}
                  <span className="block text-[#BFE5CE] mt-1">
                    Mais possibilidades.
                  </span>
                </h1>
                <p className="max-w-xl text-base sm:text-lg text-[#EEF1EF]/80 leading-relaxed">
                  À tua maneira. Descobre uma experiência financeira simples,
                  moderna e feita para acompanhar o teu dia a dia — com contas
                  em EUR, USD, GBP e MZN, cartões configuráveis e movimentos
                  sobre um ledger de dupla entrada em demonstração.
                </p>
              </div>

              {/* Primary CTA (single green accent) + Secondary Dark Translucent CTA */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                <a
                  href="#funcionalidades"
                  className="inline-flex h-12 items-center justify-center rounded-full bg-[#008542] px-7 text-sm font-semibold text-[#F7F8F7] hover:bg-[#006E36] active:bg-[#005A2C] transition-colors shadow-walk-xs"
                >
                  Explorar a WALK
                </a>
                <Link
                  href="/entrar"
                  className="inline-flex h-12 items-center justify-center rounded-full border border-white/20 bg-white/[0.06] px-7 text-sm font-semibold text-[#F7F8F7] hover:bg-white/12 hover:border-white/35 transition-colors"
                >
                  Entrar na minha conta
                </Link>
              </div>

              <p className="text-xs text-[#EEF1EF]/65 flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>
                  Novo na WALK?{" "}
                  <Link
                    href="/registar"
                    className="font-semibold text-[#F7F8F7] underline underline-offset-4 hover:text-[#BFE5CE]"
                  >
                    Abrir conta
                  </Link>
                </span>
                <span aria-hidden="true" className="text-white/25">
                  ·
                </span>
                <Link
                  href="/entrar?demo=1"
                  className="font-semibold text-[#EEF1EF]/90 underline underline-offset-4 hover:text-[#BFE5CE]"
                >
                  Aceder à conta de demonstração
                </Link>
              </p>

              {/* Big-number architectural metrics strip */}
              <dl className="grid grid-cols-2 sm:grid-cols-4 gap-6 pt-7 border-t border-white/12">
                {[
                  { value: "4", label: "Moedas nativas" },
                  { value: "2x", label: "Ledger dupla entrada" },
                  { value: "60s", label: "Cotações validadas" },
                  { value: "100%", label: "Ambiente demo isolado" },
                ].map((stat) => (
                  <div key={stat.label}>
                    <dd className="font-mono text-2xl sm:text-3xl font-bold tracking-tight tabular-nums text-[#F7F8F7] leading-none">
                      {stat.value}
                    </dd>
                    <dt className="text-xs text-[#EEF1EF]/65 mt-1.5">
                      {stat.label}
                    </dt>
                  </div>
                ))}
              </dl>
            </div>

            {/* Right column intentionally open on desktop so the full-screen matte-black card shines unobstructed */}
            <div className="hidden lg:block lg:col-span-6" aria-hidden="true" />
          </div>
        </div>

        {/* Mobile & Tablet Vertical Card Framing (ensures black card is never cropped & text stays readable) */}
        <div className="relative z-10 lg:hidden w-full">
          <div className="relative mx-auto aspect-[16/10] sm:aspect-[16/9] w-full max-w-3xl overflow-hidden">
            <Image
              src="/images/walk-hero-bg.jpg"
              alt="Cartão WALK preto com detalhes verdes esmeralda"
              fill
              priority
              sizes="100vw"
              className="object-cover object-[74%_50%] select-none"
            />
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-[#080C0A] to-transparent"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-[#080C0A] to-transparent"
              aria-hidden="true"
            />
          </div>
        </div>
      </section>

      {/* =====================================================================
          2. SECÇÃO DE BENEFÍCIOS — Four objective real capabilities with icons
         ===================================================================== */}
      <section
        aria-labelledby="heading-beneficios"
        className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 sm:py-20"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-10 border-b border-[#DCE2DF]">
          <h2
            id="heading-beneficios"
            className="max-w-2xl text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-[#141716]"
          >
            O essencial da tua vida financeira, sem complicações.
          </h2>
          <Link
            href="/produto"
            className="text-sm font-semibold text-[#141716] underline underline-offset-4 hover:text-[#003328] transition-colors shrink-0"
          >
            Ver lista completa de capacidades
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:gap-x-8 sm:gap-y-10 pt-10">
          {[
            {
              icon: Wallet,
              title: "Gestão financeira digital",
              desc: "Quatro contas (EUR, USD, GBP e MZN) com saldos derivados do ledger em cêntimos inteiros, sem aproximações decimais.",
            },
            {
              icon: CreditCard,
              title: "Controlo dos cartões",
              desc: "Cria cartões virtuais ou físicos em modo demo, congela num toque, ajusta limites e ativa canais online ou contactless.",
            },
            {
              icon: Activity,
              title: "Consulta de movimentos",
              desc: "Filtros por moeda, categoria e período, detalhe de dupla entrada por lançamento, comprovativos e exportação CSV/JSON.",
            },
            {
              icon: ArrowLeftRight,
              title: "Transferências e pagamentos",
              desc: "Transferências com proteção idempotente anti-duplicação, beneficiários guardados, pagamentos e câmbio com cotações de 60s.",
            },
          ].map((item) => (
            <div key={item.title} className="py-6 sm:py-0 space-y-3">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#DCE2DF] bg-[#EEF1EF] text-[#003328]">
                <item.icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="text-base sm:text-lg font-bold leading-snug text-[#141716]">
                {item.title}
              </h3>
              <p className="text-sm text-[#48524D] leading-relaxed">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* =====================================================================
          3. CARTÕES WALK (#cartoes) — Interactive real card lineup & controls
         ===================================================================== */}
      <section
        id="cartoes"
        aria-labelledby="heading-cartoes"
        className="scroll-mt-24 border-y border-[#DCE2DF] bg-[#EEF1EF] py-16 sm:py-24"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2.5">
              <h2
                id="heading-cartoes"
                className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#141716]"
              >
                Cartões WALK desenhados para controlo imediato.
              </h2>
              <p className="text-sm sm:text-base text-[#48524D] leading-relaxed">
                Quatro acabamentos configuráveis em verde-floresta, titânio
                escuro, carbono e polímero claro — com estado, tipo e limites
                geridos diretamente na área de cartões da aplicação.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4 shrink-0">
              <Link
                href="/cartoes"
                className="text-sm font-semibold text-[#141716] underline underline-offset-4 hover:text-[#003328]"
              >
                Ver detalhes dos cartões
              </Link>
              <Link
                href="/app/cartoes"
                className="inline-flex h-10 items-center justify-center rounded-full border border-[#141716] px-5 text-xs font-semibold text-[#141716] hover:bg-[#141716] hover:text-[#F7F8F7] transition-colors"
              >
                Abrir área de cartões
              </Link>
            </div>
          </div>

          <FannedCardsShowcase />
        </div>
      </section>

      {/* =====================================================================
          4. VANTAGENS & ARQUITETURA DE RECOMPENSAS (#recompensas)
             Commercial campaign showcase inspired by the reference structure,
             strictly honest: ZERO fabricated "3% cashback" claims!
         ===================================================================== */}
      <section
        id="recompensas"
        aria-labelledby="heading-recompensas"
        className="scroll-mt-24 bg-[#0B120F] text-[#EEF1EF] py-20 sm:py-24 border-b border-white/10"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-end">
            <div className="lg:col-span-7 space-y-4">
              <h2
                id="heading-recompensas"
                className="text-3xl sm:text-4xl lg:text-[2.85rem] font-extrabold tracking-tight text-[#F7F8F7] leading-[1.06]"
              >
                Mais controlo em cada operação.{" "}
                <span className="text-[#BFE5CE]">Sem promessas vazias.</span>
              </h2>
              <p className="max-w-2xl text-sm sm:text-base text-[#EEF1EF]/75 leading-relaxed">
                Em vez de anunciar percentagens de cashback inexistentes, a WALK
                apresenta desde já as vantagens reais operacionais na plataforma
                — mantendo a estrutura preparada para campanhas reguladas
                futuras com regras e limites transparentes.
              </p>
            </div>

            <div className="lg:col-span-5 flex flex-col sm:flex-row lg:justify-end gap-3">
              <Link
                href="/registar"
                className="inline-flex h-12 items-center justify-center rounded-full bg-[#008542] px-7 text-sm font-semibold text-[#F7F8F7] hover:bg-[#006E36] transition-colors shadow-walk-xs"
              >
                Abrir conta
              </Link>
              <Link
                href="/entrar?demo=1"
                className="inline-flex h-12 items-center justify-center rounded-full border border-white/20 bg-white/[0.06] px-6 text-sm font-semibold text-[#F7F8F7] hover:bg-white/12 transition-colors"
              >
                Testar conta demo
              </Link>
            </div>
          </div>

          {/* 4 Bold High-Contrast Value Blocks */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-white/10 rounded-3xl border border-white/10 overflow-hidden">
            {[
              {
                figure: "4 moedas",
                title: "Carteiras independentes",
                desc: "Mantém saldos separados em EUR, USD, GBP e MZN na mesma conta, cada um com referência contabilística própria.",
              },
              {
                figure: "60s",
                title: "Câmbio com taxa clara",
                desc: "Consulta taxa de referência, taxa WALK e comissão antes de executar a conversão no servidor.",
              },
              {
                figure: "1 toque",
                title: "Proteção ativa no cartão",
                desc: "Congela cartões, ajusta limites diários e mensais e controla pagamentos online, contactless ou ATM.",
              },
              {
                figure: "2x",
                title: "Rigor de dupla entrada",
                desc: "Cada transferência e pagamento gera lançamentos balanceados em cêntimos inteiros com proteção idempotente.",
              },
            ].map((benefit) => (
              <div
                key={benefit.title}
                className="bg-[#101A16] p-6 sm:p-7 flex flex-col justify-between gap-5"
              >
                <p className="font-mono text-2xl sm:text-3xl font-bold tracking-tight tabular-nums text-[#BFE5CE]">
                  {benefit.figure}
                </p>
                <div className="space-y-2">
                  <h3 className="text-base font-bold text-[#F7F8F7]">
                    {benefit.title}
                  </h3>
                  <p className="text-sm text-[#EEF1EF]/70 leading-relaxed">
                    {benefit.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <p className="text-xs text-[#EEF1EF]/55 max-w-3xl leading-relaxed">
            Transparência sobre recompensas e cashback: a WALK em modo de
            demonstração não disponibiliza atualmente programa de cashback nem
            percentagens promocionais de retorno. Qualquer campanha futura será
            publicada apenas quando suportada por regras contratuais, limites e
            critérios de elegibilidade verificáveis.
          </p>
        </div>
      </section>

      {/* =====================================================================
          5. FUNCIONALIDADES DA APP (#funcionalidades)
             Alternating editorial text + real implemented WALK app previews
         ===================================================================== */}
      <section
        id="funcionalidades"
        aria-labelledby="heading-funcionalidades"
        className="scroll-mt-24 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20 sm:py-24 space-y-20"
      >
        <div className="max-w-2xl space-y-2.5">
          <h2
            id="heading-funcionalidades"
            className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#141716]"
          >
            Cada ecrã da aplicação corresponde a uma funcionalidade real.
          </h2>
          <p className="text-sm sm:text-base text-[#48524D] leading-relaxed">
            Explora os cinco pilares principais já operacionais na WALK — do
            dashboard consolidado às preferências de privacidade.
          </p>
        </div>

        {/* Bloco 1: Dashboard e Saldo */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-5 space-y-4">
            <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#141716]">
              Dashboard e saldo consolidado em tempo real.
            </h3>
            <p className="text-sm sm:text-base text-[#48524D] leading-relaxed">
              Vê o teu saldo consolidado na moeda preferida sem alterar os
              saldos contabilísticos reais de cada carteira. Oculta valores num
              toque quando precisares de privacidade em público.
            </p>
            <ul className="space-y-2 text-sm text-[#48524D]">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#003328] shrink-0" />
                Saldos calculados pelo servidor a partir do ledger real
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#003328] shrink-0" />
                Atalhos diretos para transferir, converter e gerir cartões
              </li>
            </ul>
            <div className="pt-1">
              <Link
                href="/app"
                className="text-sm font-semibold text-[#141716] underline underline-offset-4 hover:text-[#003328]"
              >
                Abrir dashboard da aplicação
              </Link>
            </div>
          </div>
          <div className="lg:col-span-7">
            <HeroAppComposition />
          </div>
        </div>

        {/* Bloco 2: Cartões e Controlos */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-7 order-2 lg:order-1">
            <FeatureAppMockup variant="cards" />
          </div>
          <div className="lg:col-span-5 order-1 lg:order-2 space-y-4">
            <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#141716]">
              Cartões e respetivos controlos num único painel.
            </h3>
            <p className="text-sm sm:text-base text-[#48524D] leading-relaxed">
              Associa cartões virtuais ou físicos à conta que escolheres, define
              limites diários e mensais, bloqueia ou desbloqueia num instante e
              acompanha o consumo sem expor dados sensíveis.
            </p>
            <ul className="space-y-2 text-sm text-[#48524D]">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#003328] shrink-0" />
                Controlos independentes para online, contactless, ATM e viagem
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#003328] shrink-0" />
                Apenas últimos 4 dígitos visíveis — nunca armazena CVV
              </li>
            </ul>
            <div className="pt-1">
              <Link
                href="/app/cartoes"
                className="text-sm font-semibold text-[#141716] underline underline-offset-4 hover:text-[#003328]"
              >
                Gerir cartões na aplicação
              </Link>
            </div>
          </div>
        </div>

        {/* Bloco 3: Movimentos Recentes */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-5 space-y-4">
            <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#141716]">
              Movimentos recentes com detalhe contabilístico e exportação.
            </h3>
            <p className="text-sm sm:text-base text-[#48524D] leading-relaxed">
              Pesquisa e filtra por conta, categoria ou intervalo de datas,
              consulta os comprovativos de cada operação e exporta extratos
              completos em CSV ou JSON sempre que precisares.
            </p>
            <ul className="space-y-2 text-sm text-[#48524D]">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#003328] shrink-0" />
                Comprovativo detalhado e reconciliação de movimentos pendentes
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#003328] shrink-0" />
                Ocultação instantânea de valores em toda a listagem
              </li>
            </ul>
            <div className="pt-1">
              <Link
                href="/app/movimentos"
                className="text-sm font-semibold text-[#141716] underline underline-offset-4 hover:text-[#003328]"
              >
                Consultar movimentos na aplicação
              </Link>
            </div>
          </div>
          <div className="lg:col-span-7">
            <FeatureAppMockup variant="movements" />
          </div>
        </div>

        {/* Bloco 4: Transferências e Simulador FX Real */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-7 order-2 lg:order-1">
            <PublicFxSimulator />
          </div>
          <div className="lg:col-span-5 order-1 lg:order-2 space-y-4">
            <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#141716]">
              Transferências e câmbio transparente sem surpresas.
            </h3>
            <p className="text-sm sm:text-base text-[#48524D] leading-relaxed">
              Experimenta o simulador ligado à API real da WALK: separa taxa de
              referência, taxa WALK, comissão e valor a receber. Dentro da app,
              as transferências seguem um fluxo em quatro passos com chave de
              idempotência.
            </p>
            <div className="pt-1 flex flex-wrap gap-5">
              <Link
                href="/pagamentos"
                className="text-sm font-semibold text-[#141716] underline underline-offset-4 hover:text-[#003328]"
              >
                Conhecer pagamentos
              </Link>
              <Link
                href="/app/transferencias"
                className="text-sm font-semibold text-[#141716] underline underline-offset-4 hover:text-[#003328]"
              >
                Abrir transferências
              </Link>
            </div>
          </div>
        </div>

        {/* Bloco 5: Estatísticas, Orçamentos e Preferências */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-5 space-y-4">
            <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#141716]">
              Atividade, orçamentos e preferências sob o teu controlo.
            </h3>
            <p className="text-sm sm:text-base text-[#48524D] leading-relaxed">
              Acompanha receitas e despesas dos últimos 6 meses excluindo
              transferências internas para evitar dupla contagem, define
              orçamentos por categoria e personaliza tema claro/escuro, moeda de
              apresentação e privacidade no perfil.
            </p>
            <div className="pt-1 flex flex-wrap gap-5">
              <Link
                href="/app/estatisticas"
                className="text-sm font-semibold text-[#141716] underline underline-offset-4 hover:text-[#003328]"
              >
                Ver estatísticas
              </Link>
              <Link
                href="/app/perfil"
                className="text-sm font-semibold text-[#141716] underline underline-offset-4 hover:text-[#003328]"
              >
                Preferências e perfil
              </Link>
            </div>
          </div>
          <div className="lg:col-span-7">
            <FeatureAppMockup variant="analytics" />
          </div>
        </div>
      </section>

      {/* =====================================================================
          6. CARTEIRAS MULTIMOEDA, PREVIEW MÓVEL & COMO FUNCIONA
         ===================================================================== */}
      <section
        id="carteiras"
        aria-labelledby="heading-carteiras"
        className="scroll-mt-24 border-y border-[#DCE2DF] bg-[#EEF1EF] py-20 sm:py-24"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-16">
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="max-w-2xl space-y-2">
                <h2
                  id="heading-carteiras"
                  className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#141716]"
                >
                  Quatro carteiras nativas suportadas pelo servidor WALK.
                </h2>
                <p className="text-sm sm:text-base text-[#48524D] leading-relaxed">
                  Os saldos e movimentos de cada moeda são mantidos no backend
                  em unidades mínimas inteiras — nunca calculados de forma
                  independente no navegador.
                </p>
              </div>
              <Link
                href="/contas"
                className="text-sm font-semibold text-[#141716] underline underline-offset-4 hover:text-[#003328] shrink-0"
              >
                Explorar contas multimoeda
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:gap-px bg-[#DCE2DF] rounded-2xl border border-[#DCE2DF] overflow-hidden">
              {[
                {
                  code: "EUR" as const,
                  name: "Euro",
                  region: "Zona Euro · Moeda base",
                },
                {
                  code: "USD" as const,
                  name: "Dólar Americano",
                  region: "Estados Unidos · Internacional",
                },
                {
                  code: "GBP" as const,
                  name: "Libra Esterlina",
                  region: "Reino Unido",
                },
                {
                  code: "MZN" as const,
                  name: "Metical Moçambicano",
                  region: "Moçambique",
                },
              ].map((cur) => (
                <div
                  key={cur.code}
                  className="bg-[#F9FAF9] p-5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <CurrencyBadge currency={cur.code} size="md" />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#141716] truncate">
                        {cur.name}
                      </p>
                      <p className="text-xs text-[#69746E] truncate">
                        {cur.region}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-bold text-[#48524D] shrink-0">
                    {cur.code}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <MobileAppPreviewShowcase />
        </div>
      </section>

      {/* COMO FUNCIONA (#como-funciona) */}
      <section
        id="como-funciona"
        aria-labelledby="heading-como-funciona"
        className="scroll-mt-24 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20 sm:py-24"
      >
        <div className="max-w-2xl space-y-2.5 pb-10 border-b border-[#DCE2DF]">
          <h2
            id="heading-como-funciona"
            className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#141716]"
          >
            Começa na WALK em três passos simples.
          </h2>
          <p className="text-sm sm:text-base text-[#48524D] leading-relaxed">
            Todo o percurso está ligado diretamente aos fluxos reais de registo,
            onboarding e gestão da aplicação.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#DCE2DF] pt-2">
          {[
            {
              title: "Cria a tua conta",
              route: "/registar",
              desc: "Regista-te com e-mail e palavra-passe protegida por scrypt, ou acede de imediato à conta de demonstração isolada.",
              points: [
                "Nome e país de residência",
                "Palavra-passe segura + sessão HttpOnly",
                "Verificação de e-mail em modo demo",
              ],
            },
            {
              title: "Configura preferências e cartões",
              route: "/onboarding",
              desc: "Percorre o onboarding guiado para definir moeda de apresentação, tema claro/escuro, privacidade de saldos e os teus cartões WALK.",
              points: [
                "Moeda preferida: EUR, USD, GBP ou MZN",
                "Ocultação de saldos e consentimentos",
                "Emissão de cartões virtuais ou físicos demo",
              ],
            },
            {
              title: "Movimenta e acompanha no ledger",
              route: "/app",
              desc: "Usa o dashboard principal para carregar fundos demo, transferir, converter divisas, gerir orçamentos e analisar estatísticas reais.",
              points: [
                "Transferências com proteção idempotente",
                "Câmbio com cotação de 60 segundos",
                "Extratos exportáveis em CSV e JSON",
              ],
            },
          ].map((item) => (
            <div
              key={item.title}
              className="py-8 md:px-8 first:md:pl-0 last:md:pr-0 space-y-4"
            >
              <p className="font-mono text-xs text-[#69746E]">{item.route}</p>
              <h3 className="text-xl font-bold text-[#141716]">{item.title}</h3>
              <p className="text-sm text-[#48524D] leading-relaxed">
                {item.desc}
              </p>
              <ul className="space-y-1.5 pt-2 text-xs text-[#48524D]">
                {item.points.map((line) => (
                  <li key={line} className="flex items-center gap-2">
                    <span
                      className="h-1 w-1 rounded-full bg-[#141716] shrink-0"
                      aria-hidden="true"
                    />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* =====================================================================
          7. SEGURANÇA E CONFIANÇA (#seguranca) — Only verified codebase measures
         ===================================================================== */}
      <section
        id="seguranca"
        aria-labelledby="heading-seguranca"
        className="scroll-mt-24 bg-[#003328] text-[#EEF1EF] py-20 sm:py-24"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-center">
            <div className="lg:col-span-5 space-y-6">
              <div className="space-y-4">
                <h2
                  id="heading-seguranca"
                  className="text-3xl sm:text-4xl lg:text-[2.75rem] font-extrabold tracking-tight leading-[1.08]"
                >
                  Segurança e transparência verificáveis no código.
                </h2>
                <p className="text-sm sm:text-base text-[#EEF1EF]/75 leading-relaxed">
                  Só apresentamos proteções efetivamente implementadas na
                  arquitetura do servidor WALK — sem licenças bancárias
                  inventadas, seguros fictícios nem garantias de depósitos fora
                  do âmbito de demonstração.
                </p>
              </div>

              <div className="pt-2">
                <WalkMascot size="lg" label="Mascote WALK de segurança" />
              </div>
            </div>

            <div className="lg:col-span-7 space-y-7">
              {[
                {
                  icon: Lock,
                  title: "Autenticação e sessões revogáveis",
                  desc: "Palavras-passe protegidas com hash scrypt e salt único; cookies de sessão HttpOnly assinados com HMAC-SHA256, consultáveis e revogáveis por dispositivo na secção Segurança e Perfil.",
                },
                {
                  icon: ShieldCheck,
                  title: "Integridade financeira e proteção CSRF",
                  desc: "Saldos derivados exclusivamente de lançamentos de dupla entrada em cêntimos inteiros, transferências idempotentes contra duplicação, rate-limiting e verificação de origem em todas as mutações.",
                },
                {
                  icon: KeyRound,
                  title: "Privacidade, Passkeys e controlo dos teus dados",
                  desc: "Suporte estruturado a Passkeys WebAuthn, consentimentos independentes (métricas técnicas separadas de comunicações comerciais), exportação completa em JSON e encerramento real de conta.",
                },
                {
                  icon: CheckCircle2,
                  title: "Distinção clara de ambiente de demonstração",
                  desc: "Esta instância opera em modo de demonstração técnica com dados sintéticos isolados. A WALK não se apresenta aqui como banco licenciado nem afirma cobertura de seguro de depósitos.",
                },
              ].map((pillar) => (
                <div
                  key={pillar.title}
                  className="flex items-start gap-4 pb-6 border-b border-white/10 last:border-b-0 last:pb-0"
                >
                  <pillar.icon
                    className="mt-1 h-5 w-5 shrink-0 text-[#EEF1EF]/75"
                    aria-hidden="true"
                  />
                  <div className="space-y-1">
                    <h3 className="text-base sm:text-lg font-bold text-[#EEF1EF]">
                      {pillar.title}
                    </h3>
                    <p className="text-sm text-[#EEF1EF]/75 leading-relaxed">
                      {pillar.desc}
                    </p>
                  </div>
                </div>
              ))}

              <div className="pt-2 flex flex-wrap gap-3">
                <Link
                  href="/seguranca"
                  className="inline-flex h-11 items-center rounded-xl border border-white/25 px-5 text-sm font-semibold text-[#EEF1EF] hover:bg-white/10 transition-colors"
                >
                  Saber mais sobre segurança
                </Link>
                <Link
                  href="/legal/regulamentar"
                  className="inline-flex h-11 items-center rounded-xl border border-white/15 bg-white/5 px-5 text-sm font-semibold text-[#EEF1EF]/90 hover:bg-white/10 transition-colors"
                >
                  Informação regulamentar
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          PERGUNTAS FREQUENTES (#faq)
         ===================================================================== */}
      <section
        id="faq"
        aria-labelledby="heading-faq"
        className="scroll-mt-24 mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-20 sm:py-24"
      >
        <div className="text-center max-w-2xl mx-auto mb-10 space-y-2.5">
          <h2
            id="heading-faq"
            className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#141716]"
          >
            Respostas diretas antes de começares.
          </h2>
          <p className="text-sm sm:text-base text-[#48524D]">
            Tudo o que precisas de saber sobre o estado atual da WALK, criação
            de conta, cartões e segurança.
          </p>
        </div>

        <HomeFaqAccordion />

        <div className="mt-8 text-center text-sm text-[#48524D]">
          Tens outra questão? Consulta o{" "}
          <Link
            href="/ajuda"
            className="font-semibold text-[#141716] underline underline-offset-4 hover:text-[#003328]"
          >
            Centro de Ajuda
          </Link>{" "}
          ou fala connosco em{" "}
          <Link
            href="/contacto"
            className="font-semibold text-[#141716] underline underline-offset-4 hover:text-[#003328]"
          >
            Contacto
          </Link>
          .
        </div>
      </section>

      {/* =====================================================================
          8. CTA FINAL — Bold Obsidian/Forest Conversion Block
         ===================================================================== */}
      <section
        aria-labelledby="heading-cta-final"
        className="border-t border-[#DCE2DF] bg-[#EEF1EF] py-16 sm:py-20"
      >
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-[2rem] border border-white/10 bg-[#0B120F] p-8 sm:p-12 lg:p-16 text-center text-[#EEF1EF] space-y-6">
            <h2
              id="heading-cta-final"
              className="mx-auto max-w-2xl text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#F7F8F7] leading-[1.06]"
            >
              Move-te com a WALK.
            </h2>
            <p className="mx-auto max-w-xl text-sm sm:text-base text-[#EEF1EF]/75 leading-relaxed">
              Descobre uma forma mais simples de acompanhar o teu dinheiro —
              abre a tua conta com onboarding guiado ou explora de imediato a
              conta de demonstração com EUR, USD, GBP e MZN.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <Link
                href="/registar"
                className="inline-flex h-12 w-full sm:w-auto items-center justify-center rounded-full bg-[#008542] px-8 text-sm font-semibold text-[#F7F8F7] hover:bg-[#006E36] transition-colors shadow-walk-xs"
              >
                Abrir conta
              </Link>
              <Link
                href="/entrar"
                className="inline-flex h-12 w-full sm:w-auto items-center justify-center rounded-full border border-white/20 bg-white/[0.06] px-8 text-sm font-semibold text-[#F7F8F7] hover:bg-white/12 transition-colors"
              >
                Entrar na minha conta
              </Link>
            </div>
            <p className="text-xs text-[#EEF1EF]/55 pt-1">
              Preferes ver já em ação?{" "}
              <Link
                href="/entrar?demo=1"
                className="font-semibold text-[#EEF1EF]/90 underline underline-offset-4 hover:text-[#BFE5CE]"
              >
                Explorar conta demo
              </Link>
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
