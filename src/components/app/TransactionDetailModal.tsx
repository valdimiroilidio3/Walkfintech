"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Clock, FileText, XCircle } from "lucide-react";
import { AlertBanner, Button, Modal, Skeleton, StatusBadge } from "@/components/ui/primitives";
import { formatMinorMoney } from "@/lib/money";
import { formatDatePt } from "@/lib/utils";
import type { LedgerEntryRecord, TransactionRecord } from "@/lib/types";

interface Props {
  transactionId: string | null;
  onClose: () => void;
  onUpdated?: () => void;
}

export function TransactionDetailModal({
  transactionId,
  onClose,
  onUpdated,
}: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tx, setTx] = useState<TransactionRecord | null>(null);
  const [entries, setEntries] = useState<LedgerEntryRecord[]>([]);
  const [resolving, setResolving] = useState(false);

  useEffect(() => {
    if (!transactionId) return;
    setLoading(true);
    setError(null);
    fetch(`/api/transactions/${transactionId}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Falha ao carregar movimento.");
        setTx(data.transaction);
        setEntries(data.ledgerEntries || []);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Erro ao carregar detalhes.");
      })
      .finally(() => setLoading(false));
  }, [transactionId]);

  async function handleResolve(action: "settle" | "cancel" | "fail") {
    if (!tx) return;
    setResolving(true);
    setError(null);
    try {
      const res = await fetch(`/api/transfers/${tx.id}/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      onUpdated?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao atualizar estado.");
    } finally {
      setResolving(false);
    }
  }

  function downloadReceipt() {
    if (!tx) return;
    const text = [
      "WALK FINTECH — COMPROVATIVO DE OPERAÇÃO (MODO DEMO)",
      "====================================================",
      `Referência:  ${tx.reference}`,
      `Data:        ${formatDatePt(tx.createdAt, true)}`,
      `Título:      ${tx.title}`,
      `Contraparte: ${tx.counterpartyName}`,
      `Categoria:   ${tx.category}`,
      `Estado:      ${tx.status.toUpperCase()}`,
      `Montante:    ${formatMinorMoney(tx.direction === "debit" ? -tx.amountMinor : tx.amountMinor, tx.currency, { signed: true })}`,
      `Comissão:    ${formatMinorMoney(tx.feeMinor, tx.currency)}`,
      tx.fxRateApplied ? `Taxa FX:     ${tx.fxRateApplied}` : null,
      tx.description ? `Descrição:   ${tx.description}` : null,
      "",
      "AVISO: Operação gerada em ambiente de demonstração com dados sintéticos.",
    ]
      .filter(Boolean)
      .join("\n");

    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `walk-comprovativo-${tx.reference}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const statusTone =
    tx?.status === "completed"
      ? "success"
      : tx?.status === "pending"
        ? "warning"
        : tx?.status === "failed"
          ? "danger"
          : "neutral";

  const statusLabel: Record<string, string> = {
    completed: "Concluído",
    pending: "Pendente",
    failed: "Falhado",
    cancelled: "Cancelado",
    reversed: "Revertido",
  };

  return (
    <Modal
      open={Boolean(transactionId)}
      onClose={onClose}
      title="Detalhe do movimento"
      description={tx ? `Referência ${tx.reference}` : undefined}
    >
      {loading && (
        <div className="space-y-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      )}

      {error && (
        <AlertBanner tone="danger" title="Erro" description={error} className="mb-4" />
      )}

      {!loading && tx && (
        <div className="space-y-5">
          <div className="rounded-2xl bg-walk-surface-alt border border-walk-border p-5 text-center space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-walk-ink-muted">
              {tx.title}
            </p>
            <p
              className={`font-mono text-3xl font-extrabold tabular-nums ${
                tx.direction === "credit" ? "text-walk-green-text" : "text-walk-ink"
              }`}
            >
              {formatMinorMoney(
                tx.direction === "debit" ? -tx.amountMinor : tx.amountMinor,
                tx.currency,
                { signed: true }
              )}
            </p>
            <div className="flex items-center justify-center gap-2 pt-1">
              <StatusBadge tone={statusTone}>
                {statusLabel[tx.status] || tx.status}
              </StatusBadge>
              {tx.isSimulated && (
                <span className="rounded-full bg-walk-surface border border-walk-border px-2.5 py-0.5 text-[11px] font-semibold text-walk-ink-secondary">
                  Modo Demo
                </span>
              )}
            </div>
          </div>

          <dl className="divide-y divide-walk-border text-sm">
            {[
              ["Data", formatDatePt(tx.createdAt, true)],
              ["Contraparte", tx.counterpartyName],
              ["Categoria", tx.category],
              ["Comissão", formatMinorMoney(tx.feeMinor, tx.currency)],
              ...(tx.fxRateApplied ? [["Taxa aplicada", tx.fxRateApplied]] : []),
              ...(tx.description ? [["Descrição", tx.description]] : []),
            ].map(([k, v]) => (
              <div key={k} className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-walk-ink-muted">{k}</dt>
                <dd className="font-medium text-walk-ink text-right">{v}</dd>
              </div>
            ))}
          </dl>

          {/* Pending transfer reconciliation controls */}
          {tx.status === "pending" && (
            <div className="rounded-2xl border border-amber-500/30 bg-walk-warning-bg p-4 space-y-3">
              <div className="flex items-start gap-2.5 text-xs text-walk-ink">
                <Clock className="h-4 w-4 shrink-0 mt-0.5 text-walk-warning" />
                <div>
                  <p className="font-bold text-walk-warning">Operação pendente de liquidação</p>
                  <p className="mt-0.5 text-walk-ink-secondary">
                    O montante está reservado no saldo disponível. Em modo demo podes
                    simular a reconciliação com o prestador ou cancelar enquanto pendente.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="primary"
                  loading={resolving}
                  onClick={() => void handleResolve("settle")}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Reconciliar (Liquidar)
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  loading={resolving}
                  onClick={() => void handleResolve("cancel")}
                >
                  <XCircle className="h-3.5 w-3.5" /> Cancelar pendente
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  loading={resolving}
                  onClick={() => void handleResolve("fail")}
                >
                  Marcar falhada
                </Button>
              </div>
            </div>
          )}

          {/* Auditable Double-Entry Ledger Lines */}
          {entries.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-walk-ink-muted">
                Lançamentos no Ledger (Dupla Entrada · Soma = 0)
              </p>
              <div className="rounded-xl border border-walk-border bg-walk-surface-alt/70 divide-y divide-walk-border text-xs font-mono">
                {entries.map((entry) => (
                  <div
                    key={entry.id}
                    className="px-3.5 py-2 flex items-center justify-between gap-2"
                  >
                    <span className="text-walk-ink-secondary truncate">
                      {entry.accountId
                        ? `Conta Utilizador (${entry.accountId.slice(0, 10)}...)`
                        : entry.systemAccountCode}
                    </span>
                    <span
                      className={`font-semibold tabular-nums ${
                        entry.amountMinor >= 0 ? "text-walk-green" : "text-walk-ink"
                      }`}
                    >
                      {formatMinorMoney(entry.amountMinor, entry.currency, {
                        signed: true,
                      })}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={downloadReceipt}>
              <FileText className="h-4 w-4" /> Comprovativo (.txt)
            </Button>
            <Button variant="secondary" size="sm" onClick={onClose}>
              Fechar
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
