"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Eye, EyeOff, KeyRound } from "lucide-react";
import {
  evaluatePasswordStrength,
  validateEmailClient,
} from "./auth-helpers";
import {
  AuthButton,
  AuthCardTransition,
  AuthFeedback,
  AuthField,
  PasswordStrengthMeter,
} from "./AuthPrimitives";

export function RecoverPasswordScreen({
  initialToken = "",
}: {
  initialToken?: string;
}) {
  const [email, setEmail] = useState("");
  const [token, setToken] = useState(initialToken);
  const [newPassword, setNewPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [tokenError, setTokenError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [resetDone, setResetDone] = useState(false);
  const [devResetToken, setDevResetToken] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const strength = evaluatePasswordStrength(newPassword);

  async function handleRequestReset(e: FormEvent) {
    e.preventDefault();
    if (submittingRef.current) return;

    const mailErr = validateEmailClient(email);
    setEmailError(mailErr);
    if (mailErr) return;

    submittingRef.current = true;
    setLoading(true);
    setFormError(null);
    setMessage(null);
    setResetDone(false);

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });

      let data: { error?: string; message?: string; devResetToken?: string } | null =
        null;
      try {
        data = await res.json();
      } catch {
        data = null;
      }

      if (!res.ok) {
        setFormError(
          data?.error || "Não foi possível processar o pedido de recuperação."
        );
        return;
      }

      // Always display a neutral message so account existence is never leaked
      setMessage(
        data?.message ||
          "Se existir uma conta associada a este e-mail, enviámos instruções de recuperação."
      );
      if (data?.devResetToken) {
        setDevResetToken(data.devResetToken);
      }
    } catch {
      setFormError(
        "Erro de rede ao contactar o servidor WALK. Tenta novamente."
      );
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  }

  async function handleCompleteReset(e: FormEvent) {
    e.preventDefault();
    if (submittingRef.current) return;

    const tokErr =
      token.trim().length < 16 ? "Introduz um token de recuperação válido." : null;
    const passErr = !strength.isValid
      ? "Cumpre todos os requisitos mínimos da nova palavra-passe."
      : null;

    setTokenError(tokErr);
    setPasswordError(passErr);
    if (tokErr || passErr) return;

    submittingRef.current = true;
    setLoading(true);
    setFormError(null);
    setMessage(null);

    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: token.trim(), newPassword }),
      });

      let data: { error?: string; message?: string } | null = null;
      try {
        data = await res.json();
      } catch {
        data = null;
      }

      if (!res.ok) {
        setFormError(
          data?.error || "Não foi possível redefinir a palavra-passe."
        );
        return;
      }

      setMessage(
        data?.message ||
          "Palavra-passe redefinida com sucesso. Inicia sessão novamente."
      );
      setResetDone(true);
      setToken("");
      setNewPassword("");
    } catch {
      setFormError(
        "Erro de rede ao redefinir palavra-passe. Tenta novamente."
      );
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-[460px] mx-auto">
      <AuthCardTransition className="space-y-6">
        <div className="space-y-2">
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-[#21F58A]/25 bg-[#008542]/20 text-[#21F58A]">
            <KeyRound className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Recuperar palavra-passe
          </h1>
          <p className="text-sm text-white/65 leading-relaxed">
            {token
              ? "Define uma nova palavra-passe segura. Todas as sessões anteriores serão encerradas automaticamente."
              : "Introduz o teu e-mail para receberes instruções de recuperação da tua conta."}
          </p>
        </div>

        {formError && (
          <AuthFeedback
            tone="error"
            title="Não foi possível concluir"
            description={formError}
          />
        )}

        {message && (
          <AuthFeedback
            tone="success"
            title={resetDone ? "Palavra-passe atualizada" : "Pedido processado"}
            description={message}
          >
            {resetDone && (
              <div className="pt-2.5">
                <Link
                  href="/entrar"
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full bg-[#008542] px-5 text-sm font-semibold text-white hover:bg-[#00994C] transition-colors"
                >
                  Entrar na WALK
                </Link>
              </div>
            )}
          </AuthFeedback>
        )}

        {devResetToken && !resetDone && (
          <div className="rounded-2xl border border-[#21F58A]/25 bg-[#008542]/15 p-4 space-y-3 text-xs text-white/85">
            <p className="font-semibold text-[#21F58A]">
              Ambiente de demonstração (sem SMTP externo)
            </p>
            <p className="leading-relaxed text-white/75">
              Foi gerado um token de recuperação de uso único válido por 60
              minutos para testares o fluxo completo de redefinição.
            </p>
            <AuthButton
              type="button"
              variant="secondary"
              size="md"
              onClick={() => {
                setToken(devResetToken);
                setDevResetToken(null);
                setMessage(null);
                setFormError(null);
              }}
            >
              Usar token para redefinir palavra-passe
            </AuthButton>
          </div>
        )}

        {!resetDone && (!token ? (
          <form onSubmit={handleRequestReset} noValidate className="space-y-4">
            <AuthField
              id="recover-email"
              label="E-mail da conta"
              type="email"
              name="email"
              autoComplete="email"
              inputMode="email"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (emailError) setEmailError(null);
                if (formError) setFormError(null);
              }}
              error={emailError}
              placeholder="nome@exemplo.com"
            />
            <AuthButton type="submit" loading={loading}>
              Solicitar recuperação
            </AuthButton>
          </form>
        ) : (
          <form onSubmit={handleCompleteReset} noValidate className="space-y-4">
            <AuthField
              id="recover-token"
              label="Token de recuperação"
              name="token"
              required
              value={token}
              onChange={(e) => {
                setToken(e.target.value);
                if (tokenError) setTokenError(null);
              }}
              error={tokenError}
              placeholder="Token recebido"
            />
            <div className="space-y-2">
              <AuthField
                id="recover-new-password"
                label="Nova palavra-passe"
                type={showNewPassword ? "text" : "password"}
                name="newPassword"
                autoComplete="new-password"
                required
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  if (passwordError) setPasswordError(null);
                }}
                error={passwordError}
                placeholder="Cria uma nova palavra-passe segura"
                rightSlot={
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((v) => !v)}
                    aria-label={
                      showNewPassword
                        ? "Ocultar nova palavra-passe"
                        : "Mostrar nova palavra-passe"
                    }
                    aria-pressed={showNewPassword}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-white/60 hover:bg-white/10 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#21F58A]"
                  >
                    {showNewPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                }
              />
              <PasswordStrengthMeter strength={strength} />
            </div>
            <AuthButton type="submit" loading={loading}>
              Redefinir palavra-passe
            </AuthButton>
          </form>
        ))}

        <div className="pt-1 text-center">
          <Link
            href="/entrar"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-white/70 hover:text-[#21F58A] transition-colors"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Voltar ao início de sessão
          </Link>
        </div>
      </AuthCardTransition>
    </div>
  );
}

export function RecoverPasswordFromParams() {
  const searchParams = useSearchParams();
  const tokenFromUrl = searchParams.get("token") || "";
  return <RecoverPasswordScreen initialToken={tokenFromUrl} />;
}
