"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ChevronRight, PieChart, Plus, Trash2 } from "lucide-react";
import { useAppContext } from "@/components/app/AppContext";
import { ExpensesDonutChart } from "@/components/app/DashboardCharts";
import {
  AlertBanner,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  Skeleton,
  StatusBadge,
} from "@/components/ui/primitives";
import { formatMinorMoney, parseMoneyInputToMinor } from "@/lib/money";
import { formatDatePt } from "@/lib/utils";
import {
  type BudgetRecord,
  type DashboardAnalytics,
  type TransactionCategory,
  type TransactionRecord,
} from "@/lib/types";

const BUDGETABLE_CATEGORIES: TransactionCategory[] = [
  "Alimentação",
  "Habitação",
  "Transportes",
  "Compras",
  "Viagens",
  "Subscrições",
  "Saúde",
  "Outros",
];

export default function OrcamentosPage() {
  const { user, hideBalances } = useAppContext();
  const [budgets, setBudgets] = useState<BudgetRecord[]>([]);
  const [analytics, setAnalytics] = useState<DashboardAnalytics | null>(null);
  const [loading, setLoading] = useState(true);

  // Drilldown modal to explain origin of aggregated values
  const [drillCategory, setDrillCategory] = useState<TransactionCategory | null>(
    null
  );
  const [drillTxs, setDrillTxs] = useState<TransactionRecord[]>([]);

  // Upsert budget modal
  const [modalOpen, setModalOpen] = useState(false);
  const [category, setCategory] = useState<TransactionCategory>("Alimentação");
  const [limitInput, setLimitInput] = useState("450,00");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [bRes, dRes] = await Promise.all([
        fetch("/api/budgets"),
        fetch(`/api/dashboard?currency=${user.displayCurrency}&days=30`),
      ]);
      if (bRes.ok) {
        const b = await bRes.json();
        setBudgets(b.budgets || []);
      }
      if (dRes.ok) {
        const d = await dRes.json();
        setAnalytics(d.analytics || null);
      }
    } finally {
      setLoading(false);
    }
  }, [user.displayCurrency]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function openDrilldown(cat: TransactionCategory) {
    setDrillCategory(cat);
    const startOfMonth = new Date();
    startOfMonth.setUTCDate(1);
    startOfMonth.setUTCHours(0, 0, 0, 0);
    const res = await fetch(
      `/api/transactions?category=${encodeURIComponent(cat)}&direction=debit&dateFrom=${encodeURIComponent(startOfMonth.toISOString())}&pageSize=50`
    );
    if (res.ok) {
      const d = await res.json();
      setDrillTxs(d.items || []);
    }
  }

  async function handleSaveBudget(e: FormEvent) {
    e.preventDefault();
    setError(null);
    let minor: number;
    try {
      minor = parseMoneyInputToMinor(limitInput, user.displayCurrency);
      if (minor < 1000) throw new Error("Define um limite de pelo menos 10,00.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Valor inválido.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/budgets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          currency: user.displayCurrency,
          monthlyLimitMinor: minor,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao guardar orçamento.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/budgets?id=${id}`, { method: "DELETE" });
    if (res.ok) await loadData();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-walk-ink">
            Orçamentos e despesas
          </h1>
          <p className="text-sm text-walk-ink-secondary mt-0.5">
            Define limites mensais por categoria e inspeciona exatamente que
            movimentos compõem cada total.
          </p>
        </div>

        <Button size="sm" onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" /> Definir orçamento mensal
        </Button>
      </div>

      {loading ? (
        <Skeleton className="h-80 w-full" />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5">
            {analytics && (
              <ExpensesDonutChart
                data={analytics.expensesByCategory}
                currency={analytics.displayCurrency}
                hideBalances={hideBalances}
              />
            )}
          </div>

          <div className="lg:col-span-7 space-y-4">
            {budgets.length === 0 ? (
              <EmptyState
                icon={<PieChart className="h-5 w-5" />}
                title="Sem orçamentos definidos"
                description="Cria limites mensais para Alimentação, Habitação, Transportes ou Viagens para monitorizar o teu ritmo de gastos."
                action={
                  <Button size="sm" onClick={() => setModalOpen(true)}>
                    <Plus className="h-4 w-4" /> Criar primeiro orçamento
                  </Button>
                }
              />
            ) : (
              budgets.map((b) => {
                const ratio = b.spentMinor / Math.max(1, b.monthlyLimitMinor);
                const pct = Math.round(ratio * 100);
                const over = ratio > 1;
                const warn = !over && ratio >= 0.85;

                return (
                  <Card key={b.id} className="p-5 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <h3 className="text-sm font-bold text-walk-ink">
                          {b.category}
                        </h3>
                        {over && <StatusBadge tone="danger">Excedido</StatusBadge>}
                        {warn && <StatusBadge tone="warning">Próximo do limite</StatusBadge>}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void openDrilldown(b.category)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-walk-green hover:underline"
                        >
                          Ver origem ({b.transactionCount})
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(b.id)}
                          aria-label={`Remover orçamento ${b.category}`}
                          className="rounded-lg p-1 text-walk-ink-muted hover:bg-walk-danger-bg hover:text-walk-danger"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-baseline justify-between text-xs">
                      <span className="font-mono font-bold tabular-nums text-walk-ink">
                        {formatMinorMoney(b.spentMinor, b.currency, {
                          masked: hideBalances,
                        })}
                      </span>
                      <span className="font-mono text-walk-ink-muted tabular-nums">
                        de{" "}
                        {formatMinorMoney(b.monthlyLimitMinor, b.currency, {
                          masked: hideBalances,
                        })}{" "}
                        ({pct}%)
                      </span>
                    </div>

                    <div className="h-2.5 w-full rounded-full bg-walk-muted overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          over
                            ? "bg-walk-danger"
                            : warn
                              ? "bg-amber-500"
                              : "bg-walk-green"
                        }`}
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                  </Card>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Upsert Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Definir orçamento mensal"
        description={`Limite calculado sobre despesas concluídas do mês atual em ${user.displayCurrency}.`}
      >
        <form onSubmit={handleSaveBudget} className="space-y-4">
          {error && <AlertBanner tone="danger" title="Erro" description={error} />}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-walk-ink-secondary">
              Categoria
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as TransactionCategory)}
              className="w-full h-11 rounded-xl border border-walk-border-strong bg-white px-3 text-sm"
            >
              {BUDGETABLE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <Input
            label={`Limite mensal (${user.displayCurrency})`}
            required
            value={limitInput}
            onChange={(e) => setLimitInput(e.target.value)}
            placeholder="450,00"
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" loading={saving}>
              Guardar orçamento
            </Button>
          </div>
        </form>
      </Modal>

      {/* Transparency Drilldown Modal */}
      <Modal
        open={Boolean(drillCategory)}
        onClose={() => setDrillCategory(null)}
        title={`Origem dos gastos · ${drillCategory || ""}`}
        description="Movimentos concluídos neste mês contabilizados neste orçamento."
      >
        {drillTxs.length === 0 ? (
          <p className="text-sm text-walk-ink-secondary">
            Não existem despesas concluídas nesta categoria no mês atual.
          </p>
        ) : (
          <ul className="divide-y divide-walk-border text-xs">
            {drillTxs.map((tx) => (
              <li
                key={tx.id}
                className="py-3 flex items-center justify-between gap-3"
              >
                <div>
                  <p className="font-bold text-walk-ink">{tx.title}</p>
                  <p className="text-walk-ink-muted">
                    {tx.counterpartyName} · {formatDatePt(tx.createdAt)} ·{" "}
                    <span className="font-mono">{tx.reference}</span>
                  </p>
                </div>
                <span className="font-mono font-bold tabular-nums text-walk-ink">
                  {formatMinorMoney(-tx.amountMinor, tx.currency, {
                    masked: hideBalances,
                  })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </div>
  );
}
