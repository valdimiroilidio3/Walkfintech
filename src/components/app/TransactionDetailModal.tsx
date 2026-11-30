"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeftRight,
  Ban,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  CreditCard,
  Download,
  Flag,
  Lock,
  RefreshCw,
  RotateCcw,
  Share2,
  ShieldAlert,
  UserRound,
  WifiOff,
  X,
  XCircle,
} from "lucide-react";
import { useOptionalAppContext } from "@/components/app/AppContext";
import { resolveTransactionVisual } from "@/components/app/TransactionListItem";
import { Button, Skeleton, StatusBadge } from "@/components/ui/primitives";
import { formatMinorMoney } from "@/lib/money";
import {
  buildSupportHrefForTransaction,
  buildTransactionReceiptText,
  buildTransactionSharePayload,
  classifyTransactionFetchError,
  formatCurrencyNamePt,
  formatDateWithTimezonePt,
  formatSystemAccountLabel,
  formatTransactionTypeLabel,
  getTransactionStatusVisual,
  TransactionDetailFetcher,
  type TransactionDetailErrorState,
} from "@/lib/transaction-detail";
import { cn } from "@/lib/utils";
import type {
  TransactionDetailPayload,
  TransactionRecord,
  TransactionStatus,
} from "@/lib/types";

export interface TransactionDetailModalProps {
  transactionId: string | null;
  onClose: () => void;
  onUpdated?: () => void;
  /** Optional non-authoritative preview while canonical server record loads. */
  previewTransaction?: TransactionRecord | null;
}

type PendingAction = "settle" | "cancel" | "fail";

const PENDING_ACTION_COPY: Record<
  PendingAction,
  {
    label: string;
    confirmTitle: string;
    confirmDescription: string;
    confirmButton: string;
    variant: "primary" | "outline" | "danger";
  }
> = {
  settle: {
    label: "Liquidar",
    confirmTitle: "Confirmar liquidação",
    confirmDescription:
      "A operação pendente será confirmada e lançada definitivamente no ledger da conta.",
    confirmButton: "Confirmar liquidação",
    variant: "primary",
  },
  cancel: {
    label: "Cancelar pendente",
    confirmTitle: "Cancelar operação pendente",
    confirmDescription:
      "O montante reservado voltará a ficar imediatamente disponível na conta.",
    confirmButton: "Confirmar cancelamento",
    variant: "outline",
  },
  fail: {
    label: "Marcar falhada",
    confirmTitle: "Registar operação como falhada",
    confirmDescription:
      "A operação ficará marcada como falhada pelo prestador sem qualquer débito no saldo.",
    confirmButton: "Confirmar falha",
    variant: "danger",
  },
};

function StatusIcon({
  status,
  className = "h-3.5 w-3.5",
}: {
  status: TransactionStatus;
  className?: string;
}) {
  switch (status) {
    case "completed":
      return <CheckCircle2 className={className} aria-hidden="true" />;
    case "pending":
      return <Clock className={className} aria-hidden="true" />;
    case "failed":
      return <XCircle className={className} aria-hidden="true" />;
    case "cancelled":
      return <Ban className={className} aria-hidden="true" />;
    case "reversed":
      return <RotateCcw className={className} aria-hidden="true" />;
    default:
      return <AlertCircle className={className} aria-hidden="true" />;
  }
}

function ErrorIcon({ kind }: { kind: TransactionDetailErrorState["kind"] }) {
  switch (kind) {
    case "network":
      return <WifiOff className="h-6 w-6 text-walk-warning" aria-hidden="true" />;
    case "session_expired":
      return (
        <ShieldAlert className="h-6 w-6 text-walk-danger" aria-hidden="true" />
      );
    case "unauthorized":
      return <Lock className="h-6 w-6 text-walk-danger" aria-hidden="true" />;
    case "not_found":
      return (
        <AlertCircle
          className="h-6 w-6 text-walk-ink-secondary"
          aria-hidden="true"
        />
      );
    default:
      return (
        <AlertCircle className="h-6 w-6 text-walk-danger" aria-hidden="true" />
      );
  }
}

function triggerHapticFeedback() {
  if (
    typeof navigator !== "undefined" &&
    typeof navigator.vibrate === "function"
  ) {
    try {
      navigator.vibrate(10);
    } catch {
      // Ignore unsupported environments
    }
  }
}

