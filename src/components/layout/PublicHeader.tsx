"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Menu, X } from "lucide-react";
import { WalkLogo } from "@/components/brand/WalkLogo";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/produto", label: "Produto" },
  { href: "/contas", label: "Contas" },
  { href: "/cartoes", label: "Cartões" },
  { href: "/pagamentos", label: "Pagamentos" },
  { href: "/viagens", label: "Viagens" },
  { href: "/seguranca", label: "Segurança" },
  { href: "/precos", label: "Preços" },
  { href: "/ajuda", label: "Ajuda" },
];

export function PublicHeader() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-walk-border bg-white/95 backdrop-blur-md">
      {/* Subtle honest environment strip */}
      <div className="bg-walk-forest text-white/90 text-[11px] font-medium py-1.5 px-4 text-center">
        <span className="inline-flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full bg-walk-green" />
          Ambiente de demonstração integrada WALK · Operações isoladas com dados sintéticos
        </span>
      </div>

      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Link href="/" className="flex items-center focus-visible:rounded-md">
            <WalkLogo variant="dark" size="md" />
          </Link>

          <nav className="hidden lg:flex items-center gap-1" aria-label="Navegação principal">
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "px-3 py-2 text-sm font-medium rounded-lg transition-colors",
                    active
                      ? "text-walk-forest bg-walk-green-soft font-semibold"
                      : "text-walk-ink-secondary hover:text-walk-ink hover:bg-walk-surface-alt"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="hidden lg:flex items-center gap-3">
          <Link
            href="/entrar"
            className="px-4 py-2 text-sm font-semibold text-walk-ink hover:text-walk-green transition-colors"
          >
            Iniciar sessão
          </Link>
          <Link
            href="/registar"
            className="inline-flex items-center gap-1.5 rounded-xl bg-walk-green px-4 py-2.5 text-sm font-semibold text-white hover:bg-walk-green-hover transition-colors shadow-walk-xs"
          >
            Criar conta
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-expanded={mobileOpen}
          aria-label="Abrir menu de navegação"
          className="lg:hidden rounded-xl p-2 text-walk-ink hover:bg-walk-surface-alt"
        >
          {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {/* Mobile Menu */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-walk-border bg-white px-4 pb-6 pt-3 shadow-walk-md">
          <nav className="grid grid-cols-2 gap-1.5" aria-label="Navegação móvel">
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "px-3 py-2.5 text-sm font-medium rounded-xl",
                    active
                      ? "bg-walk-green-soft text-walk-forest font-semibold"
                      : "text-walk-ink-secondary hover:bg-walk-surface-alt"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
            <Link
              href="/sobre"
              onClick={() => setMobileOpen(false)}
              className="px-3 py-2.5 text-sm font-medium rounded-xl text-walk-ink-secondary hover:bg-walk-surface-alt"
            >
              Sobre a WALK
            </Link>
            <Link
              href="/contacto"
              onClick={() => setMobileOpen(false)}
              className="px-3 py-2.5 text-sm font-medium rounded-xl text-walk-ink-secondary hover:bg-walk-surface-alt"
            >
              Contacto
            </Link>
          </nav>

          <div className="mt-4 pt-4 border-t border-walk-border grid grid-cols-2 gap-2.5">
            <Link
              href="/entrar"
              onClick={() => setMobileOpen(false)}
              className="flex h-11 items-center justify-center rounded-xl border border-walk-border-strong text-sm font-semibold text-walk-ink"
            >
              Iniciar sessão
            </Link>
            <Link
              href="/registar"
              onClick={() => setMobileOpen(false)}
              className="flex h-11 items-center justify-center rounded-xl bg-walk-green text-sm font-semibold text-white"
            >
              Criar conta
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
