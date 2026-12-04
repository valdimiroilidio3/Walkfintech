"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  CreditCard,
  Globe,
  Layers,
  ShieldCheck,
} from "lucide-react";
import { WalkLogo } from "@/components/brand/WalkLogo";
import { EditorialReveal } from "@/components/public/landing/sections/WalkBelowHeroMotion";
import { MotionSvgStroke } from "@/components/public/landing/motion/WalkMotionPrimitives";
import { WALK_MOTION } from "@/components/public/landing/motion/walk-motion-system";

const FOOTER_PLATFORM_PILLARS = [
  {
    icon: Globe,
    title: "4 Moedas",
    detail: "EUR · USD · GBP · MZN",
  },
  {
    icon: CreditCard,
    title: "Cartões WALK",
    detail: "Virtual e físico na app",
  },
  {
    icon: Layers,
    title: "Dupla entrada",
    detail: "Ledger contabilístico",
  },
  {
    icon: ShieldCheck,
    title: "Proteção ativa",
    detail: "HttpOnly · PIN · WebAuthn",
  },
] as const;

const FOOTER_COLUMNS = [
  {
    title: "Produto",
    links: [
      { href: "/cartoes", label: "Cartões WALK" },
      { href: "/contas", label: "Contas multimoeda" },
      { href: "/produto", label: "Funcionalidades" },
      { href: "/pagamentos", label: "Pagamentos" },
      { href: "/viagens", label: "Viagens e câmbio" },
      { href: "/precos", label: "Preços conceptuais" },
    ],
  },
  {
    title: "Conta & App",
    links: [
      { href: "/registar", label: "Criar conta" },
      { href: "/entrar", label: "Entrar na conta" },
      { href: "/entrar?demo=1", label: "Conta demo" },
      { href: "/entrar?next=/app", label: "Abrir aplicação" },
      { href: "/boas-vindas?replay=1", label: "Boas-vindas" },
    ],
  },
  {
    title: "Suporte",
    links: [
      { href: "/seguranca", label: "Segurança" },
      { href: "/ajuda", label: "Centro de ajuda" },
      { href: "/contacto", label: "Contacto" },
      { href: "/sobre", label: "Sobre a WALK" },
    ],
  },
  {
    title: "Privacidade & Legal",
    links: [
      { href: "/legal/privacidade", label: "Política de privacidade" },
      { href: "/legal/termos", label: "Termos de utilização" },
      { href: "/legal/regulamentar", label: "Informação regulamentar" },
    ],
  },
] as const;

