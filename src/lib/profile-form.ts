import {
  SUPPORTED_CURRENCIES,
  SUPPORTED_LANGUAGES,
  SUPPORTED_TIMEZONE_VALUES,
  type CurrencyCode,
  type LanguageCode,
  type UserProfile,
} from "./types";

export interface IdentityDraft {
  fullName: string;
  avatarUrl: string | null;
  phone: string;
  country: string;
}

export interface PreferencesDraft {
  displayCurrency: CurrencyCode;
  preferredLanguage: LanguageCode;
  timezone: string;
  hideBalancesDefault: boolean;
  notifyTransactions: boolean;
  notifySecurity: boolean;
  compactMode: boolean;
  analyticsConsent: boolean;
  marketingConsent: boolean;
  dailyTransferLimitMinor: number;
}

const PHONE_ALLOWED_CHARS_REGEX = /^\+?[0-9\s\-()]+$/;

export function normalizeDisplaySpaces(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

export function isValidPhoneInput(raw: string): boolean {
  const trimmed = normalizeDisplaySpaces(raw);
  if (trimmed.length === 0) return true;
  if (trimmed.length > 32) return false;
  if (!PHONE_ALLOWED_CHARS_REGEX.test(trimmed)) return false;
  const digits = trimmed.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 15;
}

export function extractIdentityDraft(user: UserProfile): IdentityDraft {
  return {
    fullName: user.fullName,
    avatarUrl: user.avatarUrl,
    phone: user.phone ?? "",
    country: user.country,
  };
}

export function extractPreferencesDraft(user: UserProfile): PreferencesDraft {
  return {
    displayCurrency: user.displayCurrency,
    preferredLanguage: user.preferredLanguage,
    timezone: user.timezone,
    hideBalancesDefault: user.hideBalancesDefault,
    notifyTransactions: user.notifyTransactions,
    notifySecurity: user.notifySecurity,
    compactMode: user.compactMode,
    analyticsConsent: user.analyticsConsent,
    marketingConsent: user.marketingConsent,
    dailyTransferLimitMinor: user.dailyTransferLimitMinor,
  };
}

export interface PendingFieldChange {
  field: string;
  label: string;
}

export function getIdentityChangedFields(
  draft: IdentityDraft,
  baseline: UserProfile
): PendingFieldChange[] {
  const changes: PendingFieldChange[] = [];
  if (normalizeDisplaySpaces(draft.fullName) !== normalizeDisplaySpaces(baseline.fullName)) {
    changes.push({ field: "fullName", label: "Nome completo" });
  }
  if (draft.avatarUrl !== baseline.avatarUrl) {
    changes.push({ field: "avatarUrl", label: "Fotografia de perfil" });
  }
  const normalizedDraftPhone = normalizeDisplaySpaces(draft.phone) || null;
  const normalizedBasePhone = baseline.phone
    ? normalizeDisplaySpaces(baseline.phone)
    : null;
  if (normalizedDraftPhone !== normalizedBasePhone) {
    changes.push({ field: "phone", label: "Telemóvel" });
  }
  if (normalizeDisplaySpaces(draft.country) !== normalizeDisplaySpaces(baseline.country)) {
    changes.push({ field: "country", label: "País de residência" });
  }
  return changes;
}

export function getPreferencesChangedFields(
  draft: PreferencesDraft,
  baseline: UserProfile
): PendingFieldChange[] {
  const changes: PendingFieldChange[] = [];
  if (draft.displayCurrency !== baseline.displayCurrency) {
    changes.push({ field: "displayCurrency", label: "Moeda de apresentação" });
  }
  if (draft.preferredLanguage !== baseline.preferredLanguage) {
    changes.push({ field: "preferredLanguage", label: "Idioma preferido" });
  }
  if (draft.timezone !== baseline.timezone) {
    changes.push({ field: "timezone", label: "Fuso horário" });
  }
  if (draft.hideBalancesDefault !== baseline.hideBalancesDefault) {
    changes.push({ field: "hideBalancesDefault", label: "Ocultação de saldos" });
  }
  if (draft.notifyTransactions !== baseline.notifyTransactions) {
    changes.push({ field: "notifyTransactions", label: "Alertas de movimentos" });
  }
  if (draft.notifySecurity !== baseline.notifySecurity) {
    changes.push({ field: "notifySecurity", label: "Alertas de segurança" });
  }
  if (draft.compactMode !== baseline.compactMode) {
    changes.push({ field: "compactMode", label: "Densidade da interface" });
  }
  if (draft.analyticsConsent !== baseline.analyticsConsent) {
    changes.push({ field: "analyticsConsent", label: "Métricas técnicas" });
  }
  if (draft.marketingConsent !== baseline.marketingConsent) {
    changes.push({ field: "marketingConsent", label: "Comunicações comerciais" });
  }
  if (draft.dailyTransferLimitMinor !== baseline.dailyTransferLimitMinor) {
    changes.push({ field: "dailyTransferLimitMinor", label: "Limite diário" });
  }
  return changes;
}

export function validateIdentityDraft(
  draft: IdentityDraft
): Record<string, string> {
  const errors: Record<string, string> = {};
  const normalizedName = normalizeDisplaySpaces(draft.fullName);
  if (normalizedName.length < 2) {
    errors.fullName = "O nome completo deve ter pelo menos 2 caracteres.";
  } else if (normalizedName.length > 100) {
    errors.fullName = "O nome completo não pode exceder 100 caracteres.";
  } else if (/[\u0000-\u001F\u007F]/.test(normalizedName)) {
    errors.fullName = "O nome contém caracteres inválidos.";
  }

  if (!isValidPhoneInput(draft.phone)) {
    errors.phone =
      "Introduz um número de telemóvel válido com 7 a 15 dígitos (ex.: +351 912 345 678).";
  }

  const normalizedCountry = normalizeDisplaySpaces(draft.country);
  if (normalizedCountry.length < 2 || normalizedCountry.length > 60) {
    errors.country = "Seleciona um país de residência válido.";
  }

  return errors;
}

/**
 * Reconciles a local form draft when the server/context UserProfile updates.
 * - If the user has NO unsaved changes (`!isDirty`), adopts the new server values cleanly.
 * - If the user HAS unsaved changes (`isDirty`), NEVER overwrites their draft.
 */
export function reconcileDraftWithServer<TDraft>(
  currentDraft: TDraft,
  serverDraft: TDraft,
  isDirty: boolean
): { draft: TDraft; preservedUnsavedEdits: boolean } {
  if (isDirty) {
    return { draft: currentDraft, preservedUnsavedEdits: true };
  }
  return { draft: serverDraft, preservedUnsavedEdits: false };
}

/**
 * Runtime type guard verifying an API response contains a genuine UserProfile
 * before updating React context or showing confirmation.
 */
export function isValidUserProfilePayload(value: unknown): value is UserProfile {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === "string" &&
    candidate.id.length > 0 &&
    typeof candidate.email === "string" &&
    candidate.email.includes("@") &&
    typeof candidate.fullName === "string" &&
    typeof candidate.country === "string" &&
    typeof candidate.displayCurrency === "string" &&
    SUPPORTED_CURRENCIES.includes(candidate.displayCurrency as CurrencyCode) &&
    typeof candidate.preferredLanguage === "string" &&
    SUPPORTED_LANGUAGES.includes(candidate.preferredLanguage as LanguageCode) &&
    typeof candidate.timezone === "string" &&
    SUPPORTED_TIMEZONE_VALUES.includes(
      candidate.timezone as (typeof SUPPORTED_TIMEZONE_VALUES)[number]
    ) &&
    typeof candidate.hideBalancesDefault === "boolean" &&
    typeof candidate.analyticsConsent === "boolean" &&
    typeof candidate.marketingConsent === "boolean" &&
    typeof candidate.createdAt === "string"
  );
}

