"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Bell,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  Coins,
  Database,
  Download,
  EyeOff,
  FileJson,
  Fingerprint,
  Globe,
  HelpCircle,
  Laptop,
  LayoutGrid,
  Mail,
  Monitor,
  Moon,
  Pencil,
  RefreshCw,
  RotateCcw,
  Save,
  Shield,
  ShieldCheck,
  Sliders,
  Sun,
  Trash2,
  User,
  X,
} from "lucide-react";
import { useAppContext } from "@/components/app/AppContext";
import { UserAvatar } from "@/components/app/UserAvatar";
import { ProfileSecuritySection } from "@/components/app/profile/ProfileSecuritySection";
import { ProfileCardsSummary } from "@/components/app/profile/ProfileCardsSummary";
import {
  useTheme,
  type ThemePreference,
} from "@/components/providers/ThemeProvider";
import {
  AlertBanner,
  Button,
  Input,
  PageHeader,
  Skeleton,
  StatusBadge,
} from "@/components/ui/primitives";
import { setIframeFallbackToken } from "@/lib/client-auth";
import { formatMinorMoney } from "@/lib/money";
import { recordTechnicalDiagnostic } from "@/lib/privacy";
import {
  extractIdentityDraft,
  extractPreferencesDraft,
  getIdentityChangedFields,
  getPreferencesChangedFields,
  isValidUserProfilePayload,
  normalizeDisplaySpaces,
  reconcileDraftWithServer,
  submitProfilePatch,
  validateIdentityDraft,
  type IdentityDraft,
  type PreferencesDraft,
} from "@/lib/profile-form";
import { cn, formatDatePt } from "@/lib/utils";
import {
  CURRENCY_META,
  LANGUAGE_META,
  SUPPORTED_CURRENCIES,
  SUPPORTED_LANGUAGES,
  SUPPORTED_TIMEZONES,
  type CurrencyCode,
  type LanguageCode,
  type SecurityEventRecord,
  type SessionRecord,
  type UserProfile,
  type WebAuthnCredentialRecord,
} from "@/lib/types";

type ProfileTab = "identidade" | "preferencias" | "seguranca" | "dados-privacidade";

const COUNTRIES = [
  "Portugal",
  "Moçambique",
  "Reino Unido",
  "Estados Unidos",
  "Espanha",
  "França",
  "Alemanha",
  "Brasil",
  "Angola",
  "Cabo Verde",
  "Suíça",
  "Países Baixos",
];

const TABS: Array<{ id: ProfileTab; label: string; icon: typeof User }> = [
  { id: "identidade", label: "Identidade", icon: User },
  { id: "preferencias", label: "Preferências", icon: Sliders },
  { id: "seguranca", label: "Segurança", icon: Shield },
  { id: "dados-privacidade", label: "Dados e privacidade", icon: Database },
];

