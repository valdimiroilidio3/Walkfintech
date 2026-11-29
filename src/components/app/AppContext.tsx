"use client";

import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";
import type { UserProfile } from "@/lib/types";

interface AppContextValue {
  user: UserProfile;
  setUser: (u: UserProfile) => void;
  hideBalances: boolean;
  setHideBalances: (hidden: boolean) => void;
  toggleHideBalances: () => void;
  unreadNotifications: number;
  setUnreadNotifications: (n: number) => void;
  refreshUser: () => Promise<{ ok: boolean; expired?: boolean }>;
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
  const [user, setUser] = useState<UserProfile>(initialUser);
  const [hideBalances, setHideBalances] = useState<boolean>(
    initialUser.hideBalancesDefault
  );
  const [unreadNotifications, setUnreadNotifications] =
    useState<number>(initialUnreadCount);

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
      if (res.ok) {
        const data = await res.json();
        if (data.user) {
          setUser(data.user);
          return { ok: true };
        }
      }
      return { ok: false };
    } catch {
      return { ok: false };
    }
  }, []);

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
