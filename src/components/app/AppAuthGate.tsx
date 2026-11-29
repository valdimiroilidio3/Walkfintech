"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { RefreshCw, WifiOff } from "lucide-react";
import { WalkLogo } from "@/components/brand/WalkLogo";
import { AppContextProvider } from "@/components/app/AppContext";
import { AppShell } from "@/components/app/AppShell";
import { Button } from "@/components/ui/primitives";
import {
  getIframeFallbackToken,
  installIframeAuthFetchPatch,
  setIframeFallbackToken,
} from "@/lib/client-auth";
import { isValidUserProfilePayload } from "@/lib/profile-form";
import type { UserProfile } from "@/lib/types";

const SESSION_CHECK_TIMEOUT_MS = 10_000;

export function AppAuthGate({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [status, setStatus] = useState<"checking" | "ready" | "error">(
    "checking"
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const verifySession = useCallback(async () => {
    installIframeAuthFetchPatch();

    const fallbackToken = getIframeFallbackToken();
    if (!fallbackToken) {
      window.location.replace("/entrar?expired=1");
      return;
    }

    setStatus("checking");
    setErrorMessage(null);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => {
      controller.abort();
    }, SESSION_CHECK_TIMEOUT_MS);

    try {
      const meRes = await fetch("/api/auth/me", {
        credentials: "include",
        cache: "no-store",
        signal: controller.signal,
      });

      if (meRes.status === 401 || meRes.status === 403) {
        setIframeFallbackToken(null);
        window.location.replace("/entrar?expired=1");
        return;
      }

      if (!meRes.ok) {
        setErrorMessage(
          `Não foi possível validar a sessão no servidor (HTTP ${meRes.status}). Tenta novamente.`
        );
        setStatus("error");
        return;
      }

      let meData: unknown;
      try {
        meData = await meRes.json();
      } catch {
        setErrorMessage(
          "Resposta inválida ao verificar a sessão. Tenta novamente."
        );
        setStatus("error");
        return;
      }

      const candidateUser =
        meData && typeof meData === "object"
          ? (meData as { user?: unknown }).user
          : undefined;

      if (!isValidUserProfilePayload(candidateUser)) {
        setErrorMessage(
          "Dados de sessão incompletos recebidos do servidor. Tenta novamente."
        );
        setStatus("error");
        return;
      }

      let unread = 0;
      try {
        const notifRes = await fetch("/api/notifications", {
          credentials: "include",
          cache: "no-store",
          signal: controller.signal,
        });
        if (notifRes.ok) {
          const notifData = (await notifRes.json()) as { unreadCount?: number };
          unread = Number(notifData.unreadCount || 0);
        }
      } catch {
        // Non-blocking notification badge load
      }

      setUser(candidateUser);
      setUnreadCount(unread);
      setStatus("ready");
    } catch (err) {
      const isTimeout =
        err instanceof DOMException && err.name === "AbortError";
      setErrorMessage(
        isTimeout
          ? "A validação da sessão excedeu o tempo limite. Verifica a tua ligação e tenta novamente."
          : "Falha de rede ao contactar o servidor WALK. A tua sessão não foi descartada."
      );
      setStatus("error");
    } finally {
      clearTimeout(timeoutId);
    }
  }, []);

  useEffect(() => {
    void verifySession();
  }, [verifySession]);

  if (status === "error") {
    return (
      <div className="min-h-screen bg-walk-surface-alt flex flex-col items-center justify-center p-6">
        <div
          role="alert"
          className="w-full max-w-md rounded-2xl border border-walk-border bg-walk-surface p-6 text-center space-y-5 shadow-walk-sm"
        >
          <div className="flex justify-center">
            <WalkLogo variant="auto" size="sm" />
          </div>
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-walk-warning-bg text-walk-warning">
            <WifiOff className="h-5 w-5" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-base font-bold text-walk-ink">
              Não foi possível validar a sessão
            </h1>
            <p className="text-xs text-walk-ink-secondary leading-relaxed">
              {errorMessage}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-1">
            <Button
              type="button"
              size="sm"
              onClick={() => void verifySession()}
            >
              <RefreshCw className="h-4 w-4" />
              Tentar novamente
            </Button>
            <Link
              href="/entrar"
              className="inline-flex h-9 items-center justify-center rounded-lg border border-walk-border-strong bg-walk-surface-elevated px-3.5 text-xs font-semibold text-walk-ink hover:bg-walk-surface-alt transition-colors"
            >
              Ir para iniciar sessão
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (status === "checking" || !user) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="min-h-screen bg-walk-surface-alt flex flex-col items-center justify-center gap-4 p-6"
      >
        <WalkLogo variant="auto" size="md" />
        <div className="h-1.5 w-36 overflow-hidden rounded-full bg-walk-muted">
          <div className="h-full w-1/2 animate-pulse rounded-full bg-walk-green" />
        </div>
        <p className="text-xs font-medium text-walk-ink-muted">
          A validar sessão segura WALK…
        </p>
      </div>
    );
  }

  return (
    <AppContextProvider initialUser={user} initialUnreadCount={unreadCount}>
      <AppShell>{children}</AppShell>
    </AppContextProvider>
  );
}
