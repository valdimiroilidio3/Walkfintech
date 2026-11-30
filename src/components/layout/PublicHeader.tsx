"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { WalkBrandMark } from "@/components/brand/WalkBrandMark";
import { WalkLogo } from "@/components/brand/WalkLogo";
import { cn } from "@/lib/utils";

const SECONDARY_MOBILE_LINKS = [
  { href: "/boas-vindas?replay=1", label: "Boas-vindas" },
  { href: "/", label: "Voltar ao site" },
  { href: "/contas", label: "Contas multimoeda" },
  { href: "/cartoes", label: "Cartões WALK" },
  { href: "/produto", label: "Produto" },
  { href: "/pagamentos", label: "Pagamentos" },
  { href: "/viagens", label: "Viagens" },
  { href: "/precos", label: "Preços" },
  { href: "/seguranca", label: "Segurança" },
  { href: "/ajuda", label: "Ajuda" },
  { href: "/sobre", label: "Sobre a WALK" },
  { href: "/contacto", label: "Contacto" },
];

export function PublicHeader() {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const [mobileOpen, setMobileOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const primaryNav = isHome
    ? [
        { href: "/boas-vindas?replay=1", label: "Boas-vindas", active: false },
        { href: "#funcionalidades", label: "Funcionalidades", active: false },
        { href: "#cartoes", label: "Cartões", active: false },
        { href: "#seguranca", label: "Segurança", active: false },
        { href: "/sobre", label: "Sobre", active: false },
        { href: "/", label: "Voltar ao site", active: true },
      ]
    : [
        { href: "/boas-vindas?replay=1", label: "Boas-vindas", active: false },
        { href: "/cartoes", label: "Cartões", active: pathname === "/cartoes" },
        {
          href: "/produto",
          label: "Funcionalidades",
          active: pathname === "/produto",
        },
        { href: "/contas", label: "Contas", active: pathname === "/contas" },
        {
          href: "/seguranca",
          label: "Segurança",
          active: pathname === "/seguranca",
        },
        { href: "/", label: "Voltar ao site", active: false },
      ];

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  // Minimalist editorial dark header exclusively on the Home Landing Page ("/")
  if (isHome) {
    return (
      <header
        data-testid="walk-home-header"
        className="sticky top-0 z-40 w-full max-w-full border-b border-white/[0.06] bg-[#080908]/95 text-[#F5F7F6] backdrop-blur-md"
        style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
      >
        <a
          href="#conteudo-principal"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-full focus:bg-[#B9F52F] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-[#080908] focus:shadow-lg focus:outline-none"
        >
          Saltar para o conteúdo principal
        </a>

        <div className="mx-auto flex h-[72px] sm:h-[82px] w-full max-w-[1200px] items-center justify-between gap-2.5 sm:gap-4 px-4 sm:px-8 lg:px-10">
          {/* Top-left: Official WALK icon ONLY — zero text beside the logo */}
          <Link
            href="/"
            aria-label="WALK — Página inicial"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9F52F]"
          >
            <WalkBrandMark variant="negative" size={32} decorative />
          </Link>

          {/* Center desktop links matching editorial reference */}
          <nav
            aria-label="Navegação principal"
            className="hidden md:flex items-center gap-7 lg:gap-9 text-[13px] font-medium text-[#C8D0CB]"
          >
            <Link
              href="#funcionalidades"
              className="rounded-md py-1 transition-colors hover:text-[#F5F7F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9F52F]"
            >
              Funcionalidades
            </Link>
            <Link
              href="#como-funciona"
              className="rounded-md py-1 transition-colors hover:text-[#F5F7F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9F52F]"
            >
              Como funciona
            </Link>
            <Link
              href="#seguranca"
              className="rounded-md py-1 transition-colors hover:text-[#F5F7F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9F52F]"
            >
              Segurança
            </Link>
            <Link
              href="/ajuda"
              className="rounded-md py-1 transition-colors hover:text-[#F5F7F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9F52F]"
            >
              Suporte
            </Link>
          </nav>

          {/* Top-right: Entrar + Outlined lime-bordered "Obter o meu cartão ↗" */}
          <div className="flex items-center gap-2.5 sm:gap-5 shrink-0">
            <Link
              href="/entrar"
              className="inline-flex min-h-[44px] items-center rounded-lg px-2 text-[13px] font-semibold whitespace-nowrap text-[#E2E7E4] transition-colors hover:text-[#B9F52F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9F52F]"
            >
              Entrar
            </Link>
            <Link
              href="/registar"
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#B9F52F]/70 bg-transparent px-3 sm:px-5 text-[12px] sm:text-sm font-semibold text-[#F5F7F6] transition-all duration-200 hover:border-[#B9F52F] hover:bg-[#B9F52F]/10 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9F52F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#080908]"
            >
              <span>Obter o meu cartão</span>
              <ArrowUpRight
                className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-[#B9F52F]"
                aria-hidden="true"
              />
            </Link>
          </div>
        </div>
      </header>
    );
  }

  return (
    <header
      className="sticky top-0 z-40 border-b border-[#DCE2DF] bg-[#F7F8F7]/92 text-[#141716] backdrop-blur-md transition-colors"
      style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
    >
      <a
        href="#conteudo-principal"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-full focus:bg-[#00F58A] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-[#020806] focus:shadow-lg focus:outline-none"
      >
        Saltar para o conteúdo principal
      </a>

      {/* Compact environment indicator on secondary public pages */}
      {!isHome && (
        <div className="bg-[#003328] text-[#EEF1EF]/90 text-[11px] font-medium py-1.5 px-4 text-center">
          <span className="inline-flex items-center gap-2">
            <span
              className="h-1.5 w-1.5 rounded-full bg-[#00F58A]"
              aria-hidden="true"
            />
            Ambiente de demonstração integrada WALK · Contas e movimentos com
            dados sintéticos isolados
          </span>
        </div>
      )}

      <div
        className={cn(
          "mx-auto flex items-center justify-between gap-3 px-4 sm:px-6 lg:px-8",
          isHome ? "h-[66px] sm:h-[74px] max-w-[1200px]" : "h-16 max-w-7xl"
        )}
      >
        {/* Official WALK Brand Logo (preserved without arbitrary redesign) */}
        <Link
          href="/"
          aria-label="WALK Fintech — Página inicial"
          className="flex items-center gap-2.5 shrink-0 rounded-lg py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F58A]"
        >
          <WalkBrandMark
            variant={isHome ? "avatar" : "primary"}
            size={isHome ? 28 : 28}
            decorative
          />
          <WalkLogo
            variant={isHome ? "light" : "dark"}
            size={isHome ? "sm" : "md"}
            showMark={false}
          />
          {isHome && (
            <span className="hidden sm:inline-block text-[10px] font-semibold tracking-[0.2em] uppercase text-[#A1ADA7]">
              FINTECH
            </span>
          )}
        </Link>

        {/* Minimalist Desktop Navigation */}
        <nav
          className={cn(
            isHome
              ? "hidden md:flex items-center gap-4 lg:gap-6"
              : "hidden lg:flex items-center gap-0.5 rounded-full border border-[#DCE2DF] bg-[#EEF1EF]/90 px-1.5 py-1"
          )}
          aria-label="Navegação principal"
        >
          {primaryNav.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              aria-current={item.active ? "page" : undefined}
              className={cn(
                "transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F58A] rounded-md",
                isHome
                  ? item.active
                    ? "px-1.5 py-1 text-[13px] font-semibold text-[#F5F8F6]"
                    : "px-1.5 py-1 text-[13px] font-medium text-[#A1ADA7] hover:text-[#F5F8F6]"
                  : item.active
                  ? "rounded-full px-3.5 py-1.5 text-sm bg-[#F9FAF9] text-[#003328] font-semibold shadow-walk-xs"
                  : "rounded-full px-3.5 py-1.5 text-sm font-medium text-[#48524D] hover:text-[#141716] hover:bg-[#F9FAF9]/80"
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Right Action(s) */}
        {isHome ? (
          <div className="hidden md:flex items-center gap-2.5 shrink-0">
            <Link
              href="/entrar"
              className="inline-flex h-10 items-center justify-center rounded-full border border-[rgba(160,255,205,0.34)] bg-[#06130F] px-5 text-[13px] font-semibold text-[#00F58A] hover:border-[#00F58A] hover:bg-[#00F58A] hover:text-[#020806] active:scale-[0.98] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F58A]"
            >
              Aceder à conta
            </Link>
          </div>
        ) : (
          <div className="hidden lg:flex items-center gap-2.5 shrink-0">
            <Link
              href="/entrar"
              className="inline-flex h-10 items-center justify-center rounded-full px-4 text-sm font-semibold text-[#141716] hover:bg-[#EEF1EF] hover:text-[#003328] transition-colors"
            >
              Iniciar sessão
            </Link>
            <Link
              href="/registar"
              className="inline-flex h-10 items-center justify-center rounded-full bg-[#008542] px-5 text-sm font-semibold text-[#F7F8F7] hover:bg-[#006E36] active:bg-[#005A2C] transition-colors shadow-walk-xs"
            >
              Abrir conta
            </Link>
          </div>
        )}

        {/* Mobile Actions: discreet quick link + >=44px accessible Menu trigger */}
        <div className={cn("flex items-center gap-2", isHome ? "md:hidden" : "lg:hidden")}>
          {isHome && (
            <Link
              href="/boas-vindas?replay=1"
              className="inline-flex min-h-[40px] items-center rounded-full border border-[rgba(160,255,205,0.16)] bg-[#06130F] px-3 text-xs font-medium text-[#A1ADA7] hover:border-[#00F58A]/45 hover:text-[#F5F8F6] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F58A]"
            >
              Boas-vindas
            </Link>
          )}
          <button
            ref={triggerRef}
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-expanded={mobileOpen}
            aria-controls="walk-public-mobile-menu"
            aria-label={
              mobileOpen
                ? "Fechar menu de navegação"
                : "Abrir menu de navegação"
            }
            className={cn(
              "inline-flex h-11 w-11 items-center justify-center rounded-xl border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F58A]",
              isHome
                ? "border-[rgba(160,255,205,0.18)] bg-[#0B1A15] text-[#F5F8F6] hover:border-[#00F58A]/60"
                : "border-[#DCE2DF] bg-[#F9FAF9] text-[#141716] hover:bg-[#EEF1EF]"
            )}
          >
            {mobileOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Accessible Mobile Navigation Drawer */}
      {mobileOpen && (
        <div
          id="walk-public-mobile-menu"
          role="dialog"
          aria-label="Menu de navegação móvel"
          className={cn(
            "border-t px-4 pb-6 pt-4 shadow-walk-md",
            isHome
              ? "md:hidden border-[rgba(160,255,205,0.14)] bg-[#06130F] text-[#F5F8F6]"
              : "lg:hidden border-[#DCE2DF] bg-[#F7F8F7] text-[#141716]"
          )}
        >
          {isHome && (
            <div className="mb-3 pb-3 border-b border-[rgba(160,255,205,0.12)]">
              <p className="px-2 mb-2 text-[11px] font-medium uppercase tracking-[0.14em] text-[#A1ADA7]">
                Navegação
              </p>
              <nav
                className="grid grid-cols-2 gap-1.5"
                aria-label="Secções da página inicial"
              >
                {primaryNav.map((item) => (
                  <Link
                    key={item.label}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className="flex min-h-[44px] items-center rounded-xl border border-[rgba(160,255,205,0.10)] bg-[#0B1A15] px-3.5 text-sm font-medium text-[#F5F8F6] hover:border-[#00F58A]/40 hover:text-[#A2FFC9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F58A]"
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>
            </div>
          )}

          <p
            className={cn(
              "px-2 mb-2 text-[11px] font-medium uppercase tracking-[0.14em]",
              isHome ? "text-[#A1ADA7]" : "text-[#69746E]"
            )}
          >
            Explorar WALK
          </p>
          <nav
            className="grid grid-cols-2 gap-1.5"
            aria-label="Navegação móvel"
          >
            {SECONDARY_MOBILE_LINKS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-h-[44px] items-center rounded-xl px-3.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F58A]",
                    isHome
                      ? active
                        ? "bg-[#00F58A]/14 text-[#00F58A] font-semibold"
                        : "text-[#A1ADA7] hover:bg-white/[0.06] hover:text-[#F5F8F6]"
                      : active
                      ? "bg-[#E5EAE7] text-[#141716] font-semibold"
                      : "text-[#48524D] hover:bg-[#EEF1EF] hover:text-[#141716]"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div
            className={cn(
              "mt-4 pt-4 border-t grid grid-cols-2 gap-2.5",
              isHome
                ? "border-[rgba(160,255,205,0.12)]"
                : "border-[#DCE2DF]"
            )}
          >
            <Link
              href="/entrar"
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex min-h-[48px] items-center justify-center rounded-full border text-sm font-semibold transition-colors",
                isHome
                  ? "border-[rgba(160,255,205,0.28)] bg-[#0B1A15] text-[#F5F8F6] hover:border-[#00F58A]"
                  : "border-[#C4CEC9] text-[#141716] hover:bg-[#EEF1EF]"
              )}
            >
              Já tenho conta
            </Link>
            <Link
              href="/registar"
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex min-h-[48px] items-center justify-center rounded-full text-sm font-semibold transition-colors",
                isHome
                  ? "bg-[#00F58A] text-[#020806] hover:bg-[#18FF9A]"
                  : "bg-[#008542] text-[#F7F8F7] hover:bg-[#006E36]"
              )}
            >
              Criar conta
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