async function compressImageToDataUrl(file: File): Promise<string> {
  const allowedTypes = ["image/png", "image/jpeg", "image/webp"];
  if (!allowedTypes.includes(file.type)) {
    throw new Error("Formato não suportado. Escolhe uma imagem PNG, JPEG ou WebP.");
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error("A imagem selecionada excede 5 MB. Escolhe um ficheiro menor.");
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () =>
      reject(new Error("Não foi possível ler o ficheiro selecionado."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () =>
        reject(new Error("O ficheiro selecionado não é uma imagem válida."));
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Não foi possível processar a imagem no navegador."));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

        const dataUrl = canvas.toDataURL("image/jpeg", 0.84);
        if (dataUrl.length > 340_000) {
          reject(
            new Error("A fotografia após compressão ainda excede o limite de 250 KB.")
          );
          return;
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function ToggleRow({
  id,
  label,
  description,
  checked,
  changed,
  disabled,
  badge,
  onChange,
}: {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  changed?: boolean;
  disabled?: boolean;
  badge?: string;
  onChange?: (next: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-3.5 first:pt-0 last:pb-0">
      <div className="min-w-0 space-y-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <label
            htmlFor={id}
            className={cn(
              "text-sm font-medium block",
              disabled
                ? "text-walk-ink-muted cursor-default"
                : "text-walk-ink cursor-pointer"
            )}
          >
            {label}
          </label>
          {badge && <StatusBadge tone="neutral">{badge}</StatusBadge>}
          {changed && !disabled && (
            <span className="inline-flex items-center rounded-full bg-walk-green-soft px-2 py-0.5 text-[10px] font-semibold text-walk-green-text">
              Alterado
            </span>
          )}
        </div>
        <p className="text-xs text-walk-ink-secondary leading-relaxed">
          {description}
        </p>
      </div>
      {disabled ? (
        <span className="text-[11px] font-medium text-walk-ink-muted shrink-0 mt-1">
          Em preparação
        </span>
      ) : (
        <button
          id={id}
          type="button"
          role="switch"
          aria-checked={checked}
          onClick={() => onChange?.(!checked)}
          className={cn(
            "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green focus-visible:ring-offset-2 mt-0.5",
            checked ? "bg-walk-green" : "bg-walk-border-strong"
          )}
        >
          <span
            className={cn(
              "inline-block h-4 w-4 transform rounded-full bg-white shadow-sm motion-safe:transition-transform",
              checked ? "translate-x-6" : "translate-x-1"
            )}
          />
        </button>
      )}
    </div>
  );
}

export default function PerfilAppPage() {
  const { user, setUser } = useAppContext();
  const { theme, setTheme, visualStyle, setVisualStyle, navPrefs, updateNavPrefs } = useTheme();

  const [activeTab, setActiveTab] = useState<ProfileTab>("identidade");
  const [initialLoading, setInitialLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [serverSyncNotice, setServerSyncNotice] = useState<string | null>(null);

  // Live security context fetched from backend
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [passkeys, setPasskeys] = useState<WebAuthnCredentialRecord[]>([]);
  const [securityEvents, setSecurityEvents] = useState<SecurityEventRecord[]>([]);
  const [accountsCount, setAccountsCount] = useState<number>(4);

  // Structured drafts reconciled safely with context `user`
  const [editingIdentity, setEditingIdentity] = useState(false);
  const [identityDraft, setIdentityDraft] = useState<IdentityDraft>(() =>
    extractIdentityDraft(user)
  );
  const [prefsDraft, setPrefsDraft] = useState<PreferencesDraft>(() =>
    extractPreferencesDraft(user)
  );

  // Identity save & validation state
  const [avatarProcessing, setAvatarProcessing] = useState(false);
  const [identityFieldErrors, setIdentityFieldErrors] = useState<
    Record<string, string>
  >({});
  const [identitySaving, setIdentitySaving] = useState(false);
  const [identityError, setIdentityError] = useState<string | null>(null);
  const [identityFeedback, setIdentityFeedback] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Preferences save state
  const [prefsSaving, setPrefsSaving] = useState(false);
  const [prefsError, setPrefsError] = useState<string | null>(null);
  const [prefsFeedback, setPrefsFeedback] = useState<string | null>(null);

  // Export state
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportFeedback, setExportFeedback] = useState<string | null>(null);

  // Synchronous double-submit locks (prevent rapid double-click duplicates)
  const identitySubmitLockRef = useRef(false);
  const prefsSubmitLockRef = useRef(false);
  const exportLockRef = useRef(false);

  // Pending diffs vs. confirmed server `user`
  const identityChanges = useMemo(
    () => getIdentityChangedFields(identityDraft, user),
    [identityDraft, user]
  );
  const prefsChanges = useMemo(
    () => getPreferencesChangedFields(prefsDraft, user),
    [prefsDraft, user]
  );
  const identityDirty = identityChanges.length > 0;
  const prefsDirty = prefsChanges.length > 0;

  // Refs mirror dirty status so server updates NEVER erase unsaved user input
  const identityDirtyRef = useRef(false);
  const prefsDirtyRef = useRef(false);
  identityDirtyRef.current = identityDirty;
  prefsDirtyRef.current = prefsDirty;

  // Track last synchronized user fingerprint to reconcile external context updates cleanly
  const lastUserFingerprintRef = useRef<string>(
    `${user.id}:${user.updatedAt}:${user.fullName}:${user.displayCurrency}`
  );

  useEffect(() => {
    const fingerprint = `${user.id}:${user.updatedAt}:${user.fullName}:${user.displayCurrency}:${user.hideBalancesDefault}:${user.analyticsConsent}:${user.marketingConsent}:${user.compactMode}`;
    if (fingerprint === lastUserFingerprintRef.current) return;
    lastUserFingerprintRef.current = fingerprint;

    let preservedAny = false;
    setIdentityDraft((prev) => {
      const reconciled = reconcileDraftWithServer(
        prev,
        extractIdentityDraft(user),
        identityDirtyRef.current
      );
      if (reconciled.preservedUnsavedEdits) preservedAny = true;
      return reconciled.draft;
    });

    setPrefsDraft((prev) => {
      const reconciled = reconcileDraftWithServer(
        prev,
        extractPreferencesDraft(user),
        prefsDirtyRef.current
      );
      if (reconciled.preservedUnsavedEdits) preservedAny = true;
      return reconciled.draft;
    });

    if (preservedAny) {
      setServerSyncNotice(
        "Os dados da conta foram atualizados no servidor. As tuas alterações por guardar foram preservadas no formulário."
      );
    }
  }, [user]);

  const handleSessionExpired = useCallback(() => {
    setIframeFallbackToken(null);
    window.location.replace("/entrar?expired=1");
  }, []);

  const applyConfirmedUser = useCallback(
    (confirmedUser: UserProfile, resetTarget?: "identity" | "preferences" | "all") => {
      lastUserFingerprintRef.current = `${confirmedUser.id}:${confirmedUser.updatedAt}:${confirmedUser.fullName}:${confirmedUser.displayCurrency}:${confirmedUser.hideBalancesDefault}:${confirmedUser.analyticsConsent}:${confirmedUser.marketingConsent}:${confirmedUser.compactMode}`;
      setUser(confirmedUser);
      setServerSyncNotice(null);

      if (resetTarget === "identity" || resetTarget === "all") {
        setIdentityDraft(extractIdentityDraft(confirmedUser));
      } else if (!identityDirtyRef.current) {
        setIdentityDraft(extractIdentityDraft(confirmedUser));
      }

      if (resetTarget === "preferences" || resetTarget === "all") {
        setPrefsDraft(extractPreferencesDraft(confirmedUser));
      } else if (!prefsDirtyRef.current) {
        setPrefsDraft(extractPreferencesDraft(confirmedUser));
      }
    },
    [setUser]
  );

  const loadProfileData = useCallback(async () => {
    setLoadError(null);
    try {
      const [profRes, sesRes, webRes, evtRes] = await Promise.all([
        fetch("/api/profile", { credentials: "include", cache: "no-store" }),
        fetch("/api/auth/sessions", { credentials: "include", cache: "no-store" }),
        fetch("/api/auth/webauthn", { credentials: "include", cache: "no-store" }),
        fetch("/api/security/events", { credentials: "include", cache: "no-store" }),
      ]);

      if (
        profRes.status === 401 ||
        sesRes.status === 401 ||
        webRes.status === 401 ||
        evtRes.status === 401
      ) {
        handleSessionExpired();
        return;
      }

      if (!profRes.ok) {
        const errData = await profRes.json().catch(() => ({}));
        throw new Error(
          typeof errData?.error === "string"
            ? errData.error
            : `Não foi possível sincronizar o perfil no servidor (HTTP ${profRes.status}).`
        );
      }

      let profData: unknown;
      try {
        profData = await profRes.json();
      } catch {
        throw new Error("Resposta inválida recebida ao sincronizar o perfil.");
      }

      const confirmedUser =
        profData && typeof profData === "object"
          ? (profData as { user?: unknown; summary?: { accountsCount?: number } }).user
          : undefined;

      if (!isValidUserProfilePayload(confirmedUser)) {
        throw new Error("Os dados de perfil devolvidos pelo servidor estão incompletos.");
      }

      applyConfirmedUser(confirmedUser);

      const summary = (profData as { summary?: { accountsCount?: number } }).summary;
      if (typeof summary?.accountsCount === "number") {
        setAccountsCount(summary.accountsCount);
      }

      if (sesRes.ok) {
        const s = await sesRes.json().catch(() => null);
        if (s && Array.isArray(s.sessions)) setSessions(s.sessions);
      }
      if (webRes.ok) {
        const w = await webRes.json().catch(() => null);
        if (w && Array.isArray(w.credentials)) setPasskeys(w.credentials);
      }
      if (evtRes.ok) {
        const e = await evtRes.json().catch(() => null);
        if (e && Array.isArray(e.securityEvents)) setSecurityEvents(e.securityEvents);
      }
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : "Falha de rede ao carregar os dados da conta."
      );
    } finally {
      setInitialLoading(false);
    }
  }, [applyConfirmedUser, handleSessionExpired]);

  useEffect(() => {
    void loadProfileData();
  }, [loadProfileData]);

  async function handleAvatarChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setIdentityError(null);
    setIdentityFieldErrors((prev) => {
      const next = { ...prev };
      delete next.avatarUrl;
      return next;
    });
    setAvatarProcessing(true);
    try {
      const compressed = await compressImageToDataUrl(file);
      setIdentityDraft((prev) => ({ ...prev, avatarUrl: compressed }));
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatarUrl: compressed }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          data.error || "Não foi possível guardar a fotografia de perfil.",
        );
      }
      if (data.user) {
        setUser(data.user);
        setIdentityDraft(extractIdentityDraft(data.user));
      }
    } catch (err) {
      setIdentityFieldErrors((prev) => ({
        ...prev,
        avatarUrl:
          err instanceof Error
            ? err.message
            : "Não foi possível carregar a fotografia.",
      }));
    } finally {
      setAvatarProcessing(false);
    }
  }

  function handleCancelIdentity() {
    setIdentityDraft(extractIdentityDraft(user));
    setIdentityFieldErrors({});
    setIdentityError(null);
    setIdentityFeedback(null);
    setServerSyncNotice(null);
    setEditingIdentity(false);
  }

  async function handleSaveIdentity(e: FormEvent) {
    e.preventDefault();
    if (identitySubmitLockRef.current || !identityDirty) return;

    setIdentityError(null);
    setIdentityFeedback(null);

    const clientErrors = validateIdentityDraft(identityDraft);
    if (Object.keys(clientErrors).length > 0) {
      setIdentityFieldErrors(clientErrors);
      setIdentityError("Corrige os campos assinalados antes de guardar.");
      return;
    }

    setIdentityFieldErrors({});
    setIdentitySaving(true);

    const result = await submitProfilePatch({
      inFlightLock: identitySubmitLockRef,
      payload: {
        fullName: normalizeDisplaySpaces(identityDraft.fullName),
        avatarUrl: identityDraft.avatarUrl,
        phone: normalizeDisplaySpaces(identityDraft.phone) || null,
        country: normalizeDisplaySpaces(identityDraft.country),
      },
    });

    setIdentitySaving(false);

    if (result.status === "skipped_duplicate") return;
    if (result.status === "expired") {
      handleSessionExpired();
      return;
    }
    if (result.status === "error") {
      if (result.fieldErrors) {
        setIdentityFieldErrors(result.fieldErrors);
      }
      setIdentityError(result.message);
      return;
    }

    applyConfirmedUser(result.user, "identity");
    setEditingIdentity(false);
    setIdentityFeedback(
      "Dados de identidade confirmados e sincronizados com o servidor."
    );
    recordTechnicalDiagnostic(result.user, "profile_identity_saved", "perfil");
  }

  function handleCancelPreferences() {
    setPrefsDraft(extractPreferencesDraft(user));
    setPrefsError(null);
    setPrefsFeedback(null);
    setServerSyncNotice(null);
  }

  async function handleSavePreferences(e: FormEvent) {
    e.preventDefault();
    if (prefsSubmitLockRef.current || !prefsDirty) return;

    setPrefsError(null);
    setPrefsFeedback(null);
    setPrefsSaving(true);

    const result = await submitProfilePatch({
      inFlightLock: prefsSubmitLockRef,
      payload: {
        displayCurrency: prefsDraft.displayCurrency,
        preferredLanguage: prefsDraft.preferredLanguage,
        timezone: prefsDraft.timezone,
        hideBalancesDefault: prefsDraft.hideBalancesDefault,
        notifyTransactions: prefsDraft.notifyTransactions,
        notifySecurity: prefsDraft.notifySecurity,
        compactMode: prefsDraft.compactMode,
        analyticsConsent: prefsDraft.analyticsConsent,
        marketingConsent: prefsDraft.marketingConsent,
        dailyTransferLimitMinor: prefsDraft.dailyTransferLimitMinor,
      },
    });

    setPrefsSaving(false);

    if (result.status === "skipped_duplicate") return;
    if (result.status === "expired") {
      handleSessionExpired();
      return;
    }
    if (result.status === "error") {
      setPrefsError(result.message);
      return;
    }

    applyConfirmedUser(result.user, "preferences");
    setPrefsFeedback(
      "Preferências confirmadas pelo servidor. Os saldos contabilísticos permanecem inalterados."
    );
    recordTechnicalDiagnostic(result.user, "profile_preferences_saved", "perfil");
  }

  async function handleExportData() {
    if (exportLockRef.current) return;
    exportLockRef.current = true;
    setExporting(true);
    setExportError(null);
    setExportFeedback(null);
    try {
      const res = await fetch("/api/profile/export", {
        credentials: "include",
        cache: "no-store",
      });
      if (res.status === 401) {
        handleSessionExpired();
        return;
      }
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(
          typeof data?.error === "string"
            ? data.error
            : `Não foi possível exportar os dados (HTTP ${res.status}).`
        );
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `walk-dados-pessoais-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setExportFeedback("Cópia dos teus dados exportada com sucesso em formato JSON.");
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : "Erro de rede ao exportar dados."
      );
    } finally {
      exportLockRef.current = false;
      setExporting(false);
    }
  }

  const verificationBadge =
    user.verificationStatus === "pending"
      ? { tone: "warning" as const, label: "Verificação pendente" }
      : user.verificationStatus === "demo_only"
        ? { tone: "info" as const, label: "Modo Demo · KYC não verificado" }
        : { tone: "warning" as const, label: "Identidade não verificada" };

  const countryOptions = COUNTRIES.includes(identityDraft.country)
    ? COUNTRIES
    : [identityDraft.country, ...COUNTRIES];

  const isFieldPending = (list: Array<{ field: string }>, key: string) =>
    list.some((item) => item.field === key);

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <PageHeader
        title="Perfil e preferências"
        description="Gere a tua identidade, preferências de apresentação, privacidade e segurança da conta."
        actions={
          identityDirty || prefsDirty ? (
            <StatusBadge tone="warning">
              {identityChanges.length + prefsChanges.length} alteração
              {identityChanges.length + prefsChanges.length === 1 ? "" : "ões"} por
              guardar
            </StatusBadge>
          ) : undefined
        }
      />

      {/* Live status feedback for screen readers */}
      <div className="sr-only" role="status" aria-live="polite">
        {identitySaving || prefsSaving
          ? "A guardar alterações no servidor WALK."
          : identityFeedback || prefsFeedback || exportFeedback || ""}
      </div>

      {loadError && (
        <AlertBanner
          tone="danger"
          title="Erro ao sincronizar perfil"
          description={loadError}
          action={
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void loadProfileData()}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Tentar novamente
            </Button>
          }
        />
      )}

      {serverSyncNotice && (
        <AlertBanner
          tone="info"
          title="Sincronização em segundo plano"
          description={serverSyncNotice}
          action={
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setIdentityDraft(extractIdentityDraft(user));
                setPrefsDraft(extractPreferencesDraft(user));
                setServerSyncNotice(null);
              }}
            >
              Adotar valores do servidor
            </Button>
          }
        />
      )}

      {/* Profile Header */}
      <section
        aria-label="Cabeçalho do perfil"
        className="rounded-2xl border border-walk-border bg-walk-surface overflow-hidden"
      >
        <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4 min-w-0">
            <div className="relative shrink-0">
              <UserAvatar
                fullName={
                  editingIdentity
                    ? identityDraft.fullName || user.fullName
                    : user.fullName
                }
                avatarUrl={editingIdentity ? identityDraft.avatarUrl : user.avatarUrl}
                size="xl"
              />
              <button
                type="button"
                disabled={avatarProcessing}
                onClick={() => {
                  setActiveTab("identidade");
                  setEditingIdentity(true);
                  fileInputRef.current?.click();
                }}
                aria-label="Alterar fotografia de perfil"
                title="Alterar fotografia de perfil"
                className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border border-walk-border bg-walk-surface text-walk-green-text shadow-walk-xs hover:bg-walk-surface-alt motion-safe:transition-colors"
              >
                <Camera className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg sm:text-xl font-bold text-walk-ink truncate">
                  {user.fullName}
                </h2>
                <StatusBadge tone={verificationBadge.tone}>
                  {verificationBadge.label}
                </StatusBadge>
              </div>
              <p className="text-sm text-walk-ink-secondary truncate">
                {user.email}
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-walk-ink-muted">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5" />
                  Conta criada em {formatDatePt(user.createdAt)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Globe className="h-3.5 w-3.5" />
                  {user.country} ·{" "}
                  {LANGUAGE_META[user.preferredLanguage]?.label ||
                    user.preferredLanguage}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {editingIdentity && activeTab === "identidade" ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleCancelIdentity}
              >
                <X className="h-4 w-4" />
                Cancelar edição
              </Button>
            ) : (
              <Button
                type="button"
                variant="forest"
                size="sm"
                onClick={() => {
                  setActiveTab("identidade");
                  setEditingIdentity(true);
                  setIdentityFeedback(null);
                  setIdentityError(null);
                }}
              >
                <Pencil className="h-3.5 w-3.5" />
                Editar identidade
              </Button>
            )}
          </div>
        </div>

        {/* Discrete Security & Account Summary Strip */}
        <div className="border-t border-walk-border bg-walk-surface-alt/60 px-5 sm:px-6 py-3 grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2
              className={cn(
                "h-4 w-4 shrink-0",
                user.emailVerified ? "text-walk-green" : "text-walk-warning"
              )}
            />
            <div className="min-w-0">
              <p className="text-[11px] text-walk-ink-muted">E-mail</p>
              <p className="font-semibold text-walk-ink truncate">
                {user.emailVerified ? "Verificado" : "Por verificar"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab("seguranca")}
            className="flex items-center gap-2 min-w-0 text-left hover:opacity-80 motion-safe:transition-opacity"
          >
            <Laptop className="h-4 w-4 shrink-0 text-walk-forest" />
            <div className="min-w-0">
              <p className="text-[11px] text-walk-ink-muted">Sessões ativas</p>
              <p className="font-semibold text-walk-ink truncate tabular-nums">
                {initialLoading
                  ? "A sincronizar…"
                  : `${sessions.length} dispositivo${sessions.length === 1 ? "" : "s"}`}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("seguranca")}
            className="flex items-center gap-2 min-w-0 text-left hover:opacity-80 motion-safe:transition-opacity"
          >
            <Fingerprint className="h-4 w-4 shrink-0 text-walk-forest" />
            <div className="min-w-0">
              <p className="text-[11px] text-walk-ink-muted">Passkeys</p>
              <p className="font-semibold text-walk-ink truncate tabular-nums">
                {initialLoading
                  ? "A sincronizar…"
                  : passkeys.length > 0
                    ? `${passkeys.length} ativa${passkeys.length === 1 ? "" : "s"}`
                    : "Não configurada"}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("preferencias")}
            className="flex items-center gap-2 min-w-0 text-left hover:opacity-80 motion-safe:transition-opacity"
          >
            <ShieldCheck className="h-4 w-4 shrink-0 text-walk-green" />
            <div className="min-w-0">
              <p className="text-[11px] text-walk-ink-muted">
                Moeda · Limite diário
              </p>
              <p className="font-semibold text-walk-ink truncate font-mono tabular-nums">
                {user.displayCurrency} ·{" "}
                {formatMinorMoney(user.dailyTransferLimitMinor, "EUR")}
              </p>
            </div>
          </button>
        </div>
      </section>

      {/* Hidden shared file input for profile photo */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleAvatarChange}
        className="sr-only"
        aria-label="Selecionar ficheiro de fotografia de perfil"
      />

      {/* Responsive Settings Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <nav
          aria-label="Secções do perfil"
          className="min-w-0 w-full max-w-full lg:col-span-3 lg:sticky lg:top-24"
        >
          <div className="flex w-full max-w-full min-w-0 lg:flex-col gap-1.5 overflow-x-auto overscroll-x-contain pb-1 lg:pb-0">
            {TABS.map((tab) => {
              const active = activeTab === tab.id;
              const hasPending =
                (tab.id === "identidade" && identityDirty) ||
                (tab.id === "preferencias" && prefsDirty);
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex lg:flex items-center justify-between gap-2.5 rounded-xl px-3.5 min-h-[44px] text-sm font-medium motion-safe:transition-colors whitespace-nowrap shrink-0 lg:w-full",
                    active
                      ? "bg-walk-forest text-[#FAFBF9] font-semibold"
                      : "bg-walk-surface lg:bg-transparent border border-walk-border lg:border-transparent text-walk-ink-secondary hover:bg-walk-surface hover:text-walk-ink"
                  )}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <tab.icon
                      className={cn(
                        "h-4 w-4 shrink-0",
                        active ? "text-[#7CE0AA]" : "text-walk-ink-muted"
                      )}
                    />
                    <span>{tab.label}</span>
                  </span>
                  {hasPending && (
                    <span
                      aria-label="Alterações por guardar"
                      className={cn(
                        "h-2 w-2 rounded-full shrink-0",
                        active ? "bg-[#7CE0AA]" : "bg-walk-green"
                      )}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </nav>

        {/* Dedicated Settings Workspace */}
        <div className="lg:col-span-9 min-w-0 space-y-6">
          {/* TAB 1: IDENTIDADE */}
          {activeTab === "identidade" && (
            <div className="space-y-6">
              <section
                aria-labelledby="heading-identidade"
                className="rounded-2xl border border-walk-border bg-walk-surface overflow-hidden"
              >
                <div className="p-5 sm:p-6 border-b border-walk-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2
                      id="heading-identidade"
                      className="text-base font-bold text-walk-ink"
                    >
                      Identidade do titular
                    </h2>
                    <p className="text-xs text-walk-ink-secondary mt-0.5">
                      Dados de identificação guardados na tua conta WALK.
                    </p>
                  </div>
                  {!editingIdentity && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setEditingIdentity(true);
                        setIdentityFeedback(null);
                        setIdentityError(null);
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Editar dados
                    </Button>
                  )}
                </div>

                <div className="p-5 sm:p-6 space-y-5">
                  {identityError && (
                    <AlertBanner
                      tone="danger"
                      title="Não foi possível guardar"
                      description={identityError}
                    />
                  )}
                  {identityFeedback && (
                    <AlertBanner
                      tone="success"
                      title="Identidade atualizada"
                      description={identityFeedback}
                    />
                  )}

                  {!editingIdentity ? (
                    <dl className="divide-y divide-walk-border text-sm">
                      <div className="py-3.5 first:pt-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <dt className="text-xs font-semibold uppercase tracking-wider text-walk-ink-muted">
                          Fotografia de perfil
                        </dt>
                        <dd className="flex items-center gap-3">
                          <UserAvatar
                            fullName={user.fullName}
                            avatarUrl={user.avatarUrl}
                            size="md"
                          />
                          <span className="text-xs text-walk-ink-secondary">
                            {user.avatarUrl
                              ? "Fotografia personalizada ativa"
                              : "Avatar por iniciais"}
                          </span>
                        </dd>
                      </div>

                      <div className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                        <dt className="text-xs font-semibold uppercase tracking-wider text-walk-ink-muted">
                          Nome completo
                        </dt>
                        <dd className="font-semibold text-walk-ink">
                          {user.fullName}
                        </dd>
                      </div>

                      <div className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                        <dt className="text-xs font-semibold uppercase tracking-wider text-walk-ink-muted">
                          E-mail e verificação
                        </dt>
                        <dd className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-walk-ink">
                            {user.email}
                          </span>
                          <StatusBadge
                            tone={user.emailVerified ? "success" : "warning"}
                          >
                            {user.emailVerified ? "Verificado" : "Por verificar"}
                          </StatusBadge>
                          {!user.emailVerified && (
                            <Link
                              href="/verificar-email"
                              className="text-xs font-semibold text-walk-green hover:underline"
                            >
                              Verificar →
                            </Link>
                          )}
                        </dd>
                      </div>

                      <div className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                        <dt className="text-xs font-semibold uppercase tracking-wider text-walk-ink-muted">
                          Telemóvel
                        </dt>
                        <dd className="text-walk-ink">
                          {user.phone || (
                            <span className="text-walk-ink-muted">
                              Não definido
                            </span>
                          )}
                        </dd>
                      </div>

                      <div className="py-3.5 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                        <dt className="text-xs font-semibold uppercase tracking-wider text-walk-ink-muted">
                          País de residência
                        </dt>
                        <dd className="text-walk-ink">{user.country}</dd>
                      </div>
                    </dl>
                  ) : (
                    <form
                      onSubmit={handleSaveIdentity}
                      className="space-y-5"
                      noValidate
                    >
                      {/* Profile Photo Uploader */}
                      <div className="rounded-xl border border-walk-border bg-walk-surface-alt/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-3.5">
                          <UserAvatar
                            fullName={identityDraft.fullName || user.fullName}
                            avatarUrl={identityDraft.avatarUrl}
                            size="lg"
                          />
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-semibold text-walk-ink">
                                Fotografia de perfil
                              </p>
                              {isFieldPending(identityChanges, "avatarUrl") && (
                                <span className="inline-flex items-center rounded-full bg-walk-green-soft px-2 py-0.5 text-[10px] font-semibold text-walk-forest">
                                  Alterado
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-walk-ink-secondary">
                              PNG, JPEG ou WebP. Redimensionada para 256×256 px.
                            </p>
                            {identityFieldErrors.avatarUrl && (
                              <p
                                className="text-xs font-medium text-walk-danger"
                                role="alert"
                              >
                                {identityFieldErrors.avatarUrl}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            loading={avatarProcessing}
                            onClick={() => fileInputRef.current?.click()}
                          >
                            <Camera className="h-3.5 w-3.5" />
                            {identityDraft.avatarUrl ? "Substituir" : "Carregar foto"}
                          </Button>
                          {identityDraft.avatarUrl && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                setIdentityDraft((prev) => ({
                                  ...prev,
                                  avatarUrl: null,
                                }))
                              }
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Remover
                            </Button>
                          )}
                        </div>
                      </div>

                      <Input
                        id="profile-fullname"
                        label="Nome completo"
                        required
                        autoComplete="name"
                        value={identityDraft.fullName}
                        onChange={(e) => {
                          setIdentityDraft((prev) => ({
                            ...prev,
                            fullName: e.target.value,
                          }));
                          if (identityFieldErrors.fullName) {
                            setIdentityFieldErrors((prev) => {
                              const next = { ...prev };
                              delete next.fullName;
                              return next;
                            });
                          }
                        }}
                        hint={
                          isFieldPending(identityChanges, "fullName")
                            ? `Valor original: ${user.fullName}`
                            : undefined
                        }
                        error={identityFieldErrors.fullName}
                      />

                      <div className="space-y-1.5">
                        <Input
                          id="profile-email"
                          label="Endereço de e-mail (protegido)"
                          value={user.email}
                          disabled
                          className="bg-walk-surface-alt/70 text-walk-ink-muted cursor-not-allowed"
                          hint={
                            user.emailVerified
                              ? "Endereço verificado. Não editável diretamente no formulário de perfil."
                              : "Endereço ainda não verificado."
                          }
                        />
                        {!user.emailVerified && (
                          <Link
                            href="/verificar-email"
                            className="inline-flex text-xs font-semibold text-walk-green hover:underline"
                          >
                            Verificar endereço de e-mail →
                          </Link>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Input
                          id="profile-phone"
                          label="Telemóvel"
                          type="tel"
                          autoComplete="tel"
                          value={identityDraft.phone}
                          onChange={(e) => {
                            setIdentityDraft((prev) => ({
                              ...prev,
                              phone: e.target.value,
                            }));
                            if (identityFieldErrors.phone) {
                              setIdentityFieldErrors((prev) => {
                                const next = { ...prev };
                                delete next.phone;
                                return next;
                              });
                            }
                          }}
                          placeholder="+351 912 345 678"
                          hint={
                            isFieldPending(identityChanges, "phone")
                              ? `Valor original: ${user.phone || "Não definido"}`
                              : "Opcional · 7 a 15 dígitos com indicativo internacional."
                          }
                          error={identityFieldErrors.phone}
                        />

                        <div className="space-y-1.5">
                          <label
                            htmlFor="profile-country"
                            className="block text-xs font-semibold uppercase tracking-wider text-walk-ink-secondary"
                          >
                            País de residência
                          </label>
                          <select
                            id="profile-country"
                            value={identityDraft.country}
                            onChange={(e) =>
                              setIdentityDraft((prev) => ({
                                ...prev,
                                country: e.target.value,
                              }))
                            }
                            aria-invalid={Boolean(identityFieldErrors.country)}
                            className="w-full h-11 rounded-xl border border-walk-border-strong bg-walk-surface-elevated px-3.5 text-sm text-walk-ink focus:border-walk-green focus:outline-none"
                          >
                            {countryOptions.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                          {isFieldPending(identityChanges, "country") && (
                            <p className="text-xs text-walk-ink-muted">
                              Valor original: {user.country}
                            </p>
                          )}
                          {identityFieldErrors.country && (
                            <p
                              className="text-xs font-medium text-walk-danger"
                              role="alert"
                            >
                              {identityFieldErrors.country}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Pending Changes Summary & Action Bar */}
                      <div className="pt-4 border-t border-walk-border flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
                        <div className="text-xs">
                          {identityDirty ? (
                            <p className="font-medium text-walk-forest">
                              Alterações pendentes:{" "}
                              <span className="font-semibold">
                                {identityChanges.map((c) => c.label).join(", ")}
                              </span>
                            </p>
                          ) : (
                            <p className="text-walk-ink-muted">
                              Sem alterações pendentes.
                            </p>
                          )}
                        </div>
                        <div className="flex flex-col-reverse sm:flex-row gap-2.5">
                          <Button
                            type="button"
                            variant="secondary"
                            disabled={identitySaving}
                            onClick={handleCancelIdentity}
                          >
                            <RotateCcw className="h-4 w-4" />
                            Cancelar
                          </Button>
                          <Button
                            type="submit"
                            loading={identitySaving}
                            disabled={!identityDirty || identitySaving}
                          >
                            <Save className="h-4 w-4" />
                            {identityDirty
                              ? `Guardar (${identityChanges.length})`
                              : "Guardar alterações"}
                          </Button>
                        </div>
                      </div>
                    </form>
                  )}
                </div>
              </section>

              {/* Cartões associados ao titular */}
              <ProfileCardsSummary />

              {/* Resumo da Conta */}
              <section
                aria-labelledby="heading-resumo-conta"
                className="rounded-2xl border border-walk-border bg-walk-surface divide-y divide-walk-border"
              >
                <div className="p-5 sm:p-6">
                  <h2
                    id="heading-resumo-conta"
                    className="text-base font-bold text-walk-ink"
                  >
                    Resumo da conta
                  </h2>
                  <p className="text-xs text-walk-ink-secondary mt-0.5">
                    Estado atual verificado diretamente na base de dados da tua
                    sessão.
                  </p>
                </div>

                {initialLoading ? (
                  <div className="p-6">
                    <Skeleton className="h-24 w-full" />
                  </div>
                ) : (
                  <dl className="p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div className="rounded-xl border border-walk-border bg-walk-surface-alt/40 p-3.5 space-y-1">
                      <dt className="text-walk-ink-muted">Ambiente ativo</dt>
                      <dd>
                        <StatusBadge tone="info">Modo Demo Isolado</StatusBadge>
                      </dd>
                    </div>
                    <div className="rounded-xl border border-walk-border bg-walk-surface-alt/40 p-3.5 space-y-1">
                      <dt className="text-walk-ink-muted">
                        Estado de verificação (KYC)
                      </dt>
                      <dd>
                        <StatusBadge tone={verificationBadge.tone}>
                          {verificationBadge.label}
                        </StatusBadge>
                      </dd>
                    </div>
                    <div className="rounded-xl border border-walk-border bg-walk-surface-alt/40 p-3.5 space-y-1">
                      <dt className="text-walk-ink-muted">Contas multimoeda</dt>
                      <dd className="font-semibold text-walk-ink tabular-nums">
                        {accountsCount} contas (EUR · USD · GBP · MZN)
                      </dd>
                    </div>
                    <div className="rounded-xl border border-walk-border bg-walk-surface-alt/40 p-3.5 space-y-1">
                      <dt className="text-walk-ink-muted">
                        Última atualização
                      </dt>
                      <dd className="font-semibold text-walk-ink">
                        {formatDatePt(user.updatedAt, true)}
                      </dd>
                    </div>
                  </dl>
                )}

                <div className="px-5 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 bg-walk-surface-alt/40 text-xs">
                  <span className="text-walk-ink-secondary">
                    Onboarding:{" "}
                    <strong className="text-walk-ink">
                      {user.onboardingCompleted
                        ? "Concluído (6/6)"
                        : `Etapa ${user.onboardingStep} de 6`}
                    </strong>
                  </span>
                  <Link
                    href="/onboarding"
                    className="font-semibold text-walk-green hover:underline"
                  >
                    Rever configuração inicial →
                  </Link>
                </div>
              </section>
            </div>
          )}

          {/* TAB 2: PREFERÊNCIAS */}
          {activeTab === "preferencias" && (
            <form
              onSubmit={handleSavePreferences}
              className="space-y-6"
              noValidate
            >
              {prefsError && (
                <AlertBanner
                  tone="danger"
                  title="Erro ao guardar preferências"
                  description={prefsError}
                />
              )}
              {prefsFeedback && (
                <AlertBanner
                  tone="success"
                  title="Preferências guardadas"
                  description={prefsFeedback}
                />
              )}

              {/* Appearance & Theme Selector */}
              <section
                aria-labelledby="heading-aparencia-tema"
                className="rounded-2xl border border-walk-border bg-walk-surface divide-y divide-walk-border"
              >
                <div className="p-5 sm:p-6">
                  <h2
                    id="heading-aparencia-tema"
                    className="text-base font-bold text-walk-ink flex items-center gap-2"
                  >
                    <Sun className="h-4 w-4 text-walk-green" />
                    Aparência e tema
                  </h2>
                  <p className="text-xs text-walk-ink-secondary mt-0.5">
                    Escolhe entre modo claro, modo escuro ou seguir a preferência
                    do teu dispositivo. Aplicado e guardado localmente de imediato.
                  </p>
                </div>

                <div className="p-5 sm:p-6">
                  <div
                    className="grid grid-cols-3 gap-2.5"
                    role="radiogroup"
                    aria-label="Tema da interface"
                  >
                    {(
                      [
                        {
                          value: "light",
                          label: "Modo Claro",
                          desc: "Superfícies luminosas",
                          icon: Sun,
                        },
                        {
                          value: "dark",
                          label: "Modo Escuro",
                          desc: "Conforto em baixa luz",
                          icon: Moon,
                        },
                        {
                          value: "system",
                          label: "Sistema",
                          desc: "Automático do SO",
                          icon: Monitor,
                        },
                      ] as Array<{
                        value: ThemePreference;
                        label: string;
                        desc: string;
                        icon: typeof Sun;
                      }>
                    ).map((opt) => {
                      const active = theme === opt.value;
                      const Icon = opt.icon;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setTheme(opt.value)}
                          className={`flex flex-col items-start gap-1.5 rounded-xl border p-3.5 text-left transition-colors ${
                            active
                              ? "border-walk-green bg-walk-green-soft text-walk-green-text"
                              : "border-walk-border bg-walk-surface-alt text-walk-ink hover:border-walk-border-strong"
                          }`}
                        >
                          <Icon className="h-4 w-4 shrink-0" />
                          <span className="text-xs font-bold">{opt.label}</span>
                          <span className="text-[11px] text-walk-ink-muted">
                            {opt.desc}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Estilo Visual — Liquid Glass em primeiro lugar */}
                  <div className="mt-5 pt-4 border-t border-walk-border">
                    <p className="text-xs font-semibold text-walk-ink mb-2">
                      Estilo Visual
                    </p>
                    <div
                      className="grid grid-cols-2 sm:grid-cols-4 gap-2.5"
                      role="radiogroup"
                      aria-label="Estilo Visual"
                    >
                      {[
                        {
                          value: "liquid-glass" as const,
                          label: "Liquid Glass",
                          desc: "Vidro translúcido",
                        },
                        {
                          value: "obsidian" as const,
                          label: "Obsidian",
                          desc: "Grafite puro",
                        },
                        {
                          value: "emerald" as const,
                          label: "Emerald",
                          desc: "Verde WALK",
                        },
                        {
                          value: "lava" as const,
                          label: "Lava",
                          desc: "Âmbar intenso",
                        },
                      ].map((styleOpt) => {
                        const isSelected = visualStyle === styleOpt.value;
                        return (
                          <button
                            key={styleOpt.value}
                            type="button"
                            role="radio"
                            aria-checked={isSelected}
                            onClick={() => setVisualStyle(styleOpt.value)}
                            className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-colors ${
                              isSelected
                                ? "border-walk-green bg-walk-green-soft text-walk-green-text"
                                : "border-walk-border bg-walk-surface-alt text-walk-ink hover:border-walk-border-strong"
                            }`}
                          >
                            <span className="text-xs font-bold">{styleOpt.label}</span>
                            <span className="text-[11px] text-walk-ink-muted">
                              {styleOpt.desc}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Interface & Navegação */}
                  <div className="mt-5 pt-4 border-t border-walk-border space-y-3">
                    <p className="text-xs font-semibold text-walk-ink">
                      Interface e Navegação
                    </p>
                    <label className="flex items-center justify-between gap-3 rounded-xl border border-walk-border bg-walk-surface-alt px-3.5 py-2.5 cursor-pointer">
                      <div>
                        <span className="block text-xs font-medium text-walk-ink">
                          Ocultar classificações no menu inferior
                        </span>
                        <span className="block text-[11px] text-walk-ink-muted">
                          Mostrar apenas ícones na barra inferior mobile
                        </span>
                      </div>
                      <input
                        type="checkbox"
                        checked={navPrefs.hideNavLabels}
                        onChange={(e) =>
                          updateNavPrefs({ hideNavLabels: e.target.checked })
                        }
                        className="h-4 w-4 accent-walk-green"
                      />
                    </label>
                    <label className="flex items-center justify-between gap-3 rounded-xl border border-walk-border bg-walk-surface-alt px-3.5 py-2.5 cursor-pointer">
                      <div>
                        <span className="block text-xs font-medium text-walk-ink">
                          Ocultar barra inferior ao deslizar
                        </span>
                        <span className="block text-[11px] text-walk-ink-muted">
                          A barra inferior ficará oculta para mostrar mais conteúdo
                        </span>
                      </div>
                      <input
                        type="checkbox"
                        checked={navPrefs.hideNavOnScroll}
                        onChange={(e) =>
                          updateNavPrefs({ hideNavOnScroll: e.target.checked })
                        }
                        className="h-4 w-4 accent-walk-green"
                      />
                    </label>
                  </div>
                </div>
              </section>

              {/* Regional & Currency Group */}
              <section
                aria-labelledby="heading-moeda-regiao"
                className="rounded-2xl border border-walk-border bg-walk-surface divide-y divide-walk-border"
              >
                <div className="p-5 sm:p-6">
                  <h2
                    id="heading-moeda-regiao"
                    className="text-base font-bold text-walk-ink flex items-center gap-2"
                  >
                    <Coins className="h-4 w-4 text-walk-green" />
                    Moeda de apresentação e região
                  </h2>
                  <p className="text-xs text-walk-ink-secondary mt-0.5">
                    Controla a visualização dos totais consolidados sem alterar
                    saldos contabilísticos.
                  </p>
                </div>

                <div className="p-5 sm:p-6 space-y-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <label
                        htmlFor="pref-currency"
                        className="block text-xs font-semibold uppercase tracking-wider text-walk-ink-secondary"
                      >
                        Moeda principal de apresentação
                      </label>
                      {isFieldPending(prefsChanges, "displayCurrency") && (
                        <span className="inline-flex items-center rounded-full bg-walk-green-soft px-2 py-0.5 text-[10px] font-semibold text-walk-forest">
                          Alterado ({user.displayCurrency} →{" "}
                          {prefsDraft.displayCurrency})
                        </span>
                      )}
                    </div>
                    <select
                      id="pref-currency"
                      value={prefsDraft.displayCurrency}
                      onChange={(e) =>
                        setPrefsDraft((prev) => ({
                          ...prev,
                          displayCurrency: e.target.value as CurrencyCode,
                        }))
                      }
                      className="w-full sm:max-w-sm h-11 rounded-xl border border-walk-border-strong bg-walk-surface-elevated px-3.5 text-sm text-walk-ink focus:border-walk-green focus:outline-none"
                    >
                      {SUPPORTED_CURRENCIES.map((c) => (
                        <option key={c} value={c}>
                          {c} — {CURRENCY_META[c].name} ({CURRENCY_META[c].symbol})
                        </option>
                      ))}
                    </select>
                    <p className="text-xs text-walk-ink-muted leading-relaxed">
                      Altera apenas a moeda agregada no dashboard, estatísticas e
                      orçamentos. Nunca converte divisas nem modifica os saldos
                      reais no livro-razão.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="pref-language"
                        className="block text-xs font-semibold uppercase tracking-wider text-walk-ink-secondary"
                      >
                        Idioma preferido
                      </label>
                      <select
                        id="pref-language"
                        value={prefsDraft.preferredLanguage}
                        onChange={(e) =>
                          setPrefsDraft((prev) => ({
                            ...prev,
                            preferredLanguage: e.target.value as LanguageCode,
                          }))
                        }
                        className="w-full h-11 rounded-xl border border-walk-border-strong bg-walk-surface-elevated px-3.5 text-sm text-walk-ink focus:border-walk-green focus:outline-none"
                      >
                        {SUPPORTED_LANGUAGES.map((lang) => (
                          <option key={lang} value={lang}>
                            {LANGUAGE_META[lang].label}
                          </option>
                        ))}
                      </select>
                      <p className="text-xs text-walk-ink-muted">
                        Preferência guardada na conta; a tradução integral da
                        interface permanece em português europeu.
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="pref-timezone"
                        className="block text-xs font-semibold uppercase tracking-wider text-walk-ink-secondary"
                      >
                        Fuso horário
                      </label>
                      <select
                        id="pref-timezone"
                        value={prefsDraft.timezone}
                        onChange={(e) =>
                          setPrefsDraft((prev) => ({
                            ...prev,
                            timezone: e.target.value,
                          }))
                        }
                        className="w-full h-11 rounded-xl border border-walk-border-strong bg-walk-surface-elevated px-3.5 text-sm text-walk-ink focus:border-walk-green focus:outline-none"
                      >
                        {SUPPORTED_TIMEZONES.map((tz) => (
                          <option key={tz.value} value={tz.value}>
                            {tz.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              </section>

              {/* Privacy Preferences Group */}
              <section
                aria-labelledby="heading-privacidade-prefs"
                className="rounded-2xl border border-walk-border bg-walk-surface divide-y divide-walk-border"
              >
                <div className="p-5 sm:p-6">
                  <h2
                    id="heading-privacidade-prefs"
                    className="text-base font-bold text-walk-ink flex items-center gap-2"
                  >
                    <EyeOff className="h-4 w-4 text-walk-green" />
                    Ocultação de saldos e privacidade
                  </h2>
                  <p className="text-xs text-walk-ink-secondary mt-0.5">
                    Controla a privacidade visual de saldos e o consentimento para
                    métricas técnicas.
                  </p>
                </div>

                <div className="p-5 sm:p-6 divide-y divide-walk-border">
                  <ToggleRow
                    id="pref-hide-balances"
                    label="Ocultar saldos por predefinição"
                    description="Inicia todas as sessões com montantes mascarados em toda a aplicação e aplica-se de imediato à sessão atual ao guardar."
                    checked={prefsDraft.hideBalancesDefault}
                    changed={isFieldPending(prefsChanges, "hideBalancesDefault")}
                    onChange={(next) =>
                      setPrefsDraft((prev) => ({
                        ...prev,
                        hideBalancesDefault: next,
                      }))
                    }
                  />
                  <ToggleRow
                    id="pref-analytics"
                    label="Métricas técnicas e diagnóstico interno"
                    description="Consentimento exclusivo para diagnóstico técnico interno de erros e estabilidade. Quando desativado, nenhuma métrica técnica é recolhida. Nenhum tracker ou SDK analítico de terceiros é carregado."
                    checked={prefsDraft.analyticsConsent}
                    changed={isFieldPending(prefsChanges, "analyticsConsent")}
                    onChange={(next) =>
                      setPrefsDraft((prev) => ({
                        ...prev,
                        analyticsConsent: next,
                      }))
                    }
                  />
                </div>
              </section>

              {/* Communication Consents Group (Strictly separate from technical analytics) */}
              <section
                aria-labelledby="heading-consentimentos-comunicacao"
                className="rounded-2xl border border-walk-border bg-walk-surface divide-y divide-walk-border"
              >
                <div className="p-5 sm:p-6">
                  <h2
                    id="heading-consentimentos-comunicacao"
                    className="text-base font-bold text-walk-ink flex items-center gap-2"
                  >
                    <Mail className="h-4 w-4 text-walk-green" />
                    Consentimentos de comunicação
                  </h2>
                  <p className="text-xs text-walk-ink-secondary mt-0.5">
                    Gerido de forma totalmente independente das métricas técnicas.
                  </p>
                </div>

                <div className="p-5 sm:p-6 divide-y divide-walk-border">
                  <ToggleRow
                    id="pref-marketing"
                    label="Comunicações comerciais e novidades de produto WALK"
                    description="Autoriza comunicações opcionais sobre novas funcionalidades ou campanhas WALK. Nota: no ambiente de demonstração não são enviados e-mails comerciais externos."
                    checked={prefsDraft.marketingConsent}
                    changed={isFieldPending(prefsChanges, "marketingConsent")}
                    onChange={(next) =>
                      setPrefsDraft((prev) => ({
                        ...prev,
                        marketingConsent: next,
                      }))
                    }
                  />
                </div>
              </section>

              {/* In-app Notifications Group */}
              <section
                aria-labelledby="heading-notificacoes"
                className="rounded-2xl border border-walk-border bg-walk-surface divide-y divide-walk-border"
              >
                <div className="p-5 sm:p-6">
                  <h2
                    id="heading-notificacoes"
                    className="text-base font-bold text-walk-ink flex items-center gap-2"
                  >
                    <Bell className="h-4 w-4 text-walk-green" />
                    Notificações na aplicação
                  </h2>
                  <p className="text-xs text-walk-ink-secondary mt-0.5">
                    Define que alertas são criados no centro de notificações da
                    tua conta.
                  </p>
                </div>

                <div className="p-5 sm:p-6 divide-y divide-walk-border">
                  <ToggleRow
                    id="pref-notify-tx"
                    label="Movimentos, câmbio e cartões"
                    description="Cria notificações na aplicação sempre que uma transferência, conversão de câmbio ou emissão de cartão for registada."
                    checked={prefsDraft.notifyTransactions}
                    changed={isFieldPending(prefsChanges, "notifyTransactions")}
                    onChange={(next) =>
                      setPrefsDraft((prev) => ({
                        ...prev,
                        notifyTransactions: next,
                      }))
                    }
                  />
                  <ToggleRow
                    id="pref-notify-sec"
                    label="Alertas de segurança na aplicação"
                    description="Apresenta avisos no centro de notificações sobre alteração de palavra-passe, Passkeys ou revogação de sessões. O registo de auditoria em Segurança mantém-se sempre ativo."
                    checked={prefsDraft.notifySecurity}
                    changed={isFieldPending(prefsChanges, "notifySecurity")}
                    onChange={(next) =>
                      setPrefsDraft((prev) => ({
                        ...prev,
                        notifySecurity: next,
                      }))
                    }
                  />
                  <ToggleRow
                    id="pref-notify-fx"
                    label="Alertas automáticos de taxa de câmbio"
                    description="Monitorização automática de taxas-alvo ainda não está ligada a um motor de alertas em tempo real."
                    checked={false}
                    disabled
                    badge="Indisponível"
                  />
                </div>
              </section>

              {/* Interface & Daily Transfer Limit */}
              <section
                aria-labelledby="heading-interface-limites"
                className="rounded-2xl border border-walk-border bg-walk-surface divide-y divide-walk-border"
              >
                <div className="p-5 sm:p-6">
                  <h2
                    id="heading-interface-limites"
                    className="text-base font-bold text-walk-ink flex items-center gap-2"
                  >
                    <LayoutGrid className="h-4 w-4 text-walk-green" />
                    Interface e limite diário de transferências
                  </h2>
                  <p className="text-xs text-walk-ink-secondary mt-0.5">
                    Personaliza a densidade visual da aplicação e o teu teto
                    operacional diário.
                  </p>
                </div>

                <div className="p-5 sm:p-6 space-y-6">
                  <div className="space-y-2.5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-walk-ink-secondary">
                      Densidade da interface
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          setPrefsDraft((prev) => ({
                            ...prev,
                            compactMode: false,
                          }))
                        }
                        aria-pressed={!prefsDraft.compactMode}
                        className={cn(
                          "rounded-xl border p-3.5 text-left motion-safe:transition-colors",
                          !prefsDraft.compactMode
                            ? "border-walk-green bg-walk-green-soft/50"
                            : "border-walk-border bg-walk-surface hover:bg-walk-surface-alt"
                        )}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold text-walk-ink">
                            Confortável
                          </span>
                          {!prefsDraft.compactMode && (
                            <Check className="h-4 w-4 text-walk-green" />
                          )}
                        </div>
                        <p className="text-xs text-walk-ink-secondary mt-1">
                          Espaçamento amplo para leitura calma em desktop e mobile.
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setPrefsDraft((prev) => ({
                            ...prev,
                            compactMode: true,
                          }))
                        }
                        aria-pressed={prefsDraft.compactMode}
                        className={cn(
                          "rounded-xl border p-3.5 text-left motion-safe:transition-colors",
                          prefsDraft.compactMode
                            ? "border-walk-green bg-walk-green-soft/50"
                            : "border-walk-border bg-walk-surface hover:bg-walk-surface-alt"
                        )}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold text-walk-ink">
                            Compacta
                          </span>
                          {prefsDraft.compactMode && (
                            <Check className="h-4 w-4 text-walk-green" />
                          )}
                        </div>
                        <p className="text-xs text-walk-ink-secondary mt-1">
                          Margens reduzidas para visualizar mais informação por
                          ecrã.
                        </p>
                      </button>
                    </div>
                  </div>

                  <div className="pt-5 border-t border-walk-border space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="pref-daily-limit"
                        className="text-xs font-semibold uppercase tracking-wider text-walk-ink-secondary"
                      >
                        Limite diário de transferências (eq. EUR)
                      </label>
                      <span className="font-mono text-sm font-bold text-walk-forest tabular-nums">
                        {formatMinorMoney(
                          prefsDraft.dailyTransferLimitMinor,
                          "EUR"
                        )}
                      </span>
                    </div>
                    <input
                      id="pref-daily-limit"
                      type="range"
                      min={50_000}
                      max={2_500_000}
                      step={50_000}
                      value={prefsDraft.dailyTransferLimitMinor}
                      onChange={(e) =>
                        setPrefsDraft((prev) => ({
                          ...prev,
                          dailyTransferLimitMinor: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-walk-green cursor-pointer"
                    />
                    <div className="flex justify-between text-[11px] text-walk-ink-muted font-mono tabular-nums">
                      <span>500,00 EUR</span>
                      <span>25.000,00 EUR</span>
                    </div>
                  </div>
                </div>
              </section>

              {/* Save / Cancel Bar */}
              <div className="rounded-2xl border border-walk-border bg-walk-surface p-4 sm:px-6 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs">
                  {prefsDirty ? (
                    <p className="font-medium text-walk-forest">
                      Alterações pendentes:{" "}
                      <span className="font-semibold">
                        {prefsChanges.map((c) => c.label).join(", ")}
                      </span>
                    </p>
                  ) : (
                    <p className="text-walk-ink-muted">
                      Todas as preferências estão sincronizadas com o servidor.
                    </p>
                  )}
                </div>
                <div className="flex flex-col-reverse sm:flex-row gap-2.5">
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={prefsSaving || !prefsDirty}
                    onClick={handleCancelPreferences}
                  >
                    <RotateCcw className="h-4 w-4" />
                    Cancelar
                  </Button>
                  <Button
                    type="submit"
                    loading={prefsSaving}
                    disabled={!prefsDirty || prefsSaving}
                  >
                    <Save className="h-4 w-4" />
                    {prefsDirty
                      ? `Guardar preferências (${prefsChanges.length})`
                      : "Guardar preferências"}
                  </Button>
                </div>
              </div>
            </form>
          )}

          {/* TAB 3: SEGURANÇA */}
          {activeTab === "seguranca" && (
            <ProfileSecuritySection
              user={user}
              sessions={sessions}
              passkeys={passkeys}
              securityEvents={securityEvents}
              loading={initialLoading}
              onRefresh={loadProfileData}
              onSessionExpired={handleSessionExpired}
            />
          )}

          {/* TAB 4: DADOS E PRIVACIDADE */}
          {activeTab === "dados-privacidade" && (
            <div className="space-y-6">
              {exportError && (
                <AlertBanner
                  tone="danger"
                  title="Falha na exportação"
                  description={exportError}
                />
              )}
              {exportFeedback && (
                <AlertBanner
                  tone="success"
                  title="Exportação concluída"
                  description={exportFeedback}
                />
              )}

              {/* Data Export & Explicit Scope */}
              <section
                aria-labelledby="heading-exportacao"
                className="rounded-2xl border border-walk-border bg-walk-surface divide-y divide-walk-border"
              >
                <div className="p-5 sm:p-6 space-y-1">
                  <h2
                    id="heading-exportacao"
                    className="text-base font-bold text-walk-ink flex items-center gap-2"
                  >
                    <FileJson className="h-4 w-4 text-walk-green" />
                    Exportação e portabilidade de dados
                  </h2>
                  <p className="text-xs text-walk-ink-secondary leading-relaxed">
                    Transfere uma cópia estruturada em JSON dos dados associados
                    exclusivamente à tua conta autenticada.
                  </p>
                </div>

                <div className="p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="rounded-xl border border-walk-border bg-walk-surface-alt/50 p-4 space-y-2">
                    <p className="font-bold text-walk-ink">
                      Incluído no ficheiro exportado
                    </p>
                    <ul className="space-y-1 text-walk-ink-secondary list-disc pl-4">
                      <li>Perfil, preferências regionais e consentimentos</li>
                      <li>Contas multimoeda (EUR, USD, GBP, MZN) e saldos</li>
                      <li>Até 100 movimentos recentes, beneficiários e cartões</li>
                      <li>Orçamentos e histórico de eventos de segurança</li>
                    </ul>
                  </div>

                  <div className="rounded-xl border border-walk-border bg-walk-surface-alt/50 p-4 space-y-2">
                    <p className="font-bold text-walk-ink">
                      Nunca incluído por segurança
                    </p>
                    <ul className="space-y-1 text-walk-ink-secondary list-disc pl-4">
                      <li>Hashes ou texto de palavra-passe</li>
                      <li>Tokens de sessão ou segredos criptográficos</li>
                      <li>Dados de outros utilizadores ou contas demo</li>
                    </ul>
                  </div>
                </div>

                <div className="p-5 sm:p-6 bg-walk-surface-alt/30 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-walk-ink-secondary">
                    Formato: <code className="font-mono font-semibold">.json</code>{" "}
                    (UTF-8) · Pedido autenticado sem cache.
                  </p>
                  <Button
                    type="button"
                    variant="forest"
                    size="sm"
                    loading={exporting}
                    disabled={exporting}
                    onClick={() => void handleExportData()}
                  >
                    <Download className="h-4 w-4" />
                    Exportar os meus dados (.json)
                  </Button>
                </div>
              </section>

              {/* Access to Full Security Settings */}
              <section
                aria-labelledby="heading-acesso-seguranca"
                className="rounded-2xl border border-walk-border bg-walk-surface p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <h2
                    id="heading-acesso-seguranca"
                    className="text-base font-bold text-walk-ink flex items-center gap-2"
                  >
                    <Shield className="h-4 w-4 text-walk-green" />
                    Definições de segurança e auditoria
                  </h2>
                  <p className="text-xs text-walk-ink-secondary leading-relaxed">
                    Consulta sessões ativas, Passkeys WebAuthn, histórico completo
                    de segurança e registo de auditoria.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setActiveTab("seguranca")}
                  >
                    Gerir nesta página
                  </Button>
                  <Link
                    href="/app/seguranca"
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-walk-forest px-3.5 text-xs font-semibold text-white hover:bg-walk-forest-light motion-safe:transition-colors"
                  >
                    Abrir Segurança
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </section>

              {/* Help & Support Shortcut */}
              <section
                aria-labelledby="heading-ajuda-suporte"
                className="rounded-2xl border border-walk-border bg-walk-surface p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <h2
                    id="heading-ajuda-suporte"
                    className="text-base font-bold text-walk-ink flex items-center gap-2"
                  >
                    <HelpCircle className="h-4 w-4 text-walk-green" />
                    Ajuda e suporte WALK
                  </h2>
                  <p className="text-xs text-walk-ink-secondary leading-relaxed">
                    Consulta perguntas frequentes, documentação de segurança e
                    canais de contacto para esclarecimentos sobre a tua conta.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <Link href="/app/ajuda">
                    <Button type="button" variant="outline" size="sm">
                      Centro de ajuda
                    </Button>
                  </Link>
                  <Link href="/contacto">
                    <Button type="button" variant="secondary" size="sm">
                      Contacto
                    </Button>
                  </Link>
                </div>
              </section>

              {/* Account Closure Information & Entry Point */}
              <section
                aria-labelledby="heading-encerramento-info"
                className="rounded-2xl border border-walk-border bg-walk-surface p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <h2
                    id="heading-encerramento-info"
                    className="text-base font-bold text-walk-danger flex items-center gap-2"
                  >
                    <AlertTriangle className="h-4 w-4" />
                    Encerramento da conta
                  </h2>
                  <p className="text-xs text-walk-ink-secondary leading-relaxed">
                    {user.isDemoAccount
                      ? "Existe um fluxo real de encerramento de conta com validação de palavra-passe no servidor. A conta partilhada de demonstração (daniel@walk.demo) encontra-se protegida contra encerramento permanente; cria uma conta própria em /registar para testar este fluxo."
                      : "Podes encerrar permanentemente a tua conta com confirmação da palavra-passe atual. Todas as sessões são revogadas e os cartões associados são cancelados de imediato."}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  className="shrink-0"
                  onClick={() => setActiveTab("seguranca")}
                >
                  Ir para encerramento
                </Button>
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
