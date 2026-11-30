"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  Eye,
  EyeOff,
  Fingerprint,
  KeyRound,
  Laptop,
  LogOut,
  Shield,
  ShieldCheck,
  Smartphone,
  Trash2,
} from "lucide-react";
import {
  AlertBanner,
  Button,
  Input,
  Modal,
  Skeleton,
  StatusBadge,
} from "@/components/ui/primitives";
import { setIframeFallbackToken } from "@/lib/client-auth";
import { formatDatePt } from "@/lib/utils";
import type {
  SecurityEventRecord,
  SessionRecord,
  UserProfile,
  WebAuthnCredentialRecord,
} from "@/lib/types";

interface ProfileSecuritySectionProps {
  user: UserProfile;
  sessions: SessionRecord[];
  passkeys: WebAuthnCredentialRecord[];
  securityEvents: SecurityEventRecord[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onSessionExpired: () => void;
}

export function ProfileSecuritySection({
  user,
  sessions,
  passkeys,
  securityEvents,
  loading,
  onRefresh,
  onSessionExpired,
}: ProfileSecuritySectionProps) {
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Change password modal
  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);

  // Revoke sessions modal / busy states
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [revokeOthersModalOpen, setRevokeOthersModalOpen] = useState(false);
  const [revokingOthers, setRevokingOthers] = useState(false);

  // Passkey busy state
  const [passkeyBusy, setPasskeyBusy] = useState(false);

  // Logout modal
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  // Close account modal
  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const [closePassword, setClosePassword] = useState("");
  const [closeConfirmation, setCloseConfirmation] = useState("");
  const [closingAccount, setClosingAccount] = useState(false);
  const [closeError, setCloseError] = useState<string | null>(null);

  const webauthnSupported =
    typeof window !== "undefined" && "PublicKeyCredential" in window;

  const pwChecks = [
    { label: "Mínimo 10 caracteres", ok: newPassword.length >= 10 },
    { label: "Uma letra maiúscula", ok: /[A-Z]/.test(newPassword) },
    { label: "Uma letra minúscula", ok: /[a-z]/.test(newPassword) },
    { label: "Pelo menos um número", ok: /[0-9]/.test(newPassword) },
    {
      label: "Confirmação coincidente",
      ok: confirmPassword.length > 0 && newPassword === confirmPassword,
    },
  ];
  const pwValid =
    currentPassword.length > 0 && pwChecks.every((c) => c.ok);

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    setPwError(null);
    setError(null);
    setFeedback(null);

    if (newPassword !== confirmPassword) {
      setPwError("A confirmação da nova palavra-passe não coincide.");
      return;
    }

