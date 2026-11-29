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
  Bell,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  Coins,
  Database,
  Download,
  EyeOff,
  Fingerprint,
  Globe,
  Laptop,
  LayoutGrid,
  Pencil,
  RotateCcw,
  Save,
  Shield,
  ShieldCheck,
  Sliders,
  Trash2,
  User,
  X,
} from "lucide-react";
import { useAppContext } from "@/components/app/AppContext";
import { UserAvatar } from "@/components/app/UserAvatar";
import { ProfileSecuritySection } from "@/components/app/profile/ProfileSecuritySection";
import {
  AlertBanner,
  Button,
  Input,
  Skeleton,
  StatusBadge,
} from "@/components/ui/primitives";
import { setIframeFallbackToken } from "@/lib/client-auth";
import { formatMinorMoney } from "@/lib/money";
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

type ProfileTab = "dados" | "preferencias" | "seguranca" | "dados-conta";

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

const PHONE_REGEX = /^\+?[0-9\s\-()]{7,24}$/;

const TABS: Array<{ id: ProfileTab; label: string; icon: typeof User }> = [
  { id: "dados", label: "Dados pessoais", icon: User },
  { id: "preferencias", label: "Preferências", icon: Sliders },
  { id: "seguranca", label: "Segurança da conta", icon: Shield },
  { id: "dados-conta", label: "Dados e privacidade", icon: Database },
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
        // Center-crop square avatar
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
  onChange,
}: {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-3.5 first:pt-0 last:pb-0">
      <div className="min-w-0 space-y-0.5">
        <label
          htmlFor={id}
          className="text-sm font-medium text-walk-ink cursor-pointer block"
        >
          {label}
        </label>
        <p className="text-xs text-walk-ink-secondary leading-relaxed">
          {description}
        </p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green focus-visible:ring-offset-2 mt-0.5",
          checked ? "bg-walk-green" : "bg-walk-border-strong"
        )}
      >
        <span
          className={cn(
            "inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform",
            checked ? "translate-x-6" : "translate-x-1"
          )}
        />
      </button>
    </div>
  );
}

