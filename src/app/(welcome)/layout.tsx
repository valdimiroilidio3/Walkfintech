import type { ReactNode } from "react";
import Link from "next/link";
import { WalkLogo } from "@/components/brand/WalkLogo";

export default function WelcomeLayout({ children }: { children: ReactNode }) {
  return (
    <div
      className="relative flex min-h-[100dvh] w-full flex-col overflow-x-clip bg-[#F7F8F7] text-[#141716] selection:bg-[#003328] selection:text-[#F7F8F7]"
      style={{
        paddingTop: "env(safe-area-inset-top, 0px)",
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
      }}
    >
      {/* Accessible skip link */}
      <a
        href="#welcome-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-[#003328] focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-[#F7F8F7] focus:shadow-lg focus:outline-none"
      >
        Saltar para o conteúdo principal
      </a>

      {/* Minimal editorial header */}
      <header className="relative z-10 w-full">
        <div className="mx-auto flex h-14 max-w-[1200px] items-center justify-between px-5 sm:h-16 sm:px-8 lg:h-20 lg:px-12">
          <Link
            href="/boas-vindas"
            aria-label="WALK Fintech — Boas-vindas"
            className="inline-flex min-h-[44px] items-center rounded-xl transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#003328] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F7F8F7]"
          >
            <WalkLogo variant="dark" size="sm" className="sm:hidden" />
            <WalkLogo variant="dark" size="md" className="hidden sm:inline-flex" />
          </Link>

          <nav
            aria-label="Acesso rápido"
            className="flex items-center gap-1.5 sm:gap-2"
          >
            <Link
              href="/entrar?demo=1"
              className="inline-flex min-h-[40px] items-center rounded-full border border-[#DCE2DF] bg-[#FFFFFF] px-3.5 text-[13px] font-semibold text-[#003328] transition-colors hover:border-[#008542]/45 hover:bg-[#E9EFEA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#003328] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F7F8F7]"
            >
              Demo
            </Link>
            <Link
              href="/entrar"
              className="inline-flex min-h-[40px] items-center rounded-full px-3.5 text-[13px] font-semibold text-[#141716] transition-colors hover:bg-[#ECEFED] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#003328] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F7F8F7]"
            >
              Entrar
            </Link>
          </nav>
        </div>
      </header>

      {/* Main viewport-balanced onboarding stage */}
      <main id="welcome-main" className="relative z-10 flex flex-1 flex-col">
        {children}
      </main>

      {/* Discreet legal footer */}
      <footer className="relative z-10 w-full">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-4 px-5 py-3 text-[11px] text-[#69746E] sm:px-8 sm:py-4 sm:text-xs lg:px-12">
          <span>WALK Fintech</span>
          <div className="flex items-center gap-4">
            <Link
              href="/legal/privacidade"
              className="rounded px-1 py-0.5 transition-colors hover:text-[#141716] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#003328]"
            >
              Privacidade
            </Link>
            <Link
              href="/legal/termos"
              className="rounded px-1 py-0.5 transition-colors hover:text-[#141716] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#003328]"
            >
              Termos
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
