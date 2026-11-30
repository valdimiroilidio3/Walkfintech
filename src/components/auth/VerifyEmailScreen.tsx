"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Loader2, RefreshCw, XCircle } from "lucide-react";
import { AuthButton, AuthCardTransition, AuthFeedback } from "./AuthPrimitives";

export function VerifyEmailScreen({
  initialToken = null,
}: {
  initialToken?: string | null;
}) {
  const [status, setStatus] = useState<"loading" | "success" | "error">(
    initialToken ? "loading" : "error"
  );
  const [message, setMessage] = useState(
    initialToken ? "" : "Token de verificação em falta no endereço."
  );
  const [resending, setResending] = useState(false);
  const [resendNotice, setResendNotice] = useState<{
    tone: "success" | "error" | "info";
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!initialToken) return;
    let active = true;

    fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: initialToken }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (!active) return;
        if (!res.ok) throw new Error(data.error || "Falha na verificação.");
        setStatus("success");
        setMessage("O teu endereço de e-mail foi verificado com sucesso.");
      })
      .catch((err) => {
        if (!active) return;
        setStatus("error");
        setMessage(
          err instanceof Error
            ? err.message
            : "Token de verificação inválido ou expirado."
        );
      });

    return () => {
      active = false;
    };
  }, [initialToken]);

  async function handleResendVerification() {
    if (resending) return;
    setResending(true);
    setResendNotice(null);

    try {
      const res = await fetch("/api/auth/verify-email/resend", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
      });
      const data = (await res.json()) as {
        error?: string;
        message?: string;
        alreadyVerified?: boolean;
      };

      if (!res.ok) {
        setResendNotice({
          tone: "error",
          text:
            res.status === 401
              ? "Inicia sessão na tua conta WALK para pedir um novo link de verificação."
              : data.error || "Não foi possível reenviar o link agora.",
        });
        return;
      }

      if (data.alreadyVerified) {
        setStatus("success");
        setMessage(data.message || "O teu endereço de e-mail já está confirmado.");
        return;
      }

      setResendNotice({
        tone: "success",
        text:
          data.message ||
          "Novo link de verificação emitido com sucesso.",
      });
    } catch {
      setResendNotice({
        tone: "error",
        text: "Erro de rede ao pedir novo link de verificação.",
      });
    } finally {
      setResending(false);
    }
  }

  return (
    <div className="w-full max-w-[440px] mx-auto">
      <AuthCardTransition className="text-center space-y-6">
        {status === "loading" && (
          <div className="flex flex-col items-center gap-3.5 py-8" role="status">
            <Loader2
              className="h-9 w-9 animate-spin text-[#21F58A]"
              aria-hidden="true"
            />
            <p className="text-sm text-white/75">
              A validar verificação de e-mail...
            </p>
          </div>
        )}

        {status === "success" && (
          <div className="space-y-4" role="status">
            <div className="mx-auto h-14 w-14 rounded-2xl border border-[#21F58A]/30 bg-[#008542]/20 text-[#21F58A] flex items-center justify-center">
              <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-2xl font-extrabold text-white">
                E-mail verificado
              </h1>
              <p className="text-sm text-white/70">{message}</p>
            </div>
            <div className="pt-2 space-y-2.5">
              <Link
                href="/app"
                className="flex min-h-[50px] w-full items-center justify-center rounded-full bg-[#008542] px-6 text-sm font-semibold text-white hover:bg-[#00994C] transition-colors"
              >
                Ir para o Dashboard
              </Link>
              <Link
                href="/entrar"
                className="flex min-h-[46px] w-full items-center justify-center rounded-full border border-white/15 bg-white/[0.05] px-6 text-sm font-semibold text-white/85 hover:bg-white/10 transition-colors"
              >
                Entrar na WALK
              </Link>
            </div>
          </div>
        )}

        {status === "error" && (
          <div className="space-y-4" role="alert">
            <div className="mx-auto h-14 w-14 rounded-2xl border border-[#F87171]/35 bg-[#7F1D1D]/25 text-[#FCA5A5] flex items-center justify-center">
              <XCircle className="h-8 w-8" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-2xl font-extrabold text-white">
                Verificação inválida
              </h1>
              <p className="text-sm text-white/70">{message}</p>
            </div>

            {resendNotice && (
              <div className="text-left">
                <AuthFeedback
                  tone={resendNotice.tone}
                  title={
                    resendNotice.tone === "success"
                      ? "Pedido processado"
                      : "Atenção"
                  }
                  description={resendNotice.text}
                />
              </div>
            )}

            <div className="pt-2 space-y-2.5">
              <AuthButton
                type="button"
                variant="secondary"
                size="md"
                loading={resending}
                onClick={handleResendVerification}
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Reenviar link de verificação
              </AuthButton>
              <Link
                href="/entrar"
                className="flex min-h-[50px] w-full items-center justify-center rounded-full bg-[#008542] px-6 text-sm font-semibold text-white hover:bg-[#00994C] transition-colors"
              >
                Entrar na WALK
              </Link>
              <Link
                href="/boas-vindas"
                className="inline-block text-xs font-medium text-white/60 hover:text-white underline underline-offset-4 pt-1"
              >
                Voltar às boas-vindas
              </Link>
            </div>
          </div>
        )}
      </AuthCardTransition>
    </div>
  );
}

export function VerifyEmailFromParams() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  return <VerifyEmailScreen initialToken={token} />;
}
