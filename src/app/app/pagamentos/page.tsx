"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Calendar, Receipt, Trash2 } from "lucide-react";
import { useAppContext } from "@/components/app/AppContext";
import {
  AlertBanner,
  Button,
  Card,
  EmptyState,
  Input,
  StatusBadge,
} from "@/components/ui/primitives";
import { formatMinorMoney, parseMoneyInputToMinor } from "@/lib/money";
import { formatDatePt } from "@/lib/utils";
import {
  EXPENSE_CATEGORIES,
  type AccountSummary,
  type ScheduledPaymentRecord,
  type TransactionCategory,
} from "@/lib/types";

export default function PagamentosPage() {
  const { hideBalances } = useAppContext();
  const [accounts, setAccounts] = useState<AccountSummary[]>([]);
  const [scheduled, setScheduled] = useState<ScheduledPaymentRecord[]>([]);
  const [accountId, setAccountId] = useState("");
  const [merchantName, setMerchantName] = useState("");
  const [serviceRef, setServiceRef] = useState("");
  const [category, setCategory] = useState<TransactionCategory>("Habitação");
  const [amountInput, setAmountInput] = useState("65,00");
  const [scheduleMode, setScheduleMode] = useState<"now" | "scheduled">("now");
  const [frequency, setFrequency] = useState<"once" | "monthly">("monthly");
  const [nextRunAt, setNextRunAt] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const [accRes, payRes] = await Promise.all([
      fetch("/api/accounts"),
      fetch("/api/payments"),
    ]);
    if (accRes.ok) {
      const a = await accRes.json();
      const list: AccountSummary[] = a.accounts || [];
      setAccounts(list);
      setAccountId((prev) => prev || list[0]?.id || "");
    }
    if (payRes.ok) {
      const p = await payRes.json();
      setScheduled(p.scheduled || []);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const activeAcc = accounts.find((a) => a.id === accountId);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!activeAcc) return;
    setError(null);
    setSuccess(null);

    let amountMinor: number;
    try {
      amountMinor = parseMoneyInputToMinor(amountInput, activeAcc.currency);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Montante inválido.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify({
          accountId: activeAcc.id,
          merchantName,
          serviceRef,
          category,
          amountMinor,
          scheduleMode,
          frequency,
          nextRunAt: nextRunAt || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao efetuar pagamento.");
      setSuccess(
        scheduleMode === "now"
          ? `Pagamento concluído com referência ${data.result.reference}.`
          : "Pagamento agendado com sucesso."
      );
      setMerchantName("");
      setServiceRef("");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao processar.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancelScheduled(id: string) {
    const res = await fetch(`/api/payments/${id}`, { method: "DELETE" });
    if (res.ok) await loadData();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-walk-ink">
          Pagamentos
        </h1>
        <p className="text-sm text-walk-ink-secondary mt-0.5">
          Efetua pagamentos de serviços imediatos ou gere pagamentos agendados (Modo
          Demo).
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <Card className="lg:col-span-6 p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <h2 className="text-base font-bold text-walk-ink">Novo pagamento</h2>

            {error && <AlertBanner tone="danger" title="Erro" description={error} />}
            {success && (
              <AlertBanner tone="success" title="Sucesso" description={success} />
            )}

            <div className="grid grid-cols-2 gap-2 rounded-xl bg-walk-surface-alt p-1 border border-walk-border">
              <button
                type="button"
                onClick={() => setScheduleMode("now")}
                className={`rounded-lg py-2 text-xs font-semibold ${
                  scheduleMode === "now"
                    ? "bg-walk-forest text-white"
                    : "text-walk-ink-secondary"
                }`}
              >
                Pagar agora
              </button>
              <button
                type="button"
                onClick={() => setScheduleMode("scheduled")}
                className={`rounded-lg py-2 text-xs font-semibold ${
                  scheduleMode === "scheduled"
                    ? "bg-walk-forest text-white"
                    : "text-walk-ink-secondary"
                }`}
              >
                Agendar pagamento
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-walk-ink-secondary">
                Conta
              </label>
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full h-11 rounded-xl border border-walk-border-strong bg-white px-3.5 text-sm"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.currency} · Disponível:{" "}
                    {formatMinorMoney(a.availableMinor, a.currency, {
                      masked: hideBalances,
                    })}
                  </option>
                ))}
              </select>
            </div>

            <Input
              label="Entidade / Comerciante"
              required
              value={merchantName}
              onChange={(e) => setMerchantName(e.target.value)}
              placeholder="Ex. EDP Comercial, Águas, Telecom"
            />

            <Input
              label="Referência de serviço"
              required
              value={serviceRef}
              onChange={(e) => setServiceRef(e.target.value)}
              placeholder="Ex. ENT 20174 · REF 123 456 789"
            />

            <div className="grid grid-cols-2 gap-3">
              <Input
                label={`Montante (${activeAcc?.currency || "EUR"})`}
                required
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
              />
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-walk-ink-secondary">
                  Categoria
                </label>
                <select
                  value={category}
                  onChange={(e) =>
                    setCategory(e.target.value as TransactionCategory)
                  }
                  className="w-full h-11 rounded-xl border border-walk-border-strong bg-white px-3 text-sm"
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {scheduleMode === "scheduled" && (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-walk-ink-secondary">
                    Frequência
                  </label>
                  <select
                    value={frequency}
                    onChange={(e) =>
                      setFrequency(e.target.value as "once" | "monthly")
                    }
                    className="w-full h-11 rounded-xl border border-walk-border-strong bg-white px-3 text-sm"
                  >
                    <option value="once">Único</option>
                    <option value="monthly">Mensal</option>
                  </select>
                </div>
                <Input
                  label="Data prevista"
                  type="date"
                  value={nextRunAt}
                  onChange={(e) => setNextRunAt(e.target.value)}
                />
              </div>
            )}

            <Button type="submit" loading={submitting} className="w-full">
              <Receipt className="h-4 w-4" />
              {scheduleMode === "now" ? "Confirmar pagamento" : "Guardar agendamento"}
            </Button>
          </form>
        </Card>

        <Card className="lg:col-span-6 p-6 space-y-4">
          <h2 className="text-base font-bold text-walk-ink">
            Pagamentos agendados
          </h2>
          {scheduled.length === 0 ? (
            <EmptyState
              icon={<Calendar className="h-5 w-5" />}
              title="Sem pagamentos agendados"
              description="Cria um pagamento recorrente ou agendado para acompanhar compromissos futuros."
            />
          ) : (
            <ul className="divide-y divide-walk-border">
              {scheduled.map((item) => (
                <li
                  key={item.id}
                  className="py-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-bold text-walk-ink">
                        {item.merchantName}
                      </p>
                      <StatusBadge
                        tone={item.status === "scheduled" ? "info" : "neutral"}
                      >
                        {item.status === "scheduled" ? "Agendado" : "Cancelado"}
                      </StatusBadge>
                    </div>
                    <p className="text-xs text-walk-ink-muted mt-0.5">
                      {item.serviceRef} · {item.frequency === "monthly" ? "Mensal" : "Único"} ·{" "}
                      {formatDatePt(item.nextRunAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <p className="font-mono text-sm font-bold tabular-nums text-walk-ink">
                      {formatMinorMoney(item.amountMinor, item.currency, {
                        masked: hideBalances,
                      })}
                    </p>
                    {item.status === "scheduled" && (
                      <button
                        type="button"
                        onClick={() => void handleCancelScheduled(item.id)}
                        aria-label="Cancelar agendamento"
                        className="rounded-lg p-1.5 text-walk-ink-muted hover:bg-walk-danger-bg hover:text-walk-danger"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