export function PublicFooter() {
  return (
    <footer
      data-testid="walk-public-footer"
      className="relative w-full max-w-full overflow-x-clip border-t border-white/[0.10] bg-[#050505] text-[#A1A7A4]"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      {/* Crisp subtle WALK lime top accent hairline drawn smoothly on viewport entry */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 2"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-x-0 top-0 h-[2px] w-full"
      >
        <defs>
          <linearGradient id="walk-footer-hairline" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#050505" stopOpacity="0" />
            <stop offset="25%" stopColor="#00F58A" stopOpacity="0.45" />
            <stop offset="50%" stopColor="#B9FF00" stopOpacity="0.80" />
            <stop offset="75%" stopColor="#00F58A" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#050505" stopOpacity="0" />
          </linearGradient>
        </defs>
        <MotionSvgStroke
          d="M0 1 H1440"
          stroke="url(#walk-footer-hairline)"
          strokeWidth={2}
          duration={1.0}
        />
      </svg>

      <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8 pt-10 pb-9 sm:pt-12 sm:pb-10">
        {/* Top Modern 2-Column Desktop / Stacked Mobile Brand & Platform Showcase */}
        <EditorialReveal y={14}>
          <div className="grid grid-cols-1 gap-8 pb-8 border-b border-white/[0.08] lg:grid-cols-12 lg:items-center lg:gap-10 lg:pb-10">
          {/* Brand & Conversion Controls */}
          <div className="lg:col-span-5 space-y-4">
            <Link
              href="/"
              aria-label="WALK — Voltar ao início"
              className="inline-flex items-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9FF00]"
            >
              <WalkLogo variant="light" size="md" showMark />
            </Link>

            <p className="text-lg sm:text-xl font-bold tracking-[-0.02em] text-[#F5F7F6]">
              O teu dinheiro. O teu cartão.{" "}
              <span className="text-[#B9FF00]">O teu controlo.</span>
            </p>

            <p className="max-w-md text-sm leading-relaxed text-[#9A9F9C]">
              Plataforma fintech multimoeda para gerir contas em EUR, USD, GBP e
              MZN, cartões virtuais e físicos configuráveis e movimentos em
              ledger de dupla entrada.
            </p>

            {/* Mobile 2-column / Desktop inline conversion actions */}
            <div className="pt-1 grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-center">
              <Link
                href="/registar"
                className="group/fcta inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-full bg-[#B9FF00] px-5 text-[13.5px] font-bold text-[#050505] shadow-[0_8px_24px_rgba(185,255,0,0.18)] transition-all hover:bg-[#CAFF3B] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D8FF6B]"
              >
                <span>Obter o cartão</span>
                <ArrowUpRight
                  className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover/fcta:translate-x-0.5 group-hover/fcta:-translate-y-0.5"
                  strokeWidth={2.4}
                  aria-hidden="true"
                />
              </Link>

              <Link
                href="/entrar"
                className="inline-flex min-h-[46px] items-center justify-center rounded-full border border-[#B9FF00]/40 bg-[#111510] px-5 text-[13.5px] font-semibold text-[#B9FF00] transition-colors hover:border-[#B9FF00] hover:bg-[#B9FF00]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9FF00]"
              >
                Entrar
              </Link>

              <Link
                href="/entrar?demo=1"
                className="col-span-2 sm:col-span-1 inline-flex min-h-[44px] items-center justify-center rounded-full border border-white/[0.12] bg-[#0E100E] px-4 text-[13px] font-medium text-[#D6DDD9] transition-colors hover:border-white/[0.26] hover:text-[#F5F7F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9FF00]"
              >
                Testar conta demo
              </Link>
            </div>
          </div>

          {/* Sleek Bordered 2×2 Platform Architecture Box (verified WALK capabilities only) */}
          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-white/[0.10] bg-[#0B0D0B] p-4 sm:p-5 shadow-[0_20px_50px_rgba(0,0,0,0.55)]">
              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                {FOOTER_PLATFORM_PILLARS.map((pillar) => {
                  const Icon = pillar.icon;
                  return (
                    <div
                      key={pillar.title}
                      className="flex items-start gap-3 rounded-xl border border-white/[0.06] bg-[#111411]/90 p-3.5 transition-colors hover:border-[#B9FF00]/30"
                    >
                      <span
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#B9FF00]/22 bg-[#161B14] text-[#B9FF00]"
                        aria-hidden="true"
                      >
                        <Icon className="h-4 w-4" strokeWidth={2} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold text-[#F5F7F6] leading-tight">
                          {pillar.title}
                        </p>
                        <p className="mt-1 text-[11.5px] leading-snug text-[#8F9793]">
                          {pillar.detail}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
        </EditorialReveal>

        {/* Modern Responsive Navigation Grid: 2 Columns on Mobile/Tablet, 4 Columns on Desktop */}
        <nav
          aria-label="Navegação do rodapé"
          data-testid="walk-footer-nav-grid"
          className="mt-10 grid grid-cols-2 gap-x-6 gap-y-9 sm:gap-x-10 lg:grid-cols-4 lg:gap-8"
        >
          {FOOTER_COLUMNS.map((column, colIdx) => (
            <EditorialReveal
              key={column.title}
              delay={colIdx * WALK_MOTION.stagger.footer}
              y={10}
            >
              <div>
                <h3 className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#7D8581]">
                  {column.title}
                </h3>
                <ul className="mt-4 space-y-3 text-[14px]">
                  {column.links.map((item) => (
                    <li key={item.href + item.label}>
                      <Link
                        href={item.href}
                        className="inline-block font-medium text-[#EEF2F0] underline decoration-white/25 underline-offset-4 transition-colors hover:text-[#B9FF00] hover:decoration-[#B9FF00] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9FF00] rounded"
                      >
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </EditorialReveal>
          ))}
        </nav>

        {/* Transparency Note & Clean Copyright Strip */}
        <div className="mt-10 sm:mt-12 rounded-2xl border border-white/[0.08] bg-[#0B0D0B] px-4 py-4 sm:px-5 sm:py-4 text-xs text-[#8F9793] leading-relaxed">
          <p>
            <strong className="text-[#E4E9E6]">Nota de transparência:</strong>{" "}
            Esta instância pública e aplicacional da WALK Fintech funciona como
            ambiente de demonstração técnica integrada com dados sintéticos
            isolados. Não movimenta fundos reais, não constitui oferta bancária
            comercial nem afirma licenciamento bancário ou proteção de depósitos.
            A disponibilização futura de serviços regulados depende de
            autorização e parceiros licenciados nas jurisdições aplicáveis.
          </p>
        </div>

        <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#7D8581]">
          <p>
            © {new Date().getFullYear()} WALK Fintech. Todos os direitos
            reservados.
          </p>
          <p className="inline-flex items-center gap-2 font-mono text-[11px] text-[#9A9F9C]">
            <span
              className="h-1.5 w-1.5 rounded-full bg-[#B9FF00]"
              aria-hidden="true"
            />
            <span>EUR · USD · GBP · MZN</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
