"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  Compass,
  CreditCard,
  Eye,
  EyeOff,
  HelpCircle,
  Home,
  ListOrdered,
  LogOut,
  MoreHorizontal,
  PieChart,
  Receipt,
  Send,
  Shield,
  User,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { WalkLogo } from "@/components/brand/WalkLogo";
import { UserAvatar } from "@/components/app/UserAvatar";
import {
  installIframeAuthFetchPatch,
  setIframeFallbackToken,
} from "@/lib/client-auth";
import { cn } from "@/lib/utils";
import { useAppContext } from "./AppContext";

const SIDEBAR_GROUPS = [
  {
    title: "Principal",
    items: [
      { href: "/app", label: "Dashboard", icon: Home, exact: true },
      { href: "/app/contas", label: "Contas e saldos", icon: Wallet },
      { href: "/app/cambio", label: "Câmbio multimoeda", icon: ArrowLeftRight },
      { href: "/app/cartoes", label: "WALK Card", icon: CreditCard },
      { href: "/app/movimentos", label: "Movimentos", icon: ListOrdered },
    ],
  },
  {
    title: "Operações",
    items: [
      { href: "/app/transferencias", label: "Transferências", icon: Send },
      { href: "/app/pagamentos", label: "Pagamentos", icon: Receipt },
      { href: "/app/beneficiarios", label: "Beneficiários", icon: Users },
    ],
  },
  {
    title: "Gestão & Global",
    items: [
      { href: "/app/orcamentos", label: "Orçamentos e despesas", icon: PieChart },
      { href: "/app/estatisticas", label: "Estatísticas", icon: BarChart3 },
      { href: "/app/viagens", label: "Viagens e internacional", icon: Compass },
    ],
  },
  {
    title: "Conta",
    items: [
      { href: "/app/notificacoes", label: "Notificações", icon: Bell },
      { href: "/app/seguranca", label: "Segurança", icon: Shield },
      { href: "/app/perfil", label: "Perfil e preferências", icon: User },
      { href: "/app/ajuda", label: "Ajuda e suporte", icon: HelpCircle },
    ],
  },
];

