import type { Metadata } from "next";
import Link from "next/link";
import {
  CheckCircle2,
  KeyRound,
  Lock,
  ShieldCheck,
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
    <div className="bg-[#F7F8F7] text-[#141716]">
      {/* HERO PRINCIPAL — Solid mineral canvas, zero glows, accent only on primary button */}
      <section className="walk-public-hero border-b border-[#DCE2DF]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
            <div className="lg:col-span-6 space-y-7">
              <div className="space-y-4">
                <h1 className="text-4xl sm:text-5xl lg:text-[3.65rem] font-extrabold tracking-tight text-[#141716] leading-[1.05]">
                  O teu dinheiro.{" "}
                  <span className="block text-[#003328] mt-1">
                    À tua maneira.
                  </span>
                </h1>
                <p className="max-w-xl text-base sm:text-lg text-[#48524D] leading-relaxed">
                  Gere contas multimoeda em EUR, USD, GBP e MZN, controla cartões
                  virtuais e físicos, realiza transferências e acompanha cada
                  movimento num único espaço — sobre um ledger real de dupla
                  entrada em modo demonstração.
                </p>
              </div>

              {/* Primary CTA (unique green accent) + Neutral Secondary CTA, zero decorative arrows */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                <Link
                  href="/registar"
                  className="inline-flex h-12 items-center justify-center rounded-full bg-[#008542] px-7 text-sm font-semibold text-[#F7F8F7] hover:bg-[#006E36] active:bg-[#005A2C] transition-colors shadow-walk-xs"
                >
                  Abrir conta
                </Link>
                <a
                  href="#funcionalidades"
                  className="inline-flex h-12 items-center justify-center rounded-full border border-[#C4CEC9] bg-[#F9FAF9] px-7 text-sm font-semibold text-[#141716] hover:border-[#141716] hover:bg-[#EEF1EF] transition-colors"
                >
                  Explorar a WALK
                </a>
              </div>

              <p className="text-xs text-[#69746E]">
                Queres testar de imediato sem registo?{" "}
                <Link
                  href="/entrar?demo=1"
                  className="font-semibold text-[#141716] underline underline-offset-4 hover:text-[#003328]"
                >
                  Aceder à conta de demonstração
                </Link>
              </p>

              {/* Rule 5: Big numbers with small descriptive text directly underneath */}
              <dl className="grid grid-cols-2 sm:grid-cols-4 gap-6 pt-7 border-t border-[#DCE2DF]">
                {[
                  { value: "4", label: "Moedas nativas" },
                  { value: "2x", label: "Ledger dupla entrada" },
                  { value: "60s", label: "Cotações validadas" },
                  { value: "100%", label: "Ambiente demo isolado" },
                ].map((stat) => (
                  <div key={stat.label}>
                    <dd className="font-mono text-2xl sm:text-3xl font-bold tracking-tight tabular-nums text-[#141716] leading-none">
                      {stat.value}
                    </dd>
                    <dt className="text-xs text-[#69746E] mt-1.5">
                      {stat.label}
                    </dt>
                  </div>
                ))}
              </dl>
            </div>

            <div className="lg:col-span-6">
              <HeroAppComposition />
            </div>
          </div>
        </div>
      </section>

      {/* PROPOSTA DE VALOR — Open editorial hairline grid (zero redundant card boxes) */}
      <section
        aria-labelledby="heading-beneficios"
        className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 sm:py-20"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-10 border-b border-[#DCE2DF]">
          <h2
            id="heading-beneficios"
            className="max-w-2xl text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-[#141716]"
          >
            Funcionalidades reais pensadas para controlo diário.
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
              title: "Gestão financeira num só lugar",
              desc: "Quatro contas (EUR, USD, GBP e MZN) com saldos derivados do ledger em cêntimos inteiros, sem aproximações decimais.",
            },
            {
              title: "Controlo dos cartões",
              desc: "Cria cartões virtuais ou físicos em demo, congela num toque, define limites e ativa canais online ou contactless.",
            },
            {
              title: "Acompanhamento de movimentos",
              desc: "Filtros por moeda, categoria e período, detalhe de dupla entrada por operação, comprovativos e exportação CSV/JSON.",
            },
            {
              title: "Transferências e câmbio claro",
              desc: "Transferências com chave de idempotência anti-duplicação, beneficiários guardados e conversão com cotações de 60 segundos.",
            },
          ].map((item) => (
            <div key={item.title} className="py-5 sm:py-0 space-y-2.5">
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

      {/* CONTAS E CARTÕES (#cartoes) */}
      <section
        id="cartoes"
        aria-labelledby="heading-cartoes"
        className="scroll-mt-24 border-y border-[#DCE2DF] bg-[#EEF1EF] py-16 sm:py-24"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2.5">
              <h2
                id="heading-cartoes"
                className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#141716]"
              >
                Quatro acabamentos configuráveis. Controlo imediato em cada um.
              </h2>
              <p className="text-sm sm:text-base text-[#48524D] leading-relaxed">
                Escolhe o acabamento visual dentro da aplicação, associa à tua
                conta multimoeda e gere limites e segurança sem sair do ecrã.
              </p>
            </div>
            <Link
              href="/cartoes"
              className="text-sm font-semibold text-[#141716] underline underline-offset-4 hover:text-[#003328] shrink-0"
            >
              Explorar página de Cartões
            </Link>
          </div>

          <FannedCardsShowcase />

          {/* Multi-Currency Accounts — single unified strip instead of 4 separate cards */}
          <div className="pt-4 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <h3 className="text-lg sm:text-xl font-bold text-[#141716]">
                  Quatro contas multimoeda disponíveis de origem
                </h3>
                <p className="text-xs sm:text-sm text-[#48524D]">
                  Cada moeda mantém o seu próprio saldo e referência contabilística.
                </p>
              </div>
              <Link
                href="/contas"
                className="text-xs sm:text-sm font-semibold text-[#141716] underline underline-offset-4 hover:text-[#003328]"
              >
                Saber mais sobre contas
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
                  className="bg-[#F9FAF9] p-4 sm:p-5 flex items-center justify-between gap-3"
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
        </div>
      </section>

      {/* FUNCIONALIDADES DA APLICAÇÃO (#funcionalidades) — Zero numbered sections, zero eyebrows */}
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
            Cada ecrã pensado para agir depressa e perceber tudo à primeira.
          </h2>
          <p className="text-sm sm:text-base text-[#48524D] leading-relaxed">
            Sem separadores escondidos nem promessas em construção: vê abaixo
            os módulos principais já operacionais na aplicação.
          </p>
        </div>

        {/* Saldos e Movimentos */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-5 space-y-4">
            <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#141716]">
              Acompanha o teu saldo e os teus movimentos em tempo real.
            </h3>
            <p className="text-sm sm:text-base text-[#48524D] leading-relaxed">
              Consulta o saldo consolidado na moeda de apresentação que
              preferires sem alterar os saldos contabilísticos reais. Pesquisa
              por categoria, abre o detalhe de dupla entrada de cada lançamento e
              descarrega extratos auditáveis em CSV ou JSON.
            </p>
            <ul className="space-y-2 text-sm text-[#48524D]">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#003328] shrink-0" />
                Ocultação instantânea de saldos em toda a interface
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#003328] shrink-0" />
                Comprovativo detalhado por operação e reconciliação de pendentes
              </li>
            </ul>
          </div>
          <div className="lg:col-span-7">
            <FeatureAppMockup variant="movements" />
          </div>
        </div>

        {/* Gestão de Cartões */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-7 order-2 lg:order-1">
            <FeatureAppMockup variant="cards" />
          </div>
          <div className="lg:col-span-5 order-1 lg:order-2 space-y-4">
            <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#141716]">
              Gere os teus cartões e as respetivas definições num segundo.
            </h3>
            <p className="text-sm sm:text-base text-[#48524D] leading-relaxed">
              Associa cartões virtuais ou físicos à conta que escolheres, define
              limites diários e mensais, bloqueia ou desbloqueia instantaneamente
              e acompanha o consumo mensal sem expor dados sensíveis.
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
          </div>
        </div>

        {/* Atividade e Estatísticas */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-5 space-y-4">
            <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#141716]">
              Consulta a tua atividade financeira com gráficos limpos e honestos.
            </h3>
            <p className="text-sm sm:text-base text-[#48524D] leading-relaxed">
              Visualiza despesas e receitas mensais nos últimos 6 meses,
              distribuição por categoria e peso de cada moeda no teu património
              — excluindo automaticamente transferências internas e câmbios para
              evitar dupla contagem.
            </p>
            <ul className="space-y-2 text-sm text-[#48524D]">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#003328] shrink-0" />
                Filtros de 7, 30 e 90 dias + seleção interativa por mês
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#003328] shrink-0" />
                Orçamentos mensais por categoria ligados diretamente ao ledger
              </li>
            </ul>
          </div>
          <div className="lg:col-span-7">
            <FeatureAppMockup variant="analytics" />
          </div>
        </div>

        {/* Transferências e Simulador FX Real */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-7 order-2 lg:order-1">
            <PublicFxSimulator />
          </div>
          <div className="lg:col-span-5 order-1 lg:order-2 space-y-4">
            <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#141716]">
              Descobre os fluxos de transferência e conversão sem surpresas.
            </h3>
            <p className="text-sm sm:text-base text-[#48524D] leading-relaxed">
              Experimenta agora o simulador ligado à API real da WALK: separa de
              forma transparente taxa de referência, taxa WALK, comissão e valor
              a receber. Na aplicação, cada cotação é validada pelo servidor
              durante 60 segundos antes da liquidação.
            </p>
            <div className="pt-1">
              <Link
                href="/pagamentos"
                className="text-sm font-semibold text-[#141716] underline underline-offset-4 hover:text-[#003328]"
              >
                Conhecer transferências e pagamentos
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* DEMONSTRAÇÃO VISUAL MOBILE */}
      <section
        aria-label="Demonstração da aplicação móvel WALK"
        className="border-y border-[#DCE2DF] bg-[#EEF1EF] py-20 sm:py-24"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <MobileAppPreviewShowcase />
        </div>
      </section>

      {/* COMO FUNCIONA (#como-funciona) — Clean open columns, zero nested card clutter, zero 01/02/03 numbers */}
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
              className="py-8 md:py-8 md:px-8 first:md:pl-0 last:md:pr-0 space-y-4"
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

        <div className="mt-10 flex flex-wrap items-center gap-3.5">
          <Link
            href="/registar"
            className="inline-flex h-12 items-center justify-center rounded-full bg-[#008542] px-7 text-sm font-semibold text-[#F7F8F7] hover:bg-[#006E36] transition-colors shadow-walk-xs"
          >
            Abrir conta hoje
          </Link>
          <Link
            href="/entrar?demo=1"
            className="inline-flex h-12 items-center justify-center rounded-full border border-[#C4CEC9] bg-[#F9FAF9] px-6 text-sm font-semibold text-[#141716] hover:bg-[#EEF1EF] transition-colors"
          >
            Testar conta de demonstração
          </Link>
        </div>
      </section>

      {/* SEGURANÇA E CONFIANÇA (#seguranca) — Solid Deep Forest Band */}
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
                  Segurança e transparência em que podes confiar.
                </h2>
                <p className="text-sm sm:text-base text-[#EEF1EF]/75 leading-relaxed">
                  Todas as proteções listadas ao lado existem efetivamente no
                  código do servidor WALK — sem certificados inventados nem
                  promessas bancárias fora do âmbito atual de demonstração.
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
                  title: "Distinção clara de protótipo / demonstração",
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

      {/* PERGUNTAS FREQUENTES (FAQ) */}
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

      {/* CTA FINAL — Solid Deep Forest Block, zero glow, accent only on primary button */}
      <section
        aria-labelledby="heading-cta-final"
        className="border-t border-[#DCE2DF] bg-[#EEF1EF] py-16 sm:py-20"
      >
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="walk-balance-hero rounded-[2rem] border border-white/10 p-8 sm:p-12 lg:p-14 text-center text-[#EEF1EF] space-y-6">
            <h2
              id="heading-cta-final"
              className="mx-auto max-w-2xl text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight"
            >
              O próximo passo da tua vida financeira começa aqui.
            </h2>
            <p className="mx-auto max-w-xl text-sm sm:text-base text-[#EEF1EF]/75 leading-relaxed">
              Ao clicar em «Abrir conta», segues para o registo e onboarding em
              6 passos a partir de saldo zero. Se preferires explorar de imediato
              com contas EUR, USD, GBP e MZN preenchidas, entra na conta demo.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <Link
                href="/registar"
                className="inline-flex h-12 w-full sm:w-auto items-center justify-center rounded-full bg-[#008542] px-8 text-sm font-semibold text-[#F7F8F7] hover:bg-[#006E36] transition-colors shadow-walk-xs"
              >
                Abrir conta
              </Link>
              <Link
                href="/entrar?demo=1"
                className="inline-flex h-12 w-full sm:w-auto items-center justify-center rounded-full border border-white/25 bg-white/10 px-8 text-sm font-semibold text-[#EEF1EF] hover:bg-white/20 transition-colors"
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
