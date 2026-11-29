"use client";

import { useEffect, useState, type ReactNode } from "react";
import { WalkLogo } from "@/components/brand/WalkLogo";
import { AppContextProvider } from "@/components/app/AppContext";
import { AppShell } from "@/components/app/AppShell";
import {
  getIframeFallbackToken,
  installIframeAuthFetchPatch,
  setIframeFallbackToken,
} from "@/lib/client-auth";
import type { UserProfile } from "@/lib/types";

export function AppAuthGate({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    installIframeAuthFetchPatch();

    const fallbackToken = getIframeFallbackToken();
    if (!fallbackToken) {
      window.location.replace("/entrar?expired=1");
      return;
    }

    let cancelled = false;

    async function verifySession() {
      try {
        const meRes = await fetch("/api/auth/me", {
          credentials: "include",
          cache: "no-store",
        });
        if (!meRes.ok) {
          setIframeFallbackToken(null);
          window.location.replace("/entrar?expired=1");
          return;
        }
        const meData = (await meRes.json()) as { user: UserProfile };

        let unread = 0;
        try {
          const notifRes = await fetch("/api/notifications", {
            credentials: "include",
            cache: "no-store",
          });
          if (notifRes.ok) {
            const notifData = (await notifRes.json()) as { unreadCount?: number };
            unread = Number(notifData.unreadCount || 0);
          }
        } catch {
          // Non-blocking notification count
        }

        if (!cancelled) {
          setUser(meData.user);
          setUnreadCount(unread);
          setChecking(false);
        }
      } catch {
        setIframeFallbackToken(null);
        window.location.replace("/entrar?expired=1");
      }
    }

    void verifySession();
    return () => {
      cancelled = true;
    };
  }, []);

  if (checking || !user) {
    return (
      <div className="min-h-screen bg-walk-surface-alt flex flex-col items-center justify-center gap-4 p-6">
        <WalkLogo variant="dark" size="md" />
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
