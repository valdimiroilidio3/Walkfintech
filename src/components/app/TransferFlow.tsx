"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronDown,
  Lock,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Users,
} from "lucide-react";
import { PaymentReceiptView } from "@/components/app/PaymentReceiptView";
import { AmountEntryView } from "@/components/app/transfers/AmountEntryView";
import { HoldToSendButton } from "@/components/app/transfers/HoldToSendButton";
import { CurrencyBadge } from "@/components/brand/CurrencyBadge";
import {
  AlertBanner,
  Button,
  Input,
  StatusBadge,
} from "@/components/ui/primitives";
import { formatMinorMoney } from "@/lib/money";
import { getInitials } from "@/lib/utils";
import {
  estimateTransferFeeClient,
  fetchJsonWithTimeout,
  filterBeneficiaries,
  getRecentBeneficiaries,
  validateTransferDraft,
} from "@/lib/wallet-helpers";
import type {
  AccountSummary,
  BeneficiaryRecord,
  CurrencyCode,
  TransactionRecord,
} from "@/lib/types";

export interface TransferOutcome {
  transactionId: string;
  reference: string;
  status: "completed" | "pending" | "failed" | "cancelled";
  uncertainTimeout?: boolean;
  message: string;
  amountMinor: number;
  feeMinor: number;
  currency: CurrencyCode;
  counterpartyName: string;
  replayedFromIdempotency: boolean;
  createdAt?: string;
}

export interface TransferFlowProps {
  accounts: AccountSummary[];
  beneficiaries: BeneficiaryRecord[];
  recentTransfers: TransactionRecord[];
  dailyTransferLimitMinor: number;
  hideBalances?: boolean;
  initialAccountId?: string;
  initialBeneficiaryId?: string;
  onSessionExpired?: () => void;
  onCompleted?: () => Promise<void> | void;
  onOpenTransactionDetail?: (transactionId: string) => void;
  requestTimeoutMs?: number;
}

const STEP_ITEMS = [
  { id: "amount", label: "Montante" },
  { id: "recipient", label: "Destinatário" },
  { id: "review", label: "Rever" },
  { id: "receipt", label: "Resultado" },
] as const;

