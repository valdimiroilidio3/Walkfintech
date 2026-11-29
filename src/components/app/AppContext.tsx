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
  toggleHideBalances: () => void;
  unreadNotifications: number;
  setUnreadNotifications: (n: number) => void;
  refreshUser: () => Promise<void>;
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
    const res = await fetch("/api/auth/me");
    if (res.ok) {
      const data = await res.json();
      if (data.user) setUser(data.user);
    }
  }, []);

  return (
    <AppContext.Provider
      value={{
        user,
        setUser,
        hideBalances,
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
