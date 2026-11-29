import Link from "next/link";
import { WalkLogo } from "@/components/brand/WalkLogo";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-walk-surface-alt flex flex-col items-center justify-center p-6 text-center space-y-5">
      <WalkLogo variant="dark" size="md" />
      <h1 className="text-4xl font-extrabold text-walk-ink">Página não encontrada</h1>
      <p className="max-w-md text-sm text-walk-ink-secondary">
        O endereço que procuras não existe ou foi movido. Podes regressar à página
        inicial ou aceder à tua conta WALK.
      </p>
      <div className="flex gap-3">
        <Link
          href="/"
          className="inline-flex h-11 items-center rounded-xl bg-walk-green px-5 text-sm font-semibold text-white hover:bg-walk-green-hover"
        >
          Ir para o início
        </Link>
        <Link
          href="/app"
          className="inline-flex h-11 items-center rounded-xl border border-walk-border-strong bg-white px-5 text-sm font-semibold text-walk-ink hover:bg-walk-muted"
        >
          Abrir Dashboard
        </Link>
      </div>
    </div>
  );
}
