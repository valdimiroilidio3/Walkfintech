"use client";

import { QrCode } from "lucide-react";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  Eye,
  EyeOff,
  LogOut,
  Menu,
  Moon,
  RefreshCw,
  Search,
  Sun,
  WifiOff,
  X,
  Settings,
  TrendingUp,
} from "lucide-react";
import { WalkBrandMark } from "@/components/brand/WalkBrandMark";
import { WalkIcon } from "@/components/brand/WalkIcon";
import {
  CommandPalette,
  requestCommandPalette,
} from "@/components/app/CommandPalette";
import {
  MOBILE_BOTTOM_NAV,
  SIDEBAR_GROUPS,
  type NavItem,
} from "@/lib/app-navigation";

export { MOBILE_BOTTOM_NAV };
import { WalkLogo } from "@/components/brand/WalkLogo";
import { useAppContext } from "@/components/app/AppContext";
import { UserAvatar } from "@/components/app/UserAvatar";
import { useTheme } from "@/components/providers/ThemeProvider";
import { setIframeFallbackToken } from "@/lib/client-auth";
import { cn } from "@/lib/utils";

function renderNavIcon(item: NavItem, className: string, size = 18) {
  if (item.walkIcon) {
    return <WalkIcon name={item.walkIcon} size={size} className={className} />;
  }
  const Icon = item.icon!;
  return <Icon className={className} aria-hidden="true" />;
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();
  const {
    user,
    hideBalances,
    toggleHideBalances,
    unreadNotifications,
    lastSyncedAt,
    isSyncing,
    syncError,
    isOffline,
    sessionExpired,
  } = useAppContext();
  const { resolvedTheme, toggleTheme, navPrefs } = useTheme();
  const [moreOpen, setMoreOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  const syncedTimeLabel = useMemo(() => {
    if (!lastSyncedAt) return null;
    try {
      return new Intl.DateTimeFormat("pt-PT", {
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(lastSyncedAt));
    } catch {
      return null;
    }
  }, [lastSyncedAt]);

  useEffect(() => {
    if (!moreOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMoreOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [moreOpen]);

  function isActive(href: string, exact?: boolean) {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  const currentSectionLabel = useMemo(() => {
    for (const group of SIDEBAR_GROUPS) {
      for (const item of group.items) {
        if (item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`)) {
          return item.label;
        }
      }
    }
    return "WALK";
  }, [pathname]);

  // Pay screens own the whole viewport: the app chrome steps away.
  const focusMode =
    pathname === "/app/transferencias" || pathname === "/app/adicionar";

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    setLogoutError(null);
    try {
      const res = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
        cache: "no-store",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(
          typeof data?.error === "string"
            ? data.error
            : "Não foi possível encerrar a sessão no servidor."
        );
      }
      setIframeFallbackToken(null);
      router.replace("/entrar");
      router.refresh();
    } catch (err) {
      setLogoutError(
        err instanceof Error
          ? err.message
          : "Não foi possível terminar a sessão. Tenta novamente."
      );
    } finally {
      setLoggingOut(false);
    }
  }

  const isDedicatedCardStudio = pathname?.startsWith("/app/cartoes/personalizar/");
  const isFullScreenFlow =
    pathname === "/app/transferencias" || pathname === "/app/adicionar";

  if (isDedicatedCardStudio || isFullScreenFlow) {
    return (
      <div
        data-studio-shell={isDedicatedCardStudio ? "true" : undefined}
        data-fullscreen-flow={isFullScreenFlow ? "true" : undefined}
        className={
          isFullScreenFlow
            ? "min-h-[100dvh] w-full max-w-full overflow-x-clip bg-[#050505] text-white flex flex-col"
            : "min-h-[100dvh] w-full max-w-full overflow-x-clip bg-walk-surface-alt text-walk-ink flex flex-col"
        }
      >
        {isOffline && (
          <div
            role="status"
            className="flex items-center justify-center gap-2 bg-amber-500/15 border-b border-amber-500/30 px-4 py-2 text-xs font-medium text-amber-800 dark:text-amber-200"
          >
            <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Sem ligação à internet. As alterações locais permanecem no ecrã até voltar a ligação.
          </div>
        )}
        {sessionExpired && (
          <div
            role="alert"
            className="flex items-center justify-center gap-2 bg-red-500/15 border-b border-red-500/30 px-4 py-2 text-xs font-medium text-red-700 dark:text-red-200"
          >
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            A tua sessão expirou.{" "}
            <Link href="/entrar" className="underline font-semibold">
              Iniciar sessão novamente
            </Link>
          </div>
        )}
        <main className="flex-1 flex flex-col min-w-0 w-full">{children}</main>
      </div>
    );
  }

  return (
    <div
      data-focus-mode={focusMode ? "true" : undefined}
      className={cn(
        "walk-app-shell min-h-[100dvh] w-full max-w-full overflow-x-clip text-walk-ink flex",
        focusMode ? "bg-volt-canvas" : "bg-walk-canvas"
      )}
    >
      {/* Desktop Sidebar — Deep Architectural WALK Forest Spine */}
      {!focusMode && (
      <aside
        data-testid="walk-desktop-sidebar"
        className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-[#0A3A2D] dark:border-walk-border/80 bg-[#00221A] dark:bg-[#0B120F] text-[#EEF3F0] z-30"
      >
        <div className="flex h-16 items-center justify-between px-5 border-b border-white/[0.08]">
          <Link
            href="/app"
            aria-label="WALK Dashboard"
            className="flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#65D499] rounded-lg py-1"
          >
            <WalkBrandMark variant="avatar" size={28} decorative />
            <WalkLogo variant="light" size="md" showMark={false} />
          </Link>
          <span className="rounded-md bg-white/[0.09] px-2 py-0.5 text-[10px] font-semibold tracking-wide text-[#B7CEC3]">
            Demo
          </span>
        </div>

        <nav
          className="flex-1 overflow-y-auto px-3 py-4 space-y-5"
          aria-label="Navegação principal"
        >
          {SIDEBAR_GROUPS.map((group) => (
            <div key={group.title}>
              <p className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-[0.11em] text-[#6F8F80]">
                {group.title}
              </p>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const active = isActive(item.href, item.exact);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "group relative flex items-center justify-between rounded-xl px-3 py-2 text-[13.5px] font-medium transition-all duration-150 ease-walk focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#65D499]",
                          active
                            ? "bg-walk-green text-[#FAFBF9] font-semibold shadow-[0_6px_18px_rgba(0,133,66,0.34)]"
                            : "text-[#B6C9BF] hover:bg-white/[0.07] hover:text-[#FAFBF9]"
                        )}
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          {renderNavIcon(
                            item,
                            cn(
                              "h-[17px] w-[17px] shrink-0 transition-colors",
                              active
                                ? "text-[#FAFBF9]"
                                : "text-[#7B9B8C] group-hover:text-[#D5E6DD]"
                            ),
                            17
                          )}
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.href === "/app/notificacoes" &&
                          unreadNotifications > 0 && (
                            <span
                              className={cn(
                                "rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums leading-none",
                                active
                                  ? "bg-[#FAFBF9] text-[#003328]"
                                  : "bg-walk-green text-[#FAFBF9]"
                              )}
                            >
                              {unreadNotifications > 9 ? "9+" : unreadNotifications}
                            </span>
                          )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="border-t border-white/[0.09] p-3 space-y-1.5">
          <Link
            href="/app/perfil"
            className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 hover:bg-white/[0.07] transition-colors"
          >
            <UserAvatar
              fullName={user.fullName}
              avatarUrl={user.avatarUrl}
              size="md"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-[#F2F6F4] leading-tight">
                {user.fullName}
              </p>
              <p className="truncate text-[11px] text-[#8AA79A] leading-tight mt-0.5">
                {user.email}
              </p>
            </div>
          </Link>
          <Link
            href="/app/qr-pay"
            className={cn(
              "flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
              pathname === "/app/qr-pay"
                ? "bg-walk-green text-white shadow-xs"
                : "text-emerald-100/75 hover:bg-white/10 hover:text-white",
            )}
          >
            <QrCode className="h-4 w-4 shrink-0" />
            <span className="truncate">QR Pay</span>
          </Link>

          <Link
            href="/app/mercados"
            className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-[#CFE0D8] hover:bg-white/[0.07] hover:text-white transition-colors"
          >
            <TrendingUp className="h-4 w-4 text-[#56F1A3]" aria-hidden="true" />
            <span>Mercados · WALK Pro</span>
          </Link>
          <Link
            href="/app/perfil?tab=definicoes"
            className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-[#CFE0D8] hover:bg-white/[0.07] hover:text-white transition-colors"
          >
            <Settings className="h-4 w-4 text-[#8AA79A]" aria-hidden="true" />
            <span>Definições</span>
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#9AB5A8] hover:bg-red-500/15 hover:text-red-200 transition-colors"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{loggingOut ? "A terminar..." : "Terminar sessão"}</span>
          </button>
        </div>
      </aside>
      )}

      {/* Main Content Area */}
      <div
        className={cn(
          "flex-1 flex flex-col w-full max-w-full min-w-0",
          !focusMode && "lg:pl-64"
        )}
      >
        {/* Top Utility Header — calm, architectural, low-chrome */}
        {!focusMode && (
        <header className="sticky top-0 z-20 min-h-[64px] w-full max-w-full border-b border-walk-border/75 bg-walk-canvas/85 backdrop-blur-md pt-safe">
          <div className="h-16 w-full max-w-full mx-auto lg:max-w-7xl px-3.5 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              aria-label="Abrir menu de navegação"
              className="lg:hidden flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-walk-ink-secondary hover:bg-walk-muted/60 hover:text-walk-ink transition-colors"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link
              href="/app"
              className="lg:hidden flex items-center gap-2 shrink-0 py-1 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green"
              aria-label="WALK Início"
            >
              <WalkBrandMark variant="avatar" size={24} decorative />
              <span className="hidden sm:inline-flex">
                <WalkLogo variant="auto" size="sm" showMark={false} />
              </span>
            </Link>

            {/* Mobile Contextual Section Indicator — fills the space the
                wordmark used to take and says where you are. */}
            <span className="sm:hidden truncate text-[13px] font-semibold text-walk-ink tracking-tight">
              {currentSectionLabel}
            </span>

            {/* Desktop Contextual Section Indicator */}
            <span className="hidden lg:inline-flex items-center text-[13px] font-semibold text-walk-ink tracking-tight shrink-0">
              {currentSectionLabel}
            </span>
            <span
              aria-hidden="true"
              className="hidden lg:inline-block h-3.5 w-px bg-walk-border-strong/70 shrink-0"
            />

            {/* Real Connectivity & Server Sync Status (never fabricates synced state on error) */}
            <div className="hidden sm:flex items-center gap-2 min-w-0">
              <span
                data-testid="app-sync-status"
                data-sync-state={
                  isOffline
                    ? "offline"
                    : isSyncing
                      ? "syncing"
                      : syncError
                        ? "error"
                        : lastSyncedAt
                          ? "synced"
                          : "idle"
                }
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-medium transition-colors max-w-[230px] md:max-w-none truncate",
                  isOffline
                    ? "border border-amber-500/30 bg-walk-warning-bg text-walk-warning font-semibold"
                    : isSyncing
                      ? "bg-walk-green-soft text-walk-green-text font-semibold"
                      : syncError
                        ? "border border-walk-danger/30 bg-walk-danger-bg text-walk-danger font-semibold"
                        : "text-walk-ink-muted"
                )}
                aria-live="polite"
                title={syncError || undefined}
              >
                {isOffline ? (
                  <>
                    <WifiOff className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span className="truncate">Sem ligação</span>
                  </>
                ) : isSyncing ? (
                  <>
                    <RefreshCw className="h-3 w-3 shrink-0 animate-spin" aria-hidden="true" />
                    <span className="truncate">A atualizar dados…</span>
                  </>
                ) : syncError ? (
                  <>
                    <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span className="truncate">Falha na sincronização</span>
                  </>
                ) : syncedTimeLabel ? (
                  <>
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-walk-green" />
                    <span className="truncate tabular-nums">
                      Atualizado às {syncedTimeLabel}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-walk-ink-muted" />
                    <span className="truncate">Sessão ativa</span>
                  </>
                )}
              </span>
              <span className="hidden xl:inline-flex items-center rounded-full bg-walk-muted/70 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-walk-ink-muted shrink-0">
                Ambiente Demo
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {/* Global search — pages, actions and the user's own entities */}
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Pesquisar na WALK"
              aria-keyshortcuts="Meta+K Control+K"
              title="Pesquisar (⌘K)"
              className="hidden sm:flex h-11 items-center justify-center gap-2 rounded-xl px-2.5 text-walk-ink-secondary hover:bg-walk-muted/65 hover:text-walk-ink transition-colors"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              <span className="hidden xl:inline-flex rounded-md border border-walk-border bg-walk-surface-alt px-1.5 py-0.5 text-[10.5px] font-semibold text-walk-ink-muted">
                ⌘K
              </span>
            </button>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                resolvedTheme === "dark"
                  ? "Mudar para modo claro"
                  : "Mudar para modo escuro"
              }
              title={
                resolvedTheme === "dark"
                  ? "Modo claro"
                  : "Modo escuro"
              }
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-walk-ink-secondary hover:bg-walk-muted/65 hover:text-walk-ink transition-colors"
            >
              {resolvedTheme === "dark" ? (
                <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            {/* Balance Privacy Toggle — accessible on all breakpoints */}
            <button
              type="button"
              onClick={toggleHideBalances}
              aria-pressed={hideBalances}
              aria-label={hideBalances ? "Revelar saldos" : "Ocultar saldos"}
              title={hideBalances ? "Revelar saldos" : "Ocultar saldos"}
              className={cn(
                "inline-flex h-11 min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl px-2.5 xl:px-3 text-xs font-medium transition-colors",
                hideBalances
                  ? "bg-walk-muted/85 text-walk-ink font-semibold"
                  : "text-walk-ink-secondary hover:bg-walk-muted/65 hover:text-walk-ink"
              )}
            >
              {hideBalances ? (
                <>
                  <Eye className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden xl:inline">Revelar</span>
                </>
              ) : (
                <>
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden xl:inline">Ocultar</span>
                </>
              )}
            </button>

            <Link
              href="/app/seguranca"
              aria-label="Segurança da conta"
              title="Segurança"
              className="hidden md:flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-walk-ink-secondary hover:bg-walk-muted/65 hover:text-walk-ink transition-colors"
            >
              <WalkIcon name="security" size={17} />
            </Link>

            <Link
              href="/app/notificacoes"
              aria-label={
                unreadNotifications > 0
                  ? `Notificações (${unreadNotifications} por ler)`
                  : "Notificações"
              }
              className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-walk-ink-secondary hover:bg-walk-muted/65 hover:text-walk-ink transition-colors"
            >
              <WalkIcon name="notifications" size={17} />
              {unreadNotifications > 0 && (
                <span className="absolute top-1.5 right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-walk-green px-1 text-[10px] font-bold text-white tabular-nums shadow-walk-xs">
                  {unreadNotifications > 9 ? "9+" : unreadNotifications}
                </span>
              )}
            </Link>

            <span
              aria-hidden="true"
              className="hidden sm:inline-block mx-1 h-5 w-px bg-walk-border/80 shrink-0"
            />

            <Link
              href="/app/perfil"
              aria-label="Perfil e preferências"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-walk-muted/60 transition-colors focus-visible:ring-2 focus-visible:ring-walk-green"
            >
              <UserAvatar
                fullName={user.fullName}
                avatarUrl={user.avatarUrl}
                size="md"
              />
            </Link>
          </div>
          </div>
        </header>
        )}

        {/* Session Expired Recovery Banner */}
        {sessionExpired && (
          <div
            role="alert"
            className="bg-walk-danger-bg border-b border-walk-danger/25 px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-walk-danger"
          >
            <p className="font-semibold flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              A tua sessão expirou por segurança. Inicia sessão novamente para
              continuar a movimentar fundos ou guardar alterações.
            </p>
            <Link
              href="/entrar?expired=1"
              className="rounded-lg bg-walk-danger px-3 py-1.5 text-xs font-bold text-white hover:opacity-90 transition-opacity"
            >
              Iniciar sessão novamente
            </Link>
          </div>
        )}

        {/* Offline Connectivity Banner */}
        {isOffline && !sessionExpired && (
          <div
            role="status"
            className="bg-walk-warning-bg border-b border-amber-500/25 px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-walk-warning"
          >
            <p className="font-medium flex items-center gap-2">
              <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
              Estás sem ligação à internet. Os dados serão atualizados
              automaticamente assim que a ligação regressar.
            </p>
          </div>
        )}

        {/* Incomplete Onboarding Resume Banner */}
        {!user.onboardingCompleted && (
          <div className="bg-walk-warning-bg border-b border-amber-500/25 px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-walk-ink">
            <p className="font-medium text-walk-ink-secondary">
              O teu onboarding está na etapa {user.onboardingStep} de 6. Retoma a
              configuração inicial para definir moeda e segurança.
            </p>
            <Link
              href="/onboarding"
              className="font-bold text-walk-warning underline hover:opacity-80"
            >
              Retomar onboarding →
            </Link>
          </div>
        )}

        {logoutError && (
          <div
            role="alert"
            className="bg-walk-danger-bg border-b border-walk-danger/25 px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-walk-danger"
          >
            <p className="font-medium">{logoutError}</p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="font-bold underline"
              >
                Tentar novamente
              </button>
              <button
                type="button"
                onClick={() => setLogoutError(null)}
                className="opacity-75 hover:opacity-100"
                aria-label="Fechar aviso"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Page Container — fluid full width on mobile, comfortable reading cap on wide desktop */}
        <main
          data-compact={user.compactMode ? "true" : "false"}
          data-analytics-consent={user.analyticsConsent ? "granted" : "denied"}
          className={cn(
            "flex-1 w-full min-w-0",
            focusMode
              ? "p-0 max-w-none"
              : "mx-auto max-w-full lg:max-w-7xl min-w-0 pb-mobile-nav-safe lg:pb-14",
            !focusMode &&
              (user.compactMode
                ? "px-3.5 sm:px-5 lg:px-6 py-4 sm:py-5"
                : "px-4 sm:px-6 lg:px-8 py-6 sm:py-8")
          )}
        >
          <motion.div
            key={pathname}
            initial={prefersReducedMotion ? false : { opacity: 0.72, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.16, ease: "easeOut" }}
            className="w-full max-w-full min-w-0"
          >
            {children}
          </motion.div>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar — Full-Width, Ergonomic, Safe-Area Aware */}
      {!focusMode && (
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 w-full max-w-full border-t border-walk-border bg-walk-surface/95 backdrop-blur-lg px-2 pt-1.5 pb-safe shadow-[0_-4px_20px_rgba(0,0,0,0.06)] dark:shadow-[0_-6px_24px_rgba(0,0,0,0.45)]"
        aria-label="Navegação inferior"
      >
        <div className="mx-auto w-full max-w-lg grid grid-cols-5 items-center gap-1">
          {(() => {
            const order = navPrefs?.navOrder ?? [];
            const centerItem = MOBILE_BOTTOM_NAV.find((i) => i.accent);
            const others = MOBILE_BOTTOM_NAV.filter((i) => !i.accent).sort((a, b) => {
              const ia = order.indexOf(a.href);
              const ib = order.indexOf(b.href);
              return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
            });
            const orderedNav = centerItem
              ? [...others.slice(0, 2), centerItem, ...others.slice(2)]
              : others;
            return orderedNav;
          })().map((item) => {
            const active = isActive(item.href, item.exact);

            if (item.accent) {
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className="flex flex-col items-center justify-center min-h-[48px] gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green rounded-xl"
                >
                  <span
                    className={cn(
                      "flex h-9 w-11 items-center justify-center rounded-2xl transition-all duration-150 shadow-walk-xs",
                      active
                        ? "bg-walk-green-hover text-white scale-[1.03]"
                        : "bg-walk-green text-white hover:bg-walk-green-hover"
                    )}
                  >
                    {renderNavIcon(item, "h-4 w-4", 16)}
                  </span>
                  <span
                    className={cn(
                      "text-[10px] font-semibold leading-none",
                      active ? "text-walk-green-text" : "text-walk-ink-muted"
                    )}
                  >
                    {item.label}
                  </span>
                </Link>
              );
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center justify-center min-h-[48px] py-1 rounded-xl gap-1 transition-colors duration-150",
                  active
                    ? "text-walk-green-text"
                    : "text-walk-ink-muted hover:text-walk-ink"
                )}
              >
                <span
                  className={cn(
                    "flex h-7 w-10 items-center justify-center rounded-full transition-colors",
                    active && "bg-walk-green-soft"
                  )}
                >
                  {renderNavIcon(item, "h-[18px] w-[18px]", 18)}
                </span>
                <span
                  className={cn(
                    "text-[10px] leading-none",
                    active ? "font-bold" : "font-medium"
                  )}
                >
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
      )}

      {/* Mobile Full Navigation Drawer */}
      {moreOpen && (
        <div
          className="lg:hidden fixed inset-0 z-[55] bg-black/60 backdrop-blur-[2px] flex items-end"
          role="dialog"
          aria-modal="true"
          aria-label="Menu de navegação WALK"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMoreOpen(false);
          }}
        >
          <div className="w-full max-h-[86vh] overflow-y-auto rounded-t-3xl border-t border-walk-border bg-walk-surface p-5 pb-safe space-y-5 shadow-walk-lg">
            <div className="flex items-center justify-between pb-3.5 border-b border-walk-border">
              <div className="flex items-center gap-3 min-w-0">
                <UserAvatar
                  fullName={user.fullName}
                  avatarUrl={user.avatarUrl}
                  size="md"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-walk-ink">
                    {user.fullName}
                  </p>
                  <p className="truncate text-xs text-walk-ink-muted">
                    {user.email}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Fechar menu"
                className="flex h-11 w-11 items-center justify-center rounded-xl text-walk-ink-muted hover:bg-walk-muted hover:text-walk-ink transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Global search entry for narrow screens (header keeps it from sm up) */}
            <button
              type="button"
              onClick={() => {
                setMoreOpen(false);
                requestCommandPalette();
              }}
              className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl border border-walk-border bg-walk-surface-alt px-3.5 text-sm font-semibold text-walk-ink transition-colors hover:border-walk-border-strong"
            >
              <Search className="h-4 w-4 shrink-0 text-walk-ink-muted" aria-hidden="true" />
              Pesquisar na WALK
            </button>

            {/* Quick appearance & privacy switches inside drawer */}
            <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={toggleTheme}
                className="flex min-h-[44px] items-center justify-between gap-2 rounded-2xl border border-walk-border bg-walk-surface-alt px-3.5 py-2.5 text-xs font-semibold text-walk-ink"
              >
                <span className="truncate">Tema</span>
                <span className="inline-flex items-center gap-1.5 text-walk-ink-secondary shrink-0">
                  {resolvedTheme === "dark" ? (
                    <>
                      <Sun className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" /> Claro
                    </>
                  ) : (
                    <>
                      <Moon className="h-3.5 w-3.5" aria-hidden="true" /> Escuro
                    </>
                  )}
                </span>
              </button>

              <button
                type="button"
                onClick={toggleHideBalances}
                aria-pressed={hideBalances}
                className="flex min-h-[44px] items-center justify-between gap-2 rounded-2xl border border-walk-border bg-walk-surface-alt px-3.5 py-2.5 text-xs font-semibold text-walk-ink"
              >
                <span className="truncate">Saldos</span>
                <span className="inline-flex items-center gap-1.5 text-walk-ink-secondary shrink-0">
                  {hideBalances ? (
                    <>
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" /> Revelar
                    </>
                  ) : (
                    <>
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> Ocultar
                    </>
                  )}
                </span>
              </button>
            </div>

            <div className="space-y-4">
              {SIDEBAR_GROUPS.map((group) => (
                <div key={group.title} className="space-y-2">
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-walk-ink-muted">
                    {group.title}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {group.items.map((item) => {
                      const active = isActive(item.href, item.exact);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setMoreOpen(false)}
                          className={cn(
                            "flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors",
                            active
                              ? "border-walk-green bg-walk-green-soft text-walk-green-text"
                              : "border-walk-border bg-walk-surface-alt text-walk-ink hover:border-walk-border-strong"
                          )}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            {renderNavIcon(
                              item,
                              cn(
                                "h-4 w-4 shrink-0",
                                active
                                  ? "text-walk-green-text"
                                  : "text-walk-ink-muted"
                              ),
                              16
                            )}
                            <span className="truncate">{item.label}</span>
                          </span>
                          {item.href === "/app/notificacoes" &&
                            unreadNotifications > 0 && (
                              <span className="rounded-full bg-walk-green px-1.5 py-0.5 text-[10px] font-bold text-white">
                                {unreadNotifications}
                              </span>
                            )}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-walk-danger/30 bg-walk-danger-bg text-sm font-semibold text-walk-danger"
            >
              <LogOut className="h-4 w-4" />
              {loggingOut ? "A terminar..." : "Terminar sessão"}
            </button>
          </div>
        </div>
      )}

      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </div>
  );
}
