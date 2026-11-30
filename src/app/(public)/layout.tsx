import type { ReactNode } from "react";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { PublicHeader } from "@/components/layout/PublicHeader";

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="walk-public-shell flex min-h-screen flex-col bg-[#F7F8F7] text-[#141716] overflow-x-clip">
      <PublicHeader />
      <main id="conteudo-principal" className="flex-1">
        {children}
      </main>
      <PublicFooter />
    </div>
  );
}
