"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, Menu, X } from "lucide-react";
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
      href: isHome ? "#como-funciona" : "/#como-funciona",
      label: "Como funciona",
      active: false,
    },
    {
      href: isHome ? "#seguranca" : "/seguranca",
      label: "Segurança",
      active: pathname === "/seguranca",
    },
    {
      href: "/precos",
      label: "Preços",
      active: pathname === "/precos",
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
    <header className="sticky top-0 z-40 border-b border-[#E3E9E6] bg-white/92 backdrop-blur-md">
      <a
        href="#conteudo-principal"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-[#003328] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
      >
        Saltar para o conteúdo principal
      </a>

      {/* Honest environment bar */}
      <div className="bg-[#003328] text-white/90 text-[11px] font-medium py-1.5 px-4 text-center">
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
          <WalkLogo variant="dark" size="md" />
        </Link>

        {/* Centered Pill Navigation (inspired by clean modern editorial layout) */}
        <nav
          className="hidden lg:flex items-center gap-0.5 rounded-full border border-[#E3E9E6] bg-[#F6F8F7]/90 px-1.5 py-1"
          aria-label="Navegação principal"
        >
          {primaryNav.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              aria-current={item.active ? "page" : undefined}
              className={cn(
                "rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors duration-150",
                item.active
                  ? "bg-white text-[#003328] font-semibold shadow-walk-xs"
                  : "text-[#4A5550] hover:text-[#0F0F0F] hover:bg-white/80"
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
            className="inline-flex h-10 items-center justify-center rounded-full px-4 text-sm font-semibold text-[#0F0F0F] hover:bg-[#F6F8F7] hover:text-[#008542] transition-colors"
          >
            Iniciar sessão
          </Link>
          <Link
            href="/registar"
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#008542] px-5 text-sm font-semibold text-white hover:bg-[#006E36] active:bg-[#005A2C] transition-colors shadow-walk-xs"
          >
            Abrir conta
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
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
          className="lg:hidden inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#E3E9E6] bg-white text-[#0F0F0F] hover:bg-[#F6F8F7] transition-colors"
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
          className="lg:hidden border-t border-[#E3E9E6] bg-white px-4 pb-6 pt-4 shadow-walk-md"
        >
          {isHome && (
            <div className="mb-3 pb-3 border-b border-[#E3E9E6]">
              <p className="px-2 mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#6C7872]">
                Nesta página
              </p>
              <nav
                className="grid grid-cols-2 gap-1.5"
                aria-label="Secções da página inicial"
              >
                {primaryNav.slice(0, 4).map((item) => (
                  <Link
                    key={item.label}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className="flex min-h-[44px] items-center rounded-xl bg-[#F6F8F7] px-3.5 text-sm font-semibold text-[#0F0F0F] hover:bg-[#E8F5EE] hover:text-[#003328]"
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>
            </div>
          )}

          <p className="px-2 mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#6C7872]">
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
                    active
                      ? "bg-[#E8F5EE] text-[#003328] font-semibold"
                      : "text-[#4A5550] hover:bg-[#F6F8F7] hover:text-[#0F0F0F]"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="mt-4 pt-4 border-t border-[#E3E9E6] grid grid-cols-2 gap-2.5">
            <Link
              href="/entrar"
              onClick={() => setMobileOpen(false)}
              className="flex h-12 items-center justify-center rounded-xl border border-[#C9D3CE] text-sm font-semibold text-[#0F0F0F] hover:bg-[#F6F8F7]"
            >
              Iniciar sessão
            </Link>
            <Link
              href="/registar"
              onClick={() => setMobileOpen(false)}
              className="flex h-12 items-center justify-center gap-1.5 rounded-xl bg-[#008542] text-sm font-semibold text-white hover:bg-[#006E36]"
            >
              Abrir conta
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
