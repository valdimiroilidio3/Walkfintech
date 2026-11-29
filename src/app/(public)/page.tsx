import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeftRight,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  CreditCard,
  FileSpreadsheet,
  KeyRound,
  Lock,
  Send,
  ShieldCheck,
  Sliders,
  UserPlus,
  Wallet,
} from "lucide-react";
import { CurrencyBadge } from "@/components/brand/CurrencyBadge";
import { HomeFaqAccordion } from "@/components/public/HomeInteractiveShowcase";
import {
  FannedCardsShowcase,
  FeatureAppMockup,
  HeroAppComposition,
  MobileAppPreviewShowcase,
} from "@/components/public/LandingVisuals";
import { PublicFxSimulator } from "@/components/public/PublicFxSimulator";

export const metadata: Metadata = {
  title: "WALK Fintech — O teu dinheiro. À tua maneira.",
  description:
    "Gere contas multimoeda em EUR, USD, GBP e MZN, cartões configuráveis, câmbio transparente, transferências idempotentes e estatísticas financeiras reais na plataforma WALK.",
  openGraph: {
    title: "WALK Fintech — O teu dinheiro. À tua maneira.",
    description:
      "Contas multimoeda com ledger de dupla entrada, cartões configuráveis, transferências e estatísticas reais num só lugar.",
    type: "website",
    locale: "pt_PT",
    siteName: "WALK Fintech",
  },
  twitter: {
    card: "summary_large_image",
    title: "WALK Fintech — O teu dinheiro. À tua maneira.",
    description:
      "Contas EUR, USD, GBP e MZN, cartões WALK, câmbio claro e controlo total na mesma aplicação.",
  },
};

