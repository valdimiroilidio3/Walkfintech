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

  const primaryNav = [
    {
      href: isHome ? "#cartoes" : "/cartoes",
      label: "Cartões",
      active: pathname === "/cartoes",
    },
    {
      href: isHome ? "#funcionalidades" : "/produto",
      label: "Funcionalidades",
      active: pathname === "/produto",
    },
    {
      href: isHome ? "#recompensas" : "/#recompensas",
      label: "Recompensas",
      active: false,
    },
    {
      href: isHome ? "#como-funciona" : "/#como-funciona",
      label: "Como funciona",
      active: false,
    },
    {
      href: isHome ? "#seguranca" : "/seguranca",
      label: "Segurança",
      active: pathname === "/seguranca",
    },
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
        "sticky top-0 z-40 border-b backdrop-blur-md transition-colors",
        isHome
          ? "border-white/10 bg-[#090E0C]/90 text-[#EEF1EF]"
          : "border-[#DCE2DF] bg-[#F7F8F7]/92 text-[#141716]"
      )}
    >
      <a
        href="#conteudo-principal"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-[#003328] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-[#F7F8F7]"
      >
        Saltar para o conteúdo principal
      </a>

      {/* Honest environment bar */}
      <div
        className={cn(
          "text-[11px] font-medium py-1.5 px-4 text-center border-b",
          isHome
            ? "bg-[#060908] text-[#EEF1EF]/75 border-white/10"
            : "bg-[#003328] text-[#EEF1EF]/90 border-transparent"
        )}
      >
        <span className="inline-flex items-center gap-2">
          <span
            className="h-1.5 w-1.5 rounded-full bg-[#22C55E]"
            aria-hidden="true"
          />
          Ambiente de demonstração integrada WALK · Contas e movimentos com dados
          sintéticos isolados
        </span>
      </div>

      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Brand Logo */}
        <Link
          href="/"
          aria-label="WALK — Página inicial"
          className="flex items-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008542] rounded-md"
        >
          <WalkLogo variant={isHome ? "light" : "dark"} size="md" />
        </Link>

        {/* Centered Navigation */}
        <nav
          className={cn(
            "hidden lg:flex items-center gap-0.5 rounded-full border px-1.5 py-1",
            isHome
              ? "border-white/12 bg-white/[0.04]"
              : "border-[#DCE2DF] bg-[#EEF1EF]/90"
          )}
          aria-label="Navegação principal"
        >
          {primaryNav.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              aria-current={item.active ? "page" : undefined}
              className={cn(
                "rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors duration-150",
                isHome
                  ? item.active
                    ? "bg-white/15 text-[#F7F8F7] font-semibold"
                    : "text-[#EEF1EF]/75 hover:text-[#F7F8F7] hover:bg-white/10"
                  : item.active
                  ? "bg-[#F9FAF9] text-[#003328] font-semibold shadow-walk-xs"
                  : "text-[#48524D] hover:text-[#141716] hover:bg-[#F9FAF9]/80"
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Right Actions */}
        <div className="hidden lg:flex items-center gap-2.5 shrink-0">
          <Link
            href="/entrar"
            className={cn(
              "inline-flex h-10 items-center justify-center rounded-full px-4 text-sm font-semibold transition-colors",
              isHome
                ? "text-[#EEF1EF]/90 hover:bg-white/10 hover:text-[#F7F8F7]"
                : "text-[#141716] hover:bg-[#EEF1EF] hover:text-[#003328]"
            )}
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
            "lg:hidden inline-flex h-11 w-11 items-center justify-center rounded-xl border transition-colors",
            isHome
              ? "border-white/15 bg-white/[0.06] text-[#EEF1EF] hover:bg-white/12"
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

      {/* Mobile Navigation Panel */}
      {mobileOpen && (
        <div
          id="walk-public-mobile-menu"
          className={cn(
            "lg:hidden border-t px-4 pb-6 pt-4 shadow-walk-md",
            isHome
              ? "border-white/10 bg-[#0B110F] text-[#EEF1EF]"
              : "border-[#DCE2DF] bg-[#F7F8F7] text-[#141716]"
          )}
        >
          {isHome && (
            <div className="mb-3 pb-3 border-b border-white/10">
              <p className="px-2 mb-2 text-xs font-medium text-[#EEF1EF]/60">
                Nesta página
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
                    className="flex min-h-[44px] items-center rounded-xl bg-white/[0.06] px-3.5 text-sm font-semibold text-[#EEF1EF] hover:bg-white/12"
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>
            </div>
          )}

          <p
            className={cn(
              "px-2 mb-2 text-xs font-medium",
              isHome ? "text-[#EEF1EF]/60" : "text-[#69746E]"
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
                        ? "bg-white/15 text-[#F7F8F7] font-semibold"
                        : "text-[#EEF1EF]/75 hover:bg-white/[0.07] hover:text-[#F7F8F7]"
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
              isHome ? "border-white/10" : "border-[#DCE2DF]"
            )}
          >
            <Link
              href="/entrar"
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex h-12 items-center justify-center rounded-xl border text-sm font-semibold transition-colors",
                isHome
                  ? "border-white/20 text-[#EEF1EF] hover:bg-white/10"
                  : "border-[#C4CEC9] text-[#141716] hover:bg-[#EEF1EF]"
              )}
            >
              Iniciar sessão
            </Link>
            <Link
              href="/registar"
              onClick={() => setMobileOpen(false)}
              className="flex h-12 items-center justify-center rounded-xl bg-[#008542] text-sm font-semibold text-[#F7F8F7] hover:bg-[#006E36]"
            >
              Abrir conta
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