    setPwSaving(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      if (res.status === 401) {
        onSessionExpired();
        return;
      }
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setPwError(
          data?.error ||
            `Não foi possível atualizar a palavra-passe (HTTP ${res.status}).`
        );
        return;
      }
      setPwModalOpen(false);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setFeedback(
        data?.message ||
          "Palavra-passe atualizada e restantes sessões encerradas com segurança."
      );
      await onRefresh();
    } catch {
      setPwError(
        "Falha de ligação ao servidor. Verifica a tua rede e tenta novamente."
      );
    } finally {
      setPwSaving(false);
    }
  }

  async function handleRevokeSession(sessionId: string) {
    setRevokingId(sessionId);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/auth/sessions?sessionId=${encodeURIComponent(sessionId)}`,
        { method: "DELETE", credentials: "include" }
      );
      if (res.status === 401) {
        onSessionExpired();
        return;
      }
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || "Não foi possível encerrar a sessão.");
        return;
      }
      setFeedback("Sessão remota encerrada com sucesso.");
      await onRefresh();
    } catch {
      setError("Erro de rede ao encerrar sessão remota.");
    } finally {
      setRevokingId(null);
    }
  }

  async function handleRevokeAllOthers() {
    setRevokingOthers(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/auth/sessions?allOthers=true", {
        method: "DELETE",
        credentials: "include",
      });
      if (res.status === 401) {
        onSessionExpired();
        return;
      }
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(
          data?.error || "Não foi possível encerrar as restantes sessões."
        );
        return;
      }
      setRevokeOthersModalOpen(false);
      setFeedback("Todas as restantes sessões ativas foram encerradas.");
      await onRefresh();
    } catch {
      setError("Erro de rede ao encerrar as restantes sessões.");
    } finally {
      setRevokingOthers(false);
    }
  }

  async function handleAddPasskey() {
    setError(null);
    setFeedback(null);
    if (!webauthnSupported) {
      setError(
        "Este navegador ou contexto não suporta WebAuthn/Passkeys. Não simulamos autenticação biométrica falsa."
      );
      return;
    }

    setPasskeyBusy(true);
    try {
      const chRes = await fetch("/api/auth/webauthn?action=challenge", {
        credentials: "include",
      });
      if (chRes.status === 401) {
        onSessionExpired();
        return;
      }
      const chData = await chRes.json();
      if (!chRes.ok) {
        setError(chData.error || "Não foi possível iniciar o desafio WebAuthn.");
        return;
      }

      const challengeBytes = Uint8Array.from(
        atob(chData.challenge.replace(/-/g, "+").replace(/_/g, "/")),
        (c) => c.charCodeAt(0)
      );

      const cred = (await navigator.credentials.create({
        publicKey: {
          challenge: challengeBytes,
          rp: { name: "WALK Fintech" },
          user: {
            id: new TextEncoder().encode(chData.user.id),
            name: chData.user.email,
            displayName: chData.user.fullName,
          },
          pubKeyCredParams: [{ type: "public-key", alg: -7 }],
          authenticatorSelection: { userVerification: "preferred" },
          timeout: 60000,
        },
      })) as PublicKeyCredential | null;

      if (!cred) {
        setError("Registo de Passkey cancelado pelo utilizador.");
        return;
      }

      const saveRes = await fetch("/api/auth/webauthn", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          challenge: chData.challenge,
          credentialId: cred.id,
          publicKeyB64: btoa(cred.id),
          label: `Passkey (${new Date().toLocaleDateString("pt-PT")})`,
        }),
      });
      if (saveRes.status === 401) {
        onSessionExpired();
        return;
      }
      const saveData = await saveRes.json();
      if (!saveRes.ok) {
        setError(saveData.error || "Não foi possível guardar a Passkey.");
        return;
      }

      setFeedback("Passkey WebAuthn registada com sucesso.");
      await onRefresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? `WebAuthn indisponível neste contexto: ${err.message}`
          : "Falha ao registar Passkey."
      );
    } finally {
      setPasskeyBusy(false);
    }
  }

  async function handleRemovePasskey(id: string) {
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/auth/webauthn?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (res.status === 401) {
        onSessionExpired();
        return;
      }
      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "Não foi possível remover a Passkey.");
        return;
      }
      setFeedback("Passkey removida da conta.");
      await onRefresh();
    } catch {
      setError("Erro de rede ao remover Passkey.");
    }
  }

  async function handleLogoutConfirm() {
    setLoggingOut(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok && res.status !== 401) {
        setLogoutModalOpen(false);
        setError(
          `Não foi possível confirmar o encerramento da sessão no servidor (HTTP ${res.status}).`
        );
        return;
      }
      setIframeFallbackToken(null);
      window.location.assign("/entrar");
    } catch {
      setLogoutModalOpen(false);
      setError("Erro de rede ao terminar sessão. Tenta novamente.");
    } finally {
      setLoggingOut(false);
    }
  }

  async function handleCloseAccount(e: FormEvent) {
    e.preventDefault();
    setCloseError(null);
    setClosingAccount(true);
    try {
      const res = await fetch("/api/profile", {
        method: "DELETE",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: closePassword,
          confirmationText: closeConfirmation.trim(),
        }),
      });
      if (res.status === 401) {
        onSessionExpired();
        return;
      }
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setCloseError(
          data?.error ||
            `Não foi possível encerrar a conta (HTTP ${res.status}).`
        );
        return;
      }
      setIframeFallbackToken(null);
      window.location.assign("/entrar");
    } catch {
      setCloseError("Erro de rede ao contactar o servidor WALK.");
    } finally {
      setClosingAccount(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-36 w-full" />
        <Skeleton className="h-44 w-full" />
      </div>
    );
  }

  const otherSessionsCount = sessions.filter((s) => !s.isCurrent).length;

  return (
    <div className="space-y-6">
      {error && <AlertBanner tone="danger" title="Atenção" description={error} />}
      {feedback && (
        <AlertBanner
          tone="success"
          title="Segurança atualizada"
          description={feedback}
        />
      )}

      {/* Authentication & Access Controls */}
      <div className="rounded-2xl border border-walk-border bg-walk-surface divide-y divide-walk-border">
        <div className="p-5 sm:p-6">
          <h2 className="text-base font-bold text-walk-ink">
            Autenticação e credenciais
          </h2>
          <p className="text-xs text-walk-ink-secondary mt-0.5">
            Protege o acesso à tua conta com palavra-passe forte e credenciais de
            dispositivo.
          </p>
        </div>

        {/* Password Row */}
        <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-walk-surface-alt border border-walk-border flex items-center justify-center text-walk-forest shrink-0">
              <KeyRound className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-walk-ink">
                  Palavra-passe
                </p>
                <StatusBadge tone="success">Protegida (scrypt)</StatusBadge>
              </div>
              <p className="text-xs text-walk-ink-secondary mt-0.5 leading-relaxed">
                Alterar a palavra-passe encerra automaticamente todas as outras
                sessões ativas.
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setPwError(null);
              setPwModalOpen(true);
            }}
          >
            Alterar palavra-passe
          </Button>
        </div>

        {/* 2FA Row — honest unavailable status */}
        <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-walk-surface-alt border border-walk-border flex items-center justify-center text-walk-ink-muted shrink-0">
              <Smartphone className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-walk-ink">
                  Autenticação de dois fatores (2FA · TOTP / SMS)
                </p>
                <StatusBadge tone="neutral">Indisponível</StatusBadge>
              </div>
              <p className="text-xs text-walk-ink-secondary mt-0.5 leading-relaxed">
                Ainda não existe um fornecedor TOTP ou SMS ligado neste ambiente.
                Não apresentamos 2FA como ativo sem verificação criptográfica real.
              </p>
            </div>
          </div>
          <span className="text-xs font-medium text-walk-ink-muted shrink-0">
            Em preparação
          </span>
        </div>

        {/* Passkeys / WebAuthn Row */}
        <div className="p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="h-10 w-10 rounded-xl bg-walk-surface-alt border border-walk-border flex items-center justify-center text-walk-forest shrink-0">
                <Fingerprint className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-walk-ink">
                    Passkeys e autenticação biométrica (WebAuthn)
                  </p>
                  <StatusBadge
                    tone={passkeys.length > 0 ? "success" : "neutral"}
                  >
                    {passkeys.length > 0
                      ? `${passkeys.length} registada${passkeys.length === 1 ? "" : "s"}`
                      : "Não configurada"}
                  </StatusBadge>
                </div>
                <p className="text-xs text-walk-ink-secondary mt-0.5 leading-relaxed">
                  {webauthnSupported
                    ? "O teu navegador suporta a API WebAuthn nativa para registar uma Passkey do dispositivo."
                    : "O navegador ou contexto atual não expõe WebAuthn. A biometria nunca é simulada."}
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              loading={passkeyBusy}
              disabled={!webauthnSupported}
              onClick={() => void handleAddPasskey()}
            >
              <Fingerprint className="h-3.5 w-3.5" />
              Registar Passkey
            </Button>
          </div>

          {passkeys.length > 0 && (
            <ul className="rounded-xl border border-walk-border bg-walk-surface-alt/50 divide-y divide-walk-border text-xs">
              {passkeys.map((pk) => (
                <li
                  key={pk.id}
                  className="px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-walk-ink truncate">
                      {pk.label}
                    </p>
                    <p className="text-walk-ink-muted">
                      Registada em {formatDatePt(pk.createdAt)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleRemovePasskey(pk.id)}
                    aria-label={`Remover ${pk.label}`}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-walk-ink-muted hover:bg-walk-danger-bg hover:text-walk-danger transition-colors"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Active Sessions & Devices */}
      <div className="rounded-2xl border border-walk-border bg-walk-surface divide-y divide-walk-border">
        <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-walk-ink flex items-center gap-2">
              <Laptop className="h-4 w-4 text-walk-green" />
              Dispositivos e sessões ativas ({sessions.length})
            </h2>
            <p className="text-xs text-walk-ink-secondary mt-0.5">
              Revoga imediatamente o acesso de qualquer dispositivo que não
              reconheças.
            </p>
          </div>
          {otherSessionsCount > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setRevokeOthersModalOpen(true)}
            >
              <LogOut className="h-3.5 w-3.5" />
              Encerrar outras sessões ({otherSessionsCount})
            </Button>
          )}
        </div>

        {sessions.length === 0 ? (
          <div className="p-6 text-xs text-walk-ink-muted">
            Não foram encontradas sessões ativas registadas.
          </div>
        ) : (
          <ul className="divide-y divide-walk-border text-xs">
            {sessions.map((session) => (
              <li
                key={session.id}
                className="px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-walk-ink">
                      {session.deviceLabel}
                    </p>
                    {session.isCurrent && (
                      <StatusBadge tone="success">Sessão atual</StatusBadge>
                    )}
                  </div>
                  <p className="text-walk-ink-muted">
                    IP {session.ipAddress} · Última atividade:{" "}
                    {formatDatePt(session.lastActiveAt, true)}
                  </p>
                </div>
                {!session.isCurrent && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    loading={revokingId === session.id}
                    onClick={() => void handleRevokeSession(session.id)}
                  >
                    Encerrar acesso
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Recent Security History */}
      <div className="rounded-2xl border border-walk-border bg-walk-surface divide-y divide-walk-border">
        <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-walk-ink flex items-center gap-2">
              <Shield className="h-4 w-4 text-walk-green" />
              Histórico recente de segurança
            </h2>
            <p className="text-xs text-walk-ink-secondary mt-0.5">
              Últimos eventos críticos registados no servidor para a tua conta.
            </p>
          </div>
          <Link
            href="/app/seguranca"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-walk-border-strong px-3 text-xs font-semibold text-walk-ink hover:bg-walk-surface-alt transition-colors self-start sm:self-auto"
          >
            Ver auditoria completa
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {securityEvents.length === 0 ? (
          <div className="p-6 text-xs text-walk-ink-muted">
            Sem eventos de segurança registados até ao momento.
          </div>
        ) : (
          <ul className="divide-y divide-walk-border text-xs">
            {securityEvents.slice(0, 5).map((evt) => (
              <li
                key={evt.id}
                className="px-5 sm:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-walk-ink">{evt.summary}</p>
                  <p className="text-walk-ink-muted mt-0.5">
                    {formatDatePt(evt.createdAt, true)} · IP {evt.ipAddress}
                  </p>
                </div>
                <StatusBadge
                  tone={
                    evt.severity === "critical"
                      ? "danger"
                      : evt.severity === "warning"
                        ? "warning"
                        : "info"
                  }
                  className="self-start sm:self-auto"
                >
                  {evt.eventType}
                </StatusBadge>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Session Sign-Out & Account Closure */}
      <div className="rounded-2xl border border-walk-border bg-walk-surface divide-y divide-walk-border">
        <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-walk-ink">
              Terminar sessão neste dispositivo
            </p>
            <p className="text-xs text-walk-ink-secondary">
              Revoga imediatamente o token atual no servidor e limpa os dados de
              sessão do navegador.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setLogoutModalOpen(true)}
          >
            <LogOut className="h-4 w-4" />
            Terminar sessão
          </Button>
        </div>

        <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-walk-danger-bg/30 rounded-b-2xl">
          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-walk-danger flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4" />
              Encerramento da conta
            </p>
            <p className="text-xs text-walk-ink-secondary leading-relaxed">
              {user.isDemoAccount
                ? "A conta partilhada de demonstração (daniel@walk.demo) está protegida contra encerramento permanente. Podes testar o encerramento numa conta registada por ti."
                : "Encerra permanentemente o acesso à conta, revoga todas as sessões e cancela os cartões associados."}
            </p>
          </div>
          <Button
            type="button"
            variant="danger"
            size="sm"
            onClick={() => {
              setCloseError(null);
              setClosePassword("");
              setCloseConfirmation("");
              setCloseModalOpen(true);
            }}
          >
            Encerrar conta
          </Button>
        </div>
      </div>

      {/* Modal: Change Password */}
      <Modal
        open={pwModalOpen}
        onClose={() => {
          if (!pwSaving) setPwModalOpen(false);
        }}
        title="Alterar palavra-passe"
        description="A alteração é validada no servidor e encerra todas as outras sessões ativas."
      >
        <form onSubmit={handleChangePassword} className="space-y-4">
          {pwError && (
            <AlertBanner tone="danger" title="Não foi possível alterar" description={pwError} />
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="sec-current-pw"
              className="block text-xs font-semibold uppercase tracking-wider text-walk-ink-secondary"
            >
              Palavra-passe atual
            </label>
            <div className="relative">
              <input
                id="sec-current-pw"
                type={showCurrentPw ? "text" : "password"}
                autoComplete="current-password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full h-11 rounded-xl border border-walk-border-strong bg-walk-surface-elevated pl-3.5 pr-11 text-sm text-walk-ink focus:border-walk-green focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowCurrentPw((v) => !v)}
                aria-label={showCurrentPw ? "Ocultar palavra-passe atual" : "Mostrar palavra-passe atual"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-walk-ink-muted hover:text-walk-ink"
              >
                {showCurrentPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="sec-new-pw"
              className="block text-xs font-semibold uppercase tracking-wider text-walk-ink-secondary"
            >
              Nova palavra-passe
            </label>
            <div className="relative">
              <input
                id="sec-new-pw"
                type={showNewPw ? "text" : "password"}
                autoComplete="new-password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full h-11 rounded-xl border border-walk-border-strong bg-walk-surface-elevated pl-3.5 pr-11 text-sm text-walk-ink focus:border-walk-green focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowNewPw((v) => !v)}
                aria-label={showNewPw ? "Ocultar nova palavra-passe" : "Mostrar nova palavra-passe"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-walk-ink-muted hover:text-walk-ink"
              >
                {showNewPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <Input
            id="sec-confirm-pw"
            label="Confirmar nova palavra-passe"
            type="password"
            autoComplete="new-password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            error={
              confirmPassword.length > 0 && newPassword !== confirmPassword
                ? "As palavras-passe não coincidem."
                : undefined
            }
          />

          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 rounded-xl bg-walk-surface-alt p-3 border border-walk-border text-xs">
            {pwChecks.map((rule) => (
              <li
                key={rule.label}
                className={`flex items-center gap-1.5 ${
                  rule.ok ? "text-walk-green font-semibold" : "text-walk-ink-muted"
                }`}
              >
                <Check className="h-3.5 w-3.5 shrink-0" />
                {rule.label}
              </li>
            ))}
          </ul>

          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-2">
            <Button
              type="button"
              variant="secondary"
              disabled={pwSaving}
              onClick={() => setPwModalOpen(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" loading={pwSaving} disabled={!pwValid}>
              Confirmar alteração
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Confirm Revoke Other Sessions */}
      <Modal
        open={revokeOthersModalOpen}
        onClose={() => {
          if (!revokingOthers) setRevokeOthersModalOpen(false);
        }}
        title="Encerrar todas as outras sessões?"
        description="Apenas a tua sessão atual permanecerá ativa. Todos os outros navegadores e dispositivos terão de iniciar sessão novamente."
      >
        <div className="space-y-5">
          <div className="flex items-start gap-3 rounded-xl border border-walk-border bg-walk-surface-alt p-3.5 text-xs text-walk-ink-secondary">
            <ShieldCheck className="h-4 w-4 text-walk-forest shrink-0 mt-0.5" />
            <span>
              Serão revogadas{" "}
              <strong className="text-walk-ink">
                {otherSessionsCount} outra{otherSessionsCount === 1 ? "" : "s"} sessão
                {otherSessionsCount === 1 ? "" : "ões"}
              </strong>{" "}
              de imediato no servidor.
            </span>
          </div>
          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5">
            <Button
              type="button"
              variant="secondary"
              disabled={revokingOthers}
              onClick={() => setRevokeOthersModalOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="forest"
              loading={revokingOthers}
              onClick={() => void handleRevokeAllOthers()}
            >
              Confirmar encerramento
            </Button>
          </div>
        </div>
      </Modal>

      {/* Modal: Confirm Logout */}
      <Modal
        open={logoutModalOpen}
        onClose={() => {
          if (!loggingOut) setLogoutModalOpen(false);
        }}
        title="Terminar sessão?"
        description="O teu token de sessão será revogado imediatamente no servidor."
      >
        <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5">
          <Button
            type="button"
            variant="secondary"
            disabled={loggingOut}
            onClick={() => setLogoutModalOpen(false)}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            variant="forest"
            loading={loggingOut}
            onClick={() => void handleLogoutConfirm()}
          >
            <LogOut className="h-4 w-4" />
            Terminar sessão
          </Button>
        </div>
      </Modal>

      {/* Modal: Close Account */}
      <Modal
        open={closeModalOpen}
        onClose={() => {
          if (!closingAccount) setCloseModalOpen(false);
        }}
        title="Encerramento da conta WALK"
        description="Esta operação é irreversível e exige confirmação da tua palavra-passe no servidor."
      >
        {user.isDemoAccount ? (
          <div className="space-y-4">
            <AlertBanner
              tone="info"
              title="Conta de demonstração protegida"
              description="A conta partilhada daniel@walk.demo não pode ser encerrada permanentemente para garantir que o ambiente de demonstração se mantém disponível. Cria uma conta própria em /registar para testar o fluxo completo de encerramento."
            />
            <div className="flex justify-end gap-2.5">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setCloseModalOpen(false)}
              >
                Fechar
              </Button>
              <Link
                href="/registar"
                className="inline-flex h-11 items-center rounded-xl bg-walk-forest px-4 text-sm font-semibold text-white hover:bg-walk-forest-light"
              >
                Criar conta própria
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleCloseAccount} className="space-y-4">
            {closeError && (
              <AlertBanner
                tone="danger"
                title="Não foi possível encerrar"
                description={closeError}
              />
            )}

            <div className="rounded-xl border border-walk-danger/25 bg-walk-danger-bg/60 p-3.5 text-xs text-red-950 space-y-1">
              <p className="font-bold">Ao confirmar o encerramento:</p>
              <ul className="list-disc pl-4 space-y-0.5">
                <li>Todas as sessões ativas são revogadas de imediato.</li>
                <li>Todos os cartões associados são cancelados.</li>
                <li>Não será possível voltar a iniciar sessão com este e-mail.</li>
              </ul>
            </div>

            <Input
              id="close-account-password"
              label="Palavra-passe atual"
              type="password"
              autoComplete="current-password"
              required
              value={closePassword}
              onChange={(e) => setClosePassword(e.target.value)}
            />

            <Input
              id="close-account-confirm"
              label='Escreve "ENCERRAR" para confirmar'
              required
              value={closeConfirmation}
              onChange={(e) => setCloseConfirmation(e.target.value)}
              placeholder="ENCERRAR"
            />

            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-2">
              <Button
                type="button"
                variant="secondary"
                disabled={closingAccount}
                onClick={() => setCloseModalOpen(false)}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                variant="danger"
                loading={closingAccount}
                disabled={
                  !closePassword || closeConfirmation.trim() !== "ENCERRAR"
                }
              >
                Confirmar encerramento permanente
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
