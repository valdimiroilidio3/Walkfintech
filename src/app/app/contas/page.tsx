"use client";

import { Suspense, useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  Copy,
  Plus,
  Send,
  Star,
  Wallet,
} from "lucide-react";
import { useAppContext } from "@/components/app/AppContext";
import { TransactionDetailModal } from "@/components/app/TransactionDetailModal";
import { CurrencyBadge } from "@/components/brand/CurrencyBadge";
import {
  AlertBanner,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  Skeleton,
} from "@/components/ui/primitives";
import { formatMinorMoney, parseMoneyInputToMinor } from "@/lib/money";
import { formatDatePt } from "@/lib/utils";
import {
  CURRENCY_META,
  type AccountSummary,
  type CurrencyCode,
  type TransactionRecord,
} from "@/lib/types";

function ContasInner() {
  const searchParams = useSearchParams();
  const initialCurrency = searchParams.get("currency") as CurrencyCode | null;
  const {
    hideBalances,
    refreshUser,
    dataVersion,
    markSessionExpired,
    notifyFinancialMutation,
  } = useAppContext();

  const [accounts, setAccounts] = useState<AccountSummary[]>([]);
  const [selectedCurrency, setSelectedCurrency] = useState<CurrencyCode>(
    initialCurrency || "EUR"
  );
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [selectedTxId, setSelectedTxId] = useState<string | null>(null);
  const [settingPrimary, setSettingPrimary] = useState(false);

  // Demo topup modal state
  const [topupOpen, setTopupOpen] = useState(false);
  const [topupAmount, setTopupAmount] = useState("500,00");
  const [topupLoading, setTopupLoading] = useState(false);
  const [topupError, setTopupError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [accRes, txRes] = await Promise.all([
        fetch("/api/accounts", { credentials: "include", cache: "no-store" }),
        fetch(`/api/transactions?currency=${selectedCurrency}&pageSize=15`, {
          credentials: "include",
          cache: "no-store",
        }),
      ]);
      if (accRes.status === 401 || txRes.status === 401) {
        markSessionExpired();
        return;
      }
      if (!accRes.ok || !txRes.ok) throw new Error("Falha ao carregar contas.");
      const accData = await accRes.json();
      const txData = await txRes.json();
      setAccounts(accData.accounts || []);
      setTransactions(txData.items || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao obter saldos.");
    } finally {
      setLoading(false);
    }
  }, [selectedCurrency, markSessionExpired]);

  useEffect(() => {
    void loadData();
  }, [loadData, dataVersion]);

  const activeAccount =
    accounts.find((a) => a.currency === selectedCurrency) ?? accounts[0];

  async function handleCopyAccountRef(ref: string, id: string) {
    try {
      await navigator.clipboard.writeText(ref);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // clipboard unavailable
    }
  }

  async function handleSetPrimary(currency: CurrencyCode) {
    setSettingPrimary(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayCurrency: currency }),
      });
      if (res.ok) {
        await refreshUser();
        notifyFinancialMutation();
        await loadData();
      }
    } finally {
      setSettingPrimary(false);
    }
  }

  async function handleDemoTopup(e: FormEvent) {
    e.preventDefault();
    setTopupError(null);
    let minor: number;
    try {
      minor = parseMoneyInputToMinor(topupAmount, selectedCurrency);
      if (minor <= 0) throw new Error("Introduz um valor positivo.");
    } catch (err) {
      setTopupError(err instanceof Error ? err.message : "Valor inválido.");
      return;
    }

    setTopupLoading(true);
    try {
      const res = await fetch("/api/accounts/demo-topup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currency: selectedCurrency,
          amountMinor: minor,
          note: "Dotação sintética manual em Contas (Modo Demo).",
        }),
      });
      const data = await res.json();
      if (res.status === 401) {
        markSessionExpired();
        return;
      }
      if (!res.ok) throw new Error(data.error || "Erro ao carregar fundos.");
      setTopupOpen(false);
      notifyFinancialMutation();
      await loadData();
    } catch (err) {
      setTopupError(err instanceof Error ? err.message : "Falha no carregamento.");
    } finally {
      setTopupLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-walk-ink">
            Contas e saldos
          </h1>
          <p className="text-sm text-walk-ink-secondary mt-0.5">
            Saldos derivados diretamente do ledger contabilístico em EUR, USD, GBP e MZN.
          </p>
        </div>

        <Button onClick={() => setTopupOpen(true)} variant="forest" size="sm">
          <Plus className="h-4 w-4" /> Carregar fundos sintéticos (Demo)
        </Button>
      </div>

      {error && <AlertBanner tone="danger" title="Erro" description={error} />}

      {loading && accounts.length === 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {accounts.map((acc) => {
            const isSelected = acc.currency === selectedCurrency;
            return (
              <button
                key={acc.id}
                type="button"
                onClick={() => setSelectedCurrency(acc.currency)}
                className={`text-left rounded-2xl border p-5 transition-all ${
                  isSelected
                    ? "border-walk-green bg-walk-forest text-[#FAFBF9] shadow-walk-md"
                    : "border-walk-border bg-walk-surface text-walk-ink hover:border-walk-border-strong shadow-walk-xs"
                }`}
              >
                <div className="flex items-center justify-between">
                  <CurrencyBadge currency={acc.currency} size="md" />
                  {acc.isPrimary && (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        isSelected
                          ? "bg-walk-green text-[#FAFBF9]"
                          : "bg-walk-green-soft text-walk-green-text"
                      }`}
                    >
                      <Star className="h-2.5 w-2.5" /> Principal
                    </span>
                  )}
                </div>

                <div className="mt-4">
                  <p
                    className={`text-xs font-medium ${
                      isSelected ? "text-white/75" : "text-walk-ink-muted"
                    }`}
                  >
                    {CURRENCY_META[acc.currency].name}
                  </p>
                  <p className="mt-1 font-mono text-xl font-extrabold tabular-nums">
                    {formatMinorMoney(acc.balanceMinor, acc.currency, {
                      masked: hideBalances,
                    })}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Active Account Detail Card */}
      {activeAccount && (
        <Card className="p-6 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-walk-border">
            <div className="flex items-center gap-3.5">
              <CurrencyBadge currency={activeAccount.currency} size="lg" />
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-bold text-walk-ink">
                    Conta {CURRENCY_META[activeAccount.currency].name} (
                    {activeAccount.currency})
                  </h2>
                </div>
                <div className="mt-1 flex items-center gap-2 text-xs font-mono text-walk-ink-secondary">
                  <span>Ref. Demo: {activeAccount.accountNumber}</span>
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopyAccountRef(
                        activeAccount.accountNumber,
                        activeAccount.id
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 hover:bg-walk-surface-alt text-walk-forest"
                  >
                    {copiedId === activeAccount.id ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-walk-green" /> Copiado
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" /> Copiar
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!activeAccount.isPrimary && (
                <Button
                  size="sm"
                  variant="outline"
                  loading={settingPrimary}
                  onClick={() => void handleSetPrimary(activeAccount.currency)}
                >
                  Definir como principal
                </Button>
              )}
              <Link
                href={`/app/cambio?from=${activeAccount.currency}`}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-walk-green px-3.5 text-xs font-semibold text-[#FAFBF9] hover:bg-walk-green-hover transition-colors"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" /> Converter
              </Link>
              <Link
                href={`/app/transferencias?accountId=${activeAccount.id}`}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-walk-forest px-3.5 text-xs font-semibold text-[#FAFBF9] hover:bg-walk-forest-light transition-colors"
              >
                <Send className="h-3.5 w-3.5" /> Transferir
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-walk-surface-alt p-4 border border-walk-border">
              <p className="text-xs text-walk-ink-muted">Saldo contabilístico (Ledger)</p>
              <p className="mt-1 font-mono text-xl font-extrabold tabular-nums text-walk-ink">
                {formatMinorMoney(activeAccount.balanceMinor, activeAccount.currency, {
                  masked: hideBalances,
                })}
              </p>
            </div>
            <div className="rounded-2xl bg-walk-surface-alt p-4 border border-walk-border">
              <p className="text-xs text-walk-ink-muted">Operações pendentes</p>
              <p className="mt-1 font-mono text-xl font-extrabold tabular-nums text-walk-warning">
                {formatMinorMoney(
                  activeAccount.pendingDebitMinor,
                  activeAccount.currency,
                  { masked: hideBalances }
                )}
              </p>
            </div>
            <div className="rounded-2xl bg-walk-green-soft/60 p-4 border border-walk-green/20">
              <p className="text-xs text-walk-forest font-medium">Saldo disponível</p>
              <p className="mt-1 font-mono text-xl font-extrabold tabular-nums text-walk-forest">
                {formatMinorMoney(
                  activeAccount.availableMinor,
                  activeAccount.currency,
                  { masked: hideBalances }
                )}
              </p>
            </div>
          </div>

          {/* Account-filtered Transactions */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-walk-ink">
              Movimentos em {activeAccount.currency}
            </h3>
            {transactions.length === 0 ? (
              <EmptyState
                icon={<Wallet className="h-5 w-5" />}
                title={`Sem movimentos em ${activeAccount.currency}`}
                description="Esta conta ainda não tem operações registadas. Converte a partir de outra moeda ou adiciona uma dotação de demonstração."
              />
            ) : (
              <ul className="divide-y divide-walk-border">
                {transactions.map((tx) => (
                  <li key={tx.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedTxId(tx.id)}
                      className="w-full py-3 px-2 -mx-2 rounded-xl hover:bg-walk-surface-alt flex items-center justify-between gap-4 text-left"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`h-9 w-9 shrink-0 rounded-xl flex items-center justify-center ${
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
                          <p className="truncate text-sm font-semibold text-walk-ink">
                            {tx.title}
                          </p>
                          <p className="truncate text-xs text-walk-ink-muted">
                            {tx.counterpartyName} · {formatDatePt(tx.createdAt)}
                          </p>
                        </div>
                      </div>
                      <p
                        className={`font-mono text-sm font-bold tabular-nums shrink-0 ${
                          tx.direction === "credit" ? "text-walk-green" : "text-walk-ink"
                        }`}
                      >
                        {formatMinorMoney(
                          tx.direction === "debit" ? -tx.amountMinor : tx.amountMinor,
                          tx.currency,
                          { signed: true, masked: hideBalances }
                        )}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>
      )}

      {/* Synthetic Demo Topup Modal */}
      <Modal
        open={topupOpen}
        onClose={() => setTopupOpen(false)}
        title={`Carregar fundos sintéticos (${selectedCurrency})`}
        description="Ambiente de demonstração isolado — nenhum dinheiro real é movimentado."
      >
        <form onSubmit={handleDemoTopup} className="space-y-4">
          {topupError && (
            <AlertBanner tone="danger" title="Erro" description={topupError} />
          )}
          <Input
            label={`Montante fictício (${selectedCurrency})`}
            value={topupAmount}
            onChange={(e) => setTopupAmount(e.target.value)}
            placeholder="500,00"
            hint="Lançado no ledger em contrapartida com SYS_DEMO_POOL."
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setTopupOpen(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" loading={topupLoading}>
              Creditar saldo Demo
            </Button>
          </div>
        </form>
      </Modal>

      <TransactionDetailModal
        transactionId={selectedTxId}
        onClose={() => setSelectedTxId(null)}
        onUpdated={() => {
          notifyFinancialMutation();
          void loadData();
        }}
      />
    </div>
  );
}

export default function ContasAppPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <ContasInner />
    </Suspense>
  );
}
