"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, ChevronDown, Menu, X } from "lucide-react";
import { WalkBrandMark } from "@/components/brand/WalkBrandMark";
import { WalkLogo } from "@/components/brand/WalkLogo";
import { cn } from "@/lib/utils";

/** Product pages reachable from the primary navigation (previously footer-only). */
const PRODUCT_LINKS = [
  {
    href: "/contas",
    label: "Contas multimoeda",
    description: "EUR, USD, GBP e MZN na mesma conta",
  },
  {
    href: "/cartoes",
    label: "Cartões WALK",
    description: "Virtual, físico e descartável",
  },
  {
    href: "/pagamentos",
    label: "Pagamentos",
    description: "Transferências, débitos e agendamentos",
  },
  {
    href: "/viagens",
    label: "Viagens",
    description: "Câmbio com cotação validada",
  },
] as const;

const PRIMARY_LINKS = [
  { href: "/precos", label: "Preços" },
  { href: "/seguranca", label: "Segurança" },
] as const;

/** In-page sections, kept for the landing scroll experience and the mobile sheet. */
const HOME_SECTION_LINKS = [
  { href: "#funcionalidades", label: "Funcionalidades" },
  { href: "#cartoes", label: "Cartões" },
  { href: "#seguranca", label: "Segurança" },
  { href: "#como-funciona", label: "Como funciona" },
] as const;

const HOME_MOBILE_SECONDARY_LINKS = [
  { href: "/contas", label: "Contas" },
  { href: "/cartoes", label: "Cartões WALK" },
  { href: "/pagamentos", label: "Pagamentos" },
  { href: "/viagens", label: "Viagens" },
  { href: "/precos", label: "Preços" },
  { href: "/seguranca", label: "Segurança" },
  { href: "/sobre", label: "Sobre a WALK" },
  { href: "/ajuda", label: "Suporte" },
  { href: "/legal/privacidade", label: "Privacidade" },
  { href: "/legal/termos", label: "Termos" },
] as const;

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