export function TransactionDetailModal({
  transactionId,
  onClose,
  onUpdated,
  previewTransaction = null,
}: TransactionDetailModalProps) {
  const appCtx = useOptionalAppContext();
  const prefersReducedMotion = useReducedMotion();

  const timeZone = appCtx?.user.timezone || "Europe/Lisbon";
  const hideBalances = appCtx?.hideBalances ?? false;
  const markSessionExpired = appCtx?.markSessionExpired;

  const [loading, setLoading] = useState(Boolean(transactionId));
  const [detail, setDetail] = useState<TransactionDetailPayload | null>(null);
  const [errorState, setErrorState] =
    useState<TransactionDetailErrorState | null>(null);

  const [pendingConfirm, setPendingConfirm] = useState<PendingAction | null>(
    null
  );
  const [resolvingAction, setResolvingAction] = useState<PendingAction | null>(
    null
  );
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const [copiedRef, setCopiedRef] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [liveMessage, setLiveMessage] = useState("");

  // Concurrency, race-condition & deduplication guards
  const fetcherRef = useRef<TransactionDetailFetcher | null>(null);
  if (!fetcherRef.current) {
    fetcherRef.current = new TransactionDetailFetcher((input, init) =>
      fetch(input, init)
    );
  }
  const resolvingRef = useRef(false);

  // Accessibility focus management refs
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const isOpen = Boolean(transactionId);

  const fetchDetail = useCallback(
    async (id: string, opts?: { force?: boolean }) => {
      const normalizedId = id.trim();
      if (!normalizedId || !fetcherRef.current) return;

      setLoading(true);
      setErrorState(null);
      setActionError(null);

      const outcome = await fetcherRef.current.load(normalizedId, opts);
      if (outcome.status === "stale" || outcome.status === "deduped") {
        return;
      }

      if (outcome.status === "error") {
        if (outcome.error.requiresReauth) {
          markSessionExpired?.();
        }
        setDetail(null);
        setErrorState(outcome.error);
        setLoading(false);
        return;
      }

      setDetail(outcome.data);
      setErrorState(null);
      setLoading(false);
    },
    [markSessionExpired]
  );

  // Trigger fresh load on open/selection change; cleanly reset all state on close
  useEffect(() => {
    if (!transactionId) {
      fetcherRef.current?.reset();
      setLoading(false);
      setDetail(null);
      setErrorState(null);
      setPendingConfirm(null);
      setResolvingAction(null);
      setActionError(null);
      setActionSuccess(null);
      setCopiedRef(false);
      setShareFeedback(null);
      setLiveMessage("");
      return;
    }

    setDetail(null);
    setPendingConfirm(null);
    setActionError(null);
    setActionSuccess(null);
    setCopiedRef(false);
    setShareFeedback(null);

    void fetchDetail(transactionId, { force: true });

    return () => {
      fetcherRef.current?.reset();
    };
  }, [transactionId, fetchDetail]);

  // Background scroll lock + Escape key + focus restoration
  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusTimer = window.setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 30);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (pendingConfirm && !resolvingRef.current) {
          setPendingConfirm(null);
          return;
        }
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [isOpen, onClose, pendingConfirm]);

  async function handleCopyReference() {
    if (!detail?.transaction.reference) return;
    const refText = detail.transaction.reference;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(refText);
      }
      triggerHapticFeedback();
      setCopiedRef(true);
      setLiveMessage(`Referência ${refText} copiada.`);
      window.setTimeout(() => setCopiedRef(false), 2200);
    } catch {
      setLiveMessage("Não foi possível copiar automaticamente.");
    }
  }

  function handleDownloadReceipt() {
    if (!detail) return;
    const text = buildTransactionReceiptText(detail, timeZone);
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `walk-comprovativo-${detail.transaction.reference}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    triggerHapticFeedback();
    setLiveMessage("Comprovativo descarregado.");
  }

  async function handleShare() {
    if (!detail) return;
    const payload = buildTransactionSharePayload(detail, timeZone);
    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({
          title: payload.title,
          text: payload.text,
        });
        setShareFeedback("Partilhado");
        setLiveMessage("Resumo do movimento partilhado.");
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(payload.text);
        setShareFeedback("Resumo copiado");
        setLiveMessage("Resumo do movimento copiado para partilha.");
      }
      triggerHapticFeedback();
      window.setTimeout(() => setShareFeedback(null), 2200);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setShareFeedback("Falha ao partilhar");
      window.setTimeout(() => setShareFeedback(null), 2200);
    }
  }

  async function handleConfirmedResolve(action: PendingAction) {
    if (!detail || resolvingRef.current) return;
    resolvingRef.current = true;
    setResolvingAction(action);
    setActionError(null);
    setActionSuccess(null);

    const txId = detail.transaction.id;
    try {
      const res = await fetch(
        `/api/transfers/${encodeURIComponent(txId)}/resolve`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action }),
        }
      );

      let data: { message?: string; error?: string; code?: string } = {};
      try {
        data = (await res.json()) as typeof data;
      } catch {
        data = {};
      }

      if (res.status === 401) {
        markSessionExpired?.();
        setErrorState(classifyTransactionFetchError({ status: 401 }));
        setPendingConfirm(null);
        return;
      }

      if (!res.ok) {
        setActionError(
          data.error || "Não foi possível atualizar o estado da operação."
        );
        return;
      }

      triggerHapticFeedback();
      setPendingConfirm(null);
      setActionSuccess(data.message || "Estado da operação atualizado.");
      setLiveMessage(data.message || "Estado da operação atualizado.");

      // Always re-fetch canonical backend state after mutation
      await fetchDetail(txId, { force: true });
      onUpdated?.();
    } catch {
      setActionError(
        "Falha de rede ao comunicar com o servidor. Nenhum estado foi alterado localmente."
      );
    } finally {
      resolvingRef.current = false;
      setResolvingAction(null);
    }
  }

  // Compatible non-authoritative preview strictly during loading
  const compatiblePreview =
    loading &&
    !detail &&
    !errorState &&
    previewTransaction &&
    previewTransaction.id === transactionId
      ? previewTransaction
      : null;

  const tx = detail?.transaction ?? null;
  const statusVisual = tx ? getTransactionStatusVisual(tx.status) : null;
  const txVisual = tx ? resolveTransactionVisual(tx) : null;
  const TxIcon = txVisual?.icon ?? CreditCard;

  const signedAmount = tx
    ? tx.direction === "debit"
      ? -tx.amountMinor
      : tx.amountMinor
    : 0;

  const amountColorClass = tx
    ? tx.status === "failed"
      ? "text-walk-danger"
      : tx.direction === "credit"
        ? "text-walk-green-text"
        : "text-walk-ink"
    : "text-walk-ink";

  const hasPendingActions = Boolean(
    detail &&
      (detail.capabilities.canSettle ||
        detail.capabilities.canCancel ||
        detail.capabilities.canFail)
  );

  const infoRows: Array<{
    label: string;
    value: string;
    subvalue?: string;
    mono?: boolean;
    breakAll?: boolean;
    copyable?: boolean;
    tone?: "danger" | "default";
  }> = tx
    ? [
        {
          label: "Tipo de movimento",
          value: formatTransactionTypeLabel(tx.type),
        },
        ...(detail?.account
          ? [
              {
                label: "Conta utilizada",
                value: detail.account.accountLabel,
                subvalue: detail.account.maskedNumber,
              },
            ]
          : []),
        ...(detail?.card
          ? [
              {
                label: "Cartão utilizado",
                value: detail.card.label,
                subvalue: `•••• ${detail.card.last4}`,
              },
            ]
          : []),
        {
          label:
            tx.direction === "credit"
              ? "Remetente / Origem"
              : tx.type === "card_payment" || tx.type === "service_payment"
                ? "Comerciante"
                : "Beneficiário / Contraparte",
          value: tx.counterpartyName,
          subvalue: detail?.beneficiary
            ? `${detail.beneficiary.bankName} · ${detail.beneficiary.country}`
            : undefined,
        },
        {
          label: "Categoria",
          value: tx.category,
        },
        {
          label: "Referência da operação",
          value: tx.reference,
          mono: true,
          breakAll: true,
          copyable: true,
        },
        {
          label: "Identificador da transação",
          value: tx.id,
          mono: true,
          breakAll: true,
        },
        {
          label: "Moeda original",
          value: formatCurrencyNamePt(tx.currency),
        },
        {
          label: "Data de criação",
          value: formatDateWithTimezonePt(tx.createdAt, timeZone),
        },
        ...(detail?.completedAt
          ? [
              {
                label: "Data de conclusão",
                value: formatDateWithTimezonePt(detail.completedAt, timeZone),
              },
            ]
          : []),
        {
          label: "Estado",
          value: statusVisual ? `${statusVisual.label} · ${statusVisual.shortNote}` : tx.status,
        },
        ...(detail?.failureReason
          ? [
              {
                label: "Motivo da falha",
                value: detail.failureReason,
                tone: "danger" as const,
              },
            ]
          : []),
        ...(!detail?.fxConversion && tx.feeMinor > 0
          ? [
              {
                label: "Comissão",
                value: formatMinorMoney(tx.feeMinor, tx.currency, {
                  masked: hideBalances,
                }),
                mono: true,
              },
            ]
          : []),
        ...(tx.description
          ? [
              {
                label: "Descrição",
                value: tx.description,
              },
            ]
          : []),
      ]
    : [];

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="tx-detail-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tx-detail-sheet-title"
          data-testid="transaction-detail-sheet"
          initial={prefersReducedMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={prefersReducedMotion ? undefined : { opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-[70] flex items-end sm:items-stretch sm:justify-end bg-black/55 backdrop-blur-[4px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          {/* Screen-reader live region for copy / share / status updates */}
          <span className="sr-only" role="status" aria-live="polite">
            {liveMessage}
          </span>

          <motion.div
            key="tx-detail-panel"
            initial={
              prefersReducedMotion
                ? false
                : { opacity: 0.92, y: 24 }
            }
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: 20 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              "relative flex w-full flex-col overflow-hidden bg-walk-surface text-walk-ink shadow-walk-lg",
              "max-h-[92dvh] rounded-t-[28px] border-t border-walk-border pb-safe",
              "sm:h-full sm:max-h-none sm:max-w-[468px] sm:rounded-none sm:rounded-l-[28px] sm:border-t-0 sm:border-l sm:pb-0"
            )}
          >
            {/* Mobile Bottom-Sheet Drag Handle */}
            <div
              className="flex justify-center pt-2.5 pb-1 sm:hidden"
              aria-hidden="true"
            >
              <span className="h-1 w-10 rounded-full bg-walk-border-strong/90" />
            </div>

            {/* Sticky Accessible Header */}
            <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-walk-border bg-walk-surface/95 backdrop-blur-md px-5 py-3.5 sm:px-6 sm:py-4">
              <div className="min-w-0">
                <h2
                  id="tx-detail-sheet-title"
                  className="text-base sm:text-lg font-bold tracking-tight text-walk-ink"
                >
                  Detalhe do movimento
                </h2>
                {tx && (
                  <p className="mt-0.5 truncate font-mono text-[11px] text-walk-ink-muted">
                    {tx.reference}
                  </p>
                )}
              </div>

              <button
                ref={closeButtonRef}
                type="button"
                onClick={onClose}
                aria-label="Fechar detalhe do movimento"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-walk-border bg-walk-surface-alt text-walk-ink-secondary transition-colors hover:bg-walk-muted hover:text-walk-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </header>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6 sm:py-6 space-y-5">
              {/* LOADING STATE */}
              {loading && (
                <div
                  data-testid="tx-detail-loading"
                  aria-busy="true"
                  aria-label="A carregar detalhe do movimento"
                  className="space-y-5"
                >
                  {compatiblePreview ? (
                    <div className="rounded-3xl border border-walk-border bg-walk-surface-alt/70 p-5 text-center space-y-2">
                      <p className="text-xs font-semibold text-walk-ink-secondary truncate">
                        {compatiblePreview.counterpartyName}
                      </p>
                      <p className="font-mono text-2xl font-bold tabular-nums text-walk-ink">
                        {formatMinorMoney(
                          compatiblePreview.direction === "debit"
                            ? -compatiblePreview.amountMinor
                            : compatiblePreview.amountMinor,
                          compatiblePreview.currency,
                          { signed: true, masked: hideBalances }
                        )}
                      </p>
                      <p className="text-[11px] text-walk-ink-muted">
                        A confirmar dados no servidor WALK…
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-3xl border border-walk-border bg-walk-surface-alt/60 p-6 flex flex-col items-center gap-3">
                      <Skeleton className="h-12 w-12 rounded-full" />
                      <Skeleton className="h-4 w-40" />
                      <Skeleton className="h-9 w-48" />
                      <Skeleton className="h-5 w-28 rounded-full" />
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-2.5">
                    <Skeleton className="h-16 rounded-2xl" />
                    <Skeleton className="h-16 rounded-2xl" />
                    <Skeleton className="h-16 rounded-2xl" />
                  </div>

                  <div className="rounded-2xl border border-walk-border p-4 space-y-3">
                    <Skeleton className="h-3.5 w-36" />
                    <Skeleton className="h-5 w-full" />
                    <Skeleton className="h-5 w-full" />
                    <Skeleton className="h-5 w-5/6" />
                    <Skeleton className="h-5 w-4/5" />
                  </div>
                </div>
              )}

              {/* DISTINCT ERROR STATES */}
              {!loading && errorState && (
                <div
                  role="alert"
                  data-testid={`tx-detail-error-${errorState.kind}`}
                  className="rounded-3xl border border-walk-border bg-walk-surface-alt/70 px-6 py-8 text-center space-y-4"
                >
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-walk-border bg-walk-surface shadow-walk-xs">
                    <ErrorIcon kind={errorState.kind} />
                  </div>

                  <div className="space-y-1.5">
                    <h3 className="text-base font-bold text-walk-ink">
                      {errorState.title}
                    </h3>
                    <p className="mx-auto max-w-xs text-xs leading-relaxed text-walk-ink-secondary">
                      {errorState.description}
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 pt-2">
                    {errorState.requiresReauth && (
                      <Link href="/entrar?expired=1" className="w-full sm:w-auto">
                        <Button size="md" variant="primary" fullWidth>
                          Iniciar sessão
                        </Button>
                      </Link>
                    )}

                    {errorState.canRetry && transactionId && (
                      <Button
                        size="md"
                        variant="primary"
                        onClick={() =>
                          void fetchDetail(transactionId, { force: true })
                        }
                      >
                        <RefreshCw className="h-4 w-4" aria-hidden="true" />
                        Tentar novamente
                      </Button>
                    )}

                    <Button size="md" variant="outline" onClick={onClose}>
                      Voltar à lista
                    </Button>
                  </div>
                </div>
              )}

              {/* AUTHORITATIVE LOADED DETAIL */}
              {!loading && !errorState && detail && tx && statusVisual && (
                <>
                  {/* Action status feedback */}
                  {actionSuccess && (
                    <div
                      role="status"
                      className="flex items-start gap-2.5 rounded-2xl border border-walk-green/25 bg-walk-success-bg px-4 py-3 text-xs text-walk-ink"
                    >
                      <CheckCircle2
                        className="h-4 w-4 shrink-0 text-walk-green-text mt-0.5"
                        aria-hidden="true"
                      />
                      <p className="leading-relaxed">{actionSuccess}</p>
                    </div>
                  )}

                  {actionError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 rounded-2xl border border-red-500/30 bg-walk-danger-bg px-4 py-3 text-xs text-walk-ink"
                    >
                      <AlertCircle
                        className="h-4 w-4 shrink-0 text-walk-danger mt-0.5"
                        aria-hidden="true"
                      />
                      <p className="leading-relaxed">{actionError}</p>
                    </div>
                  )}

                  {/* 1. FINANCIAL SUMMARY CARD */}
                  <section
                    aria-label="Resumo financeiro do movimento"
                    className="rounded-3xl border border-walk-border bg-walk-surface-alt/80 px-5 py-6 text-center space-y-3"
                  >
                    <div className="flex justify-center">
                      <span
                        className={cn(
                          "flex h-12 w-12 items-center justify-center rounded-2xl border border-walk-border/70 shadow-walk-xs",
                          txVisual?.lightBg,
                          txVisual?.darkBg,
                          txVisual?.iconColor
                        )}
                        aria-hidden="true"
                      >
                        <TxIcon className="h-5 w-5" />
                      </span>
                    </div>

                    <div className="space-y-0.5">
                      <p className="text-sm font-bold text-walk-ink break-words">
                        {tx.counterpartyName}
                      </p>
                      <p className="text-xs text-walk-ink-muted break-words">
                        {tx.title}
                      </p>
                    </div>

                    <div className="pt-1">
                      <p
                        data-testid="tx-detail-amount"
                        className={cn(
                          "font-mono text-3xl sm:text-[34px] font-extrabold tracking-tight tabular-nums leading-none break-words",
                          amountColorClass
                        )}
                      >
                        {formatMinorMoney(signedAmount, tx.currency, {
                          signed: true,
                          masked: hideBalances,
                        })}
                      </p>
                      <p className="mt-1.5 text-[11px] font-medium text-walk-ink-muted">
                        {formatDateWithTimezonePt(tx.createdAt, timeZone)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                      <StatusBadge tone={statusVisual.tone}>
                        <StatusIcon status={tx.status} />
                        <span>{statusVisual.label}</span>
                      </StatusBadge>

                      <span className="inline-flex items-center rounded-full border border-walk-border bg-walk-surface px-2.5 py-0.5 font-mono text-[11px] font-semibold text-walk-ink-secondary">
                        {tx.currency}
                      </span>

                      {tx.isSimulated && (
                        <span className="inline-flex items-center rounded-full border border-walk-border bg-walk-surface px-2.5 py-0.5 text-[11px] font-medium text-walk-ink-muted">
                          Modo Demo
                        </span>
                      )}
                    </div>
                  </section>

                  {/* 2. SMART CONTEXTUAL QUICK ACTIONS */}
                  <section aria-label="Ações do movimento" className="space-y-2.5">
                    <div className="grid grid-cols-3 gap-2">
                      {detail.capabilities.canCopyReference && (
                        <button
                          type="button"
                          onClick={() => void handleCopyReference()}
                          className="flex min-h-[68px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-walk-border bg-walk-surface px-2.5 py-2.5 text-center transition-colors hover:border-walk-border-strong hover:bg-walk-surface-alt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green"
                        >
                          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-walk-surface-alt text-walk-ink">
                            {copiedRef ? (
                              <Check
                                className="h-4 w-4 text-walk-green-text"
                                aria-hidden="true"
                              />
                            ) : (
                              <Copy className="h-4 w-4" aria-hidden="true" />
                            )}
                          </span>
                          <span className="text-[11px] font-semibold leading-tight text-walk-ink">
                            {copiedRef ? "Copiada" : "Copiar ref."}
                          </span>
                        </button>
                      )}

                      {detail.capabilities.canDownloadReceipt && (
                        <button
                          type="button"
                          onClick={handleDownloadReceipt}
                          className="flex min-h-[68px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-walk-border bg-walk-surface px-2.5 py-2.5 text-center transition-colors hover:border-walk-border-strong hover:bg-walk-surface-alt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green"
                        >
                          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-walk-surface-alt text-walk-ink">
                            <Download className="h-4 w-4" aria-hidden="true" />
                          </span>
                          <span className="text-[11px] font-semibold leading-tight text-walk-ink">
                            Comprovativo
                          </span>
                        </button>
                      )}

                      {detail.capabilities.canShare && (
                        <button
                          type="button"
                          onClick={() => void handleShare()}
                          className="flex min-h-[68px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-walk-border bg-walk-surface px-2.5 py-2.5 text-center transition-colors hover:border-walk-border-strong hover:bg-walk-surface-alt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green"
                        >
                          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-walk-surface-alt text-walk-ink">
                            <Share2 className="h-4 w-4" aria-hidden="true" />
                          </span>
                          <span className="text-[11px] font-semibold leading-tight text-walk-ink">
                            {shareFeedback || "Partilhar"}
                          </span>
                        </button>
                      )}
                    </div>

                    {/* Secondary Contextual Actions (strictly server-authorized) */}
                    <div className="flex flex-wrap gap-2">
                      {detail.capabilities.canViewBeneficiary &&
                        detail.beneficiary && (
                          <Link
                            href={`/app/beneficiarios?highlight=${encodeURIComponent(detail.beneficiary.id)}`}
                            onClick={onClose}
                            className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-walk-border bg-walk-surface px-3.5 text-xs font-semibold text-walk-ink transition-colors hover:border-walk-border-strong hover:bg-walk-surface-alt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green"
                          >
                            <UserRound
                              className="h-3.5 w-3.5 text-walk-ink-secondary"
                              aria-hidden="true"
                            />
                            <span>Ver beneficiário</span>
                          </Link>
                        )}

                      {detail.capabilities.canRetry &&
                        detail.capabilities.retryHref && (
                          <Link
                            href={detail.capabilities.retryHref}
                            onClick={onClose}
                            className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-walk-green px-3.5 text-xs font-semibold text-[#F7F8F7] transition-colors hover:bg-walk-green-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green"
                          >
                            <RefreshCw
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            <span>Tentar novamente</span>
                          </Link>
                        )}

                      {detail.capabilities.canReportProblem && (
                        <Link
                          href={buildSupportHrefForTransaction(detail)}
                          onClick={onClose}
                          className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-walk-border bg-walk-surface px-3.5 text-xs font-semibold text-walk-ink-secondary transition-colors hover:border-walk-border-strong hover:bg-walk-surface-alt hover:text-walk-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green"
                        >
                          <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Reportar problema</span>
                        </Link>
                      )}
                    </div>
                  </section>

                  {/* 3. SERVER-AUTHORIZED PENDING RECONCILIATION / CANCELLATION */}
                  {hasPendingActions && (
                    <section
                      aria-label="Gestão de operação pendente"
                      className="rounded-2xl border border-amber-500/30 bg-walk-warning-bg p-4 space-y-3"
                    >
                      <div className="flex items-start gap-2.5 text-xs">
                        <Clock
                          className="h-4 w-4 shrink-0 mt-0.5 text-walk-warning"
                          aria-hidden="true"
                        />
                        <div>
                          <p className="font-bold text-walk-warning">
                            Operação pendente de liquidação
                          </p>
                          <p className="mt-0.5 text-walk-ink-secondary leading-relaxed">
                            O montante encontra-se reservado no saldo disponível.
                            Seleciona uma ação para atualizar o estado no servidor.
                          </p>
                        </div>
                      </div>

                      {pendingConfirm ? (
                        <div className="rounded-xl border border-walk-border bg-walk-surface p-3.5 space-y-3">
                          <div className="space-y-1">
                            <p className="text-xs font-bold text-walk-ink">
                              {PENDING_ACTION_COPY[pendingConfirm].confirmTitle}
                            </p>
                            <p className="text-xs text-walk-ink-secondary leading-relaxed">
                              {
                                PENDING_ACTION_COPY[pendingConfirm]
                                  .confirmDescription
                              }
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <Button
                              size="sm"
                              variant={
                                PENDING_ACTION_COPY[pendingConfirm].variant
                              }
                              loading={resolvingAction === pendingConfirm}
                              disabled={Boolean(resolvingAction)}
                              onClick={() =>
                                void handleConfirmedResolve(pendingConfirm)
                              }
                            >
                              {
                                PENDING_ACTION_COPY[pendingConfirm]
                                  .confirmButton
                              }
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={Boolean(resolvingAction)}
                              onClick={() => setPendingConfirm(null)}
                            >
                              Voltar
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {detail.capabilities.canSettle && (
                            <Button
                              size="sm"
                              variant="primary"
                              disabled={Boolean(resolvingAction)}
                              onClick={() => setPendingConfirm("settle")}
                            >
                              <CheckCircle2
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              Reconciliar (Liquidar)
                            </Button>
                          )}
                          {detail.capabilities.canCancel && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={Boolean(resolvingAction)}
                              onClick={() => setPendingConfirm("cancel")}
                            >
                              <XCircle
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              Cancelar pendente
                            </Button>
                          )}
                          {detail.capabilities.canFail && (
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={Boolean(resolvingAction)}
                              onClick={() => setPendingConfirm("fail")}
                            >
                              Marcar falhada
                            </Button>
                          )}
                        </div>
                      )}
                    </section>
                  )}

                  {/* 4. REAL FX CONVERSION BREAKDOWN (rendered ONLY when conversion exists) */}
                  {detail.fxConversion && (
                    <section
                      aria-labelledby="tx-fx-heading"
                      data-testid="tx-detail-fx-section"
                      className="rounded-2xl border border-walk-border bg-walk-surface-alt/65 p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <ArrowLeftRight
                            className="h-4 w-4 text-walk-green-text"
                            aria-hidden="true"
                          />
                          <h3
                            id="tx-fx-heading"
                            className="text-xs font-bold uppercase tracking-[0.12em] text-walk-ink-secondary"
                          >
                            Valores e conversão
                          </h3>
                        </div>
                        <span className="font-mono text-[11px] font-semibold text-walk-ink-muted">
                          {detail.fxConversion.fromCurrency} →{" "}
                          {detail.fxConversion.toCurrency}
                        </span>
                      </div>

                      <dl className="divide-y divide-walk-border text-xs">
                        <div className="py-2 flex items-center justify-between gap-4">
                          <dt className="text-walk-ink-muted">
                            Montante original
                          </dt>
                          <dd className="font-mono font-semibold tabular-nums text-walk-ink text-right">
                            {formatMinorMoney(
                              detail.fxConversion.sourceAmountMinor,
                              detail.fxConversion.fromCurrency,
                              { masked: hideBalances }
                            )}
                          </dd>
                        </div>

                        <div className="py-2 flex items-center justify-between gap-4">
                          <dt className="text-walk-ink-muted">Comissão</dt>
                          <dd className="font-mono font-semibold tabular-nums text-walk-ink text-right">
                            {formatMinorMoney(
                              detail.fxConversion.feeMinor,
                              detail.fxConversion.fromCurrency,
                              { masked: hideBalances }
                            )}
                          </dd>
                        </div>

                        <div className="py-2 flex items-center justify-between gap-4">
                          <dt className="text-walk-ink-muted">
                            Montante convertido
                          </dt>
                          <dd className="font-mono font-semibold tabular-nums text-walk-ink text-right">
                            {formatMinorMoney(
                              detail.fxConversion.netSourceAmountMinor,
                              detail.fxConversion.fromCurrency,
                              { masked: hideBalances }
                            )}
                          </dd>
                        </div>

                        <div className="py-2 flex items-center justify-between gap-4">
                          <dt className="text-walk-ink-muted">
                            Taxa de câmbio aplicada
                          </dt>
                          <dd className="font-mono font-semibold tabular-nums text-walk-ink text-right">
                            {detail.fxConversion.offeredRateDisplay}
                          </dd>
                        </div>

                        <div className="py-2 flex items-center justify-between gap-4">
                          <dt className="font-semibold text-walk-ink">
                            Montante final recebido
                          </dt>
                          <dd className="font-mono font-bold tabular-nums text-walk-green-text text-right">
                            {formatMinorMoney(
                              detail.fxConversion.receiveAmountMinor,
                              detail.fxConversion.toCurrency,
                              { masked: hideBalances }
                            )}
                          </dd>
                        </div>
                      </dl>
                    </section>
                  )}

                  {/* 5. TRANSACTION INFORMATION SECTION */}
                  <section
                    aria-labelledby="tx-info-heading"
                    className="rounded-2xl border border-walk-border bg-walk-surface p-4 sm:p-5 space-y-2"
                  >
                    <h3
                      id="tx-info-heading"
                      className="text-xs font-bold uppercase tracking-[0.12em] text-walk-ink-muted pb-1"
                    >
                      Informações da transação
                    </h3>

                    <dl className="divide-y divide-walk-border text-sm">
                      {infoRows.map((row) => (
                        <div
                          key={row.label}
                          className="py-2.5 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-1 sm:gap-4"
                        >
                          <dt className="text-xs text-walk-ink-muted shrink-0">
                            {row.label}
                          </dt>
                          <dd className="min-w-0 sm:text-right">
                            <div className="inline-flex items-center gap-1.5 max-w-full sm:justify-end">
                              <span
                                className={cn(
                                  "text-[13px] font-medium leading-snug",
                                  row.mono && "font-mono text-xs tabular-nums",
                                  row.breakAll && "break-all",
                                  row.tone === "danger"
                                    ? "text-walk-danger"
                                    : "text-walk-ink"
                                )}
                              >
                                {row.value}
                              </span>
                              {row.copyable && (
                                <button
                                  type="button"
                                  onClick={() => void handleCopyReference()}
                                  aria-label="Copiar referência da operação"
                                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-walk-ink-muted hover:bg-walk-muted hover:text-walk-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green"
                                >
                                  {copiedRef ? (
                                    <Check
                                      className="h-3.5 w-3.5 text-walk-green-text"
                                      aria-hidden="true"
                                    />
                                  ) : (
                                    <Copy
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />
                                  )}
                                </button>
                              )}
                            </div>
                            {row.subvalue && (
                              <p className="mt-0.5 text-[11px] font-mono text-walk-ink-muted break-words">
                                {row.subvalue}
                              </p>
                            )}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </section>

                  {/* 6. COLLAPSIBLE DOUBLE-ENTRY LEDGER AUDIT TRAIL (zero internal raw IDs) */}
                  {detail.ledgerEntries.length > 0 && (
                    <details className="group rounded-2xl border border-walk-border bg-walk-surface-alt/60 overflow-hidden">
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-xs font-semibold text-walk-ink-secondary hover:text-walk-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-walk-green">
                        <span>
                          Lançamentos no ledger ({detail.ledgerEntries.length}{" "}
                          linhas · dupla entrada)
                        </span>
                        <ChevronDown
                          className="h-4 w-4 shrink-0 transition-transform duration-200 group-open:rotate-180"
                          aria-hidden="true"
                        />
                      </summary>
                      <div className="border-t border-walk-border divide-y divide-walk-border text-xs font-mono">
                        {detail.ledgerEntries.map((entry) => (
                          <div
                            key={entry.id}
                            className="px-4 py-2.5 flex items-center justify-between gap-3"
                          >
                            <span className="font-sans text-walk-ink-secondary truncate">
                              {entry.accountId
                                ? detail.account?.accountLabel ||
                                  `Conta ${entry.currency}`
                                : formatSystemAccountLabel(
                                    entry.systemAccountCode
                                  )}
                            </span>
                            <span
                              className={cn(
                                "font-semibold tabular-nums shrink-0",
                                entry.amountMinor >= 0
                                  ? "text-walk-green-text"
                                  : "text-walk-ink"
                              )}
                            >
                              {formatMinorMoney(
                                entry.amountMinor,
                                entry.currency,
                                { signed: true, masked: hideBalances }
                              )}
                            </span>
                          </div>
                        ))}
                      </div>
                    </details>
                  )}
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
