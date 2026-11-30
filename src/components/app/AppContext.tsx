"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { setIframeFallbackToken } from "@/lib/client-auth";
import { isValidUserProfilePayload } from "@/lib/profile-form";
import type { UserProfile } from "@/lib/types";

interface AppContextValue {
  user: UserProfile;
  setUser: (u: UserProfile) => void;
  hideBalances: boolean;
  setHideBalances: (hidden: boolean) => void;
  toggleHideBalances: () => void;
  unreadNotifications: number;
  setUnreadNotifications: (n: number) => void;
  /** Monotonic counter incremented after financial mutations (transfers, payments, cards, topups) */
  dataVersion: number;
  /** ISO timestamp of the latest successful server data synchronization */
  lastSyncedAt: string | null;
  /** True while a background or page-level financial refresh is in progress */
  isSyncing: boolean;
  setIsSyncing: (syncing: boolean) => void;
  markSynced: () => void;
  /** Signals cross-page financial updates and refreshes unread notifications */
  notifyFinancialMutation: () => void;
  /** True if an API request returned 401 Unauthorized */
  sessionExpired: boolean;
  markSessionExpired: () => void;
  /** True when the browser reports no network connectivity */
  isOffline: boolean;
  refreshNotifications: () => Promise<void>;
  refreshUser: () => Promise<{
    ok: boolean;
    expired?: boolean;
    error?: string;
  }>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppContextProvider({
  initialUser,
  initialUnreadCount,
  children,
}: {
  initialUser: UserProfile;
  initialUnreadCount: number;
  children: ReactNode;
}) {
  const [user, setUserState] = useState<UserProfile>(initialUser);
  const [hideBalances, setHideBalances] = useState<boolean>(
    initialUser.hideBalancesDefault
  );
  const [unreadNotifications, setUnreadNotifications] =
    useState<number>(initialUnreadCount);
  const [dataVersion, setDataVersion] = useState<number>(0);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(() =>
    new Date().toISOString()
  );
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [sessionExpired, setSessionExpired] = useState<boolean>(false);
  const [isOffline, setIsOffline] = useState<boolean>(false);

  const prevHideBalancesDefaultRef = useRef<boolean>(
    initialUser.hideBalancesDefault
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    setIsOffline(!window.navigator.onLine);
    const onOffline = () => setIsOffline(true);
    const onOnline = () => {
      setIsOffline(false);
      setDataVersion((v) => v + 1);
    };
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    return () => {
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
    };
  }, []);

  const setUser = useCallback((nextUser: UserProfile) => {
    setUserState(nextUser);
    if (nextUser.hideBalancesDefault !== prevHideBalancesDefaultRef.current) {
      prevHideBalancesDefaultRef.current = nextUser.hideBalancesDefault;
      setHideBalances(nextUser.hideBalancesDefault);
    }
  }, []);

  const toggleHideBalances = useCallback(() => {
    setHideBalances((v) => !v);
  }, []);

  const markSynced = useCallback(() => {
    setLastSyncedAt(new Date().toISOString());
    setIsSyncing(false);
  }, []);

  const markSessionExpired = useCallback(() => {
    setIframeFallbackToken(null);
    setSessionExpired(true);
  }, []);

  const refreshNotifications = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications", {
        credentials: "include",
        cache: "no-store",
      });
      if (res.status === 401) {
        markSessionExpired();
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as { unreadCount?: number };
      if (typeof data.unreadCount === "number") {
        setUnreadNotifications(data.unreadCount);
      }
    } catch {
      // Non-blocking notification refresh
    }
  }, [markSessionExpired]);

  const notifyFinancialMutation = useCallback(() => {
    setDataVersion((v) => v + 1);
    setLastSyncedAt(new Date().toISOString());
    void refreshNotifications();
  }, [refreshNotifications]);

  const refreshUser = useCallback(async () => {
    setIsSyncing(true);
    try {
      const res = await fetch("/api/auth/me", {
        credentials: "include",
        cache: "no-store",
      });
      if (res.status === 401) {
        markSessionExpired();
        return { ok: false, expired: true };
      }
      if (!res.ok) {
        return {
          ok: false,
          error: `Erro ao sincronizar sessão (HTTP ${res.status}).`,
        };
      }
      let data: unknown;
      try {
        data = await res.json();
      } catch {
        return { ok: false, error: "Resposta inválida ao validar sessão." };
      }
      const candidate =
        data && typeof data === "object"
          ? (data as { user?: unknown }).user
          : undefined;
      if (!isValidUserProfilePayload(candidate)) {
        return { ok: false, error: "Dados de perfil inválidos recebidos." };
      }
      setUser(candidate);
      setSessionExpired(false);
      setLastSyncedAt(new Date().toISOString());
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: "Falha de rede ao sincronizar dados da sessão.",
      };
    } finally {
      setIsSyncing(false);
    }
  }, [markSessionExpired, setUser]);

  return (
    <AppContext.Provider
      value={{
        user,
        setUser,
        hideBalances,
        setHideBalances,
        toggleHideBalances,
        unreadNotifications,
        setUnreadNotifications,
        dataVersion,
        lastSyncedAt,
        isSyncing,
        setIsSyncing,
        markSynced,
        notifyFinancialMutation,
        sessionExpired,
        markSessionExpired,
        isOffline,
        refreshNotifications,
        refreshUser,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useAppContext must be used inside AppContextProvider.");
  }
  return ctx;
}

export function useOptionalAppContext(): AppContextValue | null {
  return useContext(AppContext);
}