function isPathActive(pathname: string, href: string) {
  if (href.startsWith("#")) return false;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * "Produto" disclosure: puts the product pages (Contas, Cartões, Pagamentos,
 * Viagens) in the primary navigation without adding four more top-level items.
 * The panel stays in the DOM (display toggled) so links are crawlable, and it
 * closes on Escape, outside pointer down and route change.
 */
function ProductMenu({
  tone,
  triggerClassName,
}: {
  tone: "dark" | "light";
  triggerClassName?: string;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const dark = tone === "dark";
  const active = PRODUCT_LINKS.some((item) => isPathActive(pathname, item.href));

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      triggerRef.current?.focus();
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  return (
    <div
      ref={wrapperRef}
      className="relative"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="true"
        aria-controls="walk-product-menu"
        className={cn(
          "inline-flex items-center gap-1 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2",
          dark
            ? "text-[#A1A7A4] hover:text-[#F5F7F6] focus-visible:ring-[#B9FF00]"
            : "text-[#48524D] hover:text-[#141716] focus-visible:ring-[#00F58A]",
          active && (dark ? "text-[#F5F7F6]" : "font-semibold text-[#003328]"),
          triggerClassName
        )}
      >
        Produto
        <ChevronDown
          className={cn(
            "h-3.5 w-3.5 shrink-0 transition-transform duration-150",
            open && "rotate-180"
          )}
          strokeWidth={2.2}
          aria-hidden="true"
        />
      </button>

      <div
        className={cn(
          "absolute left-1/2 top-full z-50 w-[326px] -translate-x-1/2 pt-3",
          open ? "block" : "hidden"
        )}
      >
        <div
          id="walk-product-menu"
          className={cn(
            "overflow-hidden rounded-2xl border p-1.5 shadow-walk-lg",
            dark
              ? "border-white/[0.12] bg-[#0B0E0C] text-[#F5F7F6]"
              : "border-[#DCE2DF] bg-[#FAFBF9] text-[#141716]"
          )}
        >
          {PRODUCT_LINKS.map((item) => {
            const itemActive = isPathActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                aria-current={itemActive ? "page" : undefined}
                className={cn(
                  "block rounded-xl px-3 py-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2",
                  dark
                    ? "hover:bg-white/[0.07] focus-visible:ring-[#B9FF00]"
                    : "hover:bg-[#EEF1EF] focus-visible:ring-[#00F58A]",
                  itemActive && (dark ? "bg-white/[0.07]" : "bg-[#EEF1EF]")
                )}
              >
                <span className="block text-[13px] font-semibold">
                  {item.label}
                </span>
                <span
                  className={cn(
                    "mt-0.5 block text-[11.5px] leading-snug",
                    dark ? "text-[#8F9995]" : "text-[#69746E]"
                  )}
                >
                  {item.description}
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function PublicHeader() {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const [mobileOpen, setMobileOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  // Landing page: reading progress + which section is currently on screen.
  const [scrollProgress, setScrollProgress] = useState(0);
  const [activeSection, setActiveSection] = useState("");

  useEffect(() => {
    if (!isHome) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setScrollProgress(
        max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0
      );
    };
    const schedule = () => {
      if (frame) return;
      frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [isHome]);

  useEffect(() => {
    if (!isHome || typeof IntersectionObserver === "undefined") return;
    const targets = HOME_SECTION_LINKS.map((item) =>
      document.getElementById(item.href.slice(1))
    ).filter((element): element is HTMLElement => Boolean(element));
    if (targets.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible) setActiveSection(`#${visible.target.id}`);
      },
      { rootMargin: "-35% 0px -50% 0px", threshold: [0, 0.25, 0.5, 1] }
    );

    targets.forEach((target) => observer.observe(target));
    return () => observer.disconnect();
  }, [isHome]);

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

  // Compact minimalist sticky dark header on the Home Landing Page ("/")
  if (isHome) {
    return (
      <header
        data-testid="walk-home-header"
        className="relative sticky top-0 z-40 w-full max-w-full border-b border-white/[0.08] bg-[#050505]/85 text-[#F5F7F6] backdrop-blur-md"
        style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
      >
        <a
          href="#conteudo-principal"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-full focus:bg-[#B9FF00] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-[#050505] focus:shadow-lg focus:outline-none"
        >
          Saltar para o conteúdo principal
        </a>

        <div className="mx-auto flex h-16 sm:h-[70px] w-full max-w-[1240px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          {/* Left: Official WALK logo lockup (original emblem + geometric wordmark) */}
          <Link
            href="/"
            aria-label="WALK — Página inicial"
            className="inline-flex min-h-[44px] shrink-0 items-center rounded-xl pr-1 transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9FF00]"
          >
            <WalkLogo variant="light" size="sm" showMark />
          </Link>

          {/* Center: Compact desktop navigation */}
          <nav
            aria-label="Navegação principal"
            className="hidden md:flex items-center gap-5 lg:gap-7 text-[13.5px] font-medium text-[#A1A7A4]"
          >
            <ProductMenu tone="dark" triggerClassName="px-1.5 py-1 text-[13px]" />
            {PRIMARY_LINKS.map((item) => {
              const active = isPathActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "rounded-md px-1.5 py-1 text-[13px] transition-colors hover:text-[#F5F7F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9FF00]",
                    active && "text-[#F5F7F6]"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Right: Discreet Entrar (md+) + Primary CTA "Obter o cartão" (always visible) + compact mobile menu trigger */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <Link
              href="/entrar"
              className="hidden md:inline-flex min-h-[42px] items-center rounded-lg px-2.5 text-[13px] font-medium text-[#C8D0CB] transition-colors hover:text-[#B9FF00] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9FF00]"
            >
              Entrar
            </Link>

            <Link
              href="/registar"
              className="inline-flex min-h-[40px] sm:min-h-[42px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#B9FF00] px-3.5 sm:px-5 text-[12.5px] sm:text-[13.5px] font-bold text-[#050505] shadow-[0_8px_24px_rgba(185,255,0,0.18)] transition-all duration-200 hover:bg-[#CAFF3B] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D8FF6B] focus-visible:ring-offset-2 focus-visible:ring-offset-[#050505]"
            >
              <span>Obter o cartão</span>
              <ArrowUpRight
                className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0"
                strokeWidth={2.4}
                aria-hidden="true"
              />
            </Link>

            {/* Compact mobile menu button for secondary links only */}
            <button
              ref={triggerRef}
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-expanded={mobileOpen}
              aria-controls="walk-home-mobile-menu"
              aria-label={
                mobileOpen
                  ? "Fechar menu de navegação"
                  : "Abrir menu de navegação"
              }
              className="inline-flex md:hidden h-10 w-10 min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/[0.12] bg-[#101210] text-[#F5F7F6] transition-colors hover:border-[#B9FF00]/50 hover:text-[#B9FF00] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9FF00]"
            >
              {mobileOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Reading progress — the landing is long, so the header now shows position */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-[2px] overflow-hidden bg-white/[0.06]"
        >
          <div
            data-testid="walk-home-scroll-progress"
            className="h-full w-full origin-left bg-[#B9FF00]"
            style={{ transform: `scaleX(${scrollProgress})` }}
          />
        </div>

        {/* Compact Accessible Mobile Drawer for Secondary Links & Account Access */}
        {mobileOpen && (
          <div
            id="walk-home-mobile-menu"
            role="dialog"
            aria-label="Menu de navegação móvel"
            className="md:hidden border-t border-white/[0.08] bg-[#0A0C0A]/98 px-4 pb-5 pt-4 shadow-[0_24px_56px_rgba(0,0,0,0.72)] backdrop-blur-lg"
            style={{ paddingBottom: "max(1.25rem, env(safe-area-inset-bottom, 0px))" }}
          >
            {/* Dedicated Returning-User & Demo Access Bar inside Mobile Menu */}
            <div className="mb-3.5 grid grid-cols-2 gap-2.5">
              <Link
                href="/entrar"
                onClick={() => setMobileOpen(false)}
                className="flex min-h-[46px] items-center justify-center rounded-xl border border-[#B9FF00]/45 bg-[#121710] px-3.5 text-sm font-semibold text-[#B9FF00] transition-colors hover:border-[#B9FF00] hover:bg-[#B9FF00] hover:text-[#050505] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9FF00]"
              >
                Entrar
              </Link>
              <Link
                href="/entrar?demo=1"
                onClick={() => setMobileOpen(false)}
                className="flex min-h-[46px] items-center justify-center rounded-xl border border-white/[0.12] bg-[#141714] px-3.5 text-sm font-semibold text-[#F5F7F6] transition-colors hover:border-white/[0.26] hover:bg-[#1E211E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9FF00]"
              >
                Conta demo
              </Link>
            </div>

            {/* In-page sections: the header now leads with pages, so keep the
                landing's own anchors reachable and mark the one on screen. */}
            <p className="px-1 mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#A1ADA7]">
              Nesta página
            </p>
            <nav
              aria-label="Secções da página inicial"
              className="mb-4 grid grid-cols-2 gap-2"
            >
              {HOME_SECTION_LINKS.map((item) => {
                const active = activeSection === item.href;
                return (
                  <Link
                    key={item.href}
                    href={isHome ? item.href : `/${item.href}`}
                    onClick={() => setMobileOpen(false)}
                    aria-current={active ? "true" : undefined}
                    className={cn(
                      "flex min-h-[44px] items-center rounded-xl border px-3.5 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9FF00]",
                      active
                        ? "border-[#B9FF00]/45 bg-[#B9FF00]/10 text-[#B9FF00]"
                        : "border-white/[0.07] bg-[#121512] text-[#D6DDD9] hover:border-[#B9FF00]/40 hover:text-[#B9FF00]"
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <p className="px-1 mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#A1ADA7]">
              Explorar WALK
            </p>
            <nav
              aria-label="Links secundários de navegação"
              className="grid grid-cols-2 gap-2"
            >
              {HOME_MOBILE_SECONDARY_LINKS.map((item) => (
                <Link
                  key={item.href + item.label}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="flex min-h-[44px] items-center rounded-xl border border-white/[0.07] bg-[#121512] px-3.5 text-[13.5px] font-medium text-[#D6DDD9] transition-colors hover:border-[#B9FF00]/40 hover:text-[#B9FF00] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9FF00]"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>
        )}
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
          <ProductMenu
            tone="light"
            triggerClassName="rounded-full px-3.5 py-1.5 text-sm"
          />
          {PRIMARY_LINKS.map((item) => {
            const active = isPathActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F58A]",
                  active
                    ? "bg-[#F9FAF9] font-semibold text-[#003328] shadow-walk-xs"
                    : "font-medium text-[#48524D] hover:bg-[#F9FAF9]/80 hover:text-[#141716]"
                )}
              >
                {item.label}
              </Link>
            );
          })}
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
                {HOME_SECTION_LINKS.map((item) => {
                  const active = activeSection === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={isHome ? item.href : `/${item.href}`}
                      onClick={() => setMobileOpen(false)}
                      aria-current={active ? "true" : undefined}
                      className={cn(
                        "flex min-h-[44px] items-center rounded-xl border px-3.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F58A]",
                        active
                          ? "border-[#00F58A]/45 bg-[#00F58A]/12 text-[#00F58A]"
                          : "border-[rgba(160,255,205,0.10)] bg-[#0B1A15] text-[#F5F8F6] hover:border-[#00F58A]/40 hover:text-[#A2FFC9]"
                      )}
                    >
                      {item.label}
                    </Link>
                  );
                })}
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