export type ProfileSaveResult =
  | { status: "skipped_duplicate" }
  | { status: "expired" }
  | { status: "success"; user: UserProfile }
  | {
      status: "error";
      message: string;
      fieldErrors?: Record<string, string>;
      kind: "validation" | "network" | "invalid_response" | "http";
    };

/**
 * Performs an idempotent-in-flight profile PATCH with synchronous double-submit
 * protection, strict JSON + payload verification, and zero false positives.
 */
export async function submitProfilePatch(params: {
  payload: Record<string, unknown>;
  inFlightLock: { current: boolean };
  fetchImpl?: typeof fetch;
}): Promise<ProfileSaveResult> {
  if (params.inFlightLock.current) {
    return { status: "skipped_duplicate" };
  }

  params.inFlightLock.current = true;
  const fetcher = params.fetchImpl ?? fetch;

  try {
    const res = await fetcher("/api/profile", {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params.payload),
    });

    if (res.status === 401) {
      return { status: "expired" };
    }

    let data: unknown;
    try {
      data = await res.json();
    } catch {
      return {
        status: "error",
        kind: "invalid_response",
        message:
          "Resposta inválida do servidor ao guardar alterações. Nenhum dado foi confirmado.",
      };
    }

    if (!res.ok) {
      const errObj =
        data && typeof data === "object"
          ? (data as { error?: unknown; fieldErrors?: unknown })
          : {};
      const fieldErrors =
        errObj.fieldErrors &&
        typeof errObj.fieldErrors === "object" &&
        !Array.isArray(errObj.fieldErrors)
          ? (errObj.fieldErrors as Record<string, string>)
          : undefined;
      return {
        status: "error",
        kind: res.status === 400 ? "validation" : "http",
        message:
          typeof errObj.error === "string" && errObj.error.trim().length > 0
            ? errObj.error
            : `O servidor rejeitou o pedido (HTTP ${res.status}).`,
        fieldErrors,
      };
    }

    const userCandidate =
      data && typeof data === "object"
        ? (data as { user?: unknown }).user
        : undefined;

    if (!isValidUserProfilePayload(userCandidate)) {
      return {
        status: "error",
        kind: "invalid_response",
        message:
          "A resposta do servidor não devolveu um perfil válido. As alterações não foram confirmadas.",
      };
    }

    return { status: "success", user: userCandidate };
  } catch {
    return {
      status: "error",
      kind: "network",
      message:
        "Falha de ligação ao servidor WALK. As tuas alterações continuam no formulário — verifica a rede e tenta novamente.",
    };
  } finally {
    params.inFlightLock.current = false;
  }
}
