"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/primitives";
import { WalkLogo } from "@/components/brand/WalkLogo";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log generic client boundary error without leaking secrets
    console.error("WALK boundary error:", error.digest || error.name);
  }, [error]);

  return (
    <div className="min-h-screen bg-walk-surface-alt flex flex-col items-center justify-center p-6 text-center space-y-5">
      <WalkLogo variant="dark" size="md" />
      <h1 className="text-2xl font-extrabold text-walk-ink">
        Ocorreu um erro inesperado
      </h1>
      <p className="max-w-md text-sm text-walk-ink-secondary">
        Não foi possível concluir a renderização desta página. Os teus saldos e
        registos no servidor permanecem intactos.
      </p>
      <Button onClick={reset}>Tentar novamente</Button>
    </div>
  );
}
