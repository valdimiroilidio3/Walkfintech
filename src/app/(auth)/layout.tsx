import Link from "next/link";
import type { ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
import { WalkLogo } from "@/components/brand/WalkLogo";
import { WalkCardVisual } from "@/components/cards/WalkCardVisual";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-white">
      {/* Left Brand Editorial Panel */}
      <aside className="hidden lg:flex lg:col-span-5 walk-forest-grid text-white p-10 xl:p-14 flex-col justify-between">
        <div>
          <Link href="/" className="inline-flex items-center">
            <WalkLogo variant="light" size="md" />
          </Link>
          <p className="mt-8 text-xs font-semibold uppercase tracking-[0.18em] text-[#7CE0AA]">
            Fintech Global Multimoeda
          </p>
          <h1 className="mt-2 text-3xl xl:text-4xl font-extrabold leading-tight">
            A tua conta financeira global.
          </h1>
          <p className="mt-2 font-serif italic text-2xl text-[#7CE0AA]">
            Money without borders.
          </p>
          <p className="mt-4 text-sm text-white/75 leading-relaxed max-w-sm">
            Gerir, converter, pagar e transferir o teu dinheiro em EUR, USD, GBP e
            MZN com rigor contabilístico e controlo total.
          </p>
        </div>

        <div className="my-8 flex justify-center">
          <WalkCardVisual
            tier="walk_premium"
            material="matte_titanium"
            accent="emerald"
            holderName="WALK GLOBAL"
            last4="4821"
            expiryDisplay="09/29"
            label="CONTA MULTIMOEDA"
            compact
          />
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/5 p-4 flex items-start gap-3">
          <ShieldCheck className="h-5 w-5 text-[#7CE0AA] shrink-0 mt-0.5" />
          <p className="text-xs text-white/75 leading-relaxed">
            Sessões protegidas por cookies HttpOnly, palavras-passe com scrypt e
            ambiente de demonstração isolado com dados sintéticos.
          </p>
        </div>
      </aside>

      {/* Right Focused Form Area */}
      <main className="lg:col-span-7 flex flex-col justify-between px-4 sm:px-8 py-8 sm:py-12">
        <div className="flex items-center justify-between max-w-md w-full mx-auto lg:hidden pb-6">
          <Link href="/">
            <WalkLogo variant="dark" size="sm" />
          </Link>
          <Link
            href="/"
            className="text-xs font-semibold text-walk-ink-secondary hover:text-walk-ink"
          >
            Voltar ao início
          </Link>
        </div>

        <div className="flex-1 flex items-center justify-center">
          <div className="w-full max-w-md">{children}</div>
        </div>

        <footer className="mt-8 text-center text-xs text-walk-ink-muted">
          <div className="flex items-center justify-center gap-4">
            <Link href="/legal/privacidade" className="hover:text-walk-ink">
              Privacidade
            </Link>
            <Link href="/legal/termos" className="hover:text-walk-ink">
              Termos
            </Link>
            <Link href="/legal/regulamentar" className="hover:text-walk-ink">
              Regulamentar
            </Link>
          </div>
        </footer>
      </main>
    </div>
  );
}
