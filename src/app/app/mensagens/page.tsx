"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { MessageSquare, Search, Send, Users } from "lucide-react";
import { useAppContext } from "@/components/app/AppContext";
import { UserAvatar } from "@/components/app/UserAvatar";
import {
  AlertBanner,
  Button,
  Card,
  EmptyState,
  PageHeader,
  Skeleton,
} from "@/components/ui/primitives";
import { fetchJsonWithTimeout } from "@/lib/wallet-helpers";

interface ConversationSummary {
  id: string;
  contactId: string;
  contactName: string;
  contactCurrency: string;
  lastMessagePreview: string | null;
  lastMessageAt: string | null;
  unreadCount: number;
  updatedAt: string;
}

export default function MessagesListPage() {
  const { markSessionExpired } = useAppContext();
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadConversations = useCallback(
    async (search?: string) => {
      setLoading(true);
      setError(null);
      const url = search?.trim()
        ? `/api/messages?q=${encodeURIComponent(search.trim())}`
        : "/api/messages";

      const res = await fetchJsonWithTimeout<{
        conversations: ConversationSummary[];
      }>(url);

      if (!res.ok) {
        if (res.sessionExpired) {
          markSessionExpired();
        } else {
          setError(res.error);
        }
        setLoading(false);
        return;
      }

      setConversations(res.data.conversations);
      setLoading(false);
    },
    [markSessionExpired]
  );

  useEffect(() => {
    void loadConversations(query);
  }, [loadConversations, query]);

  return (
    <div className="space-y-5 max-w-3xl mx-auto w-full min-w-0">
      <PageHeader
        title="Mensagens"
        description="Conversas individuais com os teus contactos e notas de transferência."
        actions={
          <Link href="/app/transferencias">
            <Button size="sm">
              <Send className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
              Enviar dinheiro
            </Button>
          </Link>
        }
      />

      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-walk-ink-muted"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Pesquisar conversas por nome..."
          aria-label="Pesquisar conversas"
          className="h-11 w-full rounded-2xl border border-walk-border bg-walk-surface pl-10 pr-4 text-sm text-walk-ink placeholder:text-walk-ink-muted focus:border-walk-green focus:outline-none focus:ring-2 focus:ring-walk-green/20"
        />
      </div>

      {error && (
        <AlertBanner
          tone="danger"
          title="Não foi possível carregar as conversas"
          description={error}
          action={
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void loadConversations(query)}
            >
              Tentar novamente
            </Button>
          }
        />
      )}

      <Card padding="none" className="overflow-hidden">
        {loading ? (
          <div className="p-4 space-y-3">
            <Skeleton className="h-14 w-full rounded-xl" />
            <Skeleton className="h-14 w-full rounded-xl" />
          </div>
        ) : conversations.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<MessageSquare className="h-5 w-5" aria-hidden="true" />}
              title={query ? "Sem resultados" : "Ainda sem conversas"}
              description={
                query
                  ? "Nenhuma conversa corresponde à tua pesquisa."
                  : "Seleciona um contacto guardado em Enviar dinheiro ou Beneficiários para iniciar uma conversa."
              }
              action={
                <Link href="/app/beneficiarios">
                  <Button size="sm" variant="secondary">
                    <Users className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
                    Ver contactos
                  </Button>
                </Link>
              }
            />
          </div>
        ) : (
          <div className="divide-y divide-walk-border/60">
            {conversations.map((conv) => (
              <Link
                key={conv.id}
                href={`/app/mensagens/${conv.contactId}`}
                className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-walk-surface-alt/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-walk-green"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <UserAvatar fullName={conv.contactName} size="md" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-walk-ink">
                      {conv.contactName}
                    </p>
                    <p className="truncate text-xs text-walk-ink-muted">
                      {conv.lastMessagePreview || "Conversa iniciada · Sem mensagens"}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1 shrink-0">
                  {conv.lastMessageAt && (
                    <span className="text-[11px] text-walk-ink-muted tabular-nums">
                      {new Intl.DateTimeFormat("pt-PT", {
                        day: "2-digit",
                        month: "short",
                      }).format(new Date(conv.lastMessageAt))}
                    </span>
                  )}
                  {conv.unreadCount > 0 && (
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-walk-green px-1.5 text-[10px] font-bold text-white">
                      {conv.unreadCount}
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
