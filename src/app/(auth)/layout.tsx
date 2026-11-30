import Link from "next/link";
import type { ReactNode } from "react";
import { WalkLogo } from "@/components/brand/WalkLogo";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-[100dvh] flex flex-col bg-walk-canvas text-walk-ink">
      <header className="w-full max-w-[420px] mx-auto px-5 pt-6 flex items-center justify-between">
        <Link href="/" aria-label="WALK — Página inicial">
          <WalkLogo variant="auto" size="sm" />
        </Link>
      </header>

      <main className="flex-1 flex flex-col w-full max-w-[420px] mx-auto px-5 py-4">
        {children}
      </main>

      <footer className="w-full max-w-[420px] mx-auto px-5 pb-6 pt-3 text-center text-xs text-walk-ink-muted">
        <div className="flex items-center justify-center gap-4">
          <Link
            href="/legal/privacidade"
            className="hover:text-walk-ink transition-colors"
          >
            Privacidade
          </Link>
          <span aria-hidden="true">·</span>
          <Link
            href="/legal/termos"
            className="hover:text-walk-ink transition-colors"
          >
            Termos
          </Link>
        </div>
      </footer>
    </div>
  );
}
