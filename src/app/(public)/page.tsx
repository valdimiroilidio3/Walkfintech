import Link from "next/link";
import {
  ArrowLeftRight,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  CreditCard,
  Globe2,
  KeyRound,
  Lock,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { CurrencyBadge } from "@/components/brand/CurrencyBadge";
import { PublicFxSimulator } from "@/components/public/PublicFxSimulator";
import {
  HomeCardShowcase,
  HomeFaqAccordion,
} from "@/components/public/HomeInteractiveShowcase";

export default function HomePage() {
  return (
    <div>
      {/* HERO SECTION — Deep WALK Forest Editorial Canvas */}
      <section className="walk-forest-grid text-white overflow-hidden">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 sm:py-24 lg:py-28">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
            <div className="lg:col-span-7 space-y-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-white/90">
                <span className="h-2 w-2 rounded-full bg-walk-green" />
                EUR · USD · GBP · MZN — Fintech global multimoeda
              </div>

              <div className="space-y-4">
                <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.06]">
                  A tua conta financeira global.{" "}
                  <span className="block font-serif italic font-normal text-[#7CE0AA] mt-2">
                    Money without borders.
                  </span>
                </h1>
                <p className="max-w-xl text-base sm:text-lg text-white/75 leading-relaxed">
                  Gere contas em múltiplas moedas, converte com taxas claras,
                  envia transferências com proteção contra duplicação e acompanha
                  cada movimento num único lugar.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 pt-1">
                <Link
                  href="/registar"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-walk-green px-6 text-sm font-semibold text-white hover:bg-walk-green-hover transition-colors shadow-walk-md"
                >
                  Criar conta gratuita
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/entrar?demo=1"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/5 px-6 text-sm font-semibold text-white hover:bg-white/10 transition-colors"
                >
                  Explorar conta de demonstração
                </Link>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-6 border-t border-white/10">
                {[
                  { label: "Moedas iniciais", value: "4 divisas" },
                  { label: "Contabilidade", value: "Dupla entrada" },
                  { label: "Aritmética", value: "Inteira exata" },
                  { label: "Segurança", value: "Idempotente" },
                ].map((stat) => (
                  <div key={stat.label}>
                    <p className="text-sm font-bold text-white">{stat.value}</p>
                    <p className="text-xs text-white/60 mt-0.5">{stat.label}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5">
              <PublicFxSimulator />
            </div>
          </div>
        </div>
      </section>

      {/* MULTI-CURRENCY ACCOUNTS STRIP */}
      <section className="border-b border-walk-border bg-walk-surface-alt/70">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-walk-green">
                Contas Multimoeda
              </p>
              <h2 className="mt-1 text-2xl sm:text-3xl font-bold text-walk-ink tracking-tight">
                Europa, Américas, Reino Unido e Moçambique ligados de raiz.
              </h2>
            </div>
            <Link
              href="/contas"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-walk-forest hover:text-walk-green"
            >
              Conhecer arquitetura de moedas
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                code: "EUR" as const,
                name: "Euro",
                region: "Zona Euro · SEPA",
                sample: "3.250,00 EUR",
              },
              {
                code: "USD" as const,
                name: "Dólar Americano",
                region: "Estados Unidos · Global",
                sample: "1.100,00 USD",
              },
              {
                code: "GBP" as const,
                name: "Libra Esterlina",
                region: "Reino Unido",
                sample: "750,00 GBP",
              },
              {
                code: "MZN" as const,
                name: "Metical Moçambicano",
                region: "Moçambique",
                sample: "42.000,00 MZN",
              },
            ].map((item) => (
              <div
                key={item.code}
                className="rounded-2xl border border-walk-border bg-white p-5 shadow-walk-xs flex flex-col justify-between"
              >
                <div className="flex items-center justify-between">
                  <CurrencyBadge currency={item.code} size="md" />
                  <span className="rounded-full bg-walk-surface-alt px-2.5 py-1 text-[11px] font-mono font-semibold text-walk-ink-secondary">
                    {item.code}
                  </span>
                </div>
                <div className="mt-5">
                  <p className="text-base font-bold text-walk-ink">{item.name}</p>
                  <p className="text-xs text-walk-ink-muted mt-0.5">{item.region}</p>
                  <p className="mt-3 pt-3 border-t border-walk-border font-mono text-sm font-semibold tabular-nums text-walk-forest">
                    Ex. demo: {item.sample}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CORE CAPABILITIES GRID */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20 sm:py-24">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-walk-green">
            Capacidades Verificadas
          </p>
          <h2 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-walk-ink">
            Construída como sistema financeiro,{" "}
            <span className="font-serif italic font-normal text-walk-forest">
              não como maquete visual.
            </span>
          </h2>
          <p className="mt-3 text-base text-walk-ink-secondary leading-relaxed">
            Cada funcionalidade apresentada abaixo está implementada com API de
            servidor, validação de dados e persistência auditável no ambiente de
            demonstração WALK.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[
            {
              icon: Wallet,
              title: "Ledger de dupla entrada",
              desc: "Os saldos derivam sempre da soma de lançamentos equilibrados em cêntimos inteiros — sem campos editáveis nem erros de ponto flutuante.",
              href: "/produto",
            },
            {
              icon: ArrowLeftRight,
              title: "Motor de câmbio com validade",
              desc: "Separação explícita entre taxa de referência, taxa WALK, comissão e valor estimado, com cotações de 60 segundos validadas no servidor.",
              href: "/contas",
            },
            {
              icon: Globe2,
              title: "Transferências idempotentes",
              desc: "Proteção contra submissões duplicadas, gestão de beneficiários, estados pendentes reconciliáveis e recibos detalhados.",
              href: "/pagamentos",
            },
            {
              icon: CreditCard,
              title: "WALK Card configurável",
              desc: "Pré-visualização 3D, cartões virtuais, bloqueio imediato, limites diários e mensais e controlos de pagamentos online e internacionais.",
              href: "/cartoes",
            },
            {
              icon: BarChart3,
              title: "Orçamentos e estatísticas reais",
              desc: "Gráficos de fluxo de caixa, despesas por categoria e comparação de períodos derivados diretamente dos teus movimentos concluídos.",
              href: "/produto",
            },
            {
              icon: ShieldCheck,
              title: "Segurança arquitetural",
              desc: "Sessões HttpOnly revogáveis por dispositivo, preparação para Passkeys WebAuthn, limitação de pedidos e registo de auditoria.",
              href: "/seguranca",
            },
          ].map((feat) => (
            <Link
              key={feat.title}
              href={feat.href}
              className="group rounded-2xl border border-walk-border bg-white p-6 shadow-walk-xs hover:border-walk-green/40 hover:shadow-walk-md transition-all"
            >
              <div className="h-11 w-11 rounded-xl bg-walk-green-soft text-walk-forest flex items-center justify-center group-hover:bg-walk-forest group-hover:text-white transition-colors">
                <feat.icon className="h-5 w-5" />
              </div>
              <h3 className="mt-5 text-lg font-bold text-walk-ink">
                {feat.title}
              </h3>
              <p className="mt-2 text-sm text-walk-ink-secondary leading-relaxed">
                {feat.desc}
              </p>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-walk-green">
                Saber mais <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* WALK CARD SHOWCASE */}
      <section className="border-y border-walk-border bg-walk-surface-alt/60 py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <HomeCardShowcase />
        </div>
      </section>

      {/* SECURITY & ARCHITECTURE BAND */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20 sm:py-24">
        <div className="rounded-3xl bg-walk-forest text-white p-8 sm:p-12 lg:p-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-5">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#7CE0AA]">
              Segurança desde a conceção
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">
              Proteção aplicada no servidor, não apenas na interface.
            </h2>
            <p className="text-sm sm:text-base text-white/75 leading-relaxed">
              Todas as mutações financeiras exigem sessão autenticada válida,
              verificação de origem CSRF, isolamento estrito por utilizador,
              validação de limites e registo em log de auditoria — sem expor
              segredos ou dados sensíveis de cartão.
            </p>
            <div className="pt-2">
              <Link
                href="/seguranca"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-walk-forest hover:bg-walk-green-soft transition-colors"
              >
                Consultar arquitetura de segurança
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-1 gap-3.5">
            {[
              {
                icon: Lock,
                title: "Sessões revogáveis por dispositivo",
                desc: "Tokens com hash SHA-256 e cookies HttpOnly. Encerra qualquer sessão remota num clique.",
              },
              {
                icon: KeyRound,
                title: "Passkeys / WebAuthn nativo",
                desc: "Suporte estruturado a credenciais biométricas do dispositivo sem simulações falsas.",
              },
              {
                icon: CheckCircle2,
                title: "Sem falsas promessas regulatórias",
                desc: "Ambiente demo claramente isolado e documentação transparente sobre requisitos KYC/AML e licenciamento.",
              },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-white/10 bg-white/5 p-4 flex items-start gap-3.5"
              >
                <div className="h-9 w-9 shrink-0 rounded-xl bg-walk-green/20 text-[#7CE0AA] flex items-center justify-center">
                  <item.icon className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">{item.title}</h3>
                  <p className="mt-0.5 text-xs text-white/70 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ SECTION */}
      <section className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 pb-20 sm:pb-24">
        <div className="text-center mb-10">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-walk-green">
            Perguntas Frequentes
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-walk-ink">
            Transparência antes de começares.
          </h2>
        </div>
        <HomeFaqAccordion />
      </section>

      {/* FINAL CTA */}
      <section className="border-t border-walk-border bg-walk-surface-alt py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 text-center space-y-5">
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-walk-ink">
            Pronto para experimentar a WALK?
          </h2>
          <p className="mx-auto max-w-xl text-sm sm:text-base text-walk-ink-secondary">
            Inicia o onboarding completo ou entra diretamente na conta de
            demonstração para testar saldos multimoeda, câmbio, transferências e
            cartões.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <Link
              href="/registar"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-walk-green px-6 text-sm font-semibold text-white hover:bg-walk-green-hover transition-colors"
            >
              Começar agora
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/entrar?demo=1"
              className="inline-flex h-12 items-center justify-center rounded-xl border border-walk-border-strong bg-white px-6 text-sm font-semibold text-walk-ink hover:bg-walk-muted transition-colors"
            >
              Aceder à conta Demo
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
