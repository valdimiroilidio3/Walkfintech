"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Fingerprint,
  KeyRound,
  Laptop,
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

  // Feedback
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [sesRes, webRes, evtRes] = await Promise.all([
        fetch("/api/auth/sessions", { credentials: "include", cache: "no-store" }),
        fetch("/api/auth/webauthn", { credentials: "include", cache: "no-store" }),
        fetch("/api/security/events", { credentials: "include", cache: "no-store" }),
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
    if (typeof window === "undefined" || !("PublicKeyCredential" in window)) {
      setError(
        "Este navegador ou contexto não suporta WebAuthn/Passkeys. Não simulamos biometria falsa."
      );
      return;
    }

    try {
      const chRes = await fetch("/api/auth/webauthn?action=challenge");
      const chData = await chRes.json();
      if (!chRes.ok) throw new Error(chData.error);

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
        setError("Registo de Passkey cancelado.");
        return;
      }

      const saveRes = await fetch("/api/auth/webauthn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          challenge: chData.challenge,
          credentialId: cred.id,
          publicKeyB64: btoa(cred.id),
          label: `Passkey (${new Date().toLocaleDateString("pt-PT")})`,
        }),
      });
      const saveData = await saveRes.json();
      if (!saveRes.ok) throw new Error(saveData.error);
      setFeedback("Passkey WebAuthn registada com sucesso.");
      await loadAll();
    } catch (err) {
      setError(
        err instanceof Error
          ? `WebAuthn indisponível neste contexto: ${err.message}`
          : "Falha ao registar Passkey."
      );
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

          {/* Daily Limit + WebAuthn */}
          <div className="lg:col-span-5 space-y-6">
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
