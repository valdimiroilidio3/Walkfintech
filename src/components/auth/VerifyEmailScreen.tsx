"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Loader2,
  Mail,
  Pencil,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { validateEmailClient } from "./auth-helpers";
import {
  AuthButton,
  AuthCardTransition,
  AuthFeedback,
  AuthField,
} from "./AuthPrimitives";
import { OtpCodeInput } from "./OtpCodeInput";

export interface VerifyEmailScreenProps {
  initialToken?: string | null;
  mode?: "token" | "otp";
  initialEmail?: string | null;
  initialEmailVerified?: boolean;
  initialCooldownSeconds?: number;
  transactionalEmailConfigured?: boolean;
  initialEmailDispatchStatus?: "accepted" | "failed" | "unconfigured";
}

export function VerifyEmailScreen({
  initialToken = null,
  mode = "token",
  initialEmail = null,
  initialEmailVerified = false,
  initialCooldownSeconds = 0,
  transactionalEmailConfigured = false,
  initialEmailDispatchStatus,
}: VerifyEmailScreenProps) {
  const isOtpMode = !initialToken && mode === "otp";

  // Legacy/link token verification state
  const [tokenStatus, setTokenStatus] = useState<"loading" | "success" | "error">(
    initialToken ? "loading" : "error"
  );
  const [tokenMessage, setTokenMessage] = useState(
    initialToken ? "" : "Token de verificação em falta no endereço."
  );

  // OTP verification state
  const [email, setEmail] = useState(initialEmail ?? "");
  const [verified, setVerified] = useState(initialEmailVerified);
  const [otpCode, setOtpCode] = useState("");
  const [submittingOtp, setSubmittingOtp] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(initialCooldownSeconds);
  const [otpError, setOtpError] = useState<string | null>(
    initialEmailDispatchStatus === "failed"
      ? "A tua conta foi criada, mas não foi possível submeter o e-mail de confirmação agora. Usa a opção de reenvio abaixo."
      : null
  );
  const [otpInfo, setOtpInfo] = useState<string | null>(
    initialEmailDispatchStatus === "accepted"
      ? "Pedido de envio de e-mail aceite pelo fornecedor. Verifica a tua caixa de entrada e a pasta de spam."
      : null
  );
  const [demoOtpHint, setDemoOtpHint] = useState<string | null>(null);

  // Public resend form state (for unauthenticated users landing on an expired/missing token link)
  const [publicResendOpen, setPublicResendOpen] = useState(false);
  const [publicResendEmail, setPublicResendEmail] = useState("");
  const [publicResendEmailError, setPublicResendEmailError] = useState<string | null>(null);

  // Inline email correction before confirmation
  const [editingEmail, setEditingEmail] = useState(false);
  const [newEmailInput, setNewEmailInput] = useState(initialEmail ?? "");
  const [savingEmail, setSavingEmail] = useState(false);
  const [emailFieldError, setEmailFieldError] = useState<string | null>(null);

  const submittingRef = useRef(false);

  // Legacy token link verification effect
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
        setTokenStatus("success");
        setTokenMessage("O teu endereço de e-mail foi verificado com sucesso.");
      })
      .catch((err) => {
        if (!active) return;
        setTokenStatus("error");
        setTokenMessage(
          err instanceof Error
            ? err.message
            : "Token de verificação inválido ou expirado."
        );
      });

    return () => {
      active = false;
    };
  }, [initialToken]);

  // Read isolated demo OTP code from sessionStorage (when no external email provider is connected)
  useEffect(() => {
    if (!isOtpMode || transactionalEmailConfigured) return;
    try {
      const stored = sessionStorage.getItem("walk_dev_otp_code");
      if (stored && /^\d{6}$/.test(stored)) {
        setDemoOtpHint(stored);
      }
    } catch {
      // ignore storage errors
    }
  }, [isOtpMode, transactionalEmailConfigured]);

  // Countdown timer for OTP resend
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  async function submitOtp(codeToVerify: string) {
    if (submittingRef.current || verified) return;
    const cleaned = codeToVerify.replace(/\D/g, "");
    if (cleaned.length !== 6) {
      setOtpError("Introduz os 6 dígitos do código de verificação.");
      return;
    }

    submittingRef.current = true;
    setSubmittingOtp(true);
    setOtpError(null);
    setOtpInfo(null);

    try {
      const res = await fetch("/api/auth/verify-email/otp", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: cleaned }),
      });
      const data = (await res.json()) as {
        verified?: boolean;
        error?: string;
        code?: string;
      };

      if (!res.ok || !data.verified) {
        setOtpError(
          data.error || "Código inválido ou expirado. Tenta novamente."
        );
        return;
      }

      try {
        sessionStorage.removeItem("walk_dev_otp_code");
      } catch {
        // ignore
      }
      setDemoOtpHint(null);
      setVerified(true);
      setOtpInfo("E-mail confirmado com sucesso no servidor.");
    } catch {
      setOtpError("Erro de rede ao validar o código. Tenta novamente.");
    } finally {
      submittingRef.current = false;
      setSubmittingOtp(false);
    }
  }

  function handleOtpFormSubmit(e: FormEvent) {
    e.preventDefault();
    void submitOtp(otpCode);
  }

  async function handleResendOtp() {
    if (resending || cooldown > 0 || verified) return;
    setResending(true);
    setOtpError(null);
    setOtpInfo(null);

    try {
      const res = await fetch("/api/auth/verify-email/otp/send", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
      });
      const data = (await res.json()) as {
        alreadyVerified?: boolean;
        cooldownSeconds?: number;
        retryAfterSeconds?: number;
        emailDelivery?: { status?: "accepted" | "failed" | "unconfigured"; accepted?: boolean };
        message?: string;
        error?: string;
        devOtpCode?: string;
      };

      if (!res.ok) {
        if (typeof data.retryAfterSeconds === "number") {
          setCooldown(data.retryAfterSeconds);
        }
        setOtpError(
          res.status === 401
            ? "Sessão expirada. Inicia sessão novamente para confirmar o teu e-mail."
            : data.error || "Não foi possível reenviar o código agora."
        );
        return;
      }

      if (data.alreadyVerified) {
        setVerified(true);
        setOtpInfo("O teu endereço de e-mail já está confirmado.");
        return;
      }

      setCooldown(data.cooldownSeconds ?? 60);
      setOtpCode("");
      if (data.emailDelivery?.status === "failed") {
        setOtpError(
          data.message ||
            "Não foi possível submeter o e-mail do código neste momento. Tenta novamente em breve."
        );
      } else {
        setOtpInfo(
          data.message || "Novo código de 6 dígitos emitido com validade de 10 minutos."
        );
      }
      if (data.devOtpCode && !transactionalEmailConfigured) {
        setDemoOtpHint(data.devOtpCode);
        try {
          sessionStorage.setItem("walk_dev_otp_code", data.devOtpCode);
        } catch {
          // ignore
        }
      }
    } catch {
      setOtpError("Falha de rede ao pedir novo código.");
    } finally {
      setResending(false);
    }
  }

  async function handleCorrectEmail(e: FormEvent) {
    e.preventDefault();
    if (savingEmail || verified) return;

    const mailErr = validateEmailClient(newEmailInput);
    setEmailFieldError(mailErr);
    if (mailErr) return;

    setSavingEmail(true);
    setOtpError(null);
    setOtpInfo(null);

    try {
      const res = await fetch("/api/auth/verify-email/otp", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: newEmailInput.trim() }),
      });
      const data = (await res.json()) as {
        user?: { email: string };
        cooldownSeconds?: number;
        emailDelivery?: { status?: "accepted" | "failed" | "unconfigured"; accepted?: boolean };
        message?: string;
        error?: string;
        devOtpCode?: string;
      };

      if (!res.ok || !data.user) {
        setEmailFieldError(
          data.error || "Não foi possível atualizar o endereço de e-mail."
        );
        return;
      }

      setEmail(data.user.email);
      setEditingEmail(false);
      setOtpCode("");
      setCooldown(data.cooldownSeconds ?? 60);
      if (data.emailDelivery?.status === "failed") {
        setOtpError(
          data.message ||
            "Endereço atualizado, mas não foi possível submeter o e-mail do código agora."
        );
      } else {
        setOtpInfo(
          data.message || "Endereço atualizado e novo código de 6 dígitos emitido."
        );
      }
      if (data.devOtpCode && !transactionalEmailConfigured) {
        setDemoOtpHint(data.devOtpCode);
        try {
          sessionStorage.setItem("walk_dev_otp_code", data.devOtpCode);
        } catch {
          // ignore
        }
      }
    } catch {
      setEmailFieldError("Erro de rede ao atualizar o endereço de e-mail.");
    } finally {
      setSavingEmail(false);
    }
  }

  // Resend verification link (authenticated session first; falls back to non-enumerating email prompt)
  async function handleResendLegacyLink() {
    if (resending) return;
    setResending(true);
    setOtpError(null);
    setOtpInfo(null);
    try {
      const res = await fetch("/api/auth/verify-email/resend", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
      });
      const data = (await res.json()) as {
        alreadyVerified?: boolean;
        emailDelivery?: { status?: "accepted" | "failed" | "unconfigured" };
        message?: string;
        error?: string;
      };
      if (res.status === 401) {
        setPublicResendOpen(true);
        return;
      }
      if (!res.ok) {
        setOtpError(data.error || "Não foi possível reenviar agora.");
        return;
      }
      if (data.alreadyVerified) {
        setTokenStatus("success");
        setTokenMessage(data.message || "O teu endereço de e-mail já está confirmado.");
        return;
      }
      if (data.emailDelivery?.status === "failed") {
        setOtpError(
          data.message ||
            "Não foi possível submeter o novo e-mail de confirmação neste momento."
        );
        return;
      }
      setOtpInfo(data.message || "Novo pedido de verificação emitido.");
    } catch {
      setOtpError("Erro de rede ao reenviar verificação.");
    } finally {
      setResending(false);
    }
  }

  async function handlePublicResendByEmail(e: FormEvent) {
    e.preventDefault();
    if (resending) return;

    const mailErr = validateEmailClient(publicResendEmail);
    setPublicResendEmailError(mailErr);
    if (mailErr) return;

    setResending(true);
    setOtpError(null);
    setOtpInfo(null);

    try {
      const res = await fetch("/api/auth/verify-email/resend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: publicResendEmail.trim() }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setOtpError(data.error || "Não foi possível processar o pedido de reenvio.");
        return;
      }
      setPublicResendOpen(false);
      setPublicResendEmail("");
      setOtpInfo(
        data.message ||
          "Se existir uma conta pendente de confirmação associada a este endereço, processámos o pedido de reenvio."
      );
    } catch {
      setOtpError("Erro de rede ao pedir novo e-mail de confirmação.");
    } finally {
      setResending(false);
    }
  }

  /* ==========================================================================
   * ETAPA 2 — VERIFICAÇÃO DE EMAIL POR OTP (6 DÍGITOS)
   * ======================================================================== */
  if (isOtpMode) {
    return (
      <div className="w-full max-w-[460px] mx-auto">
        <AuthCardTransition className="space-y-6 bg-[#111713]/92 border-white/12">
          {verified ? (
            <div className="text-center space-y-5" role="status">
              <div className="mx-auto h-14 w-14 rounded-2xl border border-[#21F58A]/35 bg-[#003328] text-[#21F58A] flex items-center justify-center">
                <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
              </div>
              <div className="space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#21F58A]">
                  Etapa 2 concluída
                </p>
                <h1 className="text-2xl font-extrabold text-[#FFFFFF]">
                  E-mail confirmado
                </h1>
                <p className="text-sm text-[#A7B0AA] leading-relaxed">
                  {email
                    ? `O endereço ${email} foi validado com segurança no servidor.`
                    : "O teu endereço de e-mail foi validado com segurança no servidor."}
                </p>
              </div>
              <div className="pt-2 space-y-2.5">
                <Link
                  href="/onboarding"
                  className="flex min-h-[52px] w-full items-center justify-center rounded-full bg-[#008542] px-6 text-sm font-semibold text-[#FFFFFF] shadow-[0_10px_28px_rgba(0,133,66,0.34)] hover:bg-[#00994C] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#21F58A]"
                >
                  Continuar para verificação de identidade
                </Link>
                <Link
                  href="/app"
                  className="flex min-h-[46px] w-full items-center justify-center rounded-full border border-white/15 bg-white/[0.04] px-6 text-sm font-semibold text-white/85 hover:bg-white/10 transition-colors"
                >
                  Ir para o Dashboard
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div className="space-y-2 text-center">
                <div className="mx-auto h-12 w-12 rounded-2xl border border-[#21F58A]/25 bg-[#003328] text-[#21F58A] flex items-center justify-center">
                  <Mail className="h-6 w-6" aria-hidden="true" />
                </div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#21F58A]">
                  Etapa 2 de verificação
                </p>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#FFFFFF]">
                  Confirma o teu email.
                </h1>
                <p className="text-sm text-[#A7B0AA] leading-relaxed">
                  Introduz o código de 6 dígitos emitido para{" "}
                  <span className="font-semibold text-[#FFFFFF] break-all">
                    {email || "o teu endereço de e-mail"}
                  </span>
                  . O código é válido durante 10 minutos.
                </p>
              </div>

              {!transactionalEmailConfigured && (
                <div
                  role="note"
                  className="rounded-2xl border border-[#21F58A]/25 bg-[#003328]/45 px-4 py-3 text-xs text-[#A7B0AA] space-y-1.5"
                >
                  <div className="flex items-center gap-2 font-semibold text-[#FFFFFF]">
                    <ShieldCheck className="h-4 w-4 text-[#21F58A] shrink-0" aria-hidden="true" />
                    <span>Envio de e-mail em modo isolado</span>
                  </div>
                  <p className="leading-relaxed">
                    O código OTP é gerado, validado e limitado exclusivamente no servidor.
                    Sem provedor SMTP/Resend configurado neste ambiente, nenhum e-mail externo é enviado.
                  </p>
                  {demoOtpHint && (
                    <p className="pt-1 text-[#FFFFFF] font-mono">
                      Código de demonstração desta sessão:{" "}
                      <strong className="text-[#21F58A] tracking-widest">
                        {demoOtpHint}
                      </strong>
                    </p>
                  )}
                </div>
              )}

              {otpError && (
                <AuthFeedback
                  tone="error"
                  title="Verificação não concluída"
                  description={otpError}
                >
                  {initialEmailDispatchStatus === "failed" && (
                    <div className="pt-2">
                      <AuthButton
                        type="button"
                        variant="secondary"
                        size="md"
                        loading={resending}
                        onClick={handleResendLegacyLink}
                      >
                        <RefreshCw className="h-4 w-4" aria-hidden="true" />
                        Tentar reenviar e-mail de confirmação
                      </AuthButton>
                    </div>
                  )}
                </AuthFeedback>
              )}

              {otpInfo && !otpError && (
                <AuthFeedback tone="info" title={otpInfo} />
              )}

              {editingEmail ? (
                <form
                  onSubmit={handleCorrectEmail}
                  noValidate
                  className="space-y-4 rounded-2xl border border-white/12 bg-[#080B0A]/65 p-4"
                >
                  <AuthField
                    id="otp-correct-email"
                    label="Novo endereço de e-mail"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    required
                    value={newEmailInput}
                    onChange={(e) => {
                      setNewEmailInput(e.target.value);
                      if (emailFieldError) setEmailFieldError(null);
                    }}
                    error={emailFieldError}
                    placeholder="nome@exemplo.com"
                  />
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <AuthButton type="submit" size="md" loading={savingEmail}>
                      Atualizar e enviar código
                    </AuthButton>
                    <AuthButton
                      type="button"
                      variant="secondary"
                      size="md"
                      disabled={savingEmail}
                      onClick={() => {
                        setEditingEmail(false);
                        setEmailFieldError(null);
                        setNewEmailInput(email);
                      }}
                    >
                      Cancelar
                    </AuthButton>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleOtpFormSubmit} noValidate className="space-y-5">
                  <OtpCodeInput
                    value={otpCode}
                    onChange={(val) => {
                      setOtpCode(val);
                      if (otpError) setOtpError(null);
                    }}
                    disabled={submittingOtp}
                    hasError={Boolean(otpError)}
                  />

                  <AuthButton
                    type="submit"
                    loading={submittingOtp}
                    disabled={otpCode.length < 6}
                  >
                    Confirmar código
                  </AuthButton>

                  <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 pt-1 text-xs">
                    <button
                      type="button"
                      disabled={resending || cooldown > 0}
                      onClick={handleResendOtp}
                      className="inline-flex items-center gap-1.5 font-semibold text-[#21F58A] hover:underline underline-offset-4 disabled:text-[#A7B0AA] disabled:no-underline disabled:cursor-not-allowed cursor-pointer"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${resending ? "animate-spin" : ""}`}
                        aria-hidden="true"
                      />
                      {cooldown > 0
                        ? `Reenviar código em ${cooldown}s`
                        : "Reenviar código"}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setNewEmailInput(email);
                        setEmailFieldError(null);
                        setEditingEmail(true);
                      }}
                      className="inline-flex items-center gap-1.5 font-medium text-[#A7B0AA] hover:text-[#FFFFFF] underline underline-offset-4 cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Corrigir endereço de e-mail
                    </button>
                  </div>
                </form>
              )}

              <div className="border-t border-white/10 pt-4 text-center">
                <Link
                  href="/onboarding"
                  className="text-xs font-medium text-[#A7B0AA] hover:text-[#FFFFFF] underline underline-offset-4"
                >
                  Voltar ao onboarding
                </Link>
              </div>
            </>
          )}
        </AuthCardTransition>
      </div>
    );
  }

  /* ==========================================================================
   * COMPATIBILIDADE — VERIFICAÇÃO VIA LINK (?token=...)
   * ======================================================================== */
  return (
    <div className="w-full max-w-[440px] mx-auto">
      <AuthCardTransition className="text-center space-y-6">
        {tokenStatus === "loading" && (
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

        {tokenStatus === "success" && (
          <div className="space-y-4" role="status">
            <div className="mx-auto h-14 w-14 rounded-2xl border border-[#21F58A]/30 bg-[#008542]/20 text-[#21F58A] flex items-center justify-center">
              <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-2xl font-extrabold text-white">
                E-mail verificado
              </h1>
              <p className="text-sm text-white/70">{tokenMessage}</p>
            </div>
            <div className="pt-2 space-y-2.5">
              <Link
                href="/onboarding"
                className="flex min-h-[50px] w-full items-center justify-center rounded-full bg-[#008542] px-6 text-sm font-semibold text-white hover:bg-[#00994C] transition-colors"
              >
                Continuar onboarding
              </Link>
              <Link
                href="/app"
                className="flex min-h-[46px] w-full items-center justify-center rounded-full border border-white/15 bg-white/[0.05] px-6 text-sm font-semibold text-white/85 hover:bg-white/10 transition-colors"
              >
                Ir para o Dashboard
              </Link>
            </div>
          </div>
        )}

        {tokenStatus === "error" && (
          <div className="space-y-4" role="alert">
            <div className="mx-auto h-14 w-14 rounded-2xl border border-[#F87171]/35 bg-[#7F1D1D]/25 text-[#FCA5A5] flex items-center justify-center">
              <XCircle className="h-8 w-8" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-2xl font-extrabold text-white">
                Verificação inválida
              </h1>
              <p className="text-sm text-white/70">{tokenMessage}</p>
            </div>

            {otpError && (
              <div className="text-left">
                <AuthFeedback tone="error" title="Atenção" description={otpError} />
              </div>
            )}
            {otpInfo && (
              <div className="text-left">
                <AuthFeedback tone="info" title={otpInfo} />
              </div>
            )}

            <div className="pt-2 space-y-2.5">
              {publicResendOpen ? (
                <form
                  onSubmit={handlePublicResendByEmail}
                  noValidate
                  className="text-left space-y-3 rounded-2xl border border-white/12 bg-[#080B0A]/65 p-4"
                >
                  <AuthField
                    id="verify-public-resend-email"
                    label="E-mail da conta"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    required
                    value={publicResendEmail}
                    onChange={(e) => {
                      setPublicResendEmail(e.target.value);
                      if (publicResendEmailError) setPublicResendEmailError(null);
                    }}
                    error={publicResendEmailError}
                    placeholder="nome@exemplo.com"
                  />
                  <div className="flex flex-col sm:flex-row gap-2">
                    <AuthButton type="submit" size="md" loading={resending}>
                      Pedir novo link
                    </AuthButton>
                    <AuthButton
                      type="button"
                      variant="secondary"
                      size="md"
                      disabled={resending}
                      onClick={() => {
                        setPublicResendOpen(false);
                        setPublicResendEmailError(null);
                      }}
                    >
                      Cancelar
                    </AuthButton>
                  </div>
                </form>
              ) : (
                <AuthButton
                  type="button"
                  variant="secondary"
                  size="md"
                  loading={resending}
                  onClick={handleResendLegacyLink}
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  Reenviar link de verificação
                </AuthButton>
              )}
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
