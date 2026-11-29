"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  FileText,
  Lock,
  Send,
  Users,
} from "lucide-react";
import { useAppContext } from "@/components/app/AppContext";
import { TransactionDetailModal } from "@/components/app/TransactionDetailModal";
import { CurrencyBadge } from "@/components/brand/CurrencyBadge";
import {
  AlertBanner,
  Button,
  Card,
  Input,
  Skeleton,
  StatusBadge,
} from "@/components/ui/primitives";
import {
  calculateBpsFeeMinor,
  formatMinorMoney,
  parseMoneyInputToMinor,
} from "@/lib/money";
import { formatDatePt, getInitials } from "@/lib/utils";
import type {
  AccountSummary,
  BeneficiaryRecord,
  TransactionRecord,
} from "@/lib/types";

interface TransferOutcome {
  transactionId: string;
  reference: string;
  status: string;
  uncertainTimeout?: boolean;
  message: string;
  amountMinor: number;
  feeMinor: number;
  currency: AccountSummary["currency"];
  counterpartyName: string;
  replayedFromIdempotency: boolean;
}

function TransferenciasInner() {
  const searchParams = useSearchParams();
  const initialAccountId = searchParams.get("accountId") || "";
  const initialBenId = searchParams.get("beneficiaryId") || "";
  const { hideBalances } = useAppContext();

  const [accounts, setAccounts] = useState<AccountSummary[]>([]);
  const [beneficiaries, setBeneficiaries] = useState<BeneficiaryRecord[]>([]);
  const [recentTransfers, setRecentTransfers] = useState<TransactionRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [step, setStep] = useState<"form" | "review" | "done">("form");
  const [kind, setKind] = useState<"beneficiary" | "own_account">("beneficiary");
  const [fromAccountId, setFromAccountId] = useState(initialAccountId);
  const [toAccountId, setToAccountId] = useState("");
  const [beneficiaryId, setBeneficiaryId] = useState(initialBenId);
  const [amountInput, setAmountInput] = useState("250,00");
  const [description, setDescription] = useState("Pagamento");
  const [demoScenario, setDemoScenario] = useState<
    "success" | "pending" | "timeout_reconcile" | "fail"
  >("success");

  const [idempotencyKey, setIdempotencyKey] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<TransferOutcome | null>(null);
  const [selectedTxId, setSelectedTxId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [accRes, benRes, txRes] = await Promise.all([
        fetch("/api/accounts"),
        fetch("/api/beneficiaries"),
        fetch("/api/transactions?category=Transferências&pageSize=10"),
      ]);
      if (accRes.ok) {
        const a = await accRes.json();
        const list: AccountSummary[] = a.accounts || [];
        setAccounts(list);
        setFromAccountId((prev) => prev || list[0]?.id || "");
      }
      if (benRes.ok) {
        const b = await benRes.json();
        const list: BeneficiaryRecord[] = b.beneficiaries || [];
        setBeneficiaries(list);
        setBeneficiaryId((prev) => prev || list[0]?.id || "");
      }
      if (txRes.ok) {
        const t = await txRes.json();
        setRecentTransfers(t.items || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const fromAccount = accounts.find((a) => a.id === fromAccountId);
  const selectedBen = beneficiaries.find((b) => b.id === beneficiaryId);

  let parsedAmountMinor = 0;
  try {
    if (fromAccount && amountInput.trim()) {
      parsedAmountMinor = parseMoneyInputToMinor(amountInput, fromAccount.currency);
    }
  } catch {
    parsedAmountMinor = 0;
  }

  const estimatedFeeMinor = (() => {
    if (!fromAccount || parsedAmountMinor <= 0) return 0;
    if (kind === "own_account") return 0;
    if (
      fromAccount.currency === "EUR" &&
      (!selectedBen || selectedBen.country === "Portugal")
    ) {
      return 0;
    }
    return calculateBpsFeeMinor(parsedAmountMinor, 15, 50, "HALF_UP");
  })();

  const totalDebitMinor = parsedAmountMinor + estimatedFeeMinor;

  function goToReview() {
    setError(null);
    if (!fromAccount) {
      setError("Seleciona a conta de origem.");
      return;
    }
    if (parsedAmountMinor <= 0) {
      setError("Introduz um montante válido superior a zero.");
      return;
    }
    if (kind === "beneficiary" && !selectedBen) {
      setError("Seleciona ou adiciona um beneficiário.");
      return;
    }
    if (kind === "own_account") {
      const target = accounts.find((a) => a.id === toAccountId);
      if (!target || target.id === fromAccount.id) {
        setError("Seleciona uma conta própria de destino diferente.");
        return;
      }
      if (target.currency !== fromAccount.currency) {
        setError(
          "Para movimentar entre moedas próprias diferentes utiliza a área de Câmbio Multimoeda."
        );
        return;
      }
    }
    if (fromAccount.availableMinor < totalDebitMinor) {
      setError("Saldo disponível insuficiente na conta selecionada.");
      return;
    }

    setIdempotencyKey(crypto.randomUUID());
    setStep("review");
  }

  async function confirmTransfer() {
    if (!fromAccount) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/transfers", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey || crypto.randomUUID(),
        },
        body: JSON.stringify({
          kind,
          fromAccountId: fromAccount.id,
          toAccountId: kind === "own_account" ? toAccountId : undefined,
          beneficiaryId: kind === "beneficiary" ? beneficiaryId : undefined,
          amountMinor: parsedAmountMinor,
          description,
          demoScenario,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Transferência recusada pelo servidor.");
        return;
      }
      setOutcome(data.result);
      setStep("done");
      await loadData();
    } catch {
      setError("Erro de comunicação. Não reenvies sem verificar movimentos pendentes.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleQuickResolve(
    txId: string,
    action: "settle" | "cancel" | "fail"
  ) {
    const res = await fetch(`/api/transfers/${txId}/resolve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    if (res.ok) {
      const data = await res.json();
      setOutcome((prev) =>
        prev && prev.transactionId === txId
          ? { ...prev, status: data.status, message: data.message, uncertainTimeout: false }
          : prev
      );
      await loadData();
    }
  }

  if (loading && accounts.length === 0) {
    return <Skeleton className="h-96 w-full" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-walk-ink">
            Transferências
          </h1>
          <p className="text-sm text-walk-ink-secondary mt-0.5">
            Fluxo verificado com proteção por idempotência e estados honestos de
            liquidação.
          </p>
        </div>

        <Link
          href="/app/beneficiarios"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-walk-border-strong bg-white px-3.5 text-xs font-semibold text-walk-ink hover:bg-walk-surface-alt"
        >
          <Users className="h-3.5 w-3.5" /> Gerir beneficiários
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Flow Card */}
        <Card className="lg:col-span-7 p-6 space-y-5">
          {error && (
            <AlertBanner tone="danger" title="Validação de transferência" description={error} />
          )}

          {/* STEP 1: FORM */}
          {step === "form" && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-walk-surface-alt p-1 border border-walk-border">
                <button
                  type="button"
                  onClick={() => setKind("beneficiary")}
                  className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                    kind === "beneficiary"
                      ? "bg-walk-forest text-white"
                      : "text-walk-ink-secondary hover:text-walk-ink"
                  }`}
                >
                  Para beneficiário
                </button>
                <button
                  type="button"
                  onClick={() => setKind("own_account")}
                  className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                    kind === "own_account"
                      ? "bg-walk-forest text-white"
                      : "text-walk-ink-secondary hover:text-walk-ink"
                  }`}
                >
                  Entre contas próprias
                </button>
              </div>

              {/* Source Account */}
              <div className="space-y-1.5">
                <label
                  htmlFor="trf-from"
                  className="block text-xs font-semibold uppercase tracking-wider text-walk-ink-secondary"
                >
                  Conta de origem
                </label>
                <select
                  id="trf-from"
                  value={fromAccountId}
                  onChange={(e) => setFromAccountId(e.target.value)}
                  className="w-full h-11 rounded-xl border border-walk-border-strong bg-white px-3.5 text-sm font-medium text-walk-ink"
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.currency} · Disponível:{" "}
                      {formatMinorMoney(acc.availableMinor, acc.currency, {
                        masked: hideBalances,
                      })}
                    </option>
                  ))}
                </select>
              </div>

              {/* Beneficiary or Own Account Destination */}
              {kind === "beneficiary" ? (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="trf-ben"
                      className="text-xs font-semibold uppercase tracking-wider text-walk-ink-secondary"
                    >
                      Beneficiário
                    </label>
                    <Link
                      href="/app/beneficiarios"
                      className="text-xs font-semibold text-walk-green hover:underline"
                    >
                      + Novo beneficiário
                    </Link>
                  </div>

                  {beneficiaries.length === 0 ? (
                    <AlertBanner
                      tone="info"
                      title="Sem beneficiários registados"
                      description="Adiciona um beneficiário primeiro para enviar transferências."
                      action={
                        <Link
                          href="/app/beneficiarios"
                          className="text-xs font-bold underline"
                        >
                          Adicionar →
                        </Link>
                      }
                    />
                  ) : (
                    <select
                      id="trf-ben"
                      value={beneficiaryId}
                      onChange={(e) => setBeneficiaryId(e.target.value)}
                      className="w-full h-11 rounded-xl border border-walk-border-strong bg-white px-3.5 text-sm font-medium text-walk-ink"
                    >
                      {beneficiaries.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name} — {b.bankName} ({b.currency} · {b.country})
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              ) : (
                <div className="space-y-1.5">
                  <label
                    htmlFor="trf-to"
                    className="block text-xs font-semibold uppercase tracking-wider text-walk-ink-secondary"
                  >
                    Conta própria de destino
                  </label>
                  <select
                    id="trf-to"
                    value={toAccountId}
                    onChange={(e) => setToAccountId(e.target.value)}
                    className="w-full h-11 rounded-xl border border-walk-border-strong bg-white px-3.5 text-sm font-medium text-walk-ink"
                  >
                    <option value="">Selecionar conta de destino...</option>
                    {accounts
                      .filter((a) => a.id !== fromAccountId)
                      .map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.currency} · {acc.accountNumber}
                        </option>
                      ))}
                  </select>
                  <p className="text-[11px] text-walk-ink-muted">
                    Para transferir entre moedas diferentes (ex. EUR → MZN), usa o{" "}
                    <Link href="/app/cambio" className="text-walk-green underline font-semibold">
                      Câmbio Multimoeda
                    </Link>
                    .
                  </p>
                </div>
              )}

              {/* Amount */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label={`Montante (${fromAccount?.currency || "EUR"})`}
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  inputMode="decimal"
                  placeholder="250,00"
                  hint={
                    fromAccount
                      ? `Disponível: ${formatMinorMoney(fromAccount.availableMinor, fromAccount.currency, { masked: hideBalances })}`
                      : undefined
                  }
                />
                <Input
                  label="Descrição (opcional)"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={140}
                  placeholder="Ex. Pagamento de serviços"
                />
              </div>

              {/* Isolated Demo Test Scenario Selector */}
              <div className="rounded-2xl border border-walk-border bg-walk-surface-alt p-4 space-y-2">
                <label
                  htmlFor="demo-scenario"
                  className="block text-xs font-bold text-walk-ink"
                >
                  Cenário de simulação (Modo Demo)
                </label>
                <select
                  id="demo-scenario"
                  value={demoScenario}
                  onChange={(e) =>
                    setDemoScenario(
                      e.target.value as
                        | "success"
                        | "pending"
                        | "timeout_reconcile"
                        | "fail"
                    )
                  }
                  className="w-full h-10 rounded-xl border border-walk-border-strong bg-white px-3 text-xs font-medium text-walk-ink"
                >
                  <option value="success">
                    Sucesso normal — liquidação atómica no ledger
                  </option>
                  <option value="pending">
                    Estado Pendente — reserva saldo e permite reconciliar ou cancelar
                  </option>
                  <option value="timeout_reconcile">
                    Timeout simulado — estado desconhecido (requer reconciliação)
                  </option>
                  <option value="fail">
                    Falha de liquidação — sem débito no saldo
                  </option>
                </select>
              </div>

              <Button type="button" onClick={goToReview} className="w-full">
                Continuar para revisão
              </Button>
            </div>
          )}

          {/* STEP 2: REVIEW & CONFIRM (Echoes image-2.png Confirmar transferência!) */}
          {step === "review" && fromAccount && (
            <div className="space-y-5">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setStep("form")}
                  className="rounded-lg p-1.5 text-walk-ink-muted hover:bg-walk-surface-alt"
                  aria-label="Voltar"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
                <div>
                  <h2 className="text-xl font-extrabold text-walk-ink">
                    Confirmar transferência
                  </h2>
                  <p className="text-xs text-walk-ink-secondary">
                    Revê cuidadosamente todos os valores antes de confirmar.
                  </p>
                </div>
              </div>

              {selectedBen && kind === "beneficiary" && (
                <div className="rounded-2xl border border-walk-border bg-walk-surface-alt p-4 flex items-center gap-3.5">
                  <span className="h-11 w-11 rounded-full bg-walk-green-soft text-walk-forest font-bold text-sm flex items-center justify-center">
                    {getInitials(selectedBen.name)}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-walk-ink">
                      {selectedBen.name}
                    </p>
                    <p className="text-xs text-walk-ink-muted truncate">
                      {selectedBen.bankName} · {selectedBen.accountIdentifier}
                    </p>
                  </div>
                </div>
              )}

              <dl className="rounded-2xl border border-walk-border divide-y divide-walk-border text-sm">
                <div className="p-4 flex justify-between">
                  <dt className="text-walk-ink-secondary">Conta de origem</dt>
                  <dd className="flex items-center gap-2 font-semibold text-walk-ink">
                    <CurrencyBadge currency={fromAccount.currency} size="sm" />
                    {fromAccount.currency}
                  </dd>
                </div>
                <div className="p-4 flex justify-between">
                  <dt className="text-walk-ink-secondary">Montante</dt>
                  <dd className="font-mono font-bold tabular-nums text-walk-ink">
                    {formatMinorMoney(parsedAmountMinor, fromAccount.currency)}
                  </dd>
                </div>
                <div className="p-4 flex justify-between">
                  <dt className="text-walk-ink-secondary">Comissão</dt>
                  <dd className="font-mono font-semibold tabular-nums text-walk-ink">
                    {formatMinorMoney(estimatedFeeMinor, fromAccount.currency)}
                  </dd>
                </div>
                <div className="p-4 flex justify-between bg-walk-surface-alt/70 font-bold">
                  <dt className="text-walk-ink">Total a debitar</dt>
                  <dd className="font-mono text-base tabular-nums text-walk-forest">
                    {formatMinorMoney(totalDebitMinor, fromAccount.currency)}
                  </dd>
                </div>
              </dl>

              <div className="rounded-xl border border-walk-green/25 bg-walk-green-soft/50 p-3.5 flex items-center gap-2.5 text-xs text-walk-forest">
                <Lock className="h-4 w-4 shrink-0" />
                <div>
                  <p className="font-bold">Operação protegida e idempotente (Modo Demo)</p>
                  <p className="font-mono text-[10px] opacity-80">
                    Idempotency-Key: {idempotencyKey}
                  </p>
                </div>
              </div>

              <div className="flex gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStep("form")}
                  className="flex-1"
                >
                  Alterar dados
                </Button>
                <Button
                  type="button"
                  loading={submitting}
                  onClick={() => void confirmTransfer()}
                  className="flex-1"
                >
                  <Send className="h-4 w-4" /> Confirmar
                </Button>
              </div>
            </div>
          )}

          {/* STEP 3: RESULT */}
          {step === "done" && outcome && (
            <div className="space-y-5 text-center py-2">
              <div
                className={`mx-auto h-14 w-14 rounded-2xl flex items-center justify-center ${
                  outcome.status === "completed"
                    ? "bg-walk-green-soft text-walk-green"
                    : outcome.status === "pending"
                      ? "bg-walk-warning-bg text-walk-warning"
                      : "bg-walk-danger-bg text-walk-danger"
                }`}
              >
                {outcome.status === "completed" ? (
                  <CheckCircle2 className="h-8 w-8" />
                ) : outcome.status === "pending" ? (
                  <Clock className="h-8 w-8" />
                ) : (
                  <AlertTriangle className="h-8 w-8" />
                )}
              </div>

              <div className="space-y-1">
                <h2 className="text-xl font-extrabold text-walk-ink">
                  {outcome.status === "completed"
                    ? "Transferência concluída"
                    : outcome.uncertainTimeout
                      ? "Timeout simulado — estado pendente"
                      : outcome.status === "pending"
                        ? "Transferência pendente"
                        : "Transferência não concluída"}
                </h2>
                <p className="font-mono text-sm font-bold text-walk-forest">
                  {formatMinorMoney(outcome.amountMinor, outcome.currency)} →{" "}
                  {outcome.counterpartyName}
                </p>
                <p className="text-xs text-walk-ink-secondary max-w-md mx-auto leading-relaxed pt-1">
                  {outcome.message}
                </p>
                <p className="text-[11px] font-mono text-walk-ink-muted pt-1">
                  Referência: {outcome.reference}
                </p>
              </div>

              {outcome.status === "pending" && (
                <div className="flex flex-wrap justify-center gap-2 pt-2">
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() =>
                      void handleQuickResolve(outcome.transactionId, "settle")
                    }
                  >
                    Reconciliar (Liquidar)
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      void handleQuickResolve(outcome.transactionId, "cancel")
                    }
                  >
                    Cancelar pendente
                  </Button>
                </div>
              )}

              <div className="flex flex-wrap justify-center gap-2 pt-3 border-t border-walk-border">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setSelectedTxId(outcome.transactionId)}
                >
                  <FileText className="h-4 w-4" /> Ver recibo e ledger
                </Button>
                <Button
                  size="sm"
                  variant="forest"
                  onClick={() => {
                    setOutcome(null);
                    setStep("form");
                  }}
                >
                  Nova transferência
                </Button>
              </div>
            </div>
          )}
        </Card>

        {/* Recent Transfers Sidebar */}
        <Card className="lg:col-span-5 p-6 space-y-4">
          <h2 className="text-base font-bold text-walk-ink">
            Histórico de transferências
          </h2>
          {recentTransfers.length === 0 ? (
            <p className="text-xs text-walk-ink-muted">
              Ainda não efetuaste transferências nesta conta.
            </p>
          ) : (
            <ul className="divide-y divide-walk-border">
              {recentTransfers.map((tx) => (
                <li key={tx.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedTxId(tx.id)}
                    className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-walk-surface-alt/60 rounded-xl px-2 -mx-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-walk-ink">
                        {tx.counterpartyName}
                      </p>
                      <p className="text-[11px] text-walk-ink-muted">
                        {formatDatePt(tx.createdAt)} · {tx.reference}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono text-xs font-bold tabular-nums text-walk-ink">
                        {formatMinorMoney(
                          tx.direction === "debit" ? -tx.amountMinor : tx.amountMinor,
                          tx.currency,
                          { signed: true, masked: hideBalances }
                        )}
                      </p>
                      {tx.status !== "completed" && (
                        <StatusBadge
                          tone={tx.status === "pending" ? "warning" : "danger"}
                          className="mt-1 text-[10px]"
                        >
                          {tx.status}
                        </StatusBadge>
                      )}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <TransactionDetailModal
        transactionId={selectedTxId}
        onClose={() => setSelectedTxId(null)}
        onUpdated={() => void loadData()}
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
