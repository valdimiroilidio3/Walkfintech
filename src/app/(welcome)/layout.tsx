import type { ReactNode } from "react";
import Link from "next/link";
import { WalkLogo } from "@/components/brand/WalkLogo";

export default function WelcomeLayout({ children }: { children: ReactNode }) {
  return (
    <div
      className="relative isolate flex min-h-[100dvh] w-full flex-col overflow-x-clip bg-[#050807] text-[#FFFFFF] selection:bg-[#B9FF00] selection:text-[#050807]"
      style={{
        paddingTop: "env(safe-area-inset-top, 0px)",
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
      }}
    >
      {/* Controlled WALK dark-emerald ambient lighting inspired by Reference Image 1 */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background:
            "radial-gradient(ellipse 75% 48% at 15% 18%, rgba(8, 122, 75, 0.34) 0%, rgba(7, 91, 60, 0.14) 42%, rgba(5, 8, 7, 0) 75%), radial-gradient(ellipse 68% 45% at 88% 82%, rgba(7, 91, 60, 0.32) 0%, rgba(5, 8, 7, 0) 72%)",
        }}
      />

      <a
        href="#welcome-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-[#B9FF00] focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-[#050807] focus:shadow-lg focus:outline-none"
      >
        Saltar para o conteúdo principal
      </a>

      <header className="relative z-10 w-full">
        <div className="mx-auto flex h-14 max-w-[1160px] items-center justify-between px-5 sm:h-16 sm:px-8 lg:h-20 lg:px-12">
          <Link
            href="/boas-vindas?replay=1"
            aria-label="WALK Fintech — Boas-vindas"
            className="inline-flex min-h-[44px] items-center rounded-xl transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9FF00] focus-visible:ring-offset-2 focus-visible:ring-offset-[#050807]"
          >
            <WalkLogo variant="light" size="sm" className="sm:hidden" />
            <WalkLogo variant="light" size="md" className="hidden sm:inline-flex" />
          </Link>

          <nav aria-label="Acesso rápido" className="flex items-center gap-2">
            <Link
              href="/entrar?demo=1"
              className="inline-flex min-h-[40px] items-center rounded-full border border-white/15 bg-white/[0.06] px-3.5 text-[13px] font-semibold text-white/90 transition-colors hover:border-white/30 hover:bg-white/[0.12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9FF00]"
            >
              Demo
            </Link>
            <Link
              href="/entrar"
              className="inline-flex min-h-[40px] items-center rounded-full px-3.5 text-[13px] font-semibold text-white/80 transition-colors hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9FF00]"
            >
              Saltar
            </Link>
          </nav>
        </div>
      </header>

      <main id="welcome-main" className="relative z-10 flex flex-1 flex-col">
        {children}
      </main>

      <footer className="relative z-10 w-full">
        <div className="mx-auto flex max-w-[1160px] items-center justify-between gap-4 px-5 py-3 text-[11px] text-white/55 sm:px-8 sm:py-4 sm:text-xs lg:px-12">
          <span>WALK Fintech</span>
          <div className="flex items-center gap-4">
            <Link
              href="/legal/privacidade"
              className="rounded px-1 py-0.5 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9FF00]"
            >
              Privacidade
            </Link>
            <Link
              href="/legal/termos"
              className="rounded px-1 py-0.5 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9FF00]"
            >
              Termos
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
