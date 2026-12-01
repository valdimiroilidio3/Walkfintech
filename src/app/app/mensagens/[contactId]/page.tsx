"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, RefreshCw, Send } from "lucide-react";
import { useAppContext } from "@/components/app/AppContext";
import { UserAvatar } from "@/components/app/UserAvatar";
import {
  AlertBanner,
  Button,
  Card,
  EmptyState,
  Skeleton,
} from "@/components/ui/primitives";
import { fetchJsonWithTimeout } from "@/lib/wallet-helpers";

interface ConversationSummary {
  id: string;
  contactId: string;
  contactName: string;
  contactCurrency: string;
}

interface ChatMessage {
  id: string;
  senderRole: "user" | "contact" | "system";
  body: string;
  relatedTransferId: string | null;
  status: "sent" | "delivered" | "read" | "failed";
  createdAt: string;
}

export default function ConversationDetailPage() {
  const params = useParams<{ contactId: string }>();
  const contactId = params?.contactId ?? "";
  const { markSessionExpired } = useAppContext();

  const [conversation, setConversation] = useState<ConversationSummary | null>(
    null
  );
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const loadConversation = useCallback(async () => {
    if (!contactId) return;
    setLoading(true);
    setError(null);

    const res = await fetchJsonWithTimeout<{
      conversation: ConversationSummary;
      messages: ChatMessage[];
    }>(`/api/messages/${encodeURIComponent(contactId)}`);

    if (!res.ok) {
      if (res.sessionExpired) {
        markSessionExpired();
      } else {
        setError(res.error);
      }
      setLoading(false);
      return;
    }

    setConversation(res.data.conversation);
    setMessages(res.data.messages);
    setLoading(false);
  }, [contactId, markSessionExpired]);

  useEffect(() => {
    void loadConversation();
  }, [loadConversation]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || sending) return;

    setSending(true);
    setSendError(null);
    const clientMessageId = `cli_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    const res = await fetchJsonWithTimeout<{ message: ChatMessage }>(
      `/api/messages/${encodeURIComponent(contactId)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          body: trimmed,
          clientMessageId,
        }),
      }
    );

    if (!res.ok) {
      if (res.sessionExpired) {
        markSessionExpired();
      } else {
        setSendError(res.error);
      }
      setSending(false);
      return;
    }

    setMessages((prev) => [...prev, res.data.message]);
    setDraft("");
    setSending(false);
  };

  return (
    <div className="flex flex-col gap-4 max-w-3xl mx-auto w-full min-w-0">
      {/* Cabeçalho da conversa */}
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-walk-border bg-walk-surface px-4 py-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/app/mensagens"
            aria-label="Voltar às mensagens"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-walk-border text-walk-ink-secondary hover:bg-walk-surface-alt"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </Link>
          {conversation ? (
            <>
              <UserAvatar fullName={conversation.contactName} size="sm" />
              <div className="min-w-0">
                <h1 className="truncate text-sm font-bold text-walk-ink">
                  {conversation.contactName}
                </h1>
                <p className="text-[11px] text-walk-ink-muted">
                  Contacto guardado · {conversation.contactCurrency}
                </p>
              </div>
            </>
          ) : (
            <Skeleton className="h-8 w-40 rounded-lg" />
          )}
        </div>

        <Link href="/app/transferencias">
          <Button size="sm">
            <Send className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
            Enviar dinheiro
          </Button>
        </Link>
      </div>

      {error && (
        <AlertBanner
          tone="danger"
          title="Erro ao carregar conversa"
          description={error}
          action={
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void loadConversation()}
            >
              <RefreshCw className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
              Tentar novamente
            </Button>
          }
        />
      )}

      {/* Histórico de mensagens */}
      <Card padding="md" className="min-h-[340px] max-h-[58vh] overflow-y-auto space-y-3">
        {loading ? (
          <div className="space-y-3">
            <Skeleton className="h-10 w-2/3 rounded-2xl" />
            <Skeleton className="h-10 w-1/2 ml-auto rounded-2xl" />
          </div>
        ) : messages.length === 0 ? (
          <div className="py-10">
            <EmptyState
              icon={<Send className="h-5 w-5" aria-hidden="true" />}
              title="Inicia a conversa"
              description="Envia uma mensagem ou nota para este contacto. As mensagens não criam nem alteram transferências."
            />
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.senderRole === "user";
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  isUser ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                    isUser
                      ? "bg-walk-green text-white rounded-br-sm"
                      : "bg-walk-surface-alt text-walk-ink border border-walk-border rounded-bl-sm"
                  }`}
                >
                  <p className="whitespace-pre-wrap break-words">{msg.body}</p>
                </div>
                <span className="mt-1 text-[10px] text-walk-ink-muted tabular-nums">
                  {new Intl.DateTimeFormat("pt-PT", {
                    hour: "2-digit",
                    minute: "2-digit",
                  }).format(new Date(msg.createdAt))}
                  {isUser ? " · Enviada" : ""}
                </span>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </Card>

      {sendError && (
        <AlertBanner
          tone="danger"
          title="Falha ao enviar mensagem"
          description={sendError}
        />
      )}

      {/* Formulário de envio */}
      <form onSubmit={handleSend} className="flex items-center gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={1000}
          placeholder="Escreve uma mensagem..."
          aria-label="Escrever mensagem"
          className="h-11 flex-1 rounded-2xl border border-walk-border bg-walk-surface px-4 text-sm text-walk-ink placeholder:text-walk-ink-muted focus:border-walk-green focus:outline-none focus:ring-2 focus:ring-walk-green/20"
        />
        <Button
          type="submit"
          disabled={sending || !draft.trim()}
          className="h-11 px-5 rounded-2xl"
        >
          <Send className="h-4 w-4 mr-1.5" aria-hidden="true" />
          {sending ? "A enviar..." : "Enviar"}
        </Button>
      </form>
    </div>
  );
}
