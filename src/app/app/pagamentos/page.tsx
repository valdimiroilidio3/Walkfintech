"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Lock,
  Receipt,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { useAppContext } from "@/components/app/AppContext";
import { PaymentReceiptView } from "@/components/app/PaymentReceiptView";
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
  StatusBadge,
} from "@/components/ui/primitives";
import { formatMinorMoney } from "@/lib/money";
import { formatDatePt } from "@/lib/utils";
import {
  fetchJsonWithTimeout,
  validateServicePaymentDraft,
} from "@/lib/wallet-helpers";
import {
  EXPENSE_CATEGORIES,
  type AccountSummary,
  type CurrencyCode,
  type ScheduledPaymentRecord,
  type TransactionCategory,
} from "@/lib/types";

interface ServicePaymentOutcome {
  mode: "now" | "scheduled";
  id: string;
  reference: string;
  status: string;
  replayedFromIdempotency?: boolean;
  amountMinor: number;
  currency: CurrencyCode;
  merchantName: string;
  serviceRef: string;
  createdAt: string;
}

const STEP_LABELS = [
  "1. Preparar",
  "2. Rever",
  "3. Confirmar",
  "4. Recibo",
] as const;

export default function PagamentosPage() {
  const {
    hideBalances,
    dataVersion,
    setIsSyncing,
    markSynced,
    markSessionExpired,
    notifyFinancialMutation,
  } = useAppContext();

  const [accounts, setAccounts] = useState<AccountSummary[]>([]);
  const [scheduled, setScheduled] = useState<ScheduledPaymentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // 4-step payment form state
  const [step, setStep] = useState<"prepare" | "review" | "receipt">("prepare");
  const [accountId, setAccountId] = useState("");
  const [merchantName, setMerchantName] = useState("");
  const [serviceRef, setServiceRef] = useState("");
  const [category, setCategory] = useState<TransactionCategory>("Habitação");
  const [amountInput, setAmountInput] = useState("");
  const [scheduleMode, setScheduleMode] = useState<"now" | "scheduled">("now");
  const [frequency, setFrequency] = useState<"once" | "monthly">("monthly");
  const [nextRunAt, setNextRunAt] = useState("");

  const [idempotencyKey, setIdempotencyKey] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uncertainState, setUncertainState] = useState<{
    message: string;
    checkedNotFound?: boolean;
  } | null>(null);
  const [outcome, setOutcome] = useState<ServicePaymentOutcome | null>(null);
  const [selectedTxId, setSelectedTxId] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] =
    useState<ScheduledPaymentRecord | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  // Synchronous double-click lock
  const inFlightRef = useRef(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    setIsSyncing(true);

    const [accRes, payRes] = await Promise.all([
      fetchJsonWithTimeout<{ accounts?: AccountSummary[] }>("/api/accounts"),
      fetchJsonWithTimeout<{ scheduled?: ScheduledPaymentRecord[] }>(
        "/api/payments"
      ),
    ]);

    if (
      (!accRes.ok && accRes.sessionExpired) ||
      (!payRes.ok && payRes.sessionExpired)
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

    const list = Array.isArray(accRes.data.accounts)
      ? accRes.data.accounts
      : [];
    setAccounts(list);
    setAccountId((prev) =>
      prev && list.some((a) => a.id === prev) ? prev : list[0]?.id || ""
    );

    if (payRes.ok) {
      setScheduled(
        Array.isArray(payRes.data.scheduled) ? payRes.data.scheduled : []
      );
    }

    setLoading(false);
    markSynced();
  }, [markSessionExpired, markSynced, setIsSyncing]);

  useEffect(() => {
    void loadData();
  }, [loadData, dataVersion]);

  const activeAcc = accounts.find((a) => a.id === accountId) ?? accounts[0];

  const liveValidation = useMemo(
    () =>
      validateServicePaymentDraft({
        account: activeAcc,
        merchantName,
        serviceRef,
        amountInput,
        scheduleMode,
        nextRunAt,
      }),
    [activeAcc, merchantName, serviceRef, amountInput, scheduleMode, nextRunAt]
  );

  const activeStepIdx =
    step === "prepare" ? 0 : step === "review" ? (submitting ? 2 : 1) : 3;

  function handleProceedToReview() {
    setError(null);
    setUncertainState(null);
    if (!liveValidation.valid) {
      setFieldErrors(liveValidation.fieldErrors);
      setError(liveValidation.generalError ?? "Revê os dados do pagamento.");
      return;
    }
    setFieldErrors({});
    setIdempotencyKey(
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `wlk-pay-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
    );
    setStep("review");
  }

  async function handleConfirmPayment() {
    if (inFlightRef.current || submitting || !activeAcc) return;

    inFlightRef.current = true;
    setSubmitting(true);
    setError(null);
    setUncertainState(null);

    const activeKey =
      idempotencyKey ||
      `wlk-pay-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    if (!idempotencyKey) setIdempotencyKey(activeKey);

    try {
      const res = await fetchJsonWithTimeout<{
        result: {
          mode: "now" | "scheduled";
          id: string;
          reference: string;
          status: string;
        };
      }>("/api/payments", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": activeKey,
        },
        body: JSON.stringify({
          accountId: activeAcc.id,
          merchantName: merchantName.trim(),
          serviceRef: serviceRef.trim(),
          category,
          amountMinor: liveValidation.amountMinor,
          scheduleMode,
          frequency,
          nextRunAt: nextRunAt || undefined,
        }),
      });

      if (!res.ok) {
        if (res.sessionExpired) {
          markSessionExpired();
          setError(res.error);
          return;
        }
        if (res.isTimeout || res.isNetworkError) {
          setUncertainState({ message: res.error });
          return;
        }
        setError(res.error);
        return;
      }

      setOutcome({
        ...res.data.result,
        amountMinor: liveValidation.amountMinor,
        currency: activeAcc.currency,
        merchantName: merchantName.trim(),
        serviceRef: serviceRef.trim(),
        createdAt: new Date().toISOString(),
      });
      setStep("receipt");
      notifyFinancialMutation();
      await loadData();
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  }

  async function handleCheckPaymentStatus() {
    if (!idempotencyKey || checkingStatus || !activeAcc) return;
    setCheckingStatus(true);
    setError(null);
    try {
      const res = await fetchJsonWithTimeout<{
        found: boolean;
        result: {
          mode: "now" | "scheduled";
          id: string;
          reference: string;
          status: string;
          replayedFromIdempotency?: boolean;
        } | null;
      }>(`/api/payments?idempotencyKey=${encodeURIComponent(idempotencyKey)}`);

      if (!res.ok) {
        if (res.sessionExpired) markSessionExpired();
        setError(res.error);
        return;
      }

      if (res.data.found && res.data.result) {
        setUncertainState(null);
        setOutcome({
          ...res.data.result,
          amountMinor: liveValidation.amountMinor,
          currency: activeAcc.currency,
          merchantName: merchantName.trim(),
          serviceRef: serviceRef.trim(),
          createdAt: new Date().toISOString(),
        });
        setStep("receipt");
        notifyFinancialMutation();
        await loadData();
      } else {
        setUncertainState({
          checkedNotFound: true,
          message:
            "O servidor confirmou que nenhum pagamento foi registado com esta chave de idempotência. Podes confirmar novamente com segurança.",
        });
      }
    } finally {
      setCheckingStatus(false);
    }
  }

  async function handleConfirmCancelScheduled() {
    if (!cancelTarget) return;
    setCancellingId(cancelTarget.id);
    const res = await fetchJsonWithTimeout(
      `/api/payments/${encodeURIComponent(cancelTarget.id)}`,
      { method: "DELETE" }
    );
    setCancellingId(null);
    setCancelTarget(null);
    if (!res.ok) {
      if (res.sessionExpired) markSessionExpired();
      else setError(res.error);
      return;
    }
    notifyFinancialMutation();
    await loadData();
  }

  function resetPaymentForm() {
    setOutcome(null);
    setUncertainState(null);
    setError(null);
    setFieldErrors({});
    setMerchantName("");
    setServiceRef("");
    setAmountInput("");
    setIdempotencyKey("");
    setStep("prepare");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-[1.75rem] font-bold tracking-tight text-walk-ink">
            Pagamentos
          </h1>
          <p className="text-xs sm:text-sm text-walk-ink-secondary">
            Revisão detalhada, confirmação explícita e comprovativo no ledger.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => void loadData()}
          aria-label="Atualizar pagamentos"
          className="h-9 w-9 p-0 self-start sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
        </Button>
      </div>

      {loadError && (
        <AlertBanner
          tone="danger"
          title="Erro ao carregar pagamentos"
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
          <Skeleton className="lg:col-span-6 h-[440px] rounded-2xl" />
          <Skeleton className="lg:col-span-6 h-[320px] rounded-2xl" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Dedicated Payment Vault Theme with Big Progress Number */}
          <div
            data-theme-scope="payment"
            className="lg:col-span-6 walk-payment-theme overflow-hidden shadow-walk-sm"
          >
            <div className="bg-[var(--pay-header)] text-[var(--pay-header-ink)] px-5 sm:px-6 py-5 space-y-4">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <p className="font-mono text-3xl sm:text-4xl font-bold tracking-tight tabular-nums leading-none">
                    {activeStepIdx + 1}/4
                  </p>
                  <p className="mt-1.5 text-xs text-[#EEF2EF]/70">
                    {STEP_LABELS[activeStepIdx]?.replace(/^\d+\.\s*/, "")} pagamento
                  </p>
                </div>
                {activeAcc && (
                  <div className="text-right">
                    <p className="font-mono text-sm font-semibold tabular-nums text-[#EEF2EF]">
                      {formatMinorMoney(
                        activeAcc.availableMinor,
                        activeAcc.currency,
                        { masked: hideBalances }
                      )}
                    </p>
                    <p className="text-[11px] text-[#EEF2EF]/60">
                      Disponível em {activeAcc.currency}
                    </p>
                  </div>
                )}
              </div>

              <ol
                className="grid grid-cols-4 gap-2"
                aria-label="Etapas do pagamento"
              >
                {STEP_LABELS.map((label, idx) => (
                  <li key={label} className="space-y-1.5">
                    <div
                      className={`h-1 rounded-full transition-colors ${
                        idx <= activeStepIdx ? "bg-[#EEF2EF]" : "bg-[#EEF2EF]/20"
                      }`}
                    />
                    <p
                      className={`text-[11px] font-medium truncate ${
                        idx === activeStepIdx
                          ? "text-[#EEF2EF]"
                          : idx < activeStepIdx
                            ? "text-[#EEF2EF]/75"
                            : "text-[#EEF2EF]/45"
                      }`}
                    >
                      {label}
                    </p>
                  </li>
                ))}
              </ol>
            </div>

            <div className="bg-[var(--pay-surface)] p-5 sm:p-6 space-y-5">
            {error && (
              <AlertBanner
                tone="danger"
                title="Validação do pagamento"
                description={error}
              />
            )}

            <AnimatePresence mode="wait" initial={false}>
              {/* ETAPA A: PREPARAÇÃO */}
              {step === "prepare" && (
                <motion.div
                  key="pay-prepare"
                  initial={{ opacity: 0.4, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0.4, x: 6 }}
                  transition={{ duration: 0.16, ease: "easeOut" }}
                  className="space-y-4"
                >
                  <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[var(--pay-recessed)] p-1 border border-walk-border">
                    <button
                      type="button"
                      onClick={() => setScheduleMode("now")}
                      className={`rounded-xl py-2.5 text-xs font-semibold transition-all ${
                        scheduleMode === "now"
                          ? "bg-walk-ink text-walk-canvas shadow-walk-xs"
                          : "text-walk-ink-secondary hover:text-walk-ink"
                      }`}
                    >
                      Pagar agora
                    </button>
                    <button
                      type="button"
                      onClick={() => setScheduleMode("scheduled")}
                      className={`rounded-xl py-2.5 text-xs font-semibold transition-all ${
                        scheduleMode === "scheduled"
                          ? "bg-walk-ink text-walk-canvas shadow-walk-xs"
                          : "text-walk-ink-secondary hover:text-walk-ink"
                      }`}
                    >
                      Agendar pagamento
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="pay-account"
                      className="block text-xs font-semibold tracking-wide text-walk-ink-secondary"
                    >
                      Conta de origem
                    </label>
                    <select
                      id="pay-account"
                      value={accountId}
                      onChange={(e) => setAccountId(e.target.value)}
                      className="w-full h-11 rounded-xl border border-walk-border-strong bg-walk-surface-elevated px-3.5 text-sm font-medium text-walk-ink focus:border-walk-green focus:outline-none focus:ring-2 focus:ring-walk-green/20"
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
                    id="pay-merchant"
                    label="Entidade / Comerciante"
                    required
                    value={merchantName}
                    onChange={(e) => {
                      setMerchantName(e.target.value);
                      setFieldErrors((p) => ({ ...p, merchantName: "" }));
                    }}
                    placeholder="Ex. EDP Comercial, Águas, Telecom"
                    error={fieldErrors.merchantName}
                  />

                  <Input
                    id="pay-reference"
                    label="Referência de serviço"
                    required
                    value={serviceRef}
                    onChange={(e) => {
                      setServiceRef(e.target.value);
                      setFieldErrors((p) => ({ ...p, serviceRef: "" }));
                    }}
                    placeholder="Ex. ENT 20174 · REF 123 456 789"
                    error={fieldErrors.serviceRef}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Input
                      id="pay-amount"
                      label={`Montante (${activeAcc?.currency || "EUR"})`}
                      required
                      inputMode="decimal"
                      value={amountInput}
                      onChange={(e) => {
                        setAmountInput(e.target.value);
                        setFieldErrors((p) => ({ ...p, amount: "" }));
                      }}
                      placeholder="0,00"
                      error={fieldErrors.amount}
                      hint={
                        activeAcc
                          ? `Disponível: ${formatMinorMoney(activeAcc.availableMinor, activeAcc.currency, { masked: hideBalances })}`
                          : undefined
                      }
                    />
                    <div className="space-y-1.5">
                      <label
                        htmlFor="pay-category"
                        className="block text-xs font-semibold tracking-wide text-walk-ink-secondary"
                      >
                        Categoria
                      </label>
                      <select
                        id="pay-category"
                        value={category}
                        onChange={(e) =>
                          setCategory(e.target.value as TransactionCategory)
                        }
                        className="w-full h-11 rounded-xl border border-walk-border-strong bg-walk-surface-elevated px-3 text-sm text-walk-ink focus:border-walk-green focus:outline-none focus:ring-2 focus:ring-walk-green/20"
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
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label
                          htmlFor="pay-frequency"
                          className="block text-xs font-semibold tracking-wide text-walk-ink-secondary"
                        >
                          Frequência
                        </label>
                        <select
                          id="pay-frequency"
                          value={frequency}
                          onChange={(e) =>
                            setFrequency(e.target.value as "once" | "monthly")
                          }
                          className="w-full h-11 rounded-xl border border-walk-border-strong bg-walk-surface-elevated px-3 text-sm text-walk-ink"
                        >
                          <option value="once">Único</option>
                          <option value="monthly">Mensal</option>
                        </select>
                      </div>
                      <Input
                        id="pay-next-run"
                        label="Data prevista"
                        type="date"
                        value={nextRunAt}
                        onChange={(e) => setNextRunAt(e.target.value)}
                        error={fieldErrors.nextRunAt}
                      />
                    </div>
                  )}

                  <Button
                    type="button"
                    size="lg"
                    fullWidth
                    onClick={handleProceedToReview}
                  >
                    Rever pagamento
                  </Button>
                </motion.div>
              )}

              {/* ETAPA B & C: REVISÃO E CONFIRMAÇÃO EXPLÍCITA */}
              {step === "review" && activeAcc && (
                <motion.div
                  key="pay-review"
                  initial={{ opacity: 0.4, x: 6 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0.4, x: -6 }}
                  transition={{ duration: 0.16, ease: "easeOut" }}
                  className="space-y-5"
                >
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => {
                        setError(null);
                        setUncertainState(null);
                        setStep("prepare");
                      }}
                      aria-label="Voltar para editar pagamento"
                      className="flex h-9 w-9 items-center justify-center rounded-xl border border-walk-border bg-walk-surface-alt text-walk-ink-secondary hover:text-walk-ink disabled:opacity-45"
                    >
                      <ArrowLeft className="h-4 w-4" />
                    </button>
                    <div>
                      <h2 className="text-lg font-extrabold text-walk-ink">
                        Confirmar pagamento
                      </h2>
                      <p className="text-xs text-walk-ink-secondary">
                        Verifica entidade, referência e valor antes de autorizar.
                      </p>
                    </div>
                  </div>

                  <dl className="rounded-2xl border border-walk-border divide-y divide-walk-border text-sm overflow-hidden">
                    <div className="px-4 py-3.5 flex items-center justify-between gap-4">
                      <dt className="text-walk-ink-secondary">Entidade</dt>
                      <dd className="font-bold text-walk-ink text-right">
                        {merchantName.trim()}
                      </dd>
                    </div>
                    <div className="px-4 py-3.5 flex items-center justify-between gap-4">
                      <dt className="text-walk-ink-secondary">Referência</dt>
                      <dd className="font-mono text-xs font-semibold text-walk-ink text-right">
                        {serviceRef.trim()}
                      </dd>
                    </div>
                    <div className="px-4 py-3.5 flex items-center justify-between gap-4">
                      <dt className="text-walk-ink-secondary">Conta de origem</dt>
                      <dd className="flex items-center gap-2 font-semibold text-walk-ink">
                        <CurrencyBadge currency={activeAcc.currency} size="sm" />
                        {activeAcc.currency}
                      </dd>
                    </div>
                    <div className="px-4 py-3.5 flex items-center justify-between gap-4">
                      <dt className="text-walk-ink-secondary">Execução</dt>
                      <dd className="font-medium text-walk-ink">
                        {scheduleMode === "now"
                          ? "Imediata (débito no ledger)"
                          : `Agendada (${frequency === "monthly" ? "Mensal" : "Único"})`}
                      </dd>
                    </div>
                    <div className="px-4 py-3.5 flex items-center justify-between gap-4">
                      <dt className="text-walk-ink-secondary">Comissão</dt>
                      <dd className="font-mono font-semibold text-walk-ink tabular-nums">
                        {formatMinorMoney(0, activeAcc.currency)}
                      </dd>
                    </div>
                    <div className="px-4 py-4 flex items-center justify-between gap-4 bg-walk-surface-alt/85">
                      <dt className="font-bold text-walk-ink">
                        {scheduleMode === "now"
                          ? "Total a debitar"
                          : "Montante agendado"}
                      </dt>
                      <dd className="font-mono text-lg font-extrabold text-walk-green-text tabular-nums">
                        {formatMinorMoney(
                          liveValidation.amountMinor,
                          activeAcc.currency
                        )}
                      </dd>
                    </div>
                  </dl>

                  <div className="rounded-xl border border-walk-green/25 bg-walk-green-soft/60 p-3.5 flex items-start gap-2.5 text-xs">
                    <Lock className="h-4 w-4 shrink-0 mt-0.5 text-walk-green-text" />
                    <div className="min-w-0">
                      <p className="font-bold text-walk-green-text">
                        Confirmação protegida por idempotência (Modo Demo)
                      </p>
                      <p className="font-mono text-[10px] text-walk-ink-secondary break-all mt-0.5">
                        Chave: {idempotencyKey}
                      </p>
                    </div>
                  </div>

                  {uncertainState && (
                    <div
                      role="alert"
                      className="rounded-2xl border border-amber-500/35 bg-walk-warning-bg p-4 space-y-3 text-xs"
                    >
                      <div className="flex items-start gap-2.5">
                        <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-walk-warning" />
                        <div className="space-y-1">
                          <p className="font-bold text-walk-warning">
                            {uncertainState.checkedNotFound
                              ? "Nenhum pagamento registado"
                              : "Resultado incerto — sem reenvio automático"}
                          </p>
                          <p className="text-walk-ink-secondary leading-relaxed">
                            {uncertainState.message}
                          </p>
                        </div>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        loading={checkingStatus}
                        onClick={() => void handleCheckPaymentStatus()}
                      >
                        <RefreshCw className="h-3.5 w-3.5" /> Verificar estado no
                        servidor
                      </Button>
                    </div>
                  )}

                  {submitting && (
                    <div
                      role="status"
                      aria-live="polite"
                      className="rounded-xl border border-walk-border bg-walk-surface-alt px-4 py-3 flex items-center gap-3 text-xs text-walk-ink-secondary"
                    >
                      <ShieldCheck className="h-4 w-4 text-walk-green-text animate-pulse shrink-0" />
                      <span>A registar pagamento no servidor WALK…</span>
                    </div>
                  )}

                  <div className="flex flex-col-reverse sm:flex-row gap-2.5">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={submitting}
                      onClick={() => {
                        setError(null);
                        setUncertainState(null);
                        setStep("prepare");
                      }}
                      className="flex-1"
                    >
                      Voltar e editar
                    </Button>
                    <Button
                      type="button"
                      size="lg"
                      loading={submitting}
                      disabled={
                        submitting ||
                        (Boolean(uncertainState) &&
                          !uncertainState?.checkedNotFound)
                      }
                      onClick={() => void handleConfirmPayment()}
                      className="flex-1"
                    >
                      <Receipt className="h-4 w-4" />
                      {scheduleMode === "now"
                        ? "Confirmar pagamento"
                        : "Confirmar agendamento"}
                    </Button>
                  </div>
                </motion.div>
              )}

              {/* ETAPA D: RECIBO */}
              {step === "receipt" && outcome && (
                <PaymentReceiptView
                  key="pay-receipt"
                  status={
                    outcome.mode === "scheduled" ? "scheduled" : "completed"
                  }
                  title={
                    outcome.mode === "scheduled"
                      ? "Pagamento agendado"
                      : "Pagamento confirmado"
                  }
                  message={
                    outcome.mode === "scheduled"
                      ? `Agendamento guardado para ${outcome.merchantName} (ref. ${outcome.serviceRef}).`
                      : `Pagamento concluído e lançado no ledger para ${outcome.merchantName}.`
                  }
                  reference={outcome.reference}
                  transactionId={outcome.mode === "now" ? outcome.id : undefined}
                  amountMinor={outcome.amountMinor}
                  currency={outcome.currency}
                  recipientName={`${outcome.merchantName} · ${outcome.serviceRef}`}
                  sourceAccountLabel={
                    activeAcc ? `Conta ${activeAcc.currency}` : undefined
                  }
                  createdAt={outcome.createdAt}
                  replayedFromIdempotency={outcome.replayedFromIdempotency}
                  onViewDetail={
                    outcome.mode === "now"
                      ? () => setSelectedTxId(outcome.id)
                      : undefined
                  }
                  onNewOperation={resetPaymentForm}
                  newOperationLabel="Novo pagamento"
                />
              )}
            </AnimatePresence>
            </div>
          </div>

          {/* Right: Scheduled Payments List */}
          <Card padding="md" className="lg:col-span-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-walk-ink">
                  Pagamentos agendados
                </h2>
                <p className="text-xs text-walk-ink-muted">
                  Compromissos únicos e recorrentes configurados na conta
                </p>
              </div>
              <StatusBadge tone="neutral">{scheduled.length}</StatusBadge>
            </div>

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
                        {item.serviceRef} ·{" "}
                        {item.frequency === "monthly" ? "Mensal" : "Único"} ·{" "}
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
                          onClick={() => setCancelTarget(item)}
                          aria-label={`Cancelar agendamento ${item.merchantName}`}
                          className="rounded-lg p-2 text-walk-ink-muted hover:bg-walk-danger-bg hover:text-walk-danger transition-colors"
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
      )}

      {/* Confirm Scheduled Cancellation Modal */}
      <Modal
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        size="sm"
        title="Cancelar pagamento agendado"
        description={
          cancelTarget
            ? `${cancelTarget.merchantName} · ${cancelTarget.serviceRef}`
            : undefined
        }
      >
        {cancelTarget && (
          <div className="space-y-4">
            <p className="text-xs text-walk-ink-secondary leading-relaxed">
              Tens a certeza de que pretendes cancelar este agendamento de{" "}
              <strong className="font-mono text-walk-ink">
                {formatMinorMoney(cancelTarget.amountMinor, cancelTarget.currency)}
              </strong>
              ? Nenhum valor será debitado na data prevista.
            </p>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCancelTarget(null)}
              >
                Manter agendamento
              </Button>
              <Button
                type="button"
                variant="danger"
                loading={cancellingId === cancelTarget.id}
                onClick={() => void handleConfirmCancelScheduled()}
              >
                Cancelar agendamento
              </Button>
            </div>
          </div>
        )}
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
