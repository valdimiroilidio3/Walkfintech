"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertBanner, Button, Input } from "@/components/ui/primitives";

function RecuperarInner() {
  const searchParams = useSearchParams();
  const tokenFromUrl = searchParams.get("token") || "";

  const [email, setEmail] = useState("");
  const [token, setToken] = useState(tokenFromUrl);
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [devResetToken, setDevResetToken] = useState<string | null>(null);

  async function handleRequestReset(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Erro ao solicitar recuperação.");
      } else {
        setMessage(data.message);
        if (data.devResetToken) {
          setDevResetToken(data.devResetToken);
        }
      }
    } catch {
      setError("Erro de rede.");
    } finally {
      setLoading(false);
    }
  }

  async function handleCompleteReset(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Não foi possível redefinir a palavra-passe.");
      } else {
        setMessage(data.message);
        setToken("");
        setNewPassword("");
      }
    } catch {
      setError("Erro de rede.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold text-walk-ink">
          Recuperar palavra-passe
        </h2>
        <p className="mt-1 text-sm text-walk-ink-secondary">
          {token
            ? "Define uma nova palavra-passe segura. Todas as sessões anteriores serão encerradas."
            : "Introduz o teu e-mail para gerar um token seguro de recuperação."}
        </p>
      </div>

      {error && <AlertBanner tone="danger" title="Erro" description={error} />}
      {message && (
        <AlertBanner tone="success" title="Pedido processado" description={message} />
      )}

      {devResetToken && (
        <div className="rounded-xl border border-walk-green/30 bg-walk-green-soft p-4 space-y-2 text-xs text-walk-forest">
          <p className="font-bold">Modo Desenvolvimento (sem SMTP externo):</p>
          <p>
            Foi gerado um token de recuperação de uso único válido por 60 minutos.
          </p>
          <Button
            type="button"
            size="sm"
            variant="forest"
            onClick={() => {
              setToken(devResetToken);
              setDevResetToken(null);
            }}
          >
            Usar token para redefinir palavra-passe
          </Button>
        </div>
      )}

      {!token ? (
        <form onSubmit={handleRequestReset} className="space-y-4">
          <Input
            label="E-mail da conta"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nome@exemplo.com"
          />
          <Button type="submit" loading={loading} className="w-full">
            Solicitar recuperação
          </Button>
        </form>
      ) : (
        <form onSubmit={handleCompleteReset} className="space-y-4">
          <Input
            label="Token de recuperação"
            required
            value={token}
            onChange={(e) => setToken(e.target.value)}
          />
          <Input
            label="Nova palavra-passe"
            type="password"
            required
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            hint="Mínimo 10 caracteres, com maiúscula, minúscula e número."
          />
          <Button type="submit" loading={loading} className="w-full">
            Redefinir palavra-passe
          </Button>
        </form>
      )}

      <p className="text-center text-sm text-walk-ink-secondary">
        <Link href="/entrar" className="font-semibold text-walk-green hover:underline">
          Voltar ao início de sessão
        </Link>
      </p>
    </div>
  );
}

export default function RecuperarPasswordPage() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-walk-muted" />}>
      <RecuperarInner />
    </Suspense>
  );
}
