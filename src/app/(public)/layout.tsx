import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { PublicHeader } from "@/components/layout/PublicHeader";

/**
 * Public site theme — DECISION: light only.
 *
 * The marketing site is deliberately light (mineral off-white) with exactly one
 * dark exception, the landing hero at `/`. That is a brand decision, not a
 * missing feature: see `docs/walk-design-system.md` §6.
 *
 * Three things keep it true:
 *  1. `data-theme-lock="light"` — `ThemeProvider` refuses to paint dark inside it.
 *  2. the inline script below — corrects the document state before first paint,
 *     because the root theme script runs for every route.
 *  3. `viewport.themeColor` — pins the mobile browser chrome to the light canvas
 *     instead of following the OS preference (the landing overrides it to dark).
 */
const PUBLIC_LIGHT_LOCK = `(function(){try{var r=document.documentElement;r.classList.remove('dark');r.dataset.theme='light';r.style.colorScheme='light';}catch(e){}})();`;

export const viewport: Viewport = {
  themeColor: "#F7F8F7",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  other: {
    "color-scheme": "light",
  },
};

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div
      data-theme-lock="light"
      className="walk-public-shell flex min-h-screen flex-col bg-[#F7F8F7] text-[#141716] overflow-x-clip"
    >
      <script dangerouslySetInnerHTML={{ __html: PUBLIC_LIGHT_LOCK }} />
      <PublicHeader />
      <main id="conteudo-principal" className="flex-1">
        {children}
      </main>
      <PublicFooter />
    </div>
  );
}
