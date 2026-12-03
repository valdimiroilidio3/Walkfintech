"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Lock,
  RefreshCw,
  Search,
  PenLine,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Users,
  X,
} from "lucide-react";
import { PaymentReceiptView } from "@/components/app/PaymentReceiptView";
import {
  AmountKeypad,
  formatHeroAmount,
} from "@/components/app/transfers/AmountKeypad";
import { ConfirmSend } from "@/components/app/transfers/ConfirmSend";
import { CurrencyBadge } from "@/components/brand/CurrencyBadge";
import {
  AlertBanner,
  Button,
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
  onClose?: () => void;
  fullscreen?: boolean;
  requestTimeoutMs?: number;
}

type StepId = "recipient" | "amount" | "review" | "receipt";

/**
 * Destinatário comes first: knowing where the money goes is what makes the
 * amount step able to check currency, fee and limits against the destination.
 * Each screen then holds a single decision, instead of piling account, kind,
 * recipient and amount into one screen.
 */
const STEP_ITEMS: ReadonlyArray<{ id: StepId; label: string }> = [
  { id: "recipient", label: "Destinatário" },
  { id: "amount", label: "Montante" },
  { id: "review", label: "Rever" },
  { id: "receipt", label: "Resultado" },
];

const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  EUR: "€",
  USD: "$",
  GBP: "£",
  MZN: "MT",
};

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
  onClose,
  fullscreen = false,
  requestTimeoutMs = 15_000,
}: TransferFlowProps) {
  const [step, setStep] = useState<StepId>("recipient");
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

  const activeStepIndex = STEP_ITEMS.findIndex((item) => item.id === step);

  /** Label of the destination chosen in step 1, reused across the flow. */
  const recipientTarget =
    kind === "beneficiary"
      ? selectedBen?.name ?? ""
      : toAccount
        ? `Conta própria ${toAccount.currency}`
        : "";
  const recipientReady = recipientTarget.length > 0;

  const friendsRow = (() => {
    const seen = new Set(recentRecipients.map((item) => item.id));
    return [
      ...recentRecipients,
      ...beneficiaries.filter((item) => !seen.has(item.id)),
    ].slice(0, 8);
  })();

  const currencySymbol = CURRENCY_SYMBOLS[fromAccount?.currency ?? "EUR"];
  const heroAmountText = formatHeroAmount(amountInput);

  /** Fewer columns of type as the amount grows, so the hero never leaves the phone. */
  const heroAmountSize =
    heroAmountText.length >= 12
      ? "text-[clamp(1.875rem,9vw,2.75rem)]"
      : heroAmountText.length >= 10
        ? "text-[clamp(2.25rem,11.5vw,3.5rem)]"
        : heroAmountText.length >= 8
          ? "text-[clamp(2.75rem,14vw,4.25rem)]"
          : "text-[clamp(3.25rem,17vw,4.75rem)]";

  const insufficientBalance =
    Boolean(fromAccount) &&
    liveValidation.amountMinor > 0 &&
    liveValidation.amountMinor + feePreview.feeMinor >
      (fromAccount?.availableMinor ?? 0);

  const overDailyLimit =
    liveValidation.amountMinor > 0 &&
    dailyTransferLimitMinor > 0 &&
    liveValidation.amountMinor > dailyTransferLimitMinor;

  /** Review sidebar: what the balance becomes once this transfer is debited. */
  const remainingAfterDebitMinor = fromAccount
    ? Math.max(0, fromAccount.availableMinor - liveValidation.totalDebitMinor)
    : 0;

  const dailyLimitUsedPct =
    dailyTransferLimitMinor > 0 && liveValidation.amountMinor > 0
      ? Math.min(100, (liveValidation.amountMinor / dailyTransferLimitMinor) * 100)
      : 0;

  const dailyLimitUsedLabel =
    dailyLimitUsedPct > 0 && dailyLimitUsedPct < 1
      ? "<1%"
      : `${Math.round(dailyLimitUsedPct)}%`;

  const canSend =
    Boolean(fromAccount) &&
    liveValidation.amountMinor > 0 &&
    !insufficientBalance &&
    !overDailyLimit &&
    !submitting;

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
    setStep("recipient");
  }

  return (
    <div
      data-theme-scope="payment"
      className={`volt-pay walk-payment-theme relative ${
        fullscreen
          ? "min-h-[100dvh] w-full bg-volt-canvas"
          : "overflow-hidden rounded-[28px] border border-white/10 shadow-walk-lg"
      }`}
    >
      {fullscreen && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <div className="absolute -top-64 left-1/2 h-[520px] w-[min(960px,120vw)] -translate-x-1/2 rounded-full bg-volt-lime/[0.06] blur-[150px]" />
        </div>
      )}
      <div className="relative mx-auto w-full max-w-[520px] lg:max-w-[1180px] lg:px-6">
        {/* Pay header — title, close, balance and lime stepper. At lg it spans both
            columns, so the title and the sidebar share one top edge. */}
        <div className="sticky top-0 z-20 border-b border-white/5 bg-volt-canvas/80 px-4 pb-5 pt-6 backdrop-blur-xl sm:px-6 sm:pt-6 lg:static">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-[30px] font-bold tracking-[-0.03em] text-volt-ink sm:text-[34px]">
                Pagar
              </h2>
              <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-volt-ink-muted">
                {activeStepIndex + 1}/4 · {STEP_ITEMS[activeStepIndex]?.label}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose ?? resetForNewTransfer}
              aria-label={onClose ? "Fechar" : "Fechar e começar uma nova transferência"}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-volt-capsule text-volt-ink transition-colors hover:bg-volt-capsule-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-volt-lime"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <ol
            className="mt-4 grid grid-cols-4 gap-2"
            aria-label="Etapas da transferência"
          >
            {STEP_ITEMS.map((item, idx) => {
              const isCompleted = idx < activeStepIndex;
              const isCurrent = idx === activeStepIndex;
              const canJump = isCompleted && !submitting;
              return (
                <li key={item.id} className="min-w-0">
                  <button
                    type="button"
                    disabled={!canJump}
                    onClick={() => {
                      if (canJump) setStep(item.id);
                    }}
                    aria-current={isCurrent ? "step" : undefined}
                    aria-label={`Etapa ${idx + 1}: ${item.label}${
                      isCompleted ? " (concluída)" : ""
                    }`}
                    className="group block w-full space-y-1.5 rounded-sm text-left disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-volt-lime"
                  >
                    <span
                      className={`block h-1 rounded-full transition-colors duration-200 ${
                        isCompleted
                          ? "bg-volt-lime-strong group-hover:bg-volt-lime"
                          : isCurrent
                            ? "bg-volt-lime"
                            : "bg-volt-capsule"
                      }`}
                    />
                    <span
                      className={`flex items-center gap-1 truncate text-[11px] font-medium ${
                        isCurrent
                          ? "text-volt-ink"
                          : isCompleted
                            ? "text-volt-ink"
                            : "text-volt-ink-muted"
                      }`}
                    >
                      {idx + 1}. {item.label}
                      {isCompleted && (
                        <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>

          {fromAccount && (
            <p className="mt-3 text-[11px] text-volt-ink-muted">
              Disponível em {fromAccount.currency}:{" "}
              <span className="font-semibold tabular-nums text-volt-ink">
                {formatMinorMoney(
                  fromAccount.availableMinor,
                  fromAccount.currency,
                  { masked: hideBalances }
                )}
              </span>
            </p>
          )}
        </div>
        <div className="lg:flex lg:items-start lg:gap-10 lg:pt-6">
          <div className="w-full lg:min-w-0 lg:flex-1">
            {/* Vault Checkout Body */}
            <div className="space-y-5 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-1 sm:px-6 lg:pt-0">
      {error && (
        <AlertBanner
          tone="danger"
          title="Não foi possível prosseguir"
          description={error}
        />
      )}

      <AnimatePresence mode="wait" initial={false}>
          {/* ================= ETAPA 1 — QUEM RECEBE ================= */}
          {step === "recipient" && (
            <motion.div
              key="step-recipient"
              initial={{ opacity: 0.4, x: 6 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0.4, x: -6 }}
              transition={{ duration: 0.16, ease: "easeOut" }}
              className="space-y-5"
            >
              {/* Type switch as quiet pills */}
              <div className="flex gap-2" role="tablist" aria-label="Tipo de transferência">
                {(
                  [
                    { id: "beneficiary", label: "Para um amigo" },
                    { id: "own_account", label: "Entre contas" },
                  ] as const
                ).map((option) => {
                  const active = kind === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        setKind(option.id);
                        setFieldErrors({});
                        setError(null);
                      }}
                      className={`rounded-full px-4 py-1.5 text-[12px] font-semibold transition-colors ${
                        active
                          ? "bg-volt-ink text-volt-canvas"
                          : "bg-volt-capsule text-volt-ink-muted hover:text-volt-ink"
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>

              {kind === "beneficiary" ? (
                <>
                  {/* Friends row — lime ring on the chosen one */}
                  <div className="space-y-2.5">
                    <p className="px-0.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-volt-ink-muted">
                      Favoritos e recentes
                    </p>
                    {beneficiaries.length === 0 ? (
                      <AlertBanner
                        tone="info"
                        title="Sem amigos guardados"
                        description="Adiciona um destinatário para enviar dinheiro em dois toques."
                        action={
                          <Link
                            href="/app/beneficiarios"
                            className="inline-flex h-8 items-center gap-1 rounded-full bg-volt-lime px-3 text-xs font-bold text-volt-lime-ink"
                          >
                            <Users className="h-3.5 w-3.5" /> Adicionar
                          </Link>
                        }
                      />
                    ) : (
                      <div className="no-scrollbar -mx-1 flex gap-3 overflow-x-auto px-1 pb-1">
                        {friendsRow.map((ben) => {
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
                              aria-label={`Pagar a ${ben.name}`}
                              className="flex w-[68px] shrink-0 flex-col items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-volt-lime focus-visible:ring-offset-2 focus-visible:ring-offset-volt-canvas sm:w-[76px]"
                            >
                              <span
                                className={`relative flex h-[52px] w-[52px] items-center justify-center rounded-full bg-volt-capsule text-sm font-bold text-volt-ink transition-shadow sm:h-16 sm:w-16 ${
                                  selected
                                    ? "ring-2 ring-volt-lime ring-offset-2 ring-offset-volt-canvas"
                                    : ""
                                }`}
                              >
                                {getInitials(ben.name)}
                                {selected && (
                                  <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-volt-lime text-volt-lime-ink ring-2 ring-volt-canvas">
                                    <Check className="h-3 w-3" aria-hidden="true" />
                                  </span>
                                )}
                              </span>
                              <span className="w-full truncate text-center text-[11px] font-semibold text-volt-ink sm:text-xs">
                                {ben.name.split(" ")[0]}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Search in front of the full list */}
                  <div className="relative">
                    <Search
                      className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-volt-ink-muted"
                      aria-hidden="true"
                    />
                    <input
                      id="trf-recipient-search"
                      type="search"
                      value={recipientQuery}
                      onChange={(e) => setRecipientQuery(e.target.value)}
                      placeholder="Procurar pessoa, banco ou país"
                      className="h-11 w-full rounded-full bg-volt-capsule pl-11 pr-4 text-sm text-volt-ink placeholder:text-volt-ink-muted focus:outline-none focus:ring-2 focus:ring-volt-lime"
                    />
                  </div>

                  {filteredBeneficiaries.length === 0 ? (
                    <p className="rounded-2xl bg-volt-capsule px-4 py-3 text-center text-xs text-volt-ink-muted">
                      Nenhum resultado para &ldquo;{recipientQuery}&rdquo;.
                    </p>
                  ) : (
                    <div
                      className="max-h-60 space-y-1.5 overflow-y-auto pr-0.5"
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
                            className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors ${
                              selected
                                ? "bg-volt-capsule ring-1 ring-volt-lime"
                                : "hover:bg-volt-capsule"
                            }`}
                          >
                            <span
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                                selected
                                  ? "bg-volt-lime text-volt-lime-ink"
                                  : "bg-volt-capsule text-volt-ink"
                              }`}
                            >
                              {getInitials(ben.name)}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="flex items-center gap-1.5 truncate text-sm font-semibold text-volt-ink">
                                {ben.name}
                                {ben.isFavorite && (
                                  <Star
                                    className="h-3 w-3 shrink-0 fill-volt-lime text-volt-lime"
                                    aria-label="Favorito"
                                  />
                                )}
                              </span>
                              <span className="block truncate text-xs text-volt-ink-muted">
                                {ben.bankName} · {ben.country}
                              </span>
                            </span>
                            <span className="shrink-0 font-mono text-[11px] font-semibold text-volt-ink-muted">
                              {ben.currency}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <Link
                    href="/app/beneficiarios"
                    className="inline-flex text-xs font-semibold text-volt-lime hover:underline"
                  >
                    + Novo destinatário
                  </Link>
                </>
              ) : (
                <div className="space-y-2">
                  <label
                    htmlFor="trf-to-account"
                    className="block text-[11px] font-semibold uppercase tracking-[0.18em] text-volt-ink-muted"
                  >
                    Conta de destino
                  </label>
                  <select
                    id="trf-to-account"
                    value={toAccountId}
                    onChange={(e) => {
                      setToAccountId(e.target.value);
                      setFieldErrors((prev) => ({ ...prev, destination: "" }));
                    }}
                    className="h-12 w-full rounded-2xl bg-volt-capsule px-4 text-sm font-semibold text-volt-ink focus:outline-none focus:ring-2 focus:ring-volt-lime"
                  >
                    <option value="" className="text-black">
                      Selecionar conta...
                    </option>
                    {accounts
                      .filter((a) => a.id !== effectiveFromId)
                      .map((acc) => (
                        <option key={acc.id} value={acc.id} className="text-black">
                          {acc.currency} · {acc.accountNumber}
                        </option>
                      ))}
                  </select>
                  <p className="text-[11px] text-volt-ink-muted">
                    Entre contas próprias mantém-se a mesma moeda. Para converter,
                    usa o{" "}
                    <Link href="/app/cambio" className="underline">
                      Câmbio
                    </Link>
                    .
                  </p>
                </div>
              )}

              {fieldErrors.destination && (
                <p role="alert" className="text-xs font-medium text-walk-danger">
                  {fieldErrors.destination}
                </p>
              )}

              <button
                type="button"
                onClick={() => setStep("amount")}
                disabled={!recipientReady}
                className="min-h-14 w-full rounded-full bg-volt-lime py-3.5 text-[15px] font-bold text-volt-lime-ink transition-opacity hover:bg-volt-lime-strong motion-safe:active:scale-[0.99] sm:text-base disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-volt-lime focus-visible:ring-offset-2 focus-visible:ring-offset-volt-canvas"
              >
                Continuar
              </button>
            </motion.div>
          )}

          {/* ================= ETAPA 2 — MONTANTE ================= */}
          {step === "amount" && (
            <motion.div
              key="step-amount"
              initial={{ opacity: 0.4, x: 6 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0.4, x: -6 }}
              transition={{ duration: 0.16, ease: "easeOut" }}
              className="space-y-6"
            >
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setStep("recipient")}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-volt-capsule px-3 text-xs font-semibold text-volt-ink-muted transition-colors hover:text-volt-ink"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Alterar destinatário
                </button>
                <span className="truncate text-[11px] text-volt-ink-muted">
                  Limite diário{" "}
                  <span className="font-semibold tabular-nums text-volt-ink">
                    {formatMinorMoney(dailyTransferLimitMinor, "EUR")}
                  </span>
                </span>
              </div>

              {/* Hero amount — heavy numerals */}
              <div className="pt-2 text-center">
                <p
                  data-testid="trf-amount-display"
                  aria-live="polite"
                  className={`font-sans font-bold leading-none tracking-tighter tabular-nums ${
                    liveValidation.amountMinor > 0
                      ? "text-volt-ink"
                      : "text-volt-ink-muted"
                  }`}
                >
                  <span className="mr-0.5 align-top text-[clamp(1.5rem,6.5vw,2.25rem)] font-semibold leading-none text-volt-ink-muted">
                    {currencySymbol}
                  </span>
                  <span
                    className={`whitespace-nowrap ${heroAmountSize} leading-[0.86] tracking-[-0.05em]`}
                  >
                    {heroAmountText}
                  </span>
                </p>

                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <span className="rounded-full border border-volt-ink-muted px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-volt-ink">
                    Para {recipientTarget.split(" ")[0] || "—"}
                  </span>
                  <label className="flex min-h-[32px] items-center gap-2 rounded-full bg-volt-capsule px-4 text-[13px] text-volt-ink">
                    <PenLine
                      className="h-3.5 w-3.5 text-volt-ink-muted"
                      aria-hidden="true"
                    />
                    <span className="sr-only">Nota da transferência</span>
                    <input
                      value={description}
                      onChange={(e) => {
                        setDescription(e.target.value);
                        setFieldErrors((prev) => ({ ...prev, description: "" }));
                      }}
                      maxLength={140}
                      placeholder="Adicionar nota"
                      className="w-28 bg-transparent text-[13px] text-volt-ink placeholder:text-volt-ink-muted focus:outline-none"
                    />
                  </label>
                </div>

                {fromAccount && (
                  <p className="mt-3 text-[11px] text-volt-ink-muted">
                    Saldo disponível:{" "}
                    <span className="font-semibold tabular-nums text-volt-ink">
                      {formatMinorMoney(
                        fromAccount.availableMinor,
                        fromAccount.currency,
                        { masked: hideBalances }
                      )}
                    </span>
                  </p>
                )}
              </div>

              {/* Source currency chips */}
              {accounts.length > 1 && (
                <div
                  role="group"
                  aria-label="Conta de origem"
                  className="flex flex-wrap items-center justify-center gap-1.5"
                >
                  {accounts.map((acc) => {
                    const active = acc.id === effectiveFromId;
                    return (
                      <button
                        key={acc.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setFromAccountId(acc.id)}
                        className={`flex min-h-[32px] items-center gap-1.5 rounded-full px-3 text-[11px] font-semibold transition-colors ${
                          active
                            ? "bg-volt-ink text-volt-canvas"
                            : "bg-volt-capsule text-volt-ink-muted hover:text-volt-ink"
                        }`}
                      >
                        <CurrencyBadge currency={acc.currency} size="sm" />
                        {acc.currency}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Hardware keyboard / assistive input — the keypad is the primary path */}
              <label className="sr-only" htmlFor="trf-amount-input">
                Montante em {fromAccount?.currency ?? "EUR"}
              </label>
              <input
                id="trf-amount-input"
                data-testid="native-amount-input"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={amountInput}
                onChange={(e) =>
                  setAmountInput(e.target.value.replace(/[^0-9.,]/g, ""))
                }
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
              />

              <AmountKeypad
                value={amountInput}
                onChange={(next) => {
                  setAmountInput(next);
                  setFieldErrors((prev) => ({ ...prev, amount: "" }));
                }}
                disabled={submitting}
              />

              <div className="space-y-1 text-center text-[11px]">
                {insufficientBalance && (
                  <p className="font-semibold text-walk-danger" role="alert">
                    Saldo insuficiente para este montante e comissão.
                  </p>
                )}
                {!insufficientBalance && overDailyLimit && (
                  <p className="font-semibold text-walk-danger" role="alert">
                    Ultrapassa o limite diário configurado.
                  </p>
                )}
                {!insufficientBalance && !overDailyLimit && fieldErrors.amount && (
                  <p className="font-semibold text-walk-danger" role="alert">
                    {fieldErrors.amount}
                  </p>
                )}
                {fromAccount && liveValidation.amountMinor > 0 && (
                  <p className="text-volt-ink-muted">
                    Comissão{" "}
                    {formatMinorMoney(feePreview.feeMinor, fromAccount.currency)}
                    {" · "}
                    Total {formatMinorMoney(liveValidation.totalDebitMinor, fromAccount.currency)}
                  </p>
                )}
              </div>

              <button
                type="button"
                data-testid="amount-continue-button"
                onClick={handleProceedToReview}
                disabled={!canSend}
                className="min-h-14 w-full rounded-full bg-volt-lime py-3.5 text-[15px] font-bold text-volt-lime-ink shadow-[0_0_28px_rgba(199,249,76,0.28)] transition-all hover:bg-volt-lime-strong motion-safe:active:scale-[0.99] sm:text-base disabled:cursor-not-allowed disabled:bg-volt-capsule disabled:text-volt-ink-muted disabled:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-volt-lime focus-visible:ring-offset-2 focus-visible:ring-offset-volt-canvas"
              >
                {submitting
                  ? "A enviar..."
                  : `Enviar ${
                      fromAccount
                        ? formatMinorMoney(
                            liveValidation.amountMinor,
                            fromAccount.currency
                          )
                        : ""
                    }`}
              </button>

              {/* Demo scenario stays available but out of the way */}
              <details className="rounded-2xl bg-volt-capsule px-4 py-2.5 text-[11px] text-volt-ink-muted">
                <summary className="flex cursor-pointer items-center gap-2 font-semibold">
                  <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                  Opções de simulação (Modo Demo)
                </summary>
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
                  className="mt-2 h-10 w-full rounded-xl bg-volt-surface px-3 text-xs font-medium text-volt-ink focus:outline-none focus:ring-2 focus:ring-volt-lime"
                >
                  <option value="success">Sucesso normal</option>
                  <option value="pending">Pendente — reconciliar ou cancelar</option>
                  <option value="timeout_reconcile">Timeout — estado incerto</option>
                  <option value="fail">Recusada pelo prestador</option>
                </select>
              </details>
            </motion.div>
          )}

        {/* ================= ETAPA B & C — REVISÃO E CONFIRMAÇÃO EXPLÍCITA ================= */}
        {step === "review" && fromAccount && (
          <motion.div
            key="step-review"
            initial={{ opacity: 0.4 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0.4 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            /* Bottom padding clears the fixed action bar on mobile. */
            className="space-y-5 pb-[calc(11rem+env(safe-area-inset-bottom))] sm:pb-0"
          >
            {/* One title and one trust pill — the back action lives with the actions, not here */}
            <header className="space-y-2.5">
              <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-volt-ink-muted">
                    Último passo
                  </p>
                  <h2 className="mt-1 text-[21px] font-extrabold leading-tight tracking-[-0.02em] text-volt-ink sm:text-2xl">
                    Rever e confirmar envio
                  </h2>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-volt-lime/30 bg-volt-lime/10 px-3 py-1 text-[11px] font-semibold text-volt-lime">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Débito protegido
                </span>
              </div>
              <p className="max-w-[48ch] text-[13px] leading-relaxed text-volt-ink-muted">
                Confirma quem recebe e o total a debitar antes de autorizar o movimento.
              </p>
            </header>

            {/* Payer → recipient as one path, instead of overlapping summary cards */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-stretch">
              <div className="rounded-2xl border border-walk-border bg-walk-surface-alt p-3.5">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-walk-surface font-mono text-[11px] font-bold text-walk-ink ring-1 ring-walk-border">
                    {fromAccount.currency}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-volt-ink-muted">
                      De
                    </p>
                    <p className="truncate text-[13px] font-semibold text-walk-ink">
                      Conta {fromAccount.currency}
                    </p>
                  </div>
                </div>
                <p className="mt-2.5 line-clamp-2 font-mono text-[11px] leading-snug text-walk-ink-secondary">
                  {fromAccount.accountNumber}
                </p>
              </div>

              <div className="hidden items-center justify-center sm:flex" aria-hidden="true">
                <span className="flex h-7 w-7 items-center justify-center rounded-full border border-walk-border bg-walk-surface text-volt-ink-muted">
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>

              <div className="rounded-2xl border border-walk-border bg-walk-surface-alt p-3.5">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-volt-lime text-[11px] font-bold text-volt-lime-ink">
                    {kind === "beneficiary" && selectedBen
                      ? getInitials(selectedBen.name)
                      : toAccount?.currency ?? "WL"}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-volt-ink-muted">
                      Para
                    </p>
                    <p className="truncate text-[13px] font-semibold text-walk-ink">
                      {kind === "beneficiary" && selectedBen
                        ? selectedBen.name
                        : `Conta própria ${toAccount?.currency ?? "WALK"}`}
                    </p>
                  </div>
                </div>
                <p className="mt-2.5 line-clamp-2 font-mono text-[11px] leading-snug text-walk-ink-secondary">
                  {kind === "beneficiary" && selectedBen
                    ? `${selectedBen.bankName} · ${selectedBen.accountIdentifier}`
                    : toAccount?.accountNumber}
                </p>
              </div>
            </div>

            {/* The number that matters first, then the quiet breakdown */}
            <div className="overflow-hidden rounded-2xl border border-walk-border bg-walk-surface">
              <div className="flex items-end justify-between gap-3 border-b border-walk-border bg-walk-surface-alt/70 px-4 py-4">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-volt-ink-muted">
                    Total a debitar
                  </p>
                  <p className="mt-1 font-mono text-[26px] font-extrabold leading-none tracking-[-0.02em] tabular-nums text-walk-ink sm:text-[30px]">
                    {formatMinorMoney(
                      liveValidation.totalDebitMinor,
                      fromAccount.currency
                    )}
                  </p>
                </div>
                <CurrencyBadge currency={fromAccount.currency} size="md" />
              </div>
              <dl className="divide-y divide-walk-border text-[13px]">
                <div className="flex items-center justify-between gap-4 px-4 py-3">
                  <dt className="text-walk-ink-secondary">Montante enviado</dt>
                  <dd className="font-mono font-semibold tabular-nums text-walk-ink">
                    {formatMinorMoney(
                      liveValidation.amountMinor,
                      fromAccount.currency
                    )}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 px-4 py-3">
                  <dt className="text-walk-ink-secondary">Comissão WALK</dt>
                  <dd className="font-mono font-semibold tabular-nums text-walk-ink">
                    {formatMinorMoney(
                      liveValidation.feeMinor,
                      fromAccount.currency
                    )}
                  </dd>
                </div>
                {description.trim() && (
                  <div className="flex items-center justify-between gap-4 px-4 py-3">
                    <dt className="shrink-0 text-walk-ink-secondary">Nota</dt>
                    <dd className="max-w-[60%] truncate text-right font-medium text-walk-ink">
                      {description.trim()}
                    </dd>
                  </div>
                )}
              </dl>
            </div>

            {kind === "beneficiary" &&
              selectedBen &&
              selectedBen.currency !== fromAccount.currency && (
                <AlertBanner
                  tone="warning"
                  title="Moeda diferente da conta preferencial do destinatário"
                  description={`Esta transferência será enviada em ${fromAccount.currency}. O destinatário tem conta registada em ${selectedBen.currency}.`}
                />
              )}

            <div className="flex items-start gap-2.5 rounded-xl border border-walk-border/70 bg-walk-surface-alt/50 p-3 text-[11px]">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-volt-lime" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-semibold text-walk-ink">
                  Sem risco de cobrança dupla
                </p>
                <p className="mt-0.5 break-all font-mono text-walk-ink-muted">
                  Chave {idempotencyKey}
                </p>
              </div>
            </div>

            {/* Uncertain Network / Timeout Outcome Recovery Panel */}
            {uncertainState && (
              <div
                role="alert"
                className="space-y-3 rounded-2xl border border-amber-500/35 bg-walk-warning-bg p-4 text-xs"
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-walk-warning" />
                  <div className="space-y-1">
                    <p className="font-bold text-walk-warning">
                      {uncertainState.checkedNotFound
                        ? "Nenhuma operação registada no servidor"
                        : "Resultado incerto — sem reenvio automático"}
                    </p>
                    <p className="leading-relaxed text-walk-ink-secondary">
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
                    <RefreshCw className="h-3.5 w-3.5" /> Verificar estado no servidor
                  </Button>
                </div>
              </div>
            )}

            {/* Processing Indicator */}
            {submitting && (
              <div
                role="status"
                aria-live="polite"
                className="flex items-center gap-3 rounded-xl border border-walk-border bg-walk-surface-alt px-4 py-3 text-xs text-walk-ink-secondary"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-walk-surface font-mono text-[11px] font-semibold text-walk-ink">
                  {fromAccount.currency}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-semibold text-walk-ink">
                    {formatMinorMoney(
                      liveValidation.totalDebitMinor,
                      fromAccount.currency
                    )}{" "}
                    para{" "}
                    {kind === "beneficiary" && selectedBen
                      ? selectedBen.name
                      : (toAccount?.accountNumber ?? "—")}
                  </p>
                  <p className="truncate">A confirmar com o ledger…</p>
                </div>
              </div>
            )}

            {/* Actions: back stays quiet, confirm carries the weight. On mobile both
                pin to the bottom of the screen so the commitment never sits below the
                fold; from sm up they return to the flow under the cards. */}
            <div className="fixed inset-x-0 bottom-0 z-40 space-y-2.5 border-t border-white/10 bg-volt-canvas px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-14px_34px_-22px_rgba(0,0,0,0.9)] sm:static sm:mx-0 sm:space-y-2.5 sm:border-0 sm:bg-transparent sm:px-0 sm:pb-0 sm:pt-1 sm:shadow-none">
              <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:items-stretch">
                <Button
                  type="button"
                  variant="outline"
                  disabled={submitting}
                  onClick={() => {
                    setError(null);
                    setUncertainState(null);
                    setStep("amount");
                  }}
                  className="order-2 h-auto min-h-[44px] shrink-0 px-5 sm:order-1 sm:min-h-[52px]"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Voltar e editar
                </Button>
                <ConfirmSend
                  className="order-1 flex-1 sm:order-2"
                  totalMinor={liveValidation.totalDebitMinor}
                  currency={fromAccount.currency}
                  submitting={submitting}
                  disabled={Boolean(uncertainState) && !uncertainState?.checkedNotFound}
                  onConfirm={() => void handleConfirmTransfer()}
                />
              </div>
              <p className="text-center text-[11px] leading-relaxed text-volt-ink-muted">
                Ao confirmar, autorizas um único débito no ledger WALK.
              </p>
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
                ? `${fromAccount.currency} · ${fromAccount.accountNumber}`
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

          <aside className="hidden w-full max-w-[420px] shrink-0 lg:block">
            {step === "review" ? (
              /* Review already carries the destination and the total: the sidebar stops
                 repeating them and answers the questions the review raises — what is
                 left, how much of the daily limit this uses, and whether anything is off. */
              <div className="sticky top-6 space-y-4">
                <div className="rounded-[28px] border border-white/10 bg-white/[0.03] p-6 backdrop-blur">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-volt-ink-muted">
                    Verificação
                  </p>
                  <dl className="mt-5 space-y-4 text-sm">
                    <div>
                      <div className="flex items-baseline justify-between gap-3">
                        <dt className="text-volt-ink-muted">Saldo depois do envio</dt>
                        <dd className="text-right font-mono text-base font-semibold tabular-nums text-volt-ink">
                          {fromAccount
                            ? formatMinorMoney(remainingAfterDebitMinor, fromAccount.currency, {
                                masked: hideBalances,
                              })
                            : "—"}
                        </dd>
                      </div>
                      <p className="mt-1 text-[11px] text-volt-ink-muted">
                        {fromAccount
                          ? `de ${formatMinorMoney(fromAccount.availableMinor, fromAccount.currency, { masked: hideBalances })} disponíveis hoje`
                          : "Conta de origem por definir"}
                      </p>
                    </div>
                    <div className="border-t border-white/10 pt-4">
                      <div className="flex items-baseline justify-between gap-3">
                        <dt className="text-volt-ink-muted">Limite diário</dt>
                        <dd className="font-mono text-[12px] font-semibold tabular-nums text-volt-ink">
                          {dailyLimitUsedLabel}
                        </dd>
                      </div>
                      <div
                        className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-volt-capsule"
                        aria-hidden="true"
                      >
                        <div
                          className="h-full rounded-full bg-volt-lime"
                          style={{ width: `${dailyLimitUsedPct}%` }}
                        />
                      </div>
                      <p className="mt-2 text-[11px] leading-relaxed text-volt-ink-muted">
                        <span className="font-semibold tabular-nums text-volt-ink">
                          {fromAccount
                            ? formatMinorMoney(liveValidation.amountMinor, fromAccount.currency)
                            : "—"}
                        </span>{" "}
                        de {formatMinorMoney(dailyTransferLimitMinor, "EUR")} neste envio
                      </p>
                    </div>
                  </dl>
                </div>

                <div className="rounded-[28px] border border-white/10 bg-white/[0.02] p-5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-volt-ink-muted">
                    Antes de confirmar
                  </p>
                  <ul className="mt-3.5 space-y-2.5 text-[12px] text-volt-ink-secondary">
                    <li className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-volt-lime" aria-hidden="true" />
                      {kind === "beneficiary" && selectedBen
                        ? "Beneficiário identificado"
                        : "Conta própria escolhida"}
                    </li>
                    <li className="flex items-start gap-2">
                      {insufficientBalance ? (
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-walk-warning" aria-hidden="true" />
                      ) : (
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-volt-lime" aria-hidden="true" />
                      )}
                      {insufficientBalance
                        ? "Saldo insuficiente para este envio"
                        : "Saldo cobre o envio e a comissão"}
                    </li>
                  </ul>
                </div>
              </div>
            ) : step === "receipt" ? (
              /* The receipt already names the movement, the amount and the destination:
                 the sidebar keeps only the figure that changed because of it. */
              <div className="sticky top-6">
                <div className="rounded-[28px] border border-white/10 bg-white/[0.02] p-6">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-volt-ink-muted">
                    Disponível
                  </p>
                  <p className="mt-2 text-2xl font-bold tabular-nums text-volt-ink">
                    {fromAccount
                      ? formatMinorMoney(fromAccount.availableMinor, fromAccount.currency, {
                          masked: hideBalances,
                        })
                      : "—"}
                  </p>
                  <p className="mt-1 text-xs text-volt-ink-muted">
                    Limite diário {formatMinorMoney(dailyTransferLimitMinor, "EUR")}
                  </p>
                </div>
              </div>
            ) : (
            <div className="sticky top-6 space-y-4">
              <div className="rounded-[28px] border border-white/10 bg-white/[0.03] p-6 backdrop-blur">
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-volt-ink-muted">
                  Resumo da transferência
                </p>
                <p className="mt-3 text-[42px] font-bold leading-none tracking-[-0.04em] tabular-nums text-volt-ink">
                  <span className="mr-1.5 align-top text-lg font-semibold text-volt-ink-muted">
                    {currencySymbol}
                  </span>
                  {formatHeroAmount(amountInput)}
                </p>
                <dl className="mt-6 space-y-3 text-sm">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-volt-ink-muted">Para</dt>
                    <dd className="truncate text-right font-semibold text-volt-ink">
                      {recipientTarget || "—"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-volt-ink-muted">De</dt>
                    <dd className="truncate text-right font-semibold text-volt-ink">
                      {fromAccount
                        ? `${fromAccount.currency} · ${fromAccount.accountNumber}`
                        : "—"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-volt-ink-muted">Comissão</dt>
                    <dd className="text-right font-semibold tabular-nums text-volt-ink">
                      {fromAccount
                        ? formatMinorMoney(feePreview.feeMinor, fromAccount.currency)
                        : "—"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 border-t border-white/10 pt-3">
                    <dt className="text-volt-ink-muted">Total a debitar</dt>
                    <dd className="text-right font-semibold tabular-nums text-volt-ink">
                      {fromAccount
                        ? formatMinorMoney(liveValidation.totalDebitMinor, fromAccount.currency)
                        : "—"}
                    </dd>
                  </div>
                </dl>
              </div>
              <div className="rounded-[28px] border border-white/10 bg-white/[0.02] p-6">
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-volt-ink-muted">
                  Disponível
                </p>
                <p className="mt-2 text-2xl font-bold tabular-nums text-volt-ink">
                  {fromAccount
                    ? formatMinorMoney(fromAccount.availableMinor, fromAccount.currency, {
                        masked: hideBalances,
                      })
                    : "—"}
                </p>
                <p className="mt-1 text-xs text-volt-ink-muted">
                  Limite diário {formatMinorMoney(dailyTransferLimitMinor, "EUR")}
                </p>
              </div>
              <p className="px-2 text-[11px] leading-relaxed text-volt-ink-muted">
                Transferência protegida. Confirma sempre o destinatário antes de enviar.
              </p>
            </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
