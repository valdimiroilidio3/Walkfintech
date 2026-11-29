"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeftRight,
  Bell,
  CreditCard,
  Eye,
  EyeOff,
  HelpCircle,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  Menu,
  Moon,
  PieChart,
  Plane,
  Receipt,
  RefreshCw,
  Send,
  Shield,
  Sun,
  Target,
  User,
  Users,
  Wallet,
  WifiOff,
  X,
} from "lucide-react";
import { WalkLogo } from "@/components/brand/WalkLogo";
import { useAppContext } from "@/components/app/AppContext";
import { UserAvatar } from "@/components/app/UserAvatar";
import { useTheme } from "@/components/providers/ThemeProvider";
import { setIframeFallbackToken } from "@/lib/client-auth";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  exact?: boolean;
  accent?: boolean;
}

const SIDEBAR_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: "Principal",
    items: [
      { href: "/app", label: "Início", icon: LayoutDashboard, exact: true },
      { href: "/app/contas", label: "Contas", icon: Wallet },
      { href: "/app/cartoes", label: "Cartões", icon: CreditCard },
      { href: "/app/movimentos", label: "Movimentos", icon: ListOrdered },
    ],
  },
  {
    title: "Operações",
    items: [
      { href: "/app/transferencias", label: "Transferências", icon: Send },
      { href: "/app/cambio", label: "Câmbio", icon: ArrowLeftRight },
      { href: "/app/pagamentos", label: "Pagamentos", icon: Receipt },
      { href: "/app/beneficiarios", label: "Beneficiários", icon: Users },
    ],
  },
  {
    title: "Gestão & Conta",
    items: [
      { href: "/app/estatisticas", label: "Estatísticas", icon: PieChart },
      { href: "/app/orcamentos", label: "Orçamentos", icon: Target },
      { href: "/app/viagens", label: "Viagens", icon: Plane },
      { href: "/app/notificacoes", label: "Notificações", icon: Bell },
      { href: "/app/seguranca", label: "Segurança", icon: Shield },
      { href: "/app/perfil", label: "Perfil", icon: User },
      { href: "/app/ajuda", label: "Ajuda", icon: HelpCircle },
    ],
  },
];