export default function HomePage() {
  return (
    <div className="bg-white text-[#0F0F0F]">
      {/* =====================================================================
          01 / B. HERO PRINCIPAL — Luminous Editorial First Impression
         ===================================================================== */}
      <section className="walk-public-hero border-b border-[#E3E9E6] overflow-hidden">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
            {/* Left: Editorial Copy & CTAs */}
            <div className="lg:col-span-6 space-y-7">
              <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-[#DCE5DF] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#003328] shadow-walk-xs">
                <span
                  className="h-2 w-2 rounded-full bg-[#008542]"
                  aria-hidden="true"
                />
                <span>EUR · USD · GBP · MZN</span>
                <span className="text-[#C9D3CE]" aria-hidden="true">
                  |
                </span>
                <span className="text-[#4A5550] font-medium">
                  Plataforma em modo demonstração
                </span>
              </div>

              <div className="space-y-4">
                <h1 className="text-4xl sm:text-5xl lg:text-[3.65rem] font-extrabold tracking-tight text-[#0F0F0F] leading-[1.05]">
                  O teu dinheiro.{" "}
                  <span className="block text-[#008542] mt-1">
                    À tua maneira.
                  </span>
                </h1>
                <p className="max-w-xl text-base sm:text-lg text-[#4A5550] leading-relaxed">
                  Gere contas multimoeda, controla cartões virtuais e físicos,
                  realiza transferências e acompanha cada movimento num único
                  espaço — construído sobre um ledger real de dupla entrada.
                </p>
              </div>

              {/* Primary & Secondary CTAs */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                <Link
                  href="/registar"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#008542] px-7 text-sm font-semibold text-white hover:bg-[#006E36] active:bg-[#005A2C] transition-colors shadow-walk-sm"
                >
                  Abrir conta
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <a
                  href="#funcionalidades"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-[#C9D3CE] bg-white px-7 text-sm font-semibold text-[#0F0F0F] hover:border-[#003328] hover:bg-[#F6F8F7] transition-colors"
                >
                  Explorar a WALK
                </a>
              </div>

              <p className="text-xs text-[#6C7872]">
                Queres testar de imediato sem registo?{" "}
                <Link
                  href="/entrar?demo=1"
                  className="font-semibold text-[#007A3D] underline underline-offset-4 hover:text-[#003328]"
                >
                  Aceder à conta de demonstração →
                </Link>
              </p>

              {/* Verifiable Technical Facts */}
              <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-6 border-t border-[#E3E9E6]">
                {[
                  { label: "Contas incluídas", value: "4 moedas" },
                  { label: "Contabilidade", value: "Dupla entrada" },
                  { label: "Transferências", value: "Idempotentes" },
                  { label: "Ambiente atual", value: "Demo isolado" },
                ].map((stat) => (
                  <div key={stat.label}>
                    <dd className="text-sm font-bold text-[#0F0F0F]">
                      {stat.value}
                    </dd>
                    <dt className="text-xs text-[#6C7872] mt-0.5">
                      {stat.label}
                    </dt>
                  </div>
                ))}
              </dl>
            </div>

            {/* Right: WALK Card + Real App Composition */}
            <div className="lg:col-span-6">
              <HeroAppComposition />
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          C. PROPOSTA DE VALOR — 4 Concrete Benefits Bento (Inspired by image-6)
         ===================================================================== */}
      <section
        aria-labelledby="heading-beneficios"
        className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 sm:py-20"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#008542]">
              Tudo o que precisas, sem ruído
            </p>
            <h2
              id="heading-beneficios"
              className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-[#0F0F0F]"
            >
              Funcionalidades reais pensadas para controlo diário.
            </h2>
          </div>
          <Link
            href="/produto"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#003328] hover:text-[#008542] transition-colors shrink-0"
          >
            Ver lista completa de capacidades
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1 — Deep Forest Anchor (image-6 bento contrast) */}
          <div className="rounded-3xl bg-[#003328] text-white p-6 flex flex-col justify-between min-h-[220px] shadow-walk-sm">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10 text-[#7CE0AA]">
              <Wallet className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="mt-6 space-y-2">
              <h3 className="text-lg font-bold leading-snug">
                Gestão financeira num só lugar
              </h3>
              <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
                Quatro contas (EUR, USD, GBP e MZN) com saldos derivados do
                ledger em cêntimos inteiros, sem aproximações decimais.
              </p>
            </div>
          </div>

          {/* Card 2 — Soft Mint Highlight */}
          <div className="rounded-3xl border border-[#CBEAD8] bg-[#E8F5EE] text-[#003328] p-6 flex flex-col justify-between min-h-[220px]">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#008542] text-white">
              <CreditCard className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="mt-6 space-y-2">
              <h3 className="text-lg font-bold leading-snug text-[#0F0F0F]">
                Controlo dos cartões
              </h3>
              <p className="text-xs sm:text-sm text-[#354B42] leading-relaxed">
                Cria cartões virtuais ou físicos em demo, congela num toque,
                define limites e ativa canais online ou contactless.
              </p>
            </div>
          </div>

          {/* Card 3 — Crisp White */}
          <div className="rounded-3xl border border-[#E3E9E6] bg-white p-6 flex flex-col justify-between min-h-[220px] shadow-walk-xs hover:border-[#C9D3CE] transition-colors">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F6F8F7] border border-[#E3E9E6] text-[#003328]">
              <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="mt-6 space-y-2">
              <h3 className="text-lg font-bold leading-snug text-[#0F0F0F]">
                Acompanhamento de movimentos
              </h3>
              <p className="text-xs sm:text-sm text-[#4A5550] leading-relaxed">
                Filtros por moeda, categoria e período, detalhe de dupla entrada
                por operação, comprovativos e exportação CSV/JSON.
              </p>
            </div>
          </div>

          {/* Card 4 — Crisp White */}
          <div className="rounded-3xl border border-[#E3E9E6] bg-white p-6 flex flex-col justify-between min-h-[220px] shadow-walk-xs hover:border-[#C9D3CE] transition-colors">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F6F8F7] border border-[#E3E9E6] text-[#003328]">
              <Send className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="mt-6 space-y-2">
              <h3 className="text-lg font-bold leading-snug text-[#0F0F0F]">
                Transferências e câmbio claro
              </h3>
              <p className="text-xs sm:text-sm text-[#4A5550] leading-relaxed">
                Transferências com chave de idempotência anti-duplicação,
                beneficiários guardados e conversão com cotações de 60 segundos.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          02 / D. CONTAS E CARTÕES (#cartoes) — Fanned Cards + Multi-Currency
         ===================================================================== */}
      <section
        id="cartoes"
        aria-labelledby="heading-cartoes"
        className="scroll-mt-24 border-y border-[#E3E9E6] bg-[#F6F8F7]/75 py-16 sm:py-24"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#008542]">
                Contas e Cartões WALK
              </p>
              <h2
                id="heading-cartoes"
                className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0F0F0F]"
              >
                Quatro acabamentos configuráveis. Controlo imediato em cada um.
              </h2>
              <p className="text-sm sm:text-base text-[#4A5550] leading-relaxed">
                Escolhe o acabamento visual dentro da aplicação, associa à tua
                conta multimoeda e gere limites e segurança sem sair do ecrã.
              </p>
            </div>
            <Link
              href="/cartoes"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#003328] hover:text-[#008542] shrink-0"
            >
              Explorar página de Cartões
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <FannedCardsShowcase />

          {/* Multi-Currency Accounts Strip */}
          <div className="pt-4 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <h3 className="text-lg sm:text-xl font-bold text-[#0F0F0F]">
                  Quatro contas multimoeda disponíveis de origem
                </h3>
                <p className="text-xs sm:text-sm text-[#4A5550]">
                  Cada moeda mantém o seu próprio saldo e referência contabilística.
                </p>
              </div>
              <Link
                href="/contas"
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#007A3D] hover:text-[#003328]"
              >
                Saber mais sobre contas <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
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
                  className="rounded-2xl border border-[#E3E9E6] bg-white p-4 sm:p-5 flex items-center justify-between gap-3 shadow-walk-xs"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <CurrencyBadge currency={cur.code} size="md" />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#0F0F0F] truncate">
                        {cur.name}
                      </p>
                      <p className="text-xs text-[#6C7872] truncate">
                        {cur.region}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-[#F6F8F7] border border-[#E3E9E6] px-2.5 py-1 font-mono text-[11px] font-bold text-[#003328] shrink-0">
                    {cur.code}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          03 / E. FUNCIONALIDADES DA APLICAÇÃO (#funcionalidades)
          Nickel-inspired alternating editorial blocks + real WALK UI mockups
         ===================================================================== */}
      <section
        id="funcionalidades"
        aria-labelledby="heading-funcionalidades"
        className="scroll-mt-24 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20 sm:py-24 space-y-20"
      >
        <div className="max-w-2xl space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#008542]">
            Dentro da aplicação WALK
          </p>
          <h2
            id="heading-funcionalidades"
            className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0F0F0F]"
          >
            Cada ecrã pensado para agir depressa e perceber tudo à primeira.
          </h2>
          <p className="text-sm sm:text-base text-[#4A5550] leading-relaxed">
            Sem separadores escondidos nem promessas em construção: vê abaixo
            os quatro módulos principais já operacionais na aplicação.
          </p>
        </div>

        {/* Block 1: Saldos e Movimentos */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-5 space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F5EE] px-3 py-1 text-xs font-bold text-[#003328]">
              <Wallet className="h-3.5 w-3.5 text-[#008542]" /> 01 · Contas e
              extrato
            </span>
            <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F0F0F]">
              Acompanha o teu saldo e os teus movimentos em tempo real.
            </h3>
            <p className="text-sm sm:text-base text-[#4A5550] leading-relaxed">
              Consulta o saldo consolidado na moeda de apresentação que
              preferires sem alterar os saldos contabilísticos reais. Pesquisa
              por categoria, abre o detalhe de dupla entrada de cada lançamento e
              descarrega extratos auditáveis em CSV ou JSON.
            </p>
            <ul className="space-y-2 text-sm text-[#4A5550]">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#008542] shrink-0" />
                Ocultação instantânea de saldos em toda a interface
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#008542] shrink-0" />
                Comprovativo detalhado por operação e reconciliação de pendentes
              </li>
            </ul>
          </div>
          <div className="lg:col-span-7">
            <FeatureAppMockup variant="movements" />
          </div>
        </div>

        {/* Block 2: Gestão de Cartões (alternated) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-7 order-2 lg:order-1">
            <FeatureAppMockup variant="cards" />
          </div>
          <div className="lg:col-span-5 order-1 lg:order-2 space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F5EE] px-3 py-1 text-xs font-bold text-[#003328]">
              <CreditCard className="h-3.5 w-3.5 text-[#008542]" /> 02 · Gestão
              de cartões
            </span>
            <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F0F0F]">
              Gere os teus cartões e as respetivas definições num segundo.
            </h3>
            <p className="text-sm sm:text-base text-[#4A5550] leading-relaxed">
              Associa cartões virtuais ou físicos à conta que escolheres, define
              limites diários e mensais, bloqueia ou desbloqueia instantaneamente
              e acompanha o consumo mensal sem expor dados sensíveis.
            </p>
            <ul className="space-y-2 text-sm text-[#4A5550]">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#008542] shrink-0" />
                Controlos independentes para online, contactless, ATM e viagem
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#008542] shrink-0" />
                Apenas últimos 4 dígitos visíveis — nunca armazena CVV
              </li>
            </ul>
          </div>
        </div>

        {/* Block 3: Atividade e Estatísticas */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-5 space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F5EE] px-3 py-1 text-xs font-bold text-[#003328]">
              <BarChart3 className="h-3.5 w-3.5 text-[#008542]" /> 03 ·
              Estatísticas reais
            </span>
            <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F0F0F]">
              Consulta a tua atividade financeira com gráficos limpos e honestos.
            </h3>
            <p className="text-sm sm:text-base text-[#4A5550] leading-relaxed">
              Visualiza despesas e receitas mensais nos últimos 6 meses,
              distribuição por categoria e peso de cada moeda no teu património
              — excluindo automaticamente transferências internas e câmbios para
              evitar dupla contagem.
            </p>
            <ul className="space-y-2 text-sm text-[#4A5550]">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#008542] shrink-0" />
                Filtros de 7, 30 e 90 dias + seleção interativa por mês
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#008542] shrink-0" />
                Orçamentos mensais por categoria ligados diretamente ao ledger
              </li>
            </ul>
          </div>
          <div className="lg:col-span-7">
            <FeatureAppMockup variant="analytics" />
          </div>
        </div>

        {/* Block 4: Transferências e Simulador FX Real (alternated) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-7 order-2 lg:order-1">
            <PublicFxSimulator />
          </div>
          <div className="lg:col-span-5 order-1 lg:order-2 space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F5EE] px-3 py-1 text-xs font-bold text-[#003328]">
              <ArrowLeftRight className="h-3.5 w-3.5 text-[#008542]" /> 04 ·
              Transferências e câmbio
            </span>
            <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F0F0F]">
              Descobre os fluxos de transferência e conversão sem surpresas.
            </h3>
            <p className="text-sm sm:text-base text-[#4A5550] leading-relaxed">
              Experimenta agora o simulador ligado à API real da WALK: separa de
              forma transparente taxa de referência, taxa WALK, comissão e valor
              a receber. Na aplicação, cada cotação é validada pelo servidor
              durante 60 segundos antes da liquidação.
            </p>
            <div className="pt-1">
              <Link
                href="/pagamentos"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#007A3D] hover:text-[#003328]"
              >
                Conhecer transferências e pagamentos
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          F. DEMONSTRAÇÃO VISUAL MOBILE (Inspired by image-6.jpeg)
         ===================================================================== */}
      <section
        aria-label="Demonstração da aplicação móvel WALK"
        className="border-y border-[#E3E9E6] bg-[#F6F8F7]/80 py-20 sm:py-24"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <MobileAppPreviewShowcase />
        </div>
      </section>

      {/* =====================================================================
          04 / G. COMO FUNCIONA (#como-funciona) — 3 Simple Steps (image-7)
         ===================================================================== */}
      <section
        id="como-funciona"
        aria-labelledby="heading-como-funciona"
        className="scroll-mt-24 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20 sm:py-24"
      >
        <div className="max-w-2xl space-y-2.5 mb-12">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#008542]">
            Como funciona
          </p>
          <h2
            id="heading-como-funciona"
            className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0F0F0F]"
          >
            Começa na WALK em três passos simples.
          </h2>
          <p className="text-sm sm:text-base text-[#4A5550] leading-relaxed">
            Todo o percurso está ligado diretamente aos fluxos reais de registo,
            onboarding e gestão da aplicação.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              step: "01",
              icon: UserPlus,
              title: "Cria a tua conta",
              desc: "Regista-te em /registar com e-mail e palavra-passe protegida por scrypt, ou acede de imediato à conta de demonstração isolada.",
              previewBadge: "Passo 1 · /registar",
              previewLines: [
                "Nome e país de residência",
                "Palavra-passe segura + sessão HttpOnly",
                "Verificação de e-mail em modo demo",
              ],
            },
            {
              step: "02",
              icon: Sliders,
              title: "Configura preferências e cartões",
              desc: "Percorre o onboarding guiado para definir moeda de apresentação, tema claro/escuro, privacidade de saldos e os teus cartões WALK.",
              previewBadge: "Passo 2 · /onboarding",
              previewLines: [
                "Moeda preferida: EUR, USD, GBP ou MZN",
                "Ocultação de saldos e consentimentos",
                "Emissão de cartões virtuais ou físicos demo",
              ],
            },
            {
              step: "03",
              icon: Wallet,
              title: "Movimenta e acompanha no ledger",
              desc: "Usa o dashboard principal para carregar fundos demo, transferir, converter divisas, gerir orçamentos e analisar estatísticas reais.",
              previewBadge: "Passo 3 · /app",
              previewLines: [
                "Transferências com proteção idempotente",
                "Câmbio com cotação de 60 segundos",
                "Extratos exportáveis em CSV e JSON",
              ],
            },
          ].map((item) => (
            <div
              key={item.step}
              className="rounded-3xl border border-[#E3E9E6] bg-white p-6 flex flex-col justify-between gap-6 shadow-walk-xs hover:border-[#C9D3CE] transition-colors"
            >
              {/* Clean miniature UI stage inspired by image-7.jpeg */}
              <div className="rounded-2xl bg-[#E8F5EE]/75 border border-[#D4E8DC] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-[#008542]">
                    {item.step}
                  </span>
                  <span className="rounded-full bg-white px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#003328] border border-[#DCE5DF]">
                    {item.previewBadge}
                  </span>
                </div>
                <div className="rounded-xl bg-white border border-[#E3E9E6] p-3.5 space-y-2 shadow-walk-xs">
                  {item.previewLines.map((line) => (
                    <div
                      key={line}
                      className="flex items-center gap-2 text-[11px] text-[#354B42]"
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full bg-[#008542] shrink-0"
                        aria-hidden="true"
                      />
                      <span className="truncate">{line}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#003328] text-white shrink-0">
                    <item.icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <h3 className="text-lg font-bold text-[#0F0F0F]">
                    {item.title}
                  </h3>
                </div>
                <p className="text-sm text-[#4A5550] leading-relaxed">
                  {item.desc}
                </p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-10 flex flex-wrap items-center gap-3.5">
          <Link
            href="/registar"
            className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#008542] px-7 text-sm font-semibold text-white hover:bg-[#006E36] transition-colors shadow-walk-xs"
          >
            Abrir conta hoje
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            href="/entrar?demo=1"
            className="inline-flex h-12 items-center justify-center rounded-full border border-[#C9D3CE] bg-white px-6 text-sm font-semibold text-[#0F0F0F] hover:bg-[#F6F8F7] transition-colors"
          >
            Testar conta de demonstração
          </Link>
        </div>
      </section>

      {/* =====================================================================
          05 / H. SEGURANÇA E CONFIANÇA (#seguranca) — Deep Forest Band (image-8)
         ===================================================================== */}
      <section
        id="seguranca"
        aria-labelledby="heading-seguranca"
        className="scroll-mt-24 bg-[#003328] text-white py-20 sm:py-24"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-center">
            {/* Left Column: Bold Headline + Bespoke WALK Shield Emblem (image-8) */}
            <div className="lg:col-span-5 space-y-7">
              <div className="space-y-4">
                <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1 text-xs font-semibold text-[#8EE6B8]">
                  Segurança verificável no servidor
                </span>
                <h2
                  id="heading-seguranca"
                  className="text-3xl sm:text-4xl lg:text-[2.75rem] font-extrabold tracking-tight leading-[1.08]"
                >
                  Segurança e transparência em que podes confiar.
                </h2>
                <p className="text-sm sm:text-base text-white/75 leading-relaxed">
                  Todas as proteções listadas ao lado existem efetivamente no
                  código do servidor WALK — sem certificados inventados nem
                  promessas bancárias fora do âmbito atual de demonstração.
                </p>
              </div>

              {/* Clean Bespoke Geometric WALK Shield SVG */}
              <div className="pt-2" aria-hidden="true">
                <svg
                  viewBox="0 0 120 132"
                  className="h-28 w-28 sm:h-32 sm:w-32"
                  fill="none"
                >
                  <path
                    d="M60 10L106 28V64C106 94 86.4 114.6 60 124C33.6 114.6 14 94 14 64V28L60 10Z"
                    fill="#0A4D3E"
                    stroke="#28C777"
                    strokeWidth="3.5"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M60 22L94 35.5V63.5C94 86.2 79.4 102.4 60 110.5C40.6 102.4 26 86.2 26 63.5V35.5L60 22Z"
                    fill="#E8F5EE"
                  />
                  <path
                    d="M44 65.5L55 76.5L78 52.5"
                    stroke="#008542"
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
            </div>

            {/* Right Column: Factual Security Pillars (strictly verified in codebase) */}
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
                  title: "Distinção clara de protótipo / demonstração",
                  desc: "Esta instância opera em modo de demonstração técnica com dados sintéticos isolados. A WALK não se apresenta aqui como banco licenciado nem afirma cobertura de seguro de depósitos.",
                },
              ].map((pillar) => (
                <div
                  key={pillar.title}
                  className="flex items-start gap-4 pb-6 border-b border-white/10 last:border-b-0 last:pb-0"
                >
                  <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-[#7CE0AA]">
                    <pillar.icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="space-y-1">
                    <h3 className="text-base sm:text-lg font-bold text-white">
                      {pillar.title}
                    </h3>
                    <p className="text-sm text-white/75 leading-relaxed">
                      {pillar.desc}
                    </p>
                  </div>
                </div>
              ))}

              <div className="pt-2 flex flex-wrap gap-3">
                <Link
                  href="/seguranca"
                  className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#28C777] px-5 text-sm font-semibold text-white hover:bg-[#008542] hover:border-[#008542] transition-colors"
                >
                  Saber mais sobre segurança
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/legal/regulamentar"
                  className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 text-sm font-semibold text-white/90 hover:bg-white/10 transition-colors"
                >
                  Informação regulamentar
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          I. PERGUNTAS FREQUENTES (FAQ)
         ===================================================================== */}
      <section
        id="faq"
        aria-labelledby="heading-faq"
        className="scroll-mt-24 mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-20 sm:py-24"
      >
        <div className="text-center max-w-2xl mx-auto mb-10 space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#008542]">
            Perguntas Frequentes
          </p>
          <h2
            id="heading-faq"
            className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0F0F0F]"
          >
            Respostas diretas antes de começares.
          </h2>
          <p className="text-sm sm:text-base text-[#4A5550]">
            Tudo o que precisas de saber sobre o estado atual da WALK, criação
            de conta, cartões e segurança.
          </p>
        </div>

        <HomeFaqAccordion />

        <div className="mt-8 text-center text-sm text-[#4A5550]">
          Tens outra questão? Consulta o{" "}
          <Link
            href="/ajuda"
            className="font-semibold text-[#007A3D] underline underline-offset-4 hover:text-[#003328]"
          >
            Centro de Ajuda
          </Link>{" "}
          ou fala connosco em{" "}
          <Link
            href="/contacto"
            className="font-semibold text-[#007A3D] underline underline-offset-4 hover:text-[#003328]"
          >
            Contacto
          </Link>
          .
        </div>
      </section>

      {/* =====================================================================
          J. CTA FINAL FORTE
         ===================================================================== */}
      <section
        aria-labelledby="heading-cta-final"
        className="border-t border-[#E3E9E6] bg-[#F6F8F7] py-16 sm:py-20"
      >
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="walk-balance-hero rounded-[2rem] border border-white/10 p-8 sm:p-12 lg:p-14 text-center text-white space-y-6 shadow-walk-md">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#7CE0AA]">
              Pronto para avançar com a WALK?
            </p>
            <h2
              id="heading-cta-final"
              className="mx-auto max-w-2xl text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight"
            >
              O próximo passo da tua vida financeira começa aqui.
            </h2>
            <p className="mx-auto max-w-xl text-sm sm:text-base text-white/75 leading-relaxed">
              Ao clicar em «Abrir conta», segues para o registo e onboarding em
              6 passos a partir de saldo zero. Se preferires explorar de imediato
              com contas EUR, USD, GBP e MZN preenchidas, entra na conta demo.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <Link
                href="/registar"
                className="inline-flex h-12 w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-[#008542] px-8 text-sm font-semibold text-white hover:bg-[#006E36] transition-colors shadow-walk-sm"
              >
                Abrir conta
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/entrar?demo=1"
                className="inline-flex h-12 w-full sm:w-auto items-center justify-center rounded-full border border-white/25 bg-white/10 px-8 text-sm font-semibold text-white hover:bg-white/20 transition-colors"
              >
                Explorar conta demo
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
