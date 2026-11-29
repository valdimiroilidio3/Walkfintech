"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";

function VerifyEmailInner() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setMessage("Token de verificação em falta no endereço.");
      return;
    }

    fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Falha na verificação.");
        setStatus("success");
        setMessage("O teu endereço de e-mail foi verificado com sucesso.");
      })
      .catch((err) => {
        setStatus("error");
        setMessage(err instanceof Error ? err.message : "Token inválido.");
      });
  }, [token]);

  return (
    <div className="space-y-6 text-center">
      {status === "loading" && (
        <div className="flex flex-col items-center gap-3 py-8">
          <Loader2 className="h-8 w-8 animate-spin text-walk-green" />
          <p className="text-sm text-walk-ink-secondary">A validar verificação de e-mail...</p>
        </div>
      )}
      {status === "success" && (
        <div className="space-y-4">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-walk-green-soft text-walk-green flex items-center justify-center">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h2 className="text-2xl font-bold text-walk-ink">E-mail verificado</h2>
          <p className="text-sm text-walk-ink-secondary">{message}</p>
          <Link
            href="/app"
            className="inline-flex h-11 items-center justify-center rounded-xl bg-walk-green px-6 text-sm font-semibold text-white hover:bg-walk-green-hover"
          >
            Ir para o Dashboard
          </Link>
        </div>
      )}
      {status === "error" && (
        <div className="space-y-4">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-walk-danger-bg text-walk-danger flex items-center justify-center">
            <XCircle className="h-8 w-8" />
          </div>
          <h2 className="text-2xl font-bold text-walk-ink">Verificação inválida</h2>
          <p className="text-sm text-walk-ink-secondary">{message}</p>
          <Link
            href="/entrar"
            className="inline-flex h-11 items-center justify-center rounded-xl border border-walk-border-strong px-6 text-sm font-semibold text-walk-ink"
          >
            Iniciar sessão
          </Link>
        </div>
      )}
    </div>
  );
}

export default function VerificarEmailPage() {
  return (
    <Suspense fallback={<div className="h-48 animate-pulse rounded-2xl bg-walk-muted" />}>
      <VerifyEmailInner />
    </Suspense>
  );
}