export const MOBILE_BOTTOM_NAV: NavItem[] = [
  { href: "/app", label: "Início", icon: LayoutDashboard, exact: true },
  { href: "/app/contas", label: "Contas", icon: Wallet },
  { href: "/app/transferencias", label: "Enviar", icon: Send, accent: true },
  { href: "/app/estatisticas", label: "Atividade", icon: PieChart },
  { href: "/app/perfil", label: "Perfil", icon: User },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    user,
    hideBalances,
    toggleHideBalances,
    unreadNotifications,
    isSyncing,
    isOffline,
    sessionExpired,
  } = useAppContext();
  const { resolvedTheme, toggleTheme } = useTheme();
  const [moreOpen, setMoreOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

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

  return (
    <div className="walk-app-shell min-h-screen bg-walk-surface-alt text-walk-ink flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-walk-border bg-walk-surface z-30">
        <div className="flex h-16 items-center justify-between px-6 border-b border-walk-border">
          <Link
            href="/app"
            aria-label="WALK Dashboard"
            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green rounded-md"
          >
            <WalkLogo variant="auto" size="md" />
          </Link>
          <span className="rounded-md bg-walk-green-soft px-2 py-0.5 text-[10px] font-bold tracking-wider text-walk-green-text">
            DEMO
          </span>
        </div>

        <nav
          className="flex-1 overflow-y-auto px-3.5 py-5 space-y-6"
          aria-label="Navegação principal"
        >
          {SIDEBAR_GROUPS.map((group) => (
            <div key={group.title}>
              <p className="px-3 mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-walk-ink-muted">
                {group.title}
              </p>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const active = isActive(item.href, item.exact);
                  const Icon = item.icon;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "group relative flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-colors duration-150",
                          active
                            ? "bg-walk-green-soft text-walk-green-text font-semibold"
                            : "text-walk-ink-secondary hover:bg-walk-muted/70 hover:text-walk-ink"
                        )}
                      >
                        {active && (
                          <span
                            className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-walk-green"
                            aria-hidden="true"
                          />
                        )}
                        <span className="flex items-center gap-3 min-w-0">
                          <Icon
                            className={cn(
                              "h-[18px] w-[18px] shrink-0 transition-colors",
                              active
                                ? "text-walk-green-text"
                                : "text-walk-ink-muted group-hover:text-walk-ink"
                            )}
                            aria-hidden="true"
                          />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.href === "/app/notificacoes" &&
                          unreadNotifications > 0 && (
                            <span className="rounded-full bg-walk-green px-2 py-0.5 text-[10px] font-bold text-white tabular-nums">
                              {unreadNotifications}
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

        <div className="border-t border-walk-border p-4 space-y-2.5">
          <Link
            href="/app/perfil"
            className="flex items-center gap-3 rounded-xl bg-walk-surface-alt border border-walk-border/70 px-3 py-2.5 hover:border-walk-border-strong transition-colors"
          >
            <UserAvatar
              fullName={user.fullName}
              avatarUrl={user.avatarUrl}
              size="md"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-walk-ink">
                {user.fullName}
              </p>
              <p className="truncate text-[11px] text-walk-ink-muted">
                {user.email}
              </p>
            </div>
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-walk-border px-3 py-2 text-xs font-semibold text-walk-ink-secondary hover:border-walk-danger/40 hover:bg-walk-danger-bg hover:text-walk-danger transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            {loggingOut ? "A terminar..." : "Terminar sessão"}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Utility Header */}
        <header className="sticky top-0 z-20 h-16 border-b border-walk-border bg-walk-surface/90 backdrop-blur-md px-3.5 sm:px-6 lg:px-8 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              aria-label="Abrir menu de navegação"
              className="lg:hidden flex h-10 w-10 items-center justify-center rounded-xl border border-walk-border bg-walk-surface-alt text-walk-ink-secondary hover:text-walk-ink transition-colors"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link href="/app" className="lg:hidden" aria-label="WALK Início">
              <WalkLogo variant="auto" size="sm" />
            </Link>
            <span
              className={cn(
                "hidden sm:inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors",
                isOffline
                  ? "border-amber-500/30 bg-walk-warning-bg text-walk-warning"
                  : isSyncing
                    ? "border-walk-green/30 bg-walk-green-soft text-walk-green-text"
                    : "border-walk-border bg-walk-surface-alt text-walk-ink-secondary"
              )}
              aria-live="polite"
            >
              {isOffline ? (
                <>
                  <WifiOff className="h-3 w-3" aria-hidden="true" />
                  Sem ligação à rede
                </>
              ) : isSyncing ? (
                <>
                  <RefreshCw className="h-3 w-3 animate-spin" aria-hidden="true" />
                  A atualizar dados…
                </>
              ) : (
                <>
                  <span className="h-1.5 w-1.5 rounded-full bg-walk-green" />
                  Modo Demo · Ledger sincronizado
                </>
              )}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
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
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-walk-border bg-walk-surface-alt text-walk-ink-secondary hover:text-walk-ink hover:border-walk-border-strong transition-colors"
            >
              {resolvedTheme === "dark" ? (
                <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            {/* Balance Privacy Toggle */}
            <button
              type="button"
              onClick={toggleHideBalances}
              aria-pressed={hideBalances}
              aria-label={hideBalances ? "Revelar saldos" : "Ocultar saldos"}
              title={hideBalances ? "Revelar saldos" : "Ocultar saldos"}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-walk-border bg-walk-surface-alt px-2.5 sm:px-3 text-xs font-semibold text-walk-ink-secondary hover:text-walk-ink hover:border-walk-border-strong transition-colors"
            >
              {hideBalances ? (
                <>
                  <Eye className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden md:inline">Revelar</span>
                </>
              ) : (
                <>
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden md:inline">Ocultar</span>
                </>
              )}
            </button>

            <Link
              href="/app/seguranca"
              aria-label="Segurança da conta"
              className="hidden sm:flex h-10 w-10 items-center justify-center rounded-xl border border-walk-border bg-walk-surface-alt text-walk-ink-secondary hover:text-walk-ink hover:border-walk-border-strong transition-colors"
            >
              <Shield className="h-4 w-4" aria-hidden="true" />
            </Link>

            <Link
              href="/app/notificacoes"
              aria-label={
                unreadNotifications > 0
                  ? `Notificações (${unreadNotifications} por ler)`
                  : "Notificações"
              }
              className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-walk-border bg-walk-surface-alt text-walk-ink-secondary hover:text-walk-ink hover:border-walk-border-strong transition-colors"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              {unreadNotifications > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-walk-green px-1 text-[10px] font-bold text-white tabular-nums shadow-walk-xs">
                  {unreadNotifications > 9 ? "9+" : unreadNotifications}
                </span>
              )}
            </Link>

            <Link
              href="/app/perfil"
              aria-label="Perfil e preferências"
              className="ml-0.5 rounded-full focus-visible:ring-2 focus-visible:ring-walk-green"
            >
              <UserAvatar
                fullName={user.fullName}
                avatarUrl={user.avatarUrl}
                size="md"
              />
            </Link>
          </div>
        </header>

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

        {/* Page Container */}
        <main
          data-compact={user.compactMode ? "true" : "false"}
          data-analytics-consent={user.analyticsConsent ? "granted" : "denied"}
          className={cn(
            "flex-1 mx-auto w-full max-w-6xl pb-28 lg:pb-12",
            user.compactMode
              ? "px-3.5 sm:px-5 lg:px-6 py-4 sm:py-5"
              : "px-3.5 sm:px-6 lg:px-8 py-5 sm:py-7"
          )}
        >
          <motion.div
            key={pathname}
            initial={{ opacity: 0.72, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
          >
            {children}
          </motion.div>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar — Compact, Ergonomic, Safe-Area Aware */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-walk-border bg-walk-surface/95 backdrop-blur-lg px-2 pt-1.5 pb-safe shadow-[0_-4px_20px_rgba(0,0,0,0.06)] dark:shadow-[0_-6px_24px_rgba(0,0,0,0.45)]"
        aria-label="Navegação inferior"
      >
        <div className="mx-auto max-w-md grid grid-cols-5 items-center gap-1">
          {MOBILE_BOTTOM_NAV.map((item) => {
            const active = isActive(item.href, item.exact);
            const Icon = item.icon;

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
                    <Icon className="h-4 w-4" aria-hidden="true" />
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
                  <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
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
                className="flex h-9 w-9 items-center justify-center rounded-xl text-walk-ink-muted hover:bg-walk-muted hover:text-walk-ink"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Quick appearance switch inside drawer */}
            <div className="flex items-center justify-between rounded-2xl border border-walk-border bg-walk-surface-alt px-3.5 py-2.5">
              <span className="text-xs font-semibold text-walk-ink">
                Aparência da interface
              </span>
              <button
                type="button"
                onClick={toggleTheme}
                className="inline-flex items-center gap-1.5 rounded-xl border border-walk-border bg-walk-surface px-3 py-1.5 text-xs font-semibold text-walk-ink"
              >
                {resolvedTheme === "dark" ? (
                  <>
                    <Sun className="h-3.5 w-3.5 text-amber-400" /> Modo Claro
                  </>
                ) : (
                  <>
                    <Moon className="h-3.5 w-3.5" /> Modo Escuro
                  </>
                )}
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
                      const Icon = item.icon;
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
                            <Icon
                              className={cn(
                                "h-4 w-4 shrink-0",
                                active
                                  ? "text-walk-green-text"
                                  : "text-walk-ink-muted"
                              )}
                            />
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
    </div>
  );
}
