"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";

import {
  isValidThemePreference,
  resolveThemePreference,
  THEME_STORAGE_KEY,
  type ResolvedTheme,
  type ThemePreference,
} from "@/lib/theme";

export {
  isValidThemePreference,
  resolveThemePreference,
  THEME_STORAGE_KEY,
  type ResolvedTheme,
  type ThemePreference,
};

export type VisualStyle = "liquid-glass" | "obsidian" | "emerald" | "lava";
export const VISUAL_STYLE_STORAGE_KEY = "walk-visual-style";
export const NAV_PREFS_STORAGE_KEY = "walk-nav-prefs";

export interface NavPreferences {
  hideNavLabels: boolean;
  hideNavOnScroll: boolean;
  navOrder: string[];
}

export const DEFAULT_NAV_ORDER = [
  "/app",
  "/app/transferencias",
  "/app/cartoes",
  "/app/contas",
  "/app/analise",
];

const DEFAULT_NAV_PREFS: NavPreferences = {
  hideNavLabels: false,
  hideNavOnScroll: false,
  navOrder: DEFAULT_NAV_ORDER,
};

interface ThemeContextValue {
  theme: ThemePreference;
  resolvedTheme: ResolvedTheme;
  setTheme: (next: ThemePreference) => void;
  toggleTheme: () => void;
  visualStyle: VisualStyle;
  setVisualStyle: (next: VisualStyle) => void;
  navPrefs: NavPreferences;
  updateNavPrefs: (patch: Partial<NavPreferences>) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

/**
 * Surface-level theme lock (see `docs/walk-design-system.md` §6).
 *
 * The public marketing site is light-only by brand decision, with the landing
 * as the single deliberately dark surface. A shell declares `data-theme-lock`
 * and the provider refuses to paint the other theme inside it, whatever the
 * stored preference or the OS setting says.
 */
export function resolveThemeLock(): ResolvedTheme | null {
  if (typeof document === "undefined") return null;
  if (document.querySelector('[data-theme-lock="dark"]')) return "dark";
  if (document.querySelector('[data-theme-lock="light"]')) return "light";
  return null;
}

function applyThemeToDocument(resolved: ResolvedTheme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const lock = resolveThemeLock();
  const effective: ResolvedTheme = lock ?? resolved;
  // A locked shell already declares its own palette tokens, so only the native
  // chrome (scrollbars, form controls) follows the lock — toggling the global
  // `dark` class there would fight the shell.
  root.classList.toggle("dark", effective === "dark" && lock === null);
  root.dataset.theme = effective;
  root.style.colorScheme = effective;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [theme, setThemeState] = useState<ThemePreference>("light");
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>("light");

  useEffect(() => {
    let stored: ThemePreference = "light";
    try {
      const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (isValidThemePreference(raw)) {
        stored = raw;
      }
    } catch {
      // Ignore locked storage
    }

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const initialResolved = resolveThemePreference(stored, media.matches);
    setThemeState(stored);
    setResolvedTheme(initialResolved);
    applyThemeToDocument(initialResolved);

    const handleChange = (e: MediaQueryListEvent) => {
      setThemeState((current) => {
        if (current === "system") {
          const next = resolveThemePreference("system", e.matches);
          setResolvedTheme(next);
          applyThemeToDocument(next);
        }
        return current;
      });
    };

    media.addEventListener("change", handleChange);
    return () => media.removeEventListener("change", handleChange);
  }, []);

  // Client-side navigation does not remount this provider, so the stored
  // preference has to be re-asserted when moving between the light-only public
  // shell and the app (which does honour dark mode).
  useEffect(() => {
    applyThemeToDocument(resolvedTheme);
  }, [pathname, resolvedTheme]);

  const setTheme = useCallback((next: ThemePreference) => {
    setThemeState(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore locked storage
    }
    const prefersDark =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches;
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const resolved = resolveThemePreference(next, prefersDark);

    if (typeof document !== "undefined" && !prefersReducedMotion) {
      const root = document.documentElement;
      root.classList.add("walk-theme-transitioning");
      applyThemeToDocument(resolved);
      window.setTimeout(() => {
        root.classList.remove("walk-theme-transitioning");
      }, 220);
    } else {
      applyThemeToDocument(resolved);
    }

    setResolvedTheme(resolved);
  }, []);

  const [visualStyle, setVisualStyleState] = useState<VisualStyle>("liquid-glass");
  const [navPrefs, setNavPrefsState] = useState<NavPreferences>(DEFAULT_NAV_PREFS);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(VISUAL_STYLE_STORAGE_KEY) as VisualStyle | null;
      const valid: VisualStyle[] = ["liquid-glass", "obsidian", "emerald", "lava"];
      const initial = saved && valid.includes(saved) ? saved : "liquid-glass";
      setVisualStyleState(initial);
      document.documentElement.dataset.visualStyle = initial;
    } catch {
      document.documentElement.dataset.visualStyle = "liquid-glass";
    }
    try {
      const rawNav = window.localStorage.getItem(NAV_PREFS_STORAGE_KEY);
      if (rawNav) {
        const parsed = JSON.parse(rawNav) as Partial<NavPreferences>;
        setNavPrefsState({
          hideNavLabels: Boolean(parsed.hideNavLabels),
          hideNavOnScroll: Boolean(parsed.hideNavOnScroll),
          navOrder:
            Array.isArray(parsed.navOrder) && parsed.navOrder.length > 0
              ? parsed.navOrder
              : DEFAULT_NAV_ORDER,
        });
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const updateNavPrefs = useCallback((patch: Partial<NavPreferences>) => {
    setNavPrefsState((prev) => {
      const next = { ...prev, ...patch };
      try {
        window.localStorage.setItem(NAV_PREFS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const setVisualStyle = useCallback((next: VisualStyle) => {
    setVisualStyleState(next);
    try {
      window.localStorage.setItem(VISUAL_STYLE_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
    if (typeof document !== "undefined") {
      document.documentElement.dataset.visualStyle = next;
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(resolvedTheme === "dark" ? "light" : "dark");
  }, [resolvedTheme, setTheme]);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        resolvedTheme,
        setTheme,
        toggleTheme,
        visualStyle,
        setVisualStyle,
        navPrefs,
        updateNavPrefs,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    return {
      theme: "light",
      resolvedTheme: "light",
      setTheme: () => {},
      toggleTheme: () => {},
      visualStyle: "liquid-glass",
      setVisualStyle: () => {},
      navPrefs: DEFAULT_NAV_PREFS,
      updateNavPrefs: () => {},
    };
  }
  return ctx;
}
