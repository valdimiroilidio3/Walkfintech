"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Download,
  Filter,
  ListOrdered,
  Search,
} from "lucide-react";
import { useAppContext } from "@/components/app/AppContext";
import { TransactionDetailModal } from "@/components/app/TransactionDetailModal";
import {
  AlertBanner,
  Button,
  Card,
  EmptyState,
  Skeleton,
  StatusBadge,
} from "@/components/ui/primitives";
import { setIframeFallbackToken } from "@/lib/client-auth";
import { formatMinorMoney } from "@/lib/money";
import { formatDatePt, formatRelativeGroupPt } from "@/lib/utils";
import {
  EXPENSE_CATEGORIES,
  SUPPORTED_CURRENCIES,
  type CurrencyCode,
  type TransactionCategory,
  type TransactionDirection,
  type TransactionRecord,
  type TransactionStatus,
} from "@/lib/types";

export default function MovimentosPage() {
  const { hideBalances } = useAppContext();

  const [items, setItems] = useState<TransactionRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [direction, setDirection] = useState<"" | TransactionDirection>("");
  const [currency, setCurrency] = useState<"" | CurrencyCode>("");
  const [category, setCategory] = useState<"" | TransactionCategory>("");
  const [status, setStatus] = useState<"" | TransactionStatus>("");
  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [selectedTxId, setSelectedTxId] = useState<string | null>(null);

  const buildQueryString = useCallback(
    (extra?: Record<string, string>) => {
      const qs = new URLSearchParams();
      if (direction) qs.set("direction", direction);
      if (currency) qs.set("currency", currency);
      if (category) qs.set("category", category);
      if (status) qs.set("status", status);
      if (search.trim()) qs.set("search", search.trim());
      if (dateFrom) qs.set("dateFrom", new Date(dateFrom).toISOString());
      if (dateTo) {
        const end = new Date(dateTo);
        end.setHours(23, 59, 59, 999);
        qs.set("dateTo", end.toISOString());
      }
      qs.set("page", String(page));
      qs.set("pageSize", "15");
      if (extra) {
        for (const [k, v] of Object.entries(extra)) qs.set(k, v);
      }
      return qs.toString();
    },
    [category, currency, dateFrom, dateTo, direction, page, search, status]
  );

  const [exportingFormat, setExportingFormat] = useState<"csv" | "json" | null>(
    null
  );

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/transactions?${buildQueryString()}`, {
        credentials: "include",
        cache: "no-store",
      });
      if (res.status === 401) {
        setIframeFallbackToken(null);
        window.location.replace("/entrar?expired=1");
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao carregar movimentos.");
      setItems(data.items || []);
      setTotal(data.total || 0);
      setTotalPages(data.totalPages || 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao obter movimentos.");
    } finally {
      setLoading(false);
    }
  }, [buildQueryString]);

  async function handleExport(format: "csv" | "json") {
    setExportingFormat(format);
    setError(null);
    try {
      const res = await fetch(
        `/api/transactions?${buildQueryString({ format })}`,
        { credentials: "include", cache: "no-store" }
      );
      if (res.status === 401) {
        setIframeFallbackToken(null);
        window.location.replace("/entrar?expired=1");
        return;
      }
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Erro ao exportar extrato.");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `walk-extrato-${new Date().toISOString().slice(0, 10)}.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao exportar extrato.");
    } finally {
      setExportingFormat(null);
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadTransactions();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadTransactions]);

  // Group chronologically by relative day/month label
  const grouped = items.reduce<Record<string, TransactionRecord[]>>((acc, tx) => {
    const group = formatRelativeGroupPt(tx.createdAt);
    acc[group] = acc[group] || [];
    acc[group].push(tx);
    return acc;
  }, {});

  const statusTone = (st: TransactionStatus) =>
    st === "completed"
      ? "success"
      : st === "pending"
        ? "warning"
        : st === "failed"
          ? "danger"
          : "neutral";

  const statusLabel: Record<TransactionStatus, string> = {
    completed: "Concluído",
    pending: "Pendente",
    failed: "Falhado",
    cancelled: "Cancelado",
    reversed: "Revertido",
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-walk-ink">
            Movimentos e extratos
          </h1>
          <p className="text-sm text-walk-ink-secondary mt-0.5">
            {total} movimento{total === 1 ? "" : "s"} encontrado
            {total === 1 ? "" : "s"} · Exportação auditável em CSV e JSON.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            loading={exportingFormat === "csv"}
            onClick={() => void handleExport("csv")}
          >
            <Download className="h-3.5 w-3.5" /> Extrato CSV
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            loading={exportingFormat === "json"}
            onClick={() => void handleExport("json")}
          >
            <Download className="h-3.5 w-3.5" /> Extrato JSON
          </Button>
        </div>
      </div>

      {/* Filters Bar */}
      <Card className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          {/* Direction Pills */}
          <div className="inline-flex rounded-xl bg-walk-surface-alt p-1 border border-walk-border shrink-0">
            {[
              { val: "", label: "Todos" },
              { val: "credit", label: "Entradas" },
              { val: "debit", label: "Saídas" },
            ].map((opt) => (
              <button
                key={opt.label}
                type="button"
                onClick={() => {
                  setDirection(opt.val as "" | TransactionDirection);
                  setPage(1);
                }}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  direction === opt.val
                    ? "bg-walk-green text-white"
                    : "text-walk-ink-secondary hover:text-walk-ink"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-walk-ink-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Pesquisar por comerciante, contraparte ou referência..."
              aria-label="Pesquisar movimentos"
              className="h-10 w-full rounded-xl border border-walk-border-strong bg-white pl-10 pr-3.5 text-sm text-walk-ink focus:border-walk-green"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
          <select
            aria-label="Filtrar por moeda"
            value={currency}
            onChange={(e) => {
              setCurrency(e.target.value as "" | CurrencyCode);
              setPage(1);
            }}
            className="h-9 rounded-xl border border-walk-border bg-white px-3 text-walk-ink"
          >
            <option value="">Todas as moedas</option>
            {SUPPORTED_CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filtrar por categoria"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value as "" | TransactionCategory);
              setPage(1);
            }}
            className="h-9 rounded-xl border border-walk-border bg-white px-3 text-walk-ink"
          >
            <option value="">Todas as categorias</option>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filtrar por estado"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as "" | TransactionStatus);
              setPage(1);
            }}
            className="h-9 rounded-xl border border-walk-border bg-white px-3 text-walk-ink"
          >
            <option value="">Todos os estados</option>
            <option value="completed">Concluído</option>
            <option value="pending">Pendente</option>
            <option value="failed">Falhado</option>
            <option value="cancelled">Cancelado</option>
          </select>

          <input
            type="date"
            aria-label="Data inicial"
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-xl border border-walk-border bg-white px-2.5 text-walk-ink"
          />

          <input
            type="date"
            aria-label="Data final"
            value={dateTo}
            onChange={(e) => {
              setDateTo(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-xl border border-walk-border bg-white px-2.5 text-walk-ink"
          />
        </div>
      </Card>

      {error && (
        <AlertBanner
          tone="danger"
          title="Erro"
          description={error}
          action={
            <Button size="sm" variant="outline" onClick={() => void loadTransactions()}>
              Recarregar
            </Button>
          }
        />
      )}

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<ListOrdered className="h-5 w-5" />}
          title="Sem movimentos correspondentes"
          description="Ajusta os filtros ou limpa a pesquisa para visualizar o teu histórico completo."
          action={
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setDirection("");
                setCurrency("");
                setCategory("");
                setStatus("");
                setSearch("");
                setDateFrom("");
                setDateTo("");
                setPage(1);
              }}
            >
              <Filter className="h-3.5 w-3.5" /> Limpar filtros
            </Button>
          }
        />
      ) : (
        <div className="space-y-5">
          {Object.entries(grouped).map(([groupLabel, groupTxs]) => (
            <Card key={groupLabel} className="overflow-hidden">
              <div className="bg-walk-surface-alt px-5 py-2.5 border-b border-walk-border">
                <h2 className="text-xs font-bold uppercase tracking-wider text-walk-ink-muted">
                  {groupLabel}
                </h2>
              </div>
              <ul className="divide-y divide-walk-border">
                {groupTxs.map((tx) => (
                  <li key={tx.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedTxId(tx.id)}
                      className="w-full px-5 py-3.5 hover:bg-walk-surface-alt/70 transition-colors flex items-center justify-between gap-4 text-left"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <span
                          className={`h-10 w-10 shrink-0 rounded-xl flex items-center justify-center ${
                            tx.direction === "credit"
                              ? "bg-walk-green-soft text-walk-green"
                              : "bg-walk-surface-alt border border-walk-border text-walk-forest"
                          }`}
                        >
                          {tx.direction === "credit" ? (
                            <ArrowDownLeft className="h-4 w-4" />
                          ) : (
                            <ArrowUpRight className="h-4 w-4" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="truncate text-sm font-semibold text-walk-ink">
                              {tx.title}
                            </p>
                            {tx.status !== "completed" && (
                              <StatusBadge tone={statusTone(tx.status)}>
                                {statusLabel[tx.status]}
                              </StatusBadge>
                            )}
                          </div>
                          <p className="truncate text-xs text-walk-ink-muted mt-0.5">
                            {tx.counterpartyName} · {tx.category} ·{" "}
                            <span className="font-mono">{tx.reference}</span> ·{" "}
                            {formatDatePt(tx.createdAt, true)}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <p
                          className={`font-mono text-sm font-bold tabular-nums ${
                            tx.direction === "credit"
                              ? "text-walk-green"
                              : "text-walk-ink"
                          }`}
                        >
                          {formatMinorMoney(
                            tx.direction === "debit" ? -tx.amountMinor : tx.amountMinor,
                            tx.currency,
                            { signed: true, masked: hideBalances }
                          )}
                        </p>
                        {tx.feeMinor > 0 && (
                          <p className="text-[11px] font-mono text-walk-ink-muted tabular-nums">
                            Comissão: {formatMinorMoney(tx.feeMinor, tx.currency)}
                          </p>
                        )}
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          ))}

          {/* Pagination */}
          <div className="flex items-center justify-between pt-2">
            <p className="text-xs text-walk-ink-muted">
              Página {page} de {totalPages}
            </p>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Anterior
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Seguinte
              </Button>
            </div>
          </div>
        </div>
      )}

      <TransactionDetailModal
        transactionId={selectedTxId}
        onClose={() => setSelectedTxId(null)}
        onUpdated={() => void loadTransactions()}
      />
    </div>
  );
}
