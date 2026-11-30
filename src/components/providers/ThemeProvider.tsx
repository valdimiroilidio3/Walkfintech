"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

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

interface ThemeContextValue {
  theme: ThemePreference;
  resolvedTheme: ResolvedTheme;
  setTheme: (next: ThemePreference) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function applyThemeToDocument(resolved: ResolvedTheme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.toggle("dark", resolved === "dark");
  root.dataset.theme = resolved;
  root.style.colorScheme = resolved;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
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

  const toggleTheme = useCallback(() => {
    setTheme(resolvedTheme === "dark" ? "light" : "dark");
  }, [resolvedTheme, setTheme]);

  return (
    <ThemeContext.Provider
      value={{ theme, resolvedTheme, setTheme, toggleTheme }}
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
    };
  }
  return ctx;
}
