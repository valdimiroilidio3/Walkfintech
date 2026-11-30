"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  Fingerprint,
  KeyRound,
  Laptop,
  Lock,
  LogOut,
  Shield,
  Sliders,
  Trash2,
} from "lucide-react";
import { useAppContext } from "@/components/app/AppContext";
import {
  AlertBanner,
  Button,
  Card,
  Input,
  Skeleton,
  StatusBadge,
} from "@/components/ui/primitives";
import { setIframeFallbackToken } from "@/lib/client-auth";
import { formatMinorMoney } from "@/lib/money";
import { formatDatePt } from "@/lib/utils";
import { registerPlatformBiometricCredential } from "@/lib/webauthn-client";
import type {
  AuditEventRecord,
  SecurityEventRecord,
  SessionRecord,
  WebAuthnCredentialRecord,
} from "@/lib/types";

export default function SegurancaAppPage() {
  const { user, setUser } = useAppContext();

  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [passkeys, setPasskeys] = useState<WebAuthnCredentialRecord[]>([]);
  const [secEvents, setSecEvents] = useState<SecurityEventRecord[]>([]);
  const [auditEvents, setAuditEvents] = useState<AuditEventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [logTab, setLogTab] = useState<"security" | "audit">("security");

  // Password change
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [pwLoading, setPwLoading] = useState(false);

  // Daily transfer limit
  const [dailyLimit, setDailyLimit] = useState(user.dailyTransferLimitMinor);
  const [limitSaving, setLimitSaving] = useState(false);

  // Quick PIN access status
  const [pinDeviceActive, setPinDeviceActive] = useState(false);
  const [pinDeviceCount, setPinDeviceCount] = useState(0);
  const [pinActionLoading, setPinActionLoading] = useState(false);

  // Feedback
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [sesRes, webRes, evtRes, pinRes] = await Promise.all([
        fetch("/api/auth/sessions", { credentials: "include", cache: "no-store" }),
        fetch("/api/auth/webauthn", { credentials: "include", cache: "no-store" }),
        fetch("/api/security/events", { credentials: "include", cache: "no-store" }),
        fetch("/api/auth/pin/status", { credentials: "include", cache: "no-store" }),
      ]);
      if (sesRes.status === 401 || webRes.status === 401 || evtRes.status === 401) {
        setIframeFallbackToken(null);
        window.location.replace("/entrar?expired=1");
        return;
      }
      if (sesRes.ok) {
        const s = await sesRes.json();
        setSessions(s.sessions || []);
      }
      if (webRes.ok) {
        const w = await webRes.json();
        setPasskeys(w.credentials || []);
      }
      if (evtRes.ok) {
        const e = await evtRes.json();
        setSecEvents(e.securityEvents || []);
        setAuditEvents(e.auditEvents || []);
      }
      if (pinRes.ok) {
        const p = (await pinRes.json()) as {
          devicePinBoundToCurrentUser?: boolean;
          activeDeviceCount?: number;
        };
        setPinDeviceActive(Boolean(p.devicePinBoundToCurrentUser));
        setPinDeviceCount(typeof p.activeDeviceCount === "number" ? p.activeDeviceCount : 0);
      }
    } catch {
      setError("Erro de rede ao carregar dados de segurança.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function revokeSession(id?: string) {
    setError(null);
    setFeedback(null);
    const url = id
      ? `/api/auth/sessions?sessionId=${encodeURIComponent(id)}`
      : "/api/auth/sessions?allOthers=true";
    try {
      const res = await fetch(url, { method: "DELETE", credentials: "include" });
      if (res.status === 401) {
        setIframeFallbackToken(null);
        window.location.replace("/entrar?expired=1");
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Não foi possível encerrar a sessão.");
        return;
      }
      setFeedback(
        id
          ? "Sessão encerrada com sucesso."
          : "Todas as outras sessões foram encerradas."
      );
      await loadAll();
    } catch {
      setError("Erro de rede ao encerrar sessão.");
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    setPwLoading(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setFeedback(data.message);
      setCurrentPassword("");
      setNewPassword("");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao alterar palavra-passe.");
    } finally {
      setPwLoading(false);
    }
  }

  async function handleSaveLimit() {
    setLimitSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dailyTransferLimitMinor: dailyLimit }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setUser(data.user);
      setFeedback(
        `Limite diário de transferências atualizado para ${formatMinorMoney(dailyLimit, "EUR")}.`
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao guardar limite.");
    } finally {
      setLimitSaving(false);
    }
  }

  async function handleAddPasskey() {
    setError(null);
    setFeedback(null);
    const result = await registerPlatformBiometricCredential(
      `Passkey (${new Date().toLocaleDateString("pt-PT")})`
    );
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setFeedback("Passkey WebAuthn registada com sucesso.");
    await loadAll();
  }

  async function handleLockWithPin() {
    setPinActionLoading(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/auth/pin/lock", {
        method: "POST",
        credentials: "include",
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        redirectTo?: string;
      } | null;
      if (!res.ok || !data?.ok) {
        setError(data?.error || "Não foi possível bloquear a sessão.");
        return;
      }
      setIframeFallbackToken(null);
      window.location.assign(data.redirectTo || "/pin");
    } catch {
      setError("Erro de rede ao bloquear a sessão.");
    } finally {
      setPinActionLoading(false);
    }
  }

  async function handleDisableAllPins() {
    setPinActionLoading(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/auth/pin?scope=all", {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) {
        setError("Não foi possível revogar o PIN.");
        return;
      }
      setFeedback("PIN de acesso rápido revogado com sucesso.");
      await loadAll();
    } catch {
      setError("Erro de rede ao revogar o PIN.");
    } finally {
      setPinActionLoading(false);
    }
  }

  async function removePasskey(id: string) {
    const res = await fetch(`/api/auth/webauthn?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setFeedback("Passkey removida.");
      await loadAll();
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-walk-ink">
          Segurança
        </h1>
        <p className="text-sm text-walk-ink-secondary mt-0.5">
          Gere sessões ativas, Passkeys WebAuthn, limites diários e consulta o registo
          de auditoria.
        </p>
      </div>

      {error && <AlertBanner tone="danger" title="Atenção" description={error} />}
      {feedback && (
        <AlertBanner tone="success" title="Segurança atualizada" description={feedback} />
      )}

      {loading ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Active Sessions */}
          <Card className="lg:col-span-7 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-walk-ink flex items-center gap-2">
                <Laptop className="h-4 w-4 text-walk-green" /> Sessões e
                dispositivos ativos ({sessions.length})
              </h2>
              {sessions.length > 1 && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void revokeSession()}
                >
                  <LogOut className="h-3.5 w-3.5" /> Encerrar outras sessões
                </Button>
              )}
            </div>

            <ul className="divide-y divide-walk-border text-xs">
              {sessions.map((s) => (
                <li
                  key={s.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-walk-ink">{s.deviceLabel}</p>
                      {s.isCurrent && (
                        <StatusBadge tone="success">Sessão atual</StatusBadge>
                      )}
                    </div>
                    <p className="text-walk-ink-muted mt-0.5">
                      IP: {s.ipAddress} · Última atividade:{" "}
                      {formatDatePt(s.lastActiveAt, true)}
                    </p>
                  </div>
                  {!s.isCurrent && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => void revokeSession(s.id)}
                    >
                      Encerrar
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </Card>

          {/* Daily Limit + PIN Quick Access + WebAuthn */}
          <div className="lg:col-span-5 space-y-6">
            <Card className="p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-walk-ink flex items-center gap-2">
                  <Lock className="h-4 w-4 text-walk-green" /> Acesso rápido por PIN
                </h2>
                <StatusBadge tone={pinDeviceActive ? "success" : "neutral"}>
                  {pinDeviceActive ? "Ativo neste dispositivo" : "Não configurado"}
                </StatusBadge>
              </div>
              <p className="text-xs text-walk-ink-secondary leading-relaxed">
                O PIN de 4 dígitos é encriptado no servidor e vinculado a este
                dispositivo por cookie HttpOnly seguro, com bloqueio progressivo em
                tentativas inválidas.
                {pinDeviceCount > 0
                  ? ` (${pinDeviceCount} dispositivo${pinDeviceCount > 1 ? "s" : ""} autorizado${pinDeviceCount > 1 ? "s" : ""})`
                  : ""}
              </p>
              <div className="flex flex-wrap gap-2">
                <Link
                  href="/configurar-pin?from=seguranca"
                  className="inline-flex min-h-[38px] items-center justify-center rounded-xl bg-[#075B3C] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#087A4B]"
                >
                  {pinDeviceActive ? "Alterar PIN" : "Configurar PIN de 4 dígitos"}
                </Link>
                {pinDeviceActive && (
                  <Button
                    size="sm"
                    variant="outline"
                    loading={pinActionLoading}
                    onClick={() => void handleLockWithPin()}
                  >
                    <Lock className="h-3.5 w-3.5" /> Bloquear agora
                  </Button>
                )}
                {pinDeviceCount > 0 && (
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={pinActionLoading}
                    onClick={() => void handleDisableAllPins()}
                  >
                    Desativar PIN
                  </Button>
                )}
              </div>
            </Card>

            <Card className="p-6 space-y-4">
              <h2 className="text-base font-bold text-walk-ink flex items-center gap-2">
                <Sliders className="h-4 w-4 text-walk-green" /> Limite diário de
                transferências
              </h2>
              <div className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-walk-ink-secondary">Máximo diário (eq. EUR)</span>
                  <span className="font-mono font-bold text-walk-forest tabular-nums">
                    {formatMinorMoney(dailyLimit, "EUR")}
                  </span>
                </div>
                <input
                  type="range"
                  min={50000}
                  max={2500000}
                  step={50000}
                  value={dailyLimit}
                  onChange={(e) => setDailyLimit(Number(e.target.value))}
                  className="w-full accent-walk-green"
                />
              </div>
              <Button
                size="sm"
                loading={limitSaving}
                onClick={() => void handleSaveLimit()}
              >
                Guardar limite
              </Button>
            </Card>

            <Card className="p-6 space-y-4">
              <h2 className="text-base font-bold text-walk-ink flex items-center gap-2">
                <Fingerprint className="h-4 w-4 text-walk-green" /> Passkeys /
                WebAuthn
              </h2>
              <p className="text-xs text-walk-ink-secondary leading-relaxed">
                Regista o autenticador biométrico nativo do teu dispositivo através de
                WebAuthn.
              </p>

              {passkeys.length > 0 && (
                <ul className="divide-y divide-walk-border text-xs">
                  {passkeys.map((pk) => (
                    <li
                      key={pk.id}
                      className="py-2 flex items-center justify-between gap-2"
                    >
                      <div>
                        <p className="font-bold text-walk-ink">{pk.label}</p>
                        <p className="text-walk-ink-muted">
                          Adicionada em {formatDatePt(pk.createdAt)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void removePasskey(pk.id)}
                        aria-label="Remover passkey"
                        className="p-1.5 rounded-lg text-walk-ink-muted hover:bg-walk-danger-bg hover:text-walk-danger"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <Button size="sm" variant="outline" onClick={() => void handleAddPasskey()}>
                <Fingerprint className="h-4 w-4" /> Registar nova Passkey
              </Button>
            </Card>
          </div>

          {/* Change Password */}
          <Card className="lg:col-span-5 p-6">
            <form onSubmit={handleChangePassword} className="space-y-4">
              <h2 className="text-base font-bold text-walk-ink flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-walk-green" /> Alterar
                palavra-passe
              </h2>
              <Input
                label="Palavra-passe atual"
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
              <Input
                label="Nova palavra-passe"
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                hint="Mínimo 10 caracteres, maiúscula, minúscula e número."
              />
              <Button type="submit" size="sm" loading={pwLoading}>
                Atualizar palavra-passe
              </Button>
            </form>
          </Card>

          {/* Security & Audit Logs */}
          <Card className="lg:col-span-7 p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-bold text-walk-ink flex items-center gap-2">
                <Shield className="h-4 w-4 text-walk-green" /> Registos de
                atividade
              </h2>
              <div className="inline-flex rounded-xl bg-walk-surface-alt p-1 border border-walk-border">
                <button
                  type="button"
                  onClick={() => setLogTab("security")}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                    logTab === "security"
                      ? "bg-walk-forest text-white"
                      : "text-walk-ink-secondary"
                  }`}
                >
                  Segurança ({secEvents.length})
                </button>
                <button
                  type="button"
                  onClick={() => setLogTab("audit")}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                    logTab === "audit"
                      ? "bg-walk-forest text-white"
                      : "text-walk-ink-secondary"
                  }`}
                >
                  Auditoria ({auditEvents.length})
                </button>
              </div>
            </div>

            {logTab === "security" ? (
              <ul className="divide-y divide-walk-border text-xs max-h-80 overflow-y-auto">
                {secEvents.map((e) => (
                  <li key={e.id} className="py-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-walk-ink">{e.summary}</span>
                      <StatusBadge
                        tone={
                          e.severity === "critical"
                            ? "danger"
                            : e.severity === "warning"
                              ? "warning"
                              : "info"
                        }
                      >
                        {e.eventType}
                      </StatusBadge>
                    </div>
                    <p className="text-walk-ink-muted">
                      {formatDatePt(e.createdAt, true)} · IP {e.ipAddress}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <ul className="divide-y divide-walk-border text-xs max-h-80 overflow-y-auto">
                {auditEvents.map((a) => (
                  <li key={a.id} className="py-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-walk-forest">
                        {a.action}
                      </span>
                      <StatusBadge
                        tone={
                          a.status === "success"
                            ? "success"
                            : a.status === "pending"
                              ? "warning"
                              : "danger"
                        }
                      >
                        {a.status}
                      </StatusBadge>
                    </div>
                    <p className="text-walk-ink-secondary">{a.details}</p>
                    <p className="text-walk-ink-muted">
                      {formatDatePt(a.createdAt, true)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