export default function PerfilAppPage() {
  const { user, setUser, setHideBalances } = useAppContext();

  const [activeTab, setActiveTab] = useState<ProfileTab>("dados");
  const [initialLoading, setInitialLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Live security context fetched from backend
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [passkeys, setPasskeys] = useState<WebAuthnCredentialRecord[]>([]);
  const [securityEvents, setSecurityEvents] = useState<SecurityEventRecord[]>([]);
  const [accountsCount, setAccountsCount] = useState<number>(4);

  // Personal Data form state
  const [editingPersonal, setEditingPersonal] = useState(false);
  const [fullName, setFullName] = useState(user.fullName);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user.avatarUrl);
  const [phone, setPhone] = useState(user.phone || "");
  const [country, setCountry] = useState(user.country);
  const [preferredLanguage, setPreferredLanguage] = useState<LanguageCode>(
    user.preferredLanguage
  );
  const [timezone, setTimezone] = useState(user.timezone);
  const [avatarProcessing, setAvatarProcessing] = useState(false);
  const [personalFieldErrors, setPersonalFieldErrors] = useState<
    Record<string, string>
  >({});
  const [personalSaving, setPersonalSaving] = useState(false);
  const [personalError, setPersonalError] = useState<string | null>(null);
  const [personalFeedback, setPersonalFeedback] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Preferences form state
  const [displayCurrency, setDisplayCurrency] = useState<CurrencyCode>(
    user.displayCurrency
  );
  const [hideBalancesDefault, setHideBalancesDefault] = useState(
    user.hideBalancesDefault
  );
  const [notifyTransactions, setNotifyTransactions] = useState(
    user.notifyTransactions
  );
  const [notifySecurity, setNotifySecurity] = useState(user.notifySecurity);
  const [notifyFxAlerts, setNotifyFxAlerts] = useState(user.notifyFxAlerts);
  const [compactMode, setCompactMode] = useState(user.compactMode);
  const [analyticsConsent, setAnalyticsConsent] = useState(
    user.analyticsConsent
  );
  const [marketingConsent, setMarketingConsent] = useState(
    user.marketingConsent
  );
  const [dailyTransferLimitMinor, setDailyTransferLimitMinor] = useState(
    user.dailyTransferLimitMinor
  );
  const [prefsSaving, setPrefsSaving] = useState(false);
  const [prefsError, setPrefsError] = useState<string | null>(null);
  const [prefsFeedback, setPrefsFeedback] = useState<string | null>(null);

  // Export state
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportFeedback, setExportFeedback] = useState<string | null>(null);

  const handleSessionExpired = useCallback(() => {
    setIframeFallbackToken(null);
    window.location.replace("/entrar?expired=1");
  }, []);

  const syncFormsFromUser = useCallback((u: UserProfile) => {
    setFullName(u.fullName);
    setAvatarUrl(u.avatarUrl);
    setPhone(u.phone || "");
    setCountry(u.country);
    setPreferredLanguage(u.preferredLanguage);
    setTimezone(u.timezone);
    setDisplayCurrency(u.displayCurrency);
    setHideBalancesDefault(u.hideBalancesDefault);
    setNotifyTransactions(u.notifyTransactions);
    setNotifySecurity(u.notifySecurity);
    setNotifyFxAlerts(u.notifyFxAlerts);
    setCompactMode(u.compactMode);
    setAnalyticsConsent(u.analyticsConsent);
    setMarketingConsent(u.marketingConsent);
    setDailyTransferLimitMinor(u.dailyTransferLimitMinor);
  }, []);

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
          errData.error || "Não foi possível sincronizar o perfil no servidor."
        );
      }

      const profData = await profRes.json();
      if (profData.user) {
        setUser(profData.user);
        syncFormsFromUser(profData.user);
      }
      if (typeof profData.summary?.accountsCount === "number") {
        setAccountsCount(profData.summary.accountsCount);
      }

      if (sesRes.ok) {
        const s = await sesRes.json();
        setSessions(s.sessions || []);
      }
      if (webRes.ok) {
        const w = await webRes.json();
        setPasskeys(w.credentials || []);
      }
      if (evtRes.ok) {
        const e = await evtRes.json();
        setSecurityEvents(e.securityEvents || []);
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
  }, [handleSessionExpired, setUser, syncFormsFromUser]);

  useEffect(() => {
    void loadProfileData();
  }, [loadProfileData]);

  // Dirty trackers
  const personalDirty = useMemo(() => {
    return (
      fullName.trim() !== user.fullName ||
      avatarUrl !== user.avatarUrl ||
      (phone.trim() || null) !== (user.phone || null) ||
      country.trim() !== user.country ||
      preferredLanguage !== user.preferredLanguage ||
      timezone !== user.timezone
    );
  }, [avatarUrl, country, fullName, phone, preferredLanguage, timezone, user]);

  const prefsDirty = useMemo(() => {
    return (
      displayCurrency !== user.displayCurrency ||
      preferredLanguage !== user.preferredLanguage ||
      timezone !== user.timezone ||
      hideBalancesDefault !== user.hideBalancesDefault ||
      notifyTransactions !== user.notifyTransactions ||
      notifySecurity !== user.notifySecurity ||
      notifyFxAlerts !== user.notifyFxAlerts ||
      compactMode !== user.compactMode ||
      analyticsConsent !== user.analyticsConsent ||
      marketingConsent !== user.marketingConsent ||
      dailyTransferLimitMinor !== user.dailyTransferLimitMinor
    );
  }, [
    analyticsConsent,
    compactMode,
    dailyTransferLimitMinor,
    displayCurrency,
    hideBalancesDefault,
    marketingConsent,
    notifyFxAlerts,
    notifySecurity,
    notifyTransactions,
    preferredLanguage,
    timezone,
    user,
  ]);

  function validatePersonalFields(): Record<string, string> {
    const errs: Record<string, string> = {};
    const trimmedName = fullName.trim();
    if (trimmedName.length < 2) {
      errs.fullName = "O nome completo deve ter pelo menos 2 caracteres.";
    } else if (trimmedName.length > 100) {
      errs.fullName = "O nome completo não pode exceder 100 caracteres.";
    }
    const trimmedPhone = phone.trim();
    if (trimmedPhone.length > 0 && !PHONE_REGEX.test(trimmedPhone)) {
      errs.phone =
        "Introduz um número de telefone válido (ex.: +351 912 345 678).";
    }
    if (country.trim().length < 2) {
      errs.country = "Seleciona um país de residência válido.";
    }
    return errs;
  }

  async function handleAvatarChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setPersonalError(null);
    setPersonalFieldErrors((prev) => {
      const next = { ...prev };
      delete next.avatarUrl;
      return next;
    });
    setAvatarProcessing(true);
    try {
      const compressed = await compressImageToDataUrl(file);
      setAvatarUrl(compressed);
      setEditingPersonal(true);
    } catch (err) {
      setPersonalFieldErrors((prev) => ({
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

  function handleCancelPersonal() {
    setFullName(user.fullName);
    setAvatarUrl(user.avatarUrl);
    setPhone(user.phone || "");
    setCountry(user.country);
    setPreferredLanguage(user.preferredLanguage);
    setTimezone(user.timezone);
    setPersonalFieldErrors({});
    setPersonalError(null);
    setEditingPersonal(false);
  }

  async function handleSavePersonal(e: FormEvent) {
    e.preventDefault();
    setPersonalError(null);
    setPersonalFeedback(null);

    const clientErrors = validatePersonalFields();
    if (Object.keys(clientErrors).length > 0) {
      setPersonalFieldErrors(clientErrors);
      setPersonalError("Corrige os campos assinalados antes de guardar.");
      return;
    }

    setPersonalFieldErrors({});
    setPersonalSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          avatarUrl,
          phone: phone.trim() || null,
          country: country.trim(),
          preferredLanguage,
          timezone,
        }),
      });
      if (res.status === 401) {
        handleSessionExpired();
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        if (data.fieldErrors && typeof data.fieldErrors === "object") {
          setPersonalFieldErrors(data.fieldErrors);
        }
        throw new Error(data.error || "Não foi possível guardar os dados pessoais.");
      }

      setUser(data.user);
      syncFormsFromUser(data.user);
      setEditingPersonal(false);
      setPersonalFeedback("Dados pessoais guardados e sincronizados com o servidor.");
    } catch (err) {
      setPersonalError(
        err instanceof Error
          ? err.message
          : "Falha de ligação ao guardar alterações. Tenta novamente."
      );
    } finally {
      setPersonalSaving(false);
    }
  }

  function handleCancelPreferences() {
    setDisplayCurrency(user.displayCurrency);
    setPreferredLanguage(user.preferredLanguage);
    setTimezone(user.timezone);
    setHideBalancesDefault(user.hideBalancesDefault);
    setNotifyTransactions(user.notifyTransactions);
    setNotifySecurity(user.notifySecurity);
    setNotifyFxAlerts(user.notifyFxAlerts);
    setCompactMode(user.compactMode);
    setAnalyticsConsent(user.analyticsConsent);
    setMarketingConsent(user.marketingConsent);
    setDailyTransferLimitMinor(user.dailyTransferLimitMinor);
    setPrefsError(null);
    setPrefsFeedback(null);
  }

  async function handleSavePreferences(e: FormEvent) {
    e.preventDefault();
    setPrefsError(null);
    setPrefsFeedback(null);
    setPrefsSaving(true);

    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayCurrency,
          preferredLanguage,
          timezone,
          hideBalancesDefault,
          notifyTransactions,
          notifySecurity,
          notifyFxAlerts,
          compactMode,
          analyticsConsent,
          marketingConsent,
          dailyTransferLimitMinor,
        }),
      });
      if (res.status === 401) {
        handleSessionExpired();
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Não foi possível guardar as preferências.");
      }
      setUser(data.user);
      syncFormsFromUser(data.user);
      setHideBalances(Boolean(data.user.hideBalancesDefault));
      setPrefsFeedback(
        "Preferências atualizadas. Os saldos contabilísticos permanecem inalterados."
      );
    } catch (err) {
      setPrefsError(
        err instanceof Error
          ? err.message
          : "Erro de rede ao guardar preferências."
      );
    } finally {
      setPrefsSaving(false);
    }
  }

  async function handleExportData() {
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
        throw new Error(data.error || "Não foi possível exportar os dados.");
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
      setExportFeedback("Cópia dos teus dados exportada em formato JSON.");
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : "Erro de rede ao exportar dados."
      );
    } finally {
      setExporting(false);
    }
  }

  const verificationBadge =
    user.verificationStatus === "pending"
      ? { tone: "warning" as const, label: "Verificação pendente" }
      : user.verificationStatus === "demo_only"
        ? { tone: "info" as const, label: "Modo Demo · KYC não verificado" }
        : { tone: "warning" as const, label: "Identidade não verificada" };

  const countryOptions = COUNTRIES.includes(country)
    ? COUNTRIES
    : [country, ...COUNTRIES];

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-walk-ink">
            Perfil e definições
          </h1>
          <p className="text-sm text-walk-ink-secondary mt-0.5">
            Gere a tua identidade, preferências regionais, segurança da conta e
            privacidade.
          </p>
        </div>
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
              Tentar novamente
            </Button>
          }
        />
      )}

      {/* Profile Header Card */}
      <section
        aria-label="Cabeçalho do perfil"
        className="rounded-2xl border border-walk-border bg-white overflow-hidden"
      >
        <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4 min-w-0">
            <div className="relative shrink-0">
              <UserAvatar
                fullName={editingPersonal ? fullName || user.fullName : user.fullName}
                avatarUrl={editingPersonal ? avatarUrl : user.avatarUrl}
                size="xl"
              />
              <button
                type="button"
                disabled={avatarProcessing}
                onClick={() => {
                  setActiveTab("dados");
                  setEditingPersonal(true);
                  fileInputRef.current?.click();
                }}
                aria-label="Alterar fotografia de perfil"
                title="Alterar fotografia de perfil"
                className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border border-walk-border bg-white text-walk-forest shadow-walk-xs hover:bg-walk-surface-alt transition-colors"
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
                  {user.country} · {LANGUAGE_META[user.preferredLanguage]?.label || user.preferredLanguage}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {editingPersonal && activeTab === "dados" ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleCancelPersonal}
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
                  setActiveTab("dados");
                  setEditingPersonal(true);
                  setPersonalFeedback(null);
                  setPersonalError(null);
                }}
              >
                <Pencil className="h-3.5 w-3.5" />
                Editar perfil
              </Button>
            )}
          </div>
        </div>

        {/* Discrete Security Indicators Strip */}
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
            className="flex items-center gap-2 min-w-0 text-left hover:opacity-80 transition-opacity"
          >
            <Laptop className="h-4 w-4 shrink-0 text-walk-forest" />
            <div className="min-w-0">
              <p className="text-[11px] text-walk-ink-muted">Sessões ativas</p>
              <p className="font-semibold text-walk-ink truncate tabular-nums">
                {initialLoading
                  ? "A carregar…"
                  : `${sessions.length} dispositivo${sessions.length === 1 ? "" : "s"}`}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("seguranca")}
            className="flex items-center gap-2 min-w-0 text-left hover:opacity-80 transition-opacity"
          >
            <Fingerprint className="h-4 w-4 shrink-0 text-walk-forest" />
            <div className="min-w-0">
              <p className="text-[11px] text-walk-ink-muted">Passkeys</p>
              <p className="font-semibold text-walk-ink truncate tabular-nums">
                {initialLoading
                  ? "A carregar…"
                  : passkeys.length > 0
                    ? `${passkeys.length} ativa${passkeys.length === 1 ? "" : "s"}`
                    : "Não configurada"}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("preferencias")}
            className="flex items-center gap-2 min-w-0 text-left hover:opacity-80 transition-opacity"
          >
            <ShieldCheck className="h-4 w-4 shrink-0 text-walk-green" />
            <div className="min-w-0">
              <p className="text-[11px] text-walk-ink-muted">Limite diário</p>
              <p className="font-semibold text-walk-ink truncate font-mono tabular-nums">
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
        {/* Mobile Horizontal Tabs (zero overflow) + Desktop Vertical Settings Nav */}
        <nav
          aria-label="Secções do perfil"
          className="lg:col-span-3 lg:sticky lg:top-24"
        >
          <div className="flex lg:flex-col gap-1.5 overflow-x-auto pb-1 lg:pb-0 -mx-1 px-1 lg:mx-0 lg:px-0">
            {TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex lg:flex items-center gap-2.5 rounded-xl px-3.5 min-h-[44px] text-sm font-medium transition-colors whitespace-nowrap shrink-0 lg:w-full",
                    active
                      ? "bg-walk-forest text-white font-semibold"
                      : "bg-white lg:bg-transparent border border-walk-border lg:border-transparent text-walk-ink-secondary hover:bg-white hover:text-walk-ink"
                  )}
                >
                  <tab.icon
                    className={cn(
                      "h-4 w-4 shrink-0",
                      active ? "text-[#7CE0AA]" : "text-walk-ink-muted"
                    )}
                  />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Dedicated Settings Workspace */}
        <div className="lg:col-span-9 min-w-0 space-y-6">
          {/* TAB 1: DADOS PESSOAIS */}
          {activeTab === "dados" && (
            <section className="rounded-2xl border border-walk-border bg-white overflow-hidden">
              <div className="p-5 sm:p-6 border-b border-walk-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-walk-ink">
                    Dados pessoais e regionais
                  </h2>
                  <p className="text-xs text-walk-ink-secondary mt-0.5">
                    Informações associadas ao teu perfil WALK e formato regional.
                  </p>
                </div>
                {!editingPersonal && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setEditingPersonal(true);
                      setPersonalFeedback(null);
                      setPersonalError(null);
                    }}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Editar dados
                  </Button>
                )}
              </div>

              <div className="p-5 sm:p-6 space-y-5">
                {personalError && (
                  <AlertBanner
                    tone="danger"
                    title="Não foi possível guardar"
                    description={personalError}
                  />
                )}
                {personalFeedback && (
                  <AlertBanner
                    tone="success"
                    title="Perfil atualizado"
                    description={personalFeedback}
                  />
                )}

                {!editingPersonal ? (
                  /* Structured Read-Only Summary View */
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
                        Endereço de e-mail
                      </dt>
                      <dd className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-walk-ink">
                          {user.email}
                        </span>
                        <StatusBadge
                          tone={user.emailVerified ? "success" : "warning"}
                        >
                          {user.emailVerified ? "Verificado" : "Pendente"}
                        </StatusBadge>
                      </dd>
                    </div>

                    <div className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                      <dt className="text-xs font-semibold uppercase tracking-wider text-walk-ink-muted">
                        Número de telefone
                      </dt>
                      <dd className="text-walk-ink">
                        {user.phone || (
                          <span className="text-walk-ink-muted">
                            Não definido
                          </span>
                        )}
                      </dd>
                    </div>

                    <div className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                      <dt className="text-xs font-semibold uppercase tracking-wider text-walk-ink-muted">
                        País de residência
                      </dt>
                      <dd className="text-walk-ink">{user.country}</dd>
                    </div>

                    <div className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                      <dt className="text-xs font-semibold uppercase tracking-wider text-walk-ink-muted">
                        Idioma preferido
                      </dt>
                      <dd className="text-walk-ink">
                        {LANGUAGE_META[user.preferredLanguage]?.label ||
                          user.preferredLanguage}
                      </dd>
                    </div>

                    <div className="py-3.5 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                      <dt className="text-xs font-semibold uppercase tracking-wider text-walk-ink-muted">
                        Fuso horário
                      </dt>
                      <dd className="text-walk-ink">
                        {SUPPORTED_TIMEZONES.find(
                          (tz) => tz.value === user.timezone
                        )?.label || user.timezone}
                      </dd>
                    </div>
                  </dl>
                ) : (
                  /* Structured Edit Form */
                  <form onSubmit={handleSavePersonal} className="space-y-5" noValidate>
                    {/* Profile Photo Uploader */}
                    <div className="rounded-xl border border-walk-border bg-walk-surface-alt/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-center gap-3.5">
                        <UserAvatar
                          fullName={fullName || user.fullName}
                          avatarUrl={avatarUrl}
                          size="lg"
                        />
                        <div className="space-y-0.5">
                          <p className="text-sm font-semibold text-walk-ink">
                            Fotografia de perfil
                          </p>
                          <p className="text-xs text-walk-ink-secondary">
                            PNG, JPEG ou WebP. Redimensionada automaticamente para
                            256×256 px.
                          </p>
                          {personalFieldErrors.avatarUrl && (
                            <p
                              className="text-xs font-medium text-walk-danger"
                              role="alert"
                            >
                              {personalFieldErrors.avatarUrl}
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
                          {avatarUrl ? "Substituir" : "Carregar foto"}
                        </Button>
                        {avatarUrl && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setAvatarUrl(null)}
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
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        if (personalFieldErrors.fullName) {
                          setPersonalFieldErrors((prev) => {
                            const next = { ...prev };
                            delete next.fullName;
                            return next;
                          });
                        }
                      }}
                      error={personalFieldErrors.fullName}
                    />

                    <div className="space-y-1.5">
                      <Input
                        id="profile-email"
                        label="Endereço de e-mail"
                        value={user.email}
                        disabled
                        className="bg-walk-surface-alt/70 text-walk-ink-muted cursor-not-allowed"
                        hint={
                          user.emailVerified
                            ? "Endereço verificado. A alteração de e-mail requer validação adicional."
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
                        label="Número de telefone"
                        type="tel"
                        autoComplete="tel"
                        value={phone}
                        onChange={(e) => {
                          setPhone(e.target.value);
                          if (personalFieldErrors.phone) {
                            setPersonalFieldErrors((prev) => {
                              const next = { ...prev };
                              delete next.phone;
                              return next;
                            });
                          }
                        }}
                        placeholder="+351 912 345 678"
                        hint="Opcional · Inclui o indicativo internacional."
                        error={personalFieldErrors.phone}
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
                          value={country}
                          onChange={(e) => setCountry(e.target.value)}
                          className="w-full h-11 rounded-xl border border-walk-border-strong bg-white px-3.5 text-sm text-walk-ink focus:border-walk-green"
                        >
                          {countryOptions.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                        {personalFieldErrors.country && (
                          <p
                            className="text-xs font-medium text-walk-danger"
                            role="alert"
                          >
                            {personalFieldErrors.country}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label
                          htmlFor="profile-language"
                          className="block text-xs font-semibold uppercase tracking-wider text-walk-ink-secondary"
                        >
                          Idioma preferido
                        </label>
                        <select
                          id="profile-language"
                          value={preferredLanguage}
                          onChange={(e) =>
                            setPreferredLanguage(e.target.value as LanguageCode)
                          }
                          className="w-full h-11 rounded-xl border border-walk-border-strong bg-white px-3.5 text-sm text-walk-ink focus:border-walk-green"
                        >
                          {SUPPORTED_LANGUAGES.map((lang) => (
                            <option key={lang} value={lang}>
                              {LANGUAGE_META[lang].label}
                            </option>
                          ))}
                        </select>
                        <p className="text-xs text-walk-ink-muted">
                          A interface principal permanece em português europeu; a
                          preferência fica guardada para comunicações e formato.
                        </p>
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="profile-timezone"
                          className="block text-xs font-semibold uppercase tracking-wider text-walk-ink-secondary"
                        >
                          Fuso horário
                        </label>
                        <select
                          id="profile-timezone"
                          value={timezone}
                          onChange={(e) => setTimezone(e.target.value)}
                          className="w-full h-11 rounded-xl border border-walk-border-strong bg-white px-3.5 text-sm text-walk-ink focus:border-walk-green"
                        >
                          {SUPPORTED_TIMEZONES.map((tz) => (
                            <option key={tz.value} value={tz.value}>
                              {tz.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-walk-border flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
                      <span className="text-xs text-walk-ink-muted">
                        {personalDirty
                          ? "Tens alterações por guardar."
                          : "Sem alterações pendentes."}
                      </span>
                      <div className="flex flex-col-reverse sm:flex-row gap-2.5">
                        <Button
                          type="button"
                          variant="secondary"
                          disabled={personalSaving}
                          onClick={handleCancelPersonal}
                        >
                          <RotateCcw className="h-4 w-4" />
                          Cancelar
                        </Button>
                        <Button
                          type="submit"
                          loading={personalSaving}
                          disabled={!personalDirty}
                        >
                          <Save className="h-4 w-4" />
                          Guardar alterações
                        </Button>
                      </div>
                    </div>
                  </form>
                )}
              </div>
            </section>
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

              {/* Regional & Currency Group */}
              <section className="rounded-2xl border border-walk-border bg-white divide-y divide-walk-border">
                <div className="p-5 sm:p-6">
                  <h2 className="text-base font-bold text-walk-ink flex items-center gap-2">
                    <Coins className="h-4 w-4 text-walk-green" />
                    Moeda de apresentação e região
                  </h2>
                  <p className="text-xs text-walk-ink-secondary mt-0.5">
                    Define como os totais consolidados e datas são apresentados na
                    tua conta.
                  </p>
                </div>

                <div className="p-5 sm:p-6 space-y-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="pref-currency"
                      className="block text-xs font-semibold uppercase tracking-wider text-walk-ink-secondary"
                    >
                      Moeda principal de apresentação
                    </label>
                    <select
                      id="pref-currency"
                      value={displayCurrency}
                      onChange={(e) =>
                        setDisplayCurrency(e.target.value as CurrencyCode)
                      }
                      className="w-full sm:max-w-sm h-11 rounded-xl border border-walk-border-strong bg-white px-3.5 text-sm text-walk-ink focus:border-walk-green"
                    >
                      {SUPPORTED_CURRENCIES.map((c) => (
                        <option key={c} value={c}>
                          {c} — {CURRENCY_META[c].name} ({CURRENCY_META[c].symbol})
                        </option>
                      ))}
                    </select>
                    <p className="text-xs text-walk-ink-muted leading-relaxed">
                      Esta opção altera apenas a moeda de visualização agregada no
                      dashboard. Não converte divisas nem modifica os teus saldos
                      contabilísticos no livro-razão.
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
                        value={preferredLanguage}
                        onChange={(e) =>
                          setPreferredLanguage(e.target.value as LanguageCode)
                        }
                        className="w-full h-11 rounded-xl border border-walk-border-strong bg-white px-3.5 text-sm text-walk-ink focus:border-walk-green"
                      >
                        {SUPPORTED_LANGUAGES.map((lang) => (
                          <option key={lang} value={lang}>
                            {LANGUAGE_META[lang].label}
                          </option>
                        ))}
                      </select>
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
                        value={timezone}
                        onChange={(e) => setTimezone(e.target.value)}
                        className="w-full h-11 rounded-xl border border-walk-border-strong bg-white px-3.5 text-sm text-walk-ink focus:border-walk-green"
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

              {/* Notifications Group */}
              <section className="rounded-2xl border border-walk-border bg-white divide-y divide-walk-border">
                <div className="p-5 sm:p-6">
                  <h2 className="text-base font-bold text-walk-ink flex items-center gap-2">
                    <Bell className="h-4 w-4 text-walk-green" />
                    Notificações
                  </h2>
                  <p className="text-xs text-walk-ink-secondary mt-0.5">
                    Escolhe que alertas são destacados no centro de notificações da
                    aplicação.
                  </p>
                </div>

                <div className="p-5 sm:p-6 divide-y divide-walk-border">
                  <ToggleRow
                    id="pref-notify-tx"
                    label="Movimentos e transferências"
                    description="Notificar quando uma transferência, pagamento ou conversão de câmbio for concluída ou ficar pendente."
                    checked={notifyTransactions}
                    onChange={setNotifyTransactions}
                  />
                  <ToggleRow
                    id="pref-notify-sec"
                    label="Alertas críticos de segurança"
                    description="Avisar sobre novos inícios de sessão, alterações de palavra-passe ou revogações de dispositivos."
                    checked={notifySecurity}
                    onChange={setNotifySecurity}
                  />
                  <ToggleRow
                    id="pref-notify-fx"
                    label="Alertas de câmbio multimoeda"
                    description="Receber avisos informativos sobre alterações nas taxas de referência acompanhadas."
                    checked={notifyFxAlerts}
                    onChange={setNotifyFxAlerts}
                  />
                </div>
              </section>

              {/* Privacy Group */}
              <section className="rounded-2xl border border-walk-border bg-white divide-y divide-walk-border">
                <div className="p-5 sm:p-6">
                  <h2 className="text-base font-bold text-walk-ink flex items-center gap-2">
                    <EyeOff className="h-4 w-4 text-walk-green" />
                    Privacidade e consentimentos
                  </h2>
                  <p className="text-xs text-walk-ink-secondary mt-0.5">
                    Controla a visibilidade de montantes e os teus consentimentos de
                    utilização.
                  </p>
                </div>

                <div className="p-5 sm:p-6 divide-y divide-walk-border">
                  <ToggleRow
                    id="pref-hide-balances"
                    label="Ocultar saldos ao abrir a aplicação"
                    description="Inicia cada sessão com todos os montantes mascarados por privacidade em locais públicos."
                    checked={hideBalancesDefault}
                    onChange={setHideBalancesDefault}
                  />
                  <ToggleRow
                    id="pref-analytics"
                    label="Diagnóstico técnico e estabilidade"
                    description="Permitir recolha de métricas técnicas internas para deteção de erros e desempenho."
                    checked={analyticsConsent}
                    onChange={setAnalyticsConsent}
                  />
                  <ToggleRow
                    id="pref-marketing"
                    label="Comunicações de produto WALK"
                    description="Receber novidades sobre funcionalidades e atualizações da plataforma."
                    checked={marketingConsent}
                    onChange={setMarketingConsent}
                  />
                </div>
              </section>

              {/* Interface & Security Preferences Group */}
              <section className="rounded-2xl border border-walk-border bg-white divide-y divide-walk-border">
                <div className="p-5 sm:p-6">
                  <h2 className="text-base font-bold text-walk-ink flex items-center gap-2">
                    <LayoutGrid className="h-4 w-4 text-walk-green" />
                    Interface e limites de segurança
                  </h2>
                  <p className="text-xs text-walk-ink-secondary mt-0.5">
                    Ajusta a densidade visual da aplicação e o teu teto diário de
                    transferências.
                  </p>
                </div>

                <div className="p-5 sm:p-6 space-y-6">
                  {/* Interface density selector */}
                  <div className="space-y-2.5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-walk-ink-secondary">
                      Densidade da interface
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setCompactMode(false)}
                        aria-pressed={!compactMode}
                        className={cn(
                          "rounded-xl border p-3.5 text-left transition-colors",
                          !compactMode
                            ? "border-walk-green bg-walk-green-soft/50"
                            : "border-walk-border bg-white hover:bg-walk-surface-alt"
                        )}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold text-walk-ink">
                            Confortável
                          </span>
                          {!compactMode && (
                            <Check className="h-4 w-4 text-walk-green" />
                          )}
                        </div>
                        <p className="text-xs text-walk-ink-secondary mt-1">
                          Espaçamento amplo para leitura calma em desktop e mobile.
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => setCompactMode(true)}
                        aria-pressed={compactMode}
                        className={cn(
                          "rounded-xl border p-3.5 text-left transition-colors",
                          compactMode
                            ? "border-walk-green bg-walk-green-soft/50"
                            : "border-walk-border bg-white hover:bg-walk-surface-alt"
                        )}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold text-walk-ink">
                            Compacta
                          </span>
                          {compactMode && (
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

                  {/* Daily transfer limit */}
                  <div className="pt-5 border-t border-walk-border space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="pref-daily-limit"
                        className="text-xs font-semibold uppercase tracking-wider text-walk-ink-secondary"
                      >
                        Limite diário de transferências (eq. EUR)
                      </label>
                      <span className="font-mono text-sm font-bold text-walk-forest tabular-nums">
                        {formatMinorMoney(dailyTransferLimitMinor, "EUR")}
                      </span>
                    </div>
                    <input
                      id="pref-daily-limit"
                      type="range"
                      min={50_000}
                      max={2_500_000}
                      step={50_000}
                      value={dailyTransferLimitMinor}
                      onChange={(e) =>
                        setDailyTransferLimitMinor(Number(e.target.value))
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
              <div className="rounded-2xl border border-walk-border bg-white p-4 sm:px-6 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
                <span className="text-xs text-walk-ink-muted">
                  {prefsDirty
                    ? "Tens preferências alteradas por guardar."
                    : "Todas as preferências estão sincronizadas."}
                </span>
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
                    disabled={!prefsDirty}
                  >
                    <Save className="h-4 w-4" />
                    Guardar preferências
                  </Button>
                </div>
              </div>
            </form>
          )}

          {/* TAB 3: SEGURANÇA DA CONTA */}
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
          {activeTab === "dados-conta" && (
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

              {/* Account Status Summary */}
              <section className="rounded-2xl border border-walk-border bg-white divide-y divide-walk-border">
                <div className="p-5 sm:p-6">
                  <h2 className="text-base font-bold text-walk-ink">
                    Estado da conta e conformidade
                  </h2>
                  <p className="text-xs text-walk-ink-secondary mt-0.5">
                    Transparência sobre o ambiente atual e o estado real de
                    verificação.
                  </p>
                </div>

                {initialLoading ? (
                  <div className="p-6">
                    <Skeleton className="h-24 w-full" />
                  </div>
                ) : (
                  <dl className="p-5 sm:p-6 space-y-3.5 text-xs">
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-walk-ink-secondary">Ambiente ativo</dt>
                      <dd>
                        <StatusBadge tone="info">
                          Modo Demo Isolado
                        </StatusBadge>
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-walk-ink-secondary">
                        Verificação de identidade (KYC)
                      </dt>
                      <dd>
                        <StatusBadge tone={verificationBadge.tone}>
                          {verificationBadge.label}
                        </StatusBadge>
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-walk-ink-secondary">Onboarding</dt>
                      <dd>
                        <StatusBadge
                          tone={user.onboardingCompleted ? "success" : "warning"}
                        >
                          {user.onboardingCompleted
                            ? "Concluído (6/6)"
                            : `Etapa ${user.onboardingStep}/6`}
                        </StatusBadge>
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-walk-ink-secondary">
                        Contas multimoeda ativas
                      </dt>
                      <dd className="font-semibold text-walk-ink tabular-nums">
                        {accountsCount} divisas (EUR · USD · GBP · MZN)
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-walk-ink-secondary">
                        Última atualização do perfil
                      </dt>
                      <dd className="text-walk-ink">
                        {formatDatePt(user.updatedAt, true)}
                      </dd>
                    </div>
                  </dl>
                )}

                <div className="px-5 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3 bg-walk-surface-alt/40">
                  <p className="text-xs text-walk-ink-secondary">
                    Podes rever as etapas de configuração inicial a qualquer
                    momento.
                  </p>
                  <Link
                    href="/onboarding"
                    className="inline-flex h-9 items-center rounded-lg border border-walk-border-strong bg-white px-3.5 text-xs font-semibold text-walk-ink hover:bg-walk-surface-alt transition-colors"
                  >
                    Rever onboarding
                  </Link>
                </div>
              </section>

              {/* Data Portability */}
              <section className="rounded-2xl border border-walk-border bg-white p-5 sm:p-6 space-y-4">
                <div className="space-y-1">
                  <h2 className="text-base font-bold text-walk-ink">
                    Portabilidade e exportação de dados
                  </h2>
                  <p className="text-xs text-walk-ink-secondary leading-relaxed">
                    Transfere uma cópia estruturada em JSON contendo o teu perfil,
                    contas, movimentos, beneficiários, cartões, orçamentos e eventos
                    de segurança registados no servidor.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="forest"
                  size="sm"
                  loading={exporting}
                  onClick={() => void handleExportData()}
                >
                  <Download className="h-4 w-4" />
                  Exportar os meus dados (.json)
                </Button>
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
