export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "walk_theme_preference";

export function resolveThemePreference(
  pref: ThemePreference,
  prefersDark: boolean
): ResolvedTheme {
  if (pref === "dark") return "dark";
  if (pref === "light") return "light";
  return prefersDark ? "dark" : "light";
}

export function isValidThemePreference(val: unknown): val is ThemePreference {
  return val === "light" || val === "dark" || val === "system";
}