export function TransferFlow({
  accounts,
  beneficiaries,
  recentTransfers,
  dailyTransferLimitMinor,
  hideBalances = false,
  initialAccountId = "",
  initialBeneficiaryId = "",
  onSessionExpired,
  onCompleted,
  onOpenTransactionDetail,
  requestTimeoutMs = 15_000,
}: TransferFlowProps) {
  const [step, setStep] = useState<"amount" | "recipient" | "review" | "receipt">("amount");
  const [kind, setKind] = useState<"beneficiary" | "own_account">("beneficiary");
  const [fromAccountId, setFromAccountId] = useState<string>(
    initialAccountId || accounts[0]?.id || ""
  );
  const [toAccountId, setToAccountId] = useState<string>("");
  const [beneficiaryId, setBeneficiaryId] = useState<string>(
    initialBeneficiaryId || beneficiaries[0]?.id || ""
  );
  const [recipientQuery, setRecipientQuery] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [description, setDescription] = useState("");
  const [demoScenario, setDemoScenario] = useState<
    "success" | "pending" | "timeout_reconcile" | "fail"
  >("success");
  const [showDemoOptions, setShowDemoOptions] = useState(false);

  const [idempotencyKey, setIdempotencyKey] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [uncertainState, setUncertainState] = useState<{
    message: string;
    isTimeout: boolean;
    checkedNotFound?: boolean;
  } | null>(null);
  const [outcome, setOutcome] = useState<TransferOutcome | null>(null);

  // Synchronous ref guard prevents rapid double-click submissions before React re-renders
  const inFlightRef = useRef(false);

  const effectiveFromId =
    accounts.some((a) => a.id === fromAccountId)
      ? fromAccountId
      : accounts[0]?.id || "";
  const fromAccount = accounts.find((a) => a.id === effectiveFromId);
  const toAccount = accounts.find((a) => a.id === toAccountId);
  const selectedBen = beneficiaries.find((b) => b.id === beneficiaryId);

  const filteredBeneficiaries = useMemo(
    () => filterBeneficiaries(beneficiaries, recipientQuery),
    [beneficiaries, recipientQuery]
  );

  const recentRecipients = useMemo(
    () => getRecentBeneficiaries(beneficiaries, recentTransfers, 5),
    [beneficiaries, recentTransfers]
  );

  const liveValidation = useMemo(
    () =>
      validateTransferDraft({
        kind,
        fromAccount,
        toAccount,
        beneficiary: selectedBen,
        amountInput,
        description,
      }),
    [kind, fromAccount, toAccount, selectedBen, amountInput, description]
  );

  const feePreview = useMemo(
    () =>
      estimateTransferFeeClient({
        kind,
        currency: fromAccount?.currency ?? "EUR",
        amountMinor: liveValidation.amountMinor,
        beneficiaryCountry: selectedBen?.country,
      }),
    [kind, fromAccount, liveValidation.amountMinor, selectedBen]
  );

  const activeStepIndex =
    step === "amount" ? 0 : step === "recipient" ? 1 : step === "review" ? 2 : 3;

  function handleProceedToReview() {
    setError(null);
    setUncertainState(null);
    if (!liveValidation.valid) {
      setFieldErrors(liveValidation.fieldErrors);
      setError(liveValidation.generalError ?? "Revê os campos assinalados.");
      return;
    }
    setFieldErrors({});
    setIdempotencyKey(
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `wlk-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
    );
    setStep("review");
  }

  async function handleConfirmTransfer() {
    if (inFlightRef.current || submitting || !fromAccount) return;

    inFlightRef.current = true;
    setSubmitting(true);
    setError(null);
    setUncertainState(null);

    const activeKey =
      idempotencyKey ||
      `wlk-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    if (!idempotencyKey) setIdempotencyKey(activeKey);

    try {
      const res = await fetchJsonWithTimeout<{ result: TransferOutcome }>(
        "/api/transfers",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Idempotency-Key": activeKey,
          },
          body: JSON.stringify({
            kind,
            fromAccountId: fromAccount.id,
            toAccountId: kind === "own_account" ? toAccountId : undefined,
            beneficiaryId: kind === "beneficiary" ? beneficiaryId : undefined,
            amountMinor: liveValidation.amountMinor,
            description: description.trim(),
            demoScenario,
          }),
        },
        requestTimeoutMs
      );

      if (!res.ok) {
        if (res.sessionExpired) {
          onSessionExpired?.();
          setError(res.error);
          return;
        }
        if (res.isTimeout || res.isNetworkError) {
          // NEVER claim completion and NEVER auto-retry — surface safe idempotency status inquiry
          setUncertainState({
            message: res.error,
            isTimeout: Boolean(res.isTimeout),
          });
          return;
        }
        setError(res.error);
        return;
      }

      setOutcome(res.data.result);
      setStep("receipt");
      await onCompleted?.();
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  }

  async function handleCheckIdempotencyStatus() {
    if (!idempotencyKey || checkingStatus) return;
    setCheckingStatus(true);
    setError(null);
    try {
      const res = await fetchJsonWithTimeout<{
        found: boolean;
        result: TransferOutcome | null;
      }>(
        `/api/transfers?idempotencyKey=${encodeURIComponent(idempotencyKey)}`,
        { method: "GET" },
        requestTimeoutMs
      );

      if (!res.ok) {
        if (res.sessionExpired) {
          onSessionExpired?.();
        }
        setError(res.error);
        return;
      }

      if (res.data.found && res.data.result) {
        setUncertainState(null);
        setOutcome(res.data.result);
        setStep("receipt");
        await onCompleted?.();
      } else {
        setUncertainState({
          isTimeout: false,
          checkedNotFound: true,
          message:
            "Verificação concluída: o servidor não registou qualquer débito com esta chave de idempotência. Podes confirmar novamente com segurança ou alterar os dados.",
        });
      }
    } finally {
      setCheckingStatus(false);
    }
  }

  async function handleResolvePending(action: "settle" | "cancel") {
    if (!outcome || resolving) return;
    setResolving(true);
    setError(null);
    try {
      const res = await fetchJsonWithTimeout<{
        transactionId: string;
        status: TransferOutcome["status"];
        message: string;
      }>(`/api/transfers/${encodeURIComponent(outcome.transactionId)}/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });

      if (!res.ok) {
        if (res.sessionExpired) onSessionExpired?.();
        setError(res.error);
        return;
      }

      setOutcome((prev) =>
        prev
          ? {
              ...prev,
              status: res.data.status,
              message: res.data.message,
              uncertainTimeout: false,
            }
          : prev
      );
      await onCompleted?.();
    } finally {
      setResolving(false);
    }
  }

  function resetForNewTransfer() {
    setOutcome(null);
    setUncertainState(null);
    setError(null);
    setFieldErrors({});
    setAmountInput("");
    setDescription("");
    setIdempotencyKey("");
    setStep("amount");
  }

  return (
    <div
      data-theme-scope="payment"
      className="walk-payment-theme overflow-hidden shadow-walk-sm"
    >
      {/* Dedicated Payment Vault Header — Strong WALK Green (#56F1A3) on Obsidian (#050505) */}
      <div className="bg-[#050505] text-[#F5F7F6] px-5 sm:px-6 py-5 space-y-4 border-b border-white/[0.08]">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="font-mono text-3xl sm:text-4xl font-bold tracking-tight tabular-nums leading-none text-[#56F1A3]">
              {activeStepIndex + 1}/4
            </p>
            <p className="mt-1.5 text-xs text-[#EEF2EF]/70">
              {STEP_ITEMS[activeStepIndex]?.label} transferência
            </p>
          </div>
          {fromAccount && (
            <div className="text-right">
              <p className="font-mono text-sm font-semibold tabular-nums text-[#EEF2EF]">
                {formatMinorMoney(
                  fromAccount.availableMinor,
                  fromAccount.currency,
                  { masked: hideBalances }
                )}
              </p>
              <p className="text-[11px] text-[#EEF2EF]/60">
                Disponível em {fromAccount.currency}
              </p>
            </div>
          )}
        </div>

        {/* Clean 4-stage hairline indicator */}
        <ol
          className="grid grid-cols-4 gap-2"
          aria-label="Etapas da transferência"
        >
          {STEP_ITEMS.map((item, idx) => {
            const isCompleted = idx < activeStepIndex;
            const isCurrent = idx === activeStepIndex;
            return (
              <li key={item.id} className="space-y-1.5">
                <div
                  className={`h-1 rounded-full transition-colors duration-200 ${
                    isCompleted || isCurrent
                      ? "bg-[#EEF2EF]"
                      : "bg-[#EEF2EF]/20"
                  }`}
                />
                <span
                  className={`block text-[11px] font-medium truncate ${
                    isCurrent
                      ? "text-[#EEF2EF]"
                      : isCompleted
                        ? "text-[#EEF2EF]/75"
                        : "text-[#EEF2EF]/45"
                  }`}
                >
                  {idx + 1}. {item.label}
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Vault Checkout Body */}
      <div className="bg-[var(--pay-surface)] p-5 sm:p-6 space-y-5">
      {error && (
        <AlertBanner
          tone="danger"
          title="Não foi possível prosseguir"
          description={error}
        />
      )}

      <AnimatePresence mode="wait" initial={false}>
        {/* ================= ETAPA 1 — MONTANTE ================= */}
        {step === "amount" && (
          <motion.div
            key="step-amount"
            initial={{ opacity: 0.4, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0.4, x: 6 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            className="space-y-4"
          >
            <AmountEntryView
              accounts={accounts}
              selectedAccount={fromAccount ?? null}
              onSelectAccount={(nextId) => {
                setFromAccountId(nextId);
                setFieldErrors((prev) => ({ ...prev, fromAccount: "" }));
              }}
              recipientLabel={
                kind === "beneficiary"
                  ? selectedBen?.name ?? null
                  : toAccount
                    ? `Conta própria ${toAccount.currency}`
                    : null
              }
              amountInput={amountInput}
              onAmountChange={(next) => {
                setAmountInput(next);
                setFieldErrors((prev) => ({ ...prev, amount: "" }));
              }}
              amountMinor={liveValidation.amountMinor}
              dailyTransferLimitMinor={dailyTransferLimitMinor}
              feeMinor={feePreview.feeMinor}
              feeExplanation={feePreview.explanation}
              hideBalances={hideBalances}
              error={fieldErrors.amount}
              canContinue={Boolean(fromAccount) && liveValidation.amountMinor > 0}
              submitting={submitting}
              onContinue={() => setStep("recipient")}
            />
          </motion.div>
        )}

        {/* ================= ETAPA 2 — DESTINATÁRIO ================= */}
        {step === "recipient" && (
          <motion.div
            key="step-recipient"
            initial={{ opacity: 0.4, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0.4, x: 6 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            className="space-y-5"
          >
            <div className="flex items-center justify-between gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setStep("amount")}
                className="min-h-[38px]"
              >
                <ArrowLeft className="h-4 w-4" /> Alterar montante
              </Button>
              {fromAccount && (
                <span className="text-xs font-mono font-semibold text-walk-ink-secondary tabular-nums">
                  {amountInput || "0,00"} {fromAccount.currency}
                </span>
              )}
            </div>
            {/* Transfer Kind Segmented Switch — Neutral High-Contrast (Accent reserved for primary CTA) */}
            <div
              className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[var(--pay-recessed)] p-1 border border-walk-border"
              role="tablist"
              aria-label="Tipo de transferência"
            >
              <button
                type="button"
                role="tab"
                aria-selected={kind === "beneficiary"}
                onClick={() => {
                  setKind("beneficiary");
                  setFieldErrors({});
                  setError(null);
                }}
                className={`rounded-xl py-2.5 text-xs font-semibold transition-all ${
                  kind === "beneficiary"
                    ? "bg-walk-ink text-walk-canvas shadow-walk-xs"
                    : "text-walk-ink-secondary hover:text-walk-ink"
                }`}
              >
                Para destinatário
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={kind === "own_account"}
                onClick={() => {
                  setKind("own_account");
                  setFieldErrors({});
                  setError(null);
                }}
                className={`rounded-xl py-2.5 text-xs font-semibold transition-all ${
                  kind === "own_account"
                    ? "bg-walk-ink text-walk-canvas shadow-walk-xs"
                    : "text-walk-ink-secondary hover:text-walk-ink"
                }`}
              >
                Entre contas próprias
              </button>
            </div>

            {/* Source Account Selection */}
            <div className="space-y-1.5">
              <label
                htmlFor="trf-from-account"
                className="block text-xs font-semibold tracking-wide text-walk-ink-secondary"
              >
                Conta de origem
              </label>
              <select
                id="trf-from-account"
                value={effectiveFromId}
                onChange={(e) => {
                  setFromAccountId(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, fromAccountId: "" }));
                }}
                className="w-full h-11 rounded-xl border border-walk-border-strong bg-walk-surface-elevated px-3.5 text-sm font-medium text-walk-ink focus:border-walk-green focus:outline-none focus:ring-2 focus:ring-walk-green/20"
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
              {fieldErrors.fromAccountId && (
                <p role="alert" className="text-xs font-medium text-walk-danger">
                  {fieldErrors.fromAccountId}
                </p>
              )}
            </div>

            {/* Recipient Selection (Search + Recent Strip + Cards) */}
            {kind === "beneficiary" ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="trf-recipient-search"
                    className="text-xs font-semibold tracking-wide text-walk-ink-secondary"
                  >
                    Destinatário
                  </label>
                  <Link
                    href="/app/beneficiarios"
                    className="text-xs font-semibold text-walk-green-text hover:underline"
                  >
                    + Novo destinatário
                  </Link>
                </div>

                {beneficiaries.length === 0 ? (
                  <AlertBanner
                    tone="info"
                    title="Sem destinatários guardados"
                    description="Adiciona um destinatário na tua lista pessoal antes de enviar uma transferência."
                    action={
                      <Link
                        href="/app/beneficiarios"
                        className="inline-flex h-8 items-center gap-1 rounded-lg bg-walk-green px-3 text-xs font-bold text-white"
                      >
                        <Users className="h-3.5 w-3.5" /> Adicionar
                      </Link>
                    }
                  />
                ) : (
                  <>
                    {/* Recent & Favorite Recipients Quick Chips (Strictly real user data) */}
                    {recentRecipients.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-walk-ink-muted">
                          Recentes e favoritos
                        </p>
                        <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1">
                          {recentRecipients.map((ben) => {
                            const selected = ben.id === beneficiaryId;
                            return (
                              <button
                                key={ben.id}
                                type="button"
                                onClick={() => {
                                  setBeneficiaryId(ben.id);
                                  setFieldErrors((prev) => ({
                                    ...prev,
                                    destination: "",
                                  }));
                                }}
                                aria-pressed={selected}
                                className={`flex shrink-0 items-center gap-2 rounded-full border pl-1.5 pr-3 py-1.5 text-xs font-semibold transition-all ${
                                  selected
                                    ? "border-walk-green bg-walk-green-soft text-walk-green-text"
                                    : "border-walk-border bg-walk-surface-alt text-walk-ink hover:border-walk-border-strong"
                                }`}
                              >
                                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-walk-forest text-[10px] font-bold text-white">
                                  {getInitials(ben.name)}
                                </span>
                                <span className="max-w-[110px] truncate">
                                  {ben.name.split(" ")[0]}
                                </span>
                                {ben.isFavorite && (
                                  <Star
                                    className="h-3 w-3 fill-amber-400 text-amber-500"
                                    aria-hidden="true"
                                  />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Search Bar */}
                    <div className="relative">
                      <Search
                        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-walk-ink-muted"
                        aria-hidden="true"
                      />
                      <input
                        id="trf-recipient-search"
                        type="search"
                        value={recipientQuery}
                        onChange={(e) => setRecipientQuery(e.target.value)}
                        placeholder="Pesquisar por nome, banco, país ou moeda..."
                        className="h-10 w-full rounded-xl border border-walk-border-strong bg-walk-surface-elevated pl-10 pr-3.5 text-sm text-walk-ink placeholder:text-walk-ink-muted/75 focus:border-walk-green focus:outline-none focus:ring-2 focus:ring-walk-green/20"
                      />
                    </div>

                    {/* Filtered Recipient Cards */}
                    {filteredBeneficiaries.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-walk-border-strong bg-walk-surface-alt/60 p-4 text-center text-xs text-walk-ink-muted">
                        Nenhum destinatário corresponde a &ldquo;{recipientQuery}
                        &rdquo;.
                      </div>
                    ) : (
                      <div
                        className="max-h-56 overflow-y-auto space-y-2 pr-0.5"
                        role="radiogroup"
                        aria-label="Selecionar destinatário"
                      >
                        {filteredBeneficiaries.map((ben) => {
                          const selected = ben.id === beneficiaryId;
                          return (
                            <button
                              key={ben.id}
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              onClick={() => {
                                setBeneficiaryId(ben.id);
                                setFieldErrors((prev) => ({
                                  ...prev,
                                  destination: "",
                                }));
                              }}
                              className={`w-full flex items-center justify-between gap-3 rounded-2xl border p-3 text-left transition-all ${
                                selected
                                  ? "border-walk-green bg-walk-green-soft/50 ring-1 ring-walk-green/25"
                                  : "border-walk-border bg-walk-surface-alt/60 hover:border-walk-border-strong hover:bg-walk-surface-alt"
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <span
                                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                                    selected
                                      ? "bg-walk-green text-white"
                                      : "bg-walk-muted text-walk-ink"
                                  }`}
                                >
                                  {getInitials(ben.name)}
                                </span>
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-bold text-walk-ink flex items-center gap-1.5">
                                    <span>{ben.name}</span>
                                    {ben.isFavorite && (
                                      <Star
                                        className="h-3 w-3 shrink-0 fill-amber-400 text-amber-500"
                                        aria-label="Favorito"
                                      />
                                    )}
                                  </p>
                                  <p className="truncate text-xs text-walk-ink-muted">
                                    {ben.bankName} · {ben.country} ·{" "}
                                    <span className="font-mono">
                                      {ben.accountIdentifier}
                                    </span>
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <StatusBadge tone="neutral">
                                  {ben.currency}
                                </StatusBadge>
                                {selected && (
                                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-walk-green text-white">
                                    <Check className="h-3 w-3" />
                                  </span>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}

                {fieldErrors.destination && (
                  <p role="alert" className="text-xs font-medium text-walk-danger">
                    {fieldErrors.destination}
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-1.5">
                <label
                  htmlFor="trf-to-account"
                  className="block text-xs font-semibold tracking-wide text-walk-ink-secondary"
                >
                  Conta própria de destino
                </label>
                <select
                  id="trf-to-account"
                  value={toAccountId}
                  onChange={(e) => {
                    setToAccountId(e.target.value);
                    setFieldErrors((prev) => ({ ...prev, destination: "" }));
                  }}
                  className="w-full h-11 rounded-xl border border-walk-border-strong bg-walk-surface-elevated px-3.5 text-sm font-medium text-walk-ink focus:border-walk-green focus:outline-none focus:ring-2 focus:ring-walk-green/20"
                >
                  <option value="">Selecionar conta de destino...</option>
                  {accounts
                    .filter((a) => a.id !== effectiveFromId)
                    .map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.currency} · {acc.accountNumber}
                      </option>
                    ))}
                </select>
                {fieldErrors.destination && (
                  <p role="alert" className="text-xs font-medium text-walk-danger">
                    {fieldErrors.destination}
                  </p>
                )}
                <p className="text-[11px] text-walk-ink-muted">
                  A transferência entre contas próprias aplica-se na mesma moeda.
                  Para converter entre moedas (ex. EUR → MZN), utiliza o{" "}
                  <Link
                    href="/app/cambio"
                    className="text-walk-green-text underline font-semibold"
                  >
                    Câmbio Multimoeda
                  </Link>
                  .
                </p>
              </div>
            )}

            {/* Optional Description */}
            <Input
              id="trf-description"
              label="Nota ou referência (opcional)"
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                setFieldErrors((prev) => ({ ...prev, description: "" }));
              }}
              maxLength={140}
              placeholder="Ex. Fatura #2026-11"
              error={fieldErrors.description}
            />

            {/* Real Fee & Daily Limit Summary Strip */}
            {fromAccount && (
              <div className="rounded-2xl border border-walk-border bg-walk-surface-alt/80 px-4 py-3 text-xs space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-walk-ink-muted">Comissão estimada</span>
                  <span className="font-mono font-bold text-walk-ink tabular-nums">
                    {formatMinorMoney(feePreview.feeMinor, fromAccount.currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-walk-ink-muted">
                    Limite diário configurado
                  </span>
                  <span className="font-mono font-semibold text-walk-ink-secondary tabular-nums">
                    {formatMinorMoney(dailyTransferLimitMinor, "EUR")}
                  </span>
                </div>
                <p className="text-[11px] text-walk-ink-muted pt-1 border-t border-walk-border/70">
                  {feePreview.explanation}
                </p>
              </div>
            )}

            {/* Collapsible Demo Scenario Panel (Preserves full reconciliation testing cleanly) */}
            <div className="rounded-2xl border border-walk-border bg-walk-surface-alt/50 overflow-hidden">
              <button
                type="button"
                onClick={() => setShowDemoOptions((v) => !v)}
                aria-expanded={showDemoOptions}
                className="w-full px-4 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold text-walk-ink-secondary hover:text-walk-ink"
              >
                <span className="inline-flex items-center gap-2">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-walk-green-text" />
                  Opções de simulação (Modo Demo)
                </span>
                <ChevronDown
                  className={`h-4 w-4 transition-transform ${
                    showDemoOptions ? "rotate-180" : ""
                  }`}
                />
              </button>
              {showDemoOptions && (
                <div className="px-4 pb-3.5 pt-1 border-t border-walk-border space-y-2">
                  <label
                    htmlFor="demo-scenario"
                    className="block text-[11px] text-walk-ink-muted"
                  >
                    Simula comportamentos reais do prestador de liquidação:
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
                    className="w-full h-10 rounded-xl border border-walk-border-strong bg-walk-surface-elevated px-3 text-xs font-medium text-walk-ink"
                  >
                    <option value="success">
                      Sucesso normal — liquidação atómica no ledger
                    </option>
                    <option value="pending">
                      Pendente — reserva saldo e permite reconciliar ou cancelar
                    </option>
                    <option value="timeout_reconcile">
                      Timeout simulado — estado incerto (requer reconciliação)
                    </option>
                    <option value="fail">
                      Recusada pelo prestador — sem débito no saldo
                    </option>
                  </select>
                </div>
              )}
            </div>

            <Button
              type="button"
              onClick={handleProceedToReview}
              fullWidth
              size="lg"
            >
              Rever transferência
            </Button>
          </motion.div>
        )}

        {/* ================= ETAPA B & C — REVISÃO E CONFIRMAÇÃO EXPLÍCITA ================= */}
        {step === "review" && fromAccount && (
          <motion.div
            key="step-review"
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
                  setStep("amount");
                }}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-walk-border bg-walk-surface-alt text-walk-ink-secondary hover:text-walk-ink disabled:opacity-45"
                aria-label="Voltar para editar dados"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <div>
                <h2 className="text-lg sm:text-xl font-extrabold text-walk-ink">
                  Rever e confirmar envio
                </h2>
                <p className="text-xs text-walk-ink-secondary">
                  Confirma cada detalhe antes de autorizar o débito no ledger.
                </p>
              </div>
            </div>

            {/* Recipient Hero Card */}
            <div className="rounded-2xl border border-walk-border bg-walk-surface-alt p-4 flex items-center justify-between gap-3.5">
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-walk-green text-white font-bold text-sm">
                  {kind === "beneficiary" && selectedBen
                    ? getInitials(selectedBen.name)
                    : toAccount?.currency ?? "WL"}
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] uppercase tracking-wider font-semibold text-walk-ink-muted">
                    Destinatário
                  </p>
                  <p className="text-sm font-bold text-walk-ink truncate">
                    {kind === "beneficiary" && selectedBen
                      ? selectedBen.name
                      : `Conta própria WALK (${toAccount?.currency})`}
                  </p>
                  <p className="text-xs text-walk-ink-muted truncate">
                    {kind === "beneficiary" && selectedBen
                      ? `${selectedBen.bankName} · ${selectedBen.accountIdentifier}`
                      : toAccount?.accountNumber}
                  </p>
                </div>
              </div>
              <CurrencyBadge currency={fromAccount.currency} size="md" />
            </div>

            {/* Financial Breakdown */}
            <dl className="rounded-2xl border border-walk-border divide-y divide-walk-border text-sm overflow-hidden">
              <div className="px-4 py-3.5 flex items-center justify-between gap-4">
                <dt className="text-walk-ink-secondary">Conta de origem</dt>
                <dd className="flex items-center gap-2 font-semibold text-walk-ink">
                  <CurrencyBadge currency={fromAccount.currency} size="sm" />
                  <span>{fromAccount.currency}</span>
                </dd>
              </div>
              <div className="px-4 py-3.5 flex items-center justify-between gap-4">
                <dt className="text-walk-ink-secondary">Montante a enviar</dt>
                <dd className="font-mono font-bold tabular-nums text-walk-ink">
                  {formatMinorMoney(
                    liveValidation.amountMinor,
                    fromAccount.currency
                  )}
                </dd>
              </div>
              <div className="px-4 py-3.5 flex items-center justify-between gap-4">
                <dt className="text-walk-ink-secondary">Comissão</dt>
                <dd className="font-mono font-semibold tabular-nums text-walk-ink">
                  {formatMinorMoney(
                    liveValidation.feeMinor,
                    fromAccount.currency
                  )}
                </dd>
              </div>
              {description.trim() && (
                <div className="px-4 py-3.5 flex items-center justify-between gap-4">
                  <dt className="text-walk-ink-secondary">Nota</dt>
                  <dd className="font-medium text-walk-ink text-right max-w-[220px] truncate">
                    {description.trim()}
                  </dd>
                </div>
              )}
              <div className="px-4 py-4 flex items-center justify-between gap-4 bg-walk-surface-alt/85">
                <dt className="font-bold text-walk-ink">Total a debitar</dt>
                <dd className="font-mono text-lg font-extrabold tabular-nums text-walk-green-text">
                  {formatMinorMoney(
                    liveValidation.totalDebitMinor,
                    fromAccount.currency
                  )}
                </dd>
              </div>
            </dl>

            {/* Relevant Notices */}
            {kind === "beneficiary" &&
              selectedBen &&
              selectedBen.currency !== fromAccount.currency && (
                <AlertBanner
                  tone="warning"
                  title="Moeda diferente da conta preferencial do destinatário"
                  description={`Esta transferência será enviada em ${fromAccount.currency}. O destinatário tem conta registada em ${selectedBen.currency}.`}
                />
              )}

            <div className="rounded-xl border border-walk-green/25 bg-walk-green-soft/60 p-3.5 flex items-start gap-2.5 text-xs text-walk-ink">
              <Lock className="h-4 w-4 shrink-0 mt-0.5 text-walk-green-text" />
              <div className="min-w-0">
                <p className="font-bold text-walk-green-text">
                  Proteção contra duplicação (Idempotência ativa)
                </p>
                <p className="text-[11px] text-walk-ink-secondary mt-0.5 break-all font-mono">
                  Chave: {idempotencyKey}
                </p>
              </div>
            </div>

            {/* Uncertain Network / Timeout Outcome Recovery Panel */}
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
                        ? "Nenhuma operação registada no servidor"
                        : "Resultado incerto — sem reenvio automático"}
                    </p>
                    <p className="text-walk-ink-secondary leading-relaxed">
                      {uncertainState.message}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    loading={checkingStatus}
                    onClick={() => void handleCheckIdempotencyStatus()}
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Verificar estado pelo
                    servidor
                  </Button>
                </div>
              </div>
            )}

            {/* Processing Indicator */}
            {submitting && (
              <div
                role="status"
                aria-live="polite"
                className="rounded-xl border border-walk-border bg-walk-surface-alt px-4 py-3 flex items-center gap-3 text-xs text-walk-ink-secondary"
              >
                <ShieldCheck className="h-4 w-4 text-walk-green-text animate-pulse shrink-0" />
                <span>
                  A validar disponibilidade e a confirmar com o ledger WALK…
                  Não feches esta página.
                </span>
              </div>
            )}

            {/* Explicit Confirm vs Back Buttons */}
            <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-1">
              <Button
                type="button"
                variant="outline"
                disabled={submitting}
                onClick={() => {
                  setError(null);
                  setUncertainState(null);
                  setStep("amount");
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
                  (Boolean(uncertainState) && !uncertainState?.checkedNotFound)
                }
                onClick={() => void handleConfirmTransfer()}
                className="flex-1"
              >
                <Send className="h-4 w-4" />
                {submitting
                  ? "A confirmar…"
                  : `Confirmar envio de ${formatMinorMoney(liveValidation.totalDebitMinor, fromAccount.currency)}`}
              </Button>
            </div>
          </motion.div>
        )}

        {/* ================= ETAPA D — RECIBO ================= */}
        {step === "receipt" && outcome && (
          <PaymentReceiptView
            key="step-receipt"
            status={outcome.status}
            uncertainTimeout={outcome.uncertainTimeout}
            title={
              outcome.status === "completed"
                ? "Transferência confirmada"
                : undefined
            }
            message={outcome.message}
            reference={outcome.reference}
            transactionId={outcome.transactionId}
            amountMinor={outcome.amountMinor}
            feeMinor={outcome.feeMinor}
            currency={outcome.currency}
            recipientName={outcome.counterpartyName}
            sourceAccountLabel={
              fromAccount
                ? `Conta ${fromAccount.currency} (${fromAccount.accountNumber})`
                : undefined
            }
            createdAt={outcome.createdAt ?? new Date().toISOString()}
            replayedFromIdempotency={outcome.replayedFromIdempotency}
            resolving={resolving}
            onReconcileSettle={
              outcome.status === "pending"
                ? () => void handleResolvePending("settle")
                : undefined
            }
            onCancelPending={
              outcome.status === "pending"
                ? () => void handleResolvePending("cancel")
                : undefined
            }
            onViewDetail={
              onOpenTransactionDetail
                ? () => onOpenTransactionDetail(outcome.transactionId)
                : undefined
            }
            onNewOperation={resetForNewTransfer}
            newOperationLabel="Nova transferência"
          />
        )}
      </AnimatePresence>
      </div>
    </div>
  );
}
