"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { RefreshCw, Send, Users } from "lucide-react";
import { useAppContext } from "@/components/app/AppContext";
import { TransactionDetailModal } from "@/components/app/TransactionDetailModal";
import { TransactionListItem } from "@/components/app/TransactionListItem";
import { TransferFlow } from "@/components/app/TransferFlow";
import {
  AlertBanner,
  Button,
  Card,
  EmptyState,
  Skeleton,
} from "@/components/ui/primitives";
import { fetchJsonWithTimeout } from "@/lib/wallet-helpers";
import type {
  AccountSummary,
  BeneficiaryRecord,
  TransactionRecord,
} from "@/lib/types";

function TransferenciasInner() {
  const searchParams = useSearchParams();
  const initialAccountId = searchParams.get("accountId") || "";
  const initialBenId = searchParams.get("beneficiaryId") || "";

  const {
    user,
    hideBalances,
    dataVersion,
    setIsSyncing,
    markSynced,
    markSessionExpired,
    notifyFinancialMutation,
  } = useAppContext();

  const [accounts, setAccounts] = useState<AccountSummary[]>([]);
  const [beneficiaries, setBeneficiaries] = useState<BeneficiaryRecord[]>([]);
  const [recentTransfers, setRecentTransfers] = useState<TransactionRecord[]>(
    []
  );
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedTxId, setSelectedTxId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    setIsSyncing(true);

    const [accRes, benRes, txRes] = await Promise.all([
      fetchJsonWithTimeout<{ accounts?: AccountSummary[] }>("/api/accounts"),
      fetchJsonWithTimeout<{ beneficiaries?: BeneficiaryRecord[] }>(
        "/api/beneficiaries"
      ),
      fetchJsonWithTimeout<{ items?: TransactionRecord[] }>(
        "/api/transactions?category=Transfer%C3%AAncias&pageSize=12"
      ),
    ]);

    if (
      (!accRes.ok && accRes.sessionExpired) ||
      (!benRes.ok && benRes.sessionExpired) ||
      (!txRes.ok && txRes.sessionExpired)
    ) {
      markSessionExpired();
      setLoading(false);
      setIsSyncing(false);
      return;
    }

    if (!accRes.ok) {
      setLoadError(accRes.error);
      setLoading(false);
      setIsSyncing(false);
      return;
    }

    setAccounts(
      Array.isArray(accRes.data.accounts) ? accRes.data.accounts : []
    );
    if (benRes.ok) {
      setBeneficiaries(
        Array.isArray(benRes.data.beneficiaries)
          ? benRes.data.beneficiaries
          : []
      );
    }
    if (txRes.ok) {
      setRecentTransfers(
        Array.isArray(txRes.data.items) ? txRes.data.items : []
      );
    }

    setLoading(false);
    markSynced();
  }, [markSessionExpired, markSynced, setIsSyncing]);

  useEffect(() => {
    void loadData();
  }, [loadData, dataVersion]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-walk-ink-muted">
            Envio de dinheiro
          </p>
          <h1 className="text-2xl sm:text-[1.75rem] font-bold tracking-tight text-walk-ink">
            Transferências
          </h1>
          <p className="text-xs sm:text-sm text-walk-ink-secondary">
            Preparação, revisão clara, confirmação explícita protegida por
            idempotência e recibo auditável.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/app/beneficiarios"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-walk-border-strong bg-walk-surface px-3.5 text-xs font-semibold text-walk-ink hover:bg-walk-surface-alt transition-colors"
          >
            <Users className="h-3.5 w-3.5" /> Gerir destinatários
          </Link>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadData()}
            aria-label="Atualizar contas e histórico"
            className="h-9 w-9 p-0"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
            />
          </Button>
        </div>
      </div>

      {loadError && (
        <AlertBanner
          tone="danger"
          title="Erro ao carregar dados de transferência"
          description={loadError}
          action={
            <Button size="sm" variant="outline" onClick={() => void loadData()}>
              Tentar novamente
            </Button>
          }
        />
      )}

      {loading && accounts.length === 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Skeleton className="lg:col-span-7 h-[480px] rounded-2xl" />
          <Skeleton className="lg:col-span-5 h-[360px] rounded-2xl" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Main 4-stage Transfer Flow */}
          <div className="lg:col-span-7">
            <TransferFlow
              accounts={accounts}
              beneficiaries={beneficiaries}
              recentTransfers={recentTransfers}
              dailyTransferLimitMinor={user.dailyTransferLimitMinor}
              hideBalances={hideBalances}
              initialAccountId={initialAccountId}
              initialBeneficiaryId={initialBenId}
              onSessionExpired={markSessionExpired}
              onCompleted={async () => {
                notifyFinancialMutation();
                await loadData();
              }}
              onOpenTransactionDetail={(txId) => setSelectedTxId(txId)}
            />
          </div>

          {/* Synchronized Recent Transfers History */}
          <Card padding="none" className="lg:col-span-5 overflow-hidden">
            <div className="px-5 py-4 border-b border-walk-border flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-walk-ink">
                  Histórico de transferências
                </h2>
                <p className="text-xs text-walk-ink-muted">
                  Atualizado automaticamente após cada operação
                </p>
              </div>
              <Link
                href="/app/movimentos"
                className="text-xs font-semibold text-walk-green-text hover:underline shrink-0"
              >
                Ver tudo
              </Link>
            </div>

            {recentTransfers.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={<Send className="h-5 w-5" />}
                  title="Sem transferências registadas"
                  description="As transferências confirmadas ou pendentes surgirão imediatamente aqui."
                />
              </div>
            ) : (
              <div className="divide-y divide-walk-border">
                {recentTransfers.map((tx) => (
                  <TransactionListItem
                    key={tx.id}
                    tx={tx}
                    hideBalances={hideBalances}
                    onSelect={(id) => setSelectedTxId(id)}
                  />
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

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

export default function TransferenciasPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <TransferenciasInner />
    </Suspense>
  );
}
