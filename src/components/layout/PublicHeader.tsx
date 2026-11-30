"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { WalkLogo } from "@/components/brand/WalkLogo";
import { cn } from "@/lib/utils";

const SECONDARY_MOBILE_LINKS = [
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

  const primaryNav = isHome
    ? [
        { href: "#funcionalidades", label: "Funcionalidades", active: false },
        { href: "#cartoes", label: "Cartões", active: false },
        { href: "#seguranca", label: "Segurança", active: false },
        { href: "/sobre", label: "Sobre", active: false },
      ]
    : [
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
        { href: "/sobre", label: "Sobre", active: pathname === "/sobre" },
      ];

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  return (
    <header
      className={cn(
        "sticky top-0 z-40 backdrop-blur-md transition-colors",
        isHome
          ? "border-b border-white/[0.05] bg-[#07140D]/84 text-white"
          : "border-b border-[#DCE2DF] bg-[#F7F8F7]/92 text-[#141716]"
      )}
    >
      <a
        href="#conteudo-principal"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-[#003328] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-[#F7F8F7]"
      >
        Saltar para o conteúdo principal
      </a>

      {/* Compact environment indicator on secondary public pages */}
      {!isHome && (
        <div className="bg-[#003328] text-[#EEF1EF]/90 text-[11px] font-medium py-1.5 px-4 text-center">
          <span className="inline-flex items-center gap-2">
            <span
              className="h-1.5 w-1.5 rounded-full bg-[#19D83F]"
              aria-hidden="true"
            />
            Ambiente de demonstração integrada WALK · Contas e movimentos com
            dados sintéticos isolados
          </span>
        </div>
      )}

      <div
        className={cn(
          "mx-auto flex items-center justify-between gap-4 px-5 sm:px-6 lg:px-8",
          isHome ? "h-[74px] max-w-[1140px]" : "h-16 max-w-7xl"
        )}
      >
        {/* Brand Logo */}
        <Link
          href="/"
          aria-label="WALK Fintech — Página inicial"
          className="flex items-center gap-2.5 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#19D83F] rounded-md"
        >
          {isHome && (
            <span
              aria-hidden="true"
              className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#19D83F] text-[#07140D]"
            >
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
                <path
                  d="M2.5 3.5L5.2 12.5L8 6.2L10.8 12.5L13.5 3.5"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
          )}
          <WalkLogo variant={isHome ? "light" : "dark"} size={isHome ? "sm" : "md"} />
          {isHome && (
            <span className="hidden sm:inline-block text-[10px] font-semibold tracking-[0.2em] uppercase text-[#A8B6AC]">
              FINTECH
            </span>
          )}
        </Link>

        {/* Centered Navigation */}
        <nav
          className={cn(
            isHome
              ? "hidden md:flex items-center gap-7"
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
                "transition-colors duration-150",
                isHome
                  ? "text-[13px] font-medium text-[#A8B6AC] hover:text-white"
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
          <div className="hidden md:flex items-center gap-3 shrink-0">
            <Link
              href="/entrar"
              className="inline-flex h-9 items-center justify-center rounded-full border border-[#19D83F] px-5 text-[13px] font-semibold text-[#19D83F] hover:bg-[#19D83F] hover:text-[#07140D] active:scale-[0.98] transition-all"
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

        {/* Mobile Menu Trigger (>=44px touch target) */}
        <button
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
            "inline-flex h-11 w-11 items-center justify-center rounded-xl border transition-colors",
            isHome
              ? "md:hidden border-white/15 bg-[#10241A]/80 text-white hover:border-[#19D83F]/60"
              : "lg:hidden border-[#DCE2DF] bg-[#F9FAF9] text-[#141716] hover:bg-[#EEF1EF]"
          )}
        >
          {mobileOpen ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Menu className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Mobile Navigation Panel */}
      {mobileOpen && (
        <div
          id="walk-public-mobile-menu"
          className={cn(
            "border-t px-5 pb-6 pt-4 shadow-walk-md",
            isHome
              ? "md:hidden border-white/[0.08] bg-[#0A1A12] text-white"
              : "lg:hidden border-[#DCE2DF] bg-[#F7F8F7] text-[#141716]"
          )}
        >
          {isHome && (
            <div className="mb-3 pb-3 border-b border-white/[0.08]">
              <p className="px-2 mb-2 text-[11px] font-medium uppercase tracking-[0.14em] text-[#A8B6AC]">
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
                    className="flex min-h-[44px] items-center rounded-xl bg-[#10241A] px-3.5 text-sm font-medium text-white hover:bg-[#173324]"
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
              isHome ? "text-[#A8B6AC]" : "text-[#69746E]"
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
                    "flex min-h-[44px] items-center rounded-xl px-3.5 text-sm font-medium transition-colors",
                    isHome
                      ? active
                        ? "bg-[#19D83F]/15 text-[#19D83F] font-semibold"
                        : "text-[#A8B6AC] hover:bg-white/[0.06] hover:text-white"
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
              isHome ? "border-white/[0.08]" : "border-[#DCE2DF]"
            )}
          >
            <Link
              href="/entrar"
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex h-12 items-center justify-center rounded-full border text-sm font-semibold transition-colors",
                isHome
                  ? "border-[#19D83F] text-[#19D83F] hover:bg-[#19D83F]/10"
                  : "border-[#C4CEC9] text-[#141716] hover:bg-[#EEF1EF]"
              )}
            >
              Aceder à conta
            </Link>
            <Link
              href="/registar"
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex h-12 items-center justify-center rounded-full text-sm font-semibold transition-colors",
                isHome
                  ? "bg-[#19D83F] text-[#07140D] hover:bg-[#22E448]"
                  : "bg-[#008542] text-[#F7F8F7] hover:bg-[#006E36]"
              )}
            >
              Começar agora
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
