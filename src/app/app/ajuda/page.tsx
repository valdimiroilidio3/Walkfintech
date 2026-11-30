"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { HelpCircle, LifeBuoy, Send } from "lucide-react";
import {
  AlertBanner,
  Button,
  Card,
  EmptyState,
  Input,
  StatusBadge,
} from "@/components/ui/primitives";
import { formatDatePt } from "@/lib/utils";
import type { SupportTicketRecord } from "@/lib/types";

export default function AjudaAppPage() {
  const [tickets, setTickets] = useState<SupportTicketRecord[]>([]);
  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState("Transferências e Pagamentos");
  const [transactionRef, setTransactionRef] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadTickets = useCallback(async () => {
    const res = await fetch("/api/support");
    if (res.ok) {
      const d = await res.json();
      setTickets(d.tickets || []);
    }
  }, []);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const refParam = params.get("ref")?.trim();
    const subjectParam = params.get("subject")?.trim();
    const categoryParam = params.get("category")?.trim();
    if (refParam) setTransactionRef(refParam);
    if (subjectParam) setSubject(subjectParam);
    if (
      categoryParam &&
      [
        "Transferências e Pagamentos",
        "Câmbio Multimoeda",
        "WALK Card",
        "Segurança e Sessões",
        "Outro",
      ].includes(categoryParam)
    ) {
      setCategory(categoryParam);
    }
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch("/api/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject,
          category,
          transactionRef: transactionRef || null,
          message,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setSuccess(`Pedido #${data.ticket.id} registado com sucesso.`);
      setSubject("");
      setTransactionRef("");
      setMessage("");
      await loadTickets();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao abrir pedido.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-walk-ink">
            Ajuda e suporte
          </h1>
          <p className="text-sm text-walk-ink-secondary mt-0.5">
            Abre um pedido contextual associado a uma referência ou consulta o centro
            de ajuda público.
          </p>
        </div>
        <Link
          href="/ajuda"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-walk-border-strong bg-white px-3.5 text-xs font-semibold text-walk-ink hover:bg-walk-surface-alt"
        >
          <HelpCircle className="h-3.5 w-3.5" /> Base de conhecimento
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <Card className="lg:col-span-6 p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <h2 className="text-base font-bold text-walk-ink">
              Novo pedido de suporte
            </h2>
            {error && <AlertBanner tone="danger" title="Erro" description={error} />}
            {success && (
              <AlertBanner tone="success" title="Registado" description={success} />
            )}

            <Input
              label="Assunto"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Ex. Dúvida sobre transferência pendente"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-walk-ink-secondary">
                  Categoria
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full h-11 rounded-xl border border-walk-border-strong bg-white px-3 text-sm"
                >
                  <option>Transferências e Pagamentos</option>
                  <option>Câmbio Multimoeda</option>
                  <option>WALK Card</option>
                  <option>Segurança e Sessões</option>
                  <option>Outro</option>
                </select>
              </div>
              <Input
                label="Referência da operação (opcional)"
                value={transactionRef}
                onChange={(e) => setTransactionRef(e.target.value)}
                placeholder="Ex. WLK-TRF-..."
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-walk-ink-secondary">
                Descrição
              </label>
              <textarea
                rows={4}
                required
                minLength={10}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Descreve o que aconteceu..."
                className="w-full rounded-xl border border-walk-border-strong bg-white p-3.5 text-sm focus:border-walk-green"
              />
            </div>

            <Button type="submit" loading={submitting}>
              <Send className="h-4 w-4" /> Submeter pedido
            </Button>
          </form>
        </Card>

        <Card className="lg:col-span-6 p-6 space-y-4">
          <h2 className="text-base font-bold text-walk-ink">
            Os teus pedidos ({tickets.length})
          </h2>
          {tickets.length === 0 ? (
            <EmptyState
              icon={<LifeBuoy className="h-5 w-5" />}
              title="Sem pedidos abertos"
              description="Quando submeteres uma questão ou reportares um movimento, o estado ficará visível aqui."
            />
          ) : (
            <ul className="divide-y divide-walk-border text-xs">
              {tickets.map((t) => (
                <li key={t.id} className="py-3.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-bold text-walk-ink">{t.subject}</p>
                    <StatusBadge tone="info">{t.status}</StatusBadge>
                  </div>
                  <p className="text-walk-ink-secondary leading-relaxed">
                    {t.message}
                  </p>
                  <p className="text-walk-ink-muted">
                    {t.category}
                    {t.transactionRef ? ` · Ref. ${t.transactionRef}` : ""} ·{" "}
                    {formatDatePt(t.createdAt, true)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
