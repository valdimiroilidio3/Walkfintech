"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAppContext } from "@/components/app/AppContext";
import { TransactionDetailModal } from "@/components/app/TransactionDetailModal";
import { TransferFlow } from "@/components/app/TransferFlow";
import { AlertBanner, Button, Skeleton } from "@/components/ui/primitives";
import { fetchJsonWithTimeout } from "@/lib/wallet-helpers";
import type {
  AccountSummary,
  BeneficiaryRecord,
  TransactionRecord,
} from "@/lib/types";

function TransferenciasInner() {
  const router = useRouter();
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
    <div className="volt-pay mx-auto min-h-[100dvh] w-full max-w-[520px] bg-volt-canvas pt-[env(safe-area-inset-top)] text-volt-ink">
      {loadError && (
        <div className="px-5 pt-4">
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
        </div>
      )}

      {loading && accounts.length === 0 ? (
        <div className="p-5">
          <Skeleton className="h-[70vh] w-full rounded-3xl" />
        </div>
      ) : (
        <TransferFlow
          fullscreen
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
          onClose={() => router.push("/app")}
        />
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
