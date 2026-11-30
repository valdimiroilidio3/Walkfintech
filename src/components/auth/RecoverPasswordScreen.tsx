"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Eye, EyeOff, KeyRound, Lock, User } from "lucide-react";
import { WalkLogo } from "@/components/brand/WalkLogo";
import {
  evaluatePasswordStrength,
  validateIdentifierClient,
} from "./auth-helpers";
import {
  AuthBackButton,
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
  const [identifier, setIdentifier] = useState("");
  const [token, setToken] = useState(initialToken);
  const [newPassword, setNewPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [identifierError, setIdentifierError] = useState<string | null>(null);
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

    const idErr = validateIdentifierClient(identifier);
    setIdentifierError(idErr);
    if (idErr) return;

    submittingRef.current = true;
    setLoading(true);
    setFormError(null);
    setMessage(null);
    setResetDone(false);

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: identifier.trim(),
          email: identifier.trim(),
        }),
      });

      let data: {
        error?: string;
        message?: string;
        devResetToken?: string;
      } | null = null;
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
          "Se existir uma conta associada a estes dados, enviámos instruções de recuperação."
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
      token.trim().length < 16
        ? "Introduz um token de recuperação válido."
        : null;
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
          "Palavra-passe redefinida com sucesso. Todas as sessões e PINs anteriores foram encerrados."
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
    <div className="mx-auto w-full max-w-[440px]">
      <AuthCardTransition className="space-y-6">
        <div className="flex items-center justify-between">
          <AuthBackButton href="/entrar" label="Voltar ao início de sessão" />
          <WalkLogo variant="dark" size="sm" />
        </div>

        <div className="space-y-2.5 text-center">
          <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-[#CBE7D7] bg-[#EEF8F2] text-[#075B3C]">
            <KeyRound className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="text-[1.65rem] font-bold tracking-[-0.025em] text-[#050807] sm:text-[1.8rem]">
            Recuperar palavra-passe
          </h1>
          <p className="text-sm leading-relaxed text-[#5B6660]">
            {token
              ? "Define uma nova palavra-passe segura. Todas as sessões e acessos rápidos por PIN serão encerrados automaticamente."
              : "Introduz o teu e-mail ou número de telefone associado para receberes instruções de recuperação."}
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
                  className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full bg-[#075B3C] px-5 text-sm font-semibold text-[#FFFFFF] transition-colors hover:bg-[#087A4B]"
                >
                  Entrar na WALK
                </Link>
              </div>
            )}
          </AuthFeedback>
        )}

        {devResetToken && !resetDone && (
          <div className="space-y-3 rounded-2xl border border-[#CBE7D7] bg-[#F2FBF6] p-4 text-xs text-[#38433E]">
            <p className="font-semibold text-[#075B3C]">
              Ambiente de demonstração (sem SMTP externo)
            </p>
            <p className="leading-relaxed">
              Foi gerado um token de recuperação de uso único válido por 30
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

        {!resetDone &&
          (!token ? (
            <form
              onSubmit={handleRequestReset}
              noValidate
              className="space-y-4"
            >
              <AuthField
                id="recover-email"
                label="E-mail ou número de telefone"
                type="text"
                name="identifier"
                autoComplete="username"
                inputMode="email"
                required
                leftIcon={<User className="h-[18px] w-[18px]" />}
                value={identifier}
                onChange={(e) => {
                  setIdentifier(e.target.value);
                  if (identifierError) setIdentifierError(null);
                  if (formError) setFormError(null);
                }}
                error={identifierError}
                placeholder="nome@exemplo.com ou +351 912 345 678"
              />
              <AuthButton type="submit" loading={loading}>
                Solicitar recuperação
              </AuthButton>
            </form>
          ) : (
            <form
              onSubmit={handleCompleteReset}
              noValidate
              className="space-y-4"
            >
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
                  leftIcon={<Lock className="h-[18px] w-[18px]" />}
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
                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[#6B7670] transition-colors hover:bg-[#F3F6F4] hover:text-[#050807] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#075B3C]"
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
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#5B6660] transition-colors hover:text-[#075B3C]"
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
