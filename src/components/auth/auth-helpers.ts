export const WALK_AUTH_TOKENS = {
  green: "#008542",
  forest: "#003328",
  black: "#0F0F0F",
  white: "#FFFFFF",
  luminous: "#21F58A",
  darkCanvas: "#07130F",
} as const;

export const WALK_AUTH_PALETTE = {
  darkGreen: "#075B3C",
  primaryGreen: "#087A4B",
  limeAccent: "#B9FF00",
  deepBlack: "#050807",
  white: "#FFFFFF",
  surfaceSubtle: "#F5F7F6",
  borderLight: "#E2E8E5",
  mutedText: "#5B6660",
} as const;

export const ONBOARDING_SEEN_COOKIE = "walk_onboarding_seen";

export const AUTH_COUNTRIES = [
  "Portugal",
  "Moçambique",
  "Reino Unido",
  "Estados Unidos",
  "Espanha",
  "França",
  "Alemanha",
  "Brasil",
] as const;

export interface PasswordRequirement {
  id: "length" | "upper" | "lower" | "digit";
  label: string;
  met: boolean;
}

export interface PasswordStrengthResult {
  score: 0 | 1 | 2 | 3 | 4;
  label: "Por definir" | "Fraca" | "Média" | "Boa" | "Forte";
  checks: PasswordRequirement[];
  isValid: boolean;
}

const BASIC_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_CHARS_REGEX = /^\+?[0-9\s\-()]+$/;

export function validateEmailClient(email: string): string | null {
  const trimmed = email.trim();
  if (!trimmed) return "Introduz o teu endereço de e-mail.";
  if (!BASIC_EMAIL_REGEX.test(trimmed)) {
    return "Introduz um endereço de e-mail válido.";
  }
  return null;
}

export function validatePhoneOptionalClient(phone: string): string | null {
  const trimmed = phone.trim();
  if (!trimmed) return null;
  if (trimmed.length > 32 || !PHONE_CHARS_REGEX.test(trimmed)) {
    return "Introduz um número de telefone válido (ex.: +351 912 345 678).";
  }
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) {
    return "O número de telefone deve ter entre 7 e 15 dígitos.";
  }
  return null;
}

export function validateIdentifierClient(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return "Introduz o teu e-mail ou número de telefone.";
  }
  if (trimmed.includes("@")) {
    return BASIC_EMAIL_REGEX.test(trimmed)
      ? null
      : "Introduz um endereço de e-mail válido.";
  }
  if (!PHONE_CHARS_REGEX.test(trimmed)) {
    return "Introduz um e-mail ou número de telefone válido.";
  }
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) {
    return "Introduz um e-mail ou número de telefone válido.";
  }
  return null;
}

export function validatePinDigits(pin: string): string | null {
  if (!/^\d{4}$/.test(pin)) {
    return "O PIN deve ter exatamente 4 dígitos numéricos.";
  }
  return null;
}

export function evaluatePasswordStrength(
  password: string
): PasswordStrengthResult {
  const checks: PasswordRequirement[] = [
    { id: "length", label: "Mínimo 10 caracteres", met: password.length >= 10 },
    { id: "upper", label: "Uma letra maiúscula", met: /[A-Z]/.test(password) },
    { id: "lower", label: "Uma letra minúscula", met: /[a-z]/.test(password) },
    { id: "digit", label: "Pelo menos um número", met: /[0-9]/.test(password) },
  ];

  const metCount = checks.filter((c) => c.met).length;
  const hasBonus = password.length >= 14 || /[^A-Za-z0-9]/.test(password);

  if (password.length === 0) {
    return { score: 0, label: "Por definir", checks, isValid: false };
  }

  const isValid = metCount === 4;
  if (isValid && hasBonus) {
    return { score: 4, label: "Forte", checks, isValid: true };
  }
  if (isValid) {
    return { score: 3, label: "Boa", checks, isValid: true };
  }
  if (metCount >= 2) {
    return { score: 2, label: "Média", checks, isValid: false };
  }
  return { score: 1, label: "Fraca", checks, isValid: false };
}

/**
 * Strictly guards post-authentication redirects against open redirects.
 * Permits only internal /app/* paths, /onboarding, and /configurar-pin.
 */
export function getSafeNextPath(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith("//") ||
    trimmed.includes("://") ||
    trimmed.includes("\\")
  ) {
    return null;
  }
  if (/[\u0000-\u001F\u007F]/.test(trimmed)) return null;
  if (trimmed === "/onboarding" || trimmed === "/configurar-pin") {
    return trimmed;
  }
  if (trimmed === "/app" || trimmed.startsWith("/app/")) return trimmed;
  return null;
}

export function markOnboardingSeenClient(): void {
  if (typeof document === "undefined") return;
  try {
    const secureFlag =
      typeof window !== "undefined" && window.location.protocol === "https:"
        ? "; Secure"
        : "";
    document.cookie = `${ONBOARDING_SEEN_COOKIE}=1; Path=/; Max-Age=${60 * 60 * 24 * 180}; SameSite=Lax${secureFlag}`;
  } catch {
    // ignore restricted cookie environments
  }
}
