"use client";

import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";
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

  const prevHideBalancesDefaultRef = useRef<boolean>(
    initialUser.hideBalancesDefault
  );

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

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", {
        credentials: "include",
        cache: "no-store",
      });
      if (res.status === 401) {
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
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: "Falha de rede ao sincronizar dados da sessão.",
      };
    }
  }, [setUser]);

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
