import Link from "next/link";
import type { ReactNode } from "react";
import { WalkLogo } from "@/components/brand/WalkLogo";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div
      className="relative isolate flex min-h-[100dvh] w-full flex-col overflow-x-clip bg-[#FFFFFF] text-[#050807] selection:bg-[#075B3C] selection:text-[#FFFFFF] sm:bg-[#F5F7F6]"
      style={{
        paddingTop: "env(safe-area-inset-top, 0px)",
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
      }}
    >
      <a
        href="#auth-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-full focus:bg-[#075B3C] focus:px-4 py-2 focus:text-xs focus:font-semibold focus:text-[#FFFFFF] focus:shadow-lg focus:outline-none"
      >
        Saltar para o conteúdo principal
      </a>

      <header className="relative z-10 mx-auto hidden w-full max-w-5xl items-center justify-between gap-4 px-5 pb-2 pt-5 sm:flex sm:px-8">
        <Link
          href="/"
          aria-label="WALK — Página inicial"
          className="inline-flex min-h-[40px] items-center rounded-xl transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#075B3C] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F5F7F6]"
        >
          <WalkLogo variant="dark" size="sm" />
        </Link>

        <nav
          aria-label="Navegação de autenticação"
          className="flex items-center gap-4 text-xs font-medium text-[#5B6660] sm:text-sm"
        >
          <Link
            href="/boas-vindas?replay=1"
            className="rounded-lg px-2 py-1 transition-colors hover:text-[#050807] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#075B3C]"
          >
            Boas-vindas
          </Link>
          <Link
            href="/"
            className="rounded-lg px-2 py-1 transition-colors hover:text-[#050807] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#075B3C]"
          >
            Voltar ao site
          </Link>
        </nav>
      </header>

      <main
        id="auth-main-content"
        className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-4 py-4 sm:px-6 sm:py-8"
      >
        {children}
      </main>

      <footer className="relative z-10 mx-auto w-full max-w-5xl px-4 pb-5 pt-2 text-center text-xs text-[#6B7670] sm:px-6">
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
          <Link
            href="/legal/privacidade"
            className="rounded px-1 py-0.5 transition-colors hover:text-[#050807] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#075B3C]"
          >
            Privacidade
          </Link>
          <span aria-hidden="true" className="text-[#C7D1CC]">
            ·
          </span>
          <Link
            href="/legal/termos"
            className="rounded px-1 py-0.5 transition-colors hover:text-[#050807] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#075B3C]"
          >
            Termos
          </Link>
          <span aria-hidden="true" className="text-[#C7D1CC]">
            ·
          </span>
          <Link
            href="/seguranca"
            className="rounded px-1 py-0.5 transition-colors hover:text-[#050807] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#075B3C]"
          >
            Segurança
          </Link>
        </div>
      </footer>
    </div>
  );
}
