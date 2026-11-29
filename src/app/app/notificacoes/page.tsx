"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import { useAppContext } from "@/components/app/AppContext";
import { Button, Card, EmptyState, Skeleton } from "@/components/ui/primitives";
import { formatDatePt } from "@/lib/utils";
import type { NotificationRecord } from "@/lib/types";

export default function NotificacoesPage() {
  const { setUnreadNotifications } = useAppContext();
  const [items, setItems] = useState<NotificationRecord[]>([]);
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/notifications");
      if (res.ok) {
        const d = await res.json();
        setItems(d.items || []);
        setUnreadNotifications(d.unreadCount || 0);
      }
    } finally {
      setLoading(false);
    }
  }, [setUnreadNotifications]);

  useEffect(() => {
    void load();
  }, [load]);

  async function markRead(id?: string) {
    const res = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(id ? { id } : {}),
    });
    if (res.ok) {
      const d = await res.json();
      setItems(d.items || []);
      setUnreadNotifications(d.unreadCount || 0);
    }
  }

  const visible =
    filter === "unread" ? items.filter((n) => !n.readAt) : items;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-walk-ink">
            Notificações
          </h1>
          <p className="text-sm text-walk-ink-secondary mt-0.5">
            Alertas de movimentos, câmbio, cartões e segurança da tua conta.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-walk-border bg-white p-1">
            <button
              type="button"
              onClick={() => setFilter("all")}
              className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                filter === "all"
                  ? "bg-walk-forest text-white"
                  : "text-walk-ink-secondary"
              }`}
            >
              Todas
            </button>
            <button
              type="button"
              onClick={() => setFilter("unread")}
              className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                filter === "unread"
                  ? "bg-walk-forest text-white"
                  : "text-walk-ink-secondary"
              }`}
            >
              Por ler
            </button>
          </div>
          <Button size="sm" variant="outline" onClick={() => void markRead()}>
            <CheckCheck className="h-4 w-4" /> Marcar todas lidas
          </Button>
        </div>
      </div>

      {loading ? (
        <Skeleton className="h-64 w-full" />
      ) : visible.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-5 w-5" />}
          title="Tudo em dia"
          description={
            filter === "unread"
              ? "Não tens notificações por ler neste momento."
              : "Ainda não existem notificações registadas."
          }
        />
      ) : (
        <Card className="divide-y divide-walk-border overflow-hidden">
          {visible.map((n) => (
            <div
              key={n.id}
              className={`p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                n.readAt ? "bg-white" : "bg-walk-green-soft/35"
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  {!n.readAt && (
                    <span className="h-2 w-2 rounded-full bg-walk-green" />
                  )}
                  <p className="text-sm font-bold text-walk-ink">{n.title}</p>
                </div>
                <p className="text-xs text-walk-ink-secondary leading-relaxed">
                  {n.body}
                </p>
                <p className="text-[11px] text-walk-ink-muted">
                  {formatDatePt(n.createdAt, true)}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {n.actionHref && (
                  <Link
                    href={n.actionHref}
                    onClick={() => void markRead(n.id)}
                    className="text-xs font-semibold text-walk-green hover:underline"
                  >
                    Abrir →
                  </Link>
                )}
                {!n.readAt && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => void markRead(n.id)}
                  >
                    Marcar lida
                  </Button>
                )}
              </div>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
