import Link from "next/link";
import type { ReactNode } from "react";
import { AuthBackdrop } from "@/components/auth/AuthBackdrop";
import { WalkLogo } from "@/components/brand/WalkLogo";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative isolate min-h-[100dvh] flex flex-col text-white overflow-x-clip">
      <AuthBackdrop />

      <a
        href="#auth-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-full focus:bg-[#008542] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
      >
        Saltar para o conteúdo principal
      </a>

      <header className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-2 flex items-center justify-between gap-4">
        <Link
          href="/"
          aria-label="WALK — Página inicial"
          className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#21F58A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#07130F]"
        >
          <WalkLogo variant="light" size="sm" />
        </Link>

        <nav
          aria-label="Navegação de autenticação"
          className="flex items-center gap-4 text-xs sm:text-sm font-medium text-white/70"
        >
          <Link
            href="/boas-vindas"
            className="hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#21F58A] rounded-md px-1 py-0.5"
          >
            Boas-vindas
          </Link>
          <Link
            href="/"
            className="hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#21F58A] rounded-md px-1 py-0.5"
          >
            Voltar ao site
          </Link>
        </nav>
      </header>

      <main
        id="auth-main-content"
        className="relative z-10 flex-1 flex flex-col justify-center w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-8"
      >
        {children}
      </main>

      <footer className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-center text-xs text-white/55">
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
          <Link
            href="/legal/privacidade"
            className="hover:text-white transition-colors"
          >
            Privacidade
          </Link>
          <span aria-hidden="true" className="text-white/25">
            ·
          </span>
          <Link
            href="/legal/termos"
            className="hover:text-white transition-colors"
          >
            Termos
          </Link>
          <span aria-hidden="true" className="text-white/25">
            ·
          </span>
          <Link
            href="/seguranca"
            className="hover:text-white transition-colors"
          >
            Segurança
          </Link>
        </div>
      </footer>
    </div>
  );
}