const MOBILE_PRIMARY = [
  { href: "/app", label: "Início", icon: Home, exact: true },
  { href: "/app/contas", label: "Contas", icon: Wallet },
  { href: "/app/cartoes", label: "Cartões", icon: CreditCard },
  { href: "/app/movimentos", label: "Movimentos", icon: ListOrdered },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { user, hideBalances, toggleHideBalances, unreadNotifications } =
    useAppContext();
  const [moreOpen, setMoreOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  useEffect(() => {
    installIframeAuthFetchPatch();
  }, []);

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    setLogoutError(null);
    try {
      const res = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok && res.status !== 401) {
        setLogoutError(
          "Não foi possível confirmar o encerramento da sessão no servidor. Tenta novamente."
        );
        return;
      }
      setIframeFallbackToken(null);
      window.location.assign("/entrar");
    } catch {
      setLogoutError(
        "Falha de rede ao terminar sessão. Verifica a ligação e tenta novamente."
      );
    } finally {
      setLoggingOut(false);
    }
  }

  function isActive(href: string, exact?: boolean) {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <div className="min-h-screen bg-walk-surface-alt flex">
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-walk-border bg-white z-30">
        <div className="h-16 px-6 flex items-center justify-between border-b border-walk-border">
          <Link href="/app" className="flex items-center">
            <WalkLogo variant="dark" size="sm" />
          </Link>
          <span className="rounded-md bg-walk-forest px-2 py-0.5 text-[10px] font-bold tracking-wider text-[#7CE0AA] uppercase">
            DEMO
          </span>
        </div>

        <nav
          className="flex-1 overflow-y-auto px-3.5 py-4 space-y-5"
          aria-label="Navegação da aplicação"
        >
          {SIDEBAR_GROUPS.map((group) => (
            <div key={group.title}>
              <p className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-walk-ink-muted">
                {group.title}
              </p>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const active = isActive(item.href, item.exact);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        className={cn(
                          "flex items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                          active
                            ? "bg-walk-forest text-white font-semibold shadow-walk-xs"
                            : "text-walk-ink-secondary hover:bg-walk-surface-alt hover:text-walk-ink"
                        )}
                      >
                        <span className="flex items-center gap-2.5 truncate">
                          <item.icon
                            className={cn(
                              "h-4 w-4 shrink-0",
                              active ? "text-[#7CE0AA]" : "text-walk-ink-muted"
                            )}
                          />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.href === "/app/notificacoes" && unreadNotifications > 0 && (
                          <span
                            className={cn(
                              "rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums",
                              active
                                ? "bg-walk-green text-white"
                                : "bg-walk-green-soft text-walk-green"
                            )}
                          >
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

        <div className="p-3.5 border-t border-walk-border space-y-2">
          <Link
            href="/app/perfil"
            className="flex items-center gap-3 rounded-xl p-2 hover:bg-walk-surface-alt transition-colors"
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
            disabled={loggingOut}
            onClick={handleLogout}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-walk-ink-secondary hover:bg-walk-danger-bg hover:text-walk-danger transition-colors"
          >
            <LogOut className="h-4 w-4" />
            {loggingOut ? "A terminar sessão..." : "Terminar sessão"}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Utility Header */}
        <header className="sticky top-0 z-20 h-16 border-b border-walk-border bg-white/95 backdrop-blur-md px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/app" className="lg:hidden">
              <WalkLogo variant="dark" size="sm" />
            </Link>
            <span className="hidden sm:inline-flex items-center gap-2 rounded-full border border-walk-green/25 bg-walk-green-soft/70 px-3 py-1 text-[11px] font-semibold text-walk-forest">
              <span className="h-1.5 w-1.5 rounded-full bg-walk-green" />
              MODO DEMO · DADOS SINTÉTICOS ISOLADOS
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleHideBalances}
              aria-pressed={hideBalances}
              title={hideBalances ? "Revelar saldos" : "Ocultar saldos"}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-walk-border bg-walk-surface-alt px-3 text-xs font-semibold text-walk-ink-secondary hover:text-walk-ink hover:bg-walk-muted transition-colors"
            >
              {hideBalances ? (
                <>
                  <Eye className="h-4 w-4" />
                  <span className="hidden sm:inline">Revelar saldos</span>
                </>
              ) : (
                <>
                  <EyeOff className="h-4 w-4" />
                  <span className="hidden sm:inline">Ocultar saldos</span>
                </>
              )}
            </button>

            <Link
              href="/app/seguranca"
              aria-label="Segurança da conta"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-walk-border bg-white text-walk-ink-secondary hover:text-walk-forest hover:bg-walk-surface-alt"
            >
              <Shield className="h-4 w-4" />
            </Link>

            <Link
              href="/app/notificacoes"
              aria-label="Notificações"
              className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-walk-border bg-white text-walk-ink-secondary hover:text-walk-forest hover:bg-walk-surface-alt"
            >
              <Bell className="h-4 w-4" />
              {unreadNotifications > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-walk-green px-1 text-[10px] font-bold text-white tabular-nums">
                  {unreadNotifications > 9 ? "9+" : unreadNotifications}
                </span>
              )}
            </Link>

            <Link
              href="/app/perfil"
              aria-label="Perfil e preferências"
              className="rounded-full focus-visible:ring-2 focus-visible:ring-walk-green"
            >
              <UserAvatar
                fullName={user.fullName}
                avatarUrl={user.avatarUrl}
                size="md"
              />
            </Link>
          </div>
        </header>

        {/* Incomplete Onboarding Resume Banner */}
        {!user.onboardingCompleted && (
          <div className="bg-walk-warning-bg border-b border-amber-500/25 px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950">
            <p className="font-medium">
              O teu onboarding está na etapa {user.onboardingStep} de 6. Retoma a
              configuração inicial para definir moeda e segurança.
            </p>
            <Link
              href="/onboarding"
              className="font-bold underline hover:text-walk-forest"
            >
              Retomar onboarding →
            </Link>
          </div>
        )}

        {logoutError && (
          <div
            role="alert"
            className="bg-walk-danger-bg border-b border-walk-danger/25 px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-red-950"
          >
            <p className="font-medium">{logoutError}</p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="font-bold underline hover:text-walk-danger"
              >
                Tentar novamente
              </button>
              <button
                type="button"
                onClick={() => setLogoutError(null)}
                className="text-red-900/70 hover:text-red-950"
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
            "flex-1 mx-auto w-full max-w-6xl pb-24 lg:pb-10",
            user.compactMode
              ? "px-3.5 sm:px-5 lg:px-6 py-4 sm:py-5"
              : "px-4 sm:px-6 lg:px-8 py-6 sm:py-8"
          )}
        >
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-walk-border bg-white/95 backdrop-blur-md px-2 py-1.5"
        aria-label="Navegação inferior"
      >
        <div className="grid grid-cols-5 gap-1">
          {MOBILE_PRIMARY.map((item) => {
            const active = isActive(item.href, item.exact);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center justify-center py-1.5 rounded-xl text-[11px] font-medium transition-colors",
                  active
                    ? "text-walk-green font-bold"
                    : "text-walk-ink-muted hover:text-walk-ink"
                )}
              >
                <item.icon className="h-5 w-5 mb-0.5" />
                {item.label}
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className="flex flex-col items-center justify-center py-1.5 rounded-xl text-[11px] font-medium text-walk-ink-muted hover:text-walk-ink"
          >
            <MoreHorizontal className="h-5 w-5 mb-0.5" />
            Mais
          </button>
        </div>
      </nav>

      {/* Mobile "Mais" Drawer */}
      {moreOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/50 flex items-end"
          role="dialog"
          aria-modal="true"
          aria-label="Mais funcionalidades"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMoreOpen(false);
          }}
        >
          <div className="w-full max-h-[85vh] overflow-y-auto rounded-t-3xl bg-white p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-walk-border">
              <div>
                <p className="text-base font-bold text-walk-ink">Explorar WALK</p>
                <p className="text-xs text-walk-ink-muted">{user.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Fechar menu"
                className="rounded-lg p-1.5 text-walk-ink-muted hover:bg-walk-surface-alt"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {SIDEBAR_GROUPS.flatMap((g) => g.items).map((item) => {
                const active = isActive(item.href, item.exact);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    className={cn(
                      "flex items-center gap-2.5 rounded-xl border p-3 text-xs font-semibold",
                      active
                        ? "border-walk-green bg-walk-green-soft text-walk-forest"
                        : "border-walk-border bg-white text-walk-ink"
                    )}
                  >
                    <item.icon className="h-4 w-4 text-walk-forest shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-walk-danger/30 bg-walk-danger-bg text-sm font-semibold text-walk-danger"
            >
              <LogOut className="h-4 w-4" /> Terminar sessão
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
