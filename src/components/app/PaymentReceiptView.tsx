"use client";

import { motion } from "framer-motion";
import {
  AlertTriangle,
  CalendarCheck,
  Check,
  Clock,
  FileText,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { Button, StatusBadge } from "@/components/ui/primitives";
import { formatMinorMoney } from "@/lib/money";
import { formatDatePt } from "@/lib/utils";
import type { CurrencyCode } from "@/lib/types";

export interface PaymentReceiptProps {
  status: "completed" | "pending" | "failed" | "cancelled" | "scheduled";
  uncertainTimeout?: boolean;
  title?: string;
  message: string;
  reference: string;
  transactionId?: string;
  amountMinor: number;
  feeMinor?: number;
  currency: CurrencyCode;
  recipientName: string;
  sourceAccountLabel?: string;
  createdAt: string;
  replayedFromIdempotency?: boolean;
  resolving?: boolean;
  onReconcileSettle?: () => void;
  onCancelPending?: () => void;
  onViewDetail?: () => void;
  onNewOperation?: () => void;
  newOperationLabel?: string;
}

export function PaymentReceiptView({
  status,
  uncertainTimeout = false,
  title,
  message,
  reference,
  transactionId,
  amountMinor,
  feeMinor = 0,
  currency,
  recipientName,
  sourceAccountLabel,
  createdAt,
  replayedFromIdempotency = false,
  resolving = false,
  onReconcileSettle,
  onCancelPending,
  onViewDetail,
  onNewOperation,
  newOperationLabel = "Nova operação",
}: PaymentReceiptProps) {
  const totalMinor = amountMinor + feeMinor;

  const resolvedTitle =
    title ??
    (status === "completed"
      ? "Operação confirmada"
      : uncertainTimeout
        ? "Estado incerto — pendente de reconciliação"
        : status === "pending"
          ? "Operação em processamento"
          : status === "scheduled"
            ? "Pagamento agendado"
            : status === "cancelled"
              ? "Operação cancelada"
              : "Operação não concluída");

  const statusBadge =
    status === "completed"
      ? { label: "Concluída", tone: "success" as const }
      : status === "pending"
        ? {
            label: uncertainTimeout ? "Reconciliação necessária" : "Pendente",
            tone: "warning" as const,
          }
        : status === "scheduled"
          ? { label: "Agendado", tone: "info" as const }
          : status === "cancelled"
            ? { label: "Cancelada", tone: "neutral" as const }
            : { label: "Recusada", tone: "danger" as const };

  return (
    <motion.div
      initial={{ opacity: 0.4, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="space-y-6 py-2"
    >
      {/* Apple-inspired Hero Confirmation Squircle (Pure WALK Emerald Palette) */}
      <div className="flex flex-col items-center text-center space-y-4">
        <motion.div
          initial={{ scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          className="relative flex items-center justify-center"
        >
          {/* Ambient soft glow */}
          <span
            className={`pointer-events-none absolute -inset-3 rounded-[2rem] blur-xl ${
              status === "completed"
                ? "bg-[#008542]/28"
                : status === "pending"
                  ? "bg-amber-500/22"
                  : status === "scheduled"
                    ? "bg-teal-500/20"
                    : "bg-red-500/20"
            }`}
            aria-hidden="true"
          />
          <span
            className={`relative flex h-20 w-20 items-center justify-center rounded-[1.5rem] border shadow-walk-md ${
              status === "completed"
                ? "bg-gradient-to-br from-[#00A854] to-[#00743A] border-[#34D380]/50 text-white"
                : status === "pending"
                  ? "bg-gradient-to-br from-amber-500 to-amber-600 border-amber-300/40 text-white"
                  : status === "scheduled"
                    ? "bg-gradient-to-br from-[#004435] to-[#003328] border-[#008542]/40 text-white"
                    : status === "cancelled"
                      ? "bg-walk-muted border-walk-border-strong text-walk-ink-secondary"
                      : "bg-gradient-to-br from-red-600 to-red-700 border-red-400/40 text-white"
            }`}
          >
            {status === "completed" ? (
              <Check className="h-10 w-10 stroke-[2.75]" aria-hidden="true" />
            ) : status === "pending" ? (
              <Clock className="h-9 w-9" aria-hidden="true" />
            ) : status === "scheduled" ? (
              <CalendarCheck className="h-9 w-9" aria-hidden="true" />
            ) : status === "cancelled" ? (
              <XCircle className="h-9 w-9" aria-hidden="true" />
            ) : (
              <AlertTriangle className="h-9 w-9" aria-hidden="true" />
            )}
          </span>
        </motion.div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-center gap-2">
            <StatusBadge tone={statusBadge.tone}>
              {statusBadge.label}
            </StatusBadge>
            {replayedFromIdempotency && (
              <StatusBadge tone="info">Idempotência verificada</StatusBadge>
            )}
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-walk-ink">
            {resolvedTitle}
          </h2>
          <p className="text-xs sm:text-sm text-walk-ink-secondary max-w-md mx-auto leading-relaxed">
            {message}
          </p>
        </div>

        {/* Highlighted Amount */}
        <div className="pt-1">
          <p className="font-mono text-3xl sm:text-[2.15rem] font-extrabold tracking-tight tabular-nums text-walk-ink">
            {formatMinorMoney(amountMinor, currency)}
          </p>
          <p className="mt-0.5 text-xs text-walk-ink-muted">
            Para <strong className="text-walk-ink">{recipientName}</strong>
          </p>
        </div>
      </div>

      {/* Structured Auditable Receipt Card */}
      <dl className="rounded-2xl border border-walk-border bg-walk-surface-alt/70 divide-y divide-walk-border text-xs sm:text-sm">
        <div className="px-4 py-3 flex items-center justify-between gap-4">
          <dt className="text-walk-ink-muted">Identificador da operação</dt>
          <dd className="font-mono font-bold text-walk-ink text-right break-all">
            {reference}
          </dd>
        </div>
        <div className="px-4 py-3 flex items-center justify-between gap-4">
          <dt className="text-walk-ink-muted">Destinatário</dt>
          <dd className="font-semibold text-walk-ink text-right">
            {recipientName}
          </dd>
        </div>
        {sourceAccountLabel && (
          <div className="px-4 py-3 flex items-center justify-between gap-4">
            <dt className="text-walk-ink-muted">Conta de origem</dt>
            <dd className="font-medium text-walk-ink text-right">
              {sourceAccountLabel}
            </dd>
          </div>
        )}
        <div className="px-4 py-3 flex items-center justify-between gap-4">
          <dt className="text-walk-ink-muted">Data e hora</dt>
          <dd className="font-medium text-walk-ink text-right tabular-nums">
            {formatDatePt(createdAt, true)}
          </dd>
        </div>
        {feeMinor > 0 && (
          <>
            <div className="px-4 py-3 flex items-center justify-between gap-4">
              <dt className="text-walk-ink-muted">Comissão aplicada</dt>
              <dd className="font-mono font-semibold text-walk-ink tabular-nums">
                {formatMinorMoney(feeMinor, currency)}
              </dd>
            </div>
            <div className="px-4 py-3 flex items-center justify-between gap-4 bg-walk-surface/70">
              <dt className="font-bold text-walk-ink">Total debitado</dt>
              <dd className="font-mono font-bold text-walk-green-text tabular-nums">
                {formatMinorMoney(totalMinor, currency)}
              </dd>
            </div>
          </>
        )}
      </dl>

      {/* Pending / Uncertain Timeout Reconciliation Box */}
      {status === "pending" && (onReconcileSettle || onCancelPending) && (
        <div className="rounded-2xl border border-amber-500/30 bg-walk-warning-bg p-4 space-y-3 text-left">
          <div className="flex items-start gap-2.5 text-xs">
            <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-walk-warning" />
            <div className="space-y-1">
              <p className="font-bold text-walk-warning">
                Sem reenvio automático — reconciliação segura
              </p>
              <p className="text-walk-ink-secondary leading-relaxed">
                O montante está reservado no saldo disponível enquanto a liquidação
                aguarda confirmação. Reconcilia o estado no servidor ou cancela a
                operação pendente antes de iniciar uma nova transferência.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {onReconcileSettle && (
              <Button
                size="sm"
                variant="primary"
                loading={resolving}
                onClick={onReconcileSettle}
              >
                <RefreshCw className="h-3.5 w-3.5" /> Reconciliar e liquidar
              </Button>
            )}
            {onCancelPending && (
              <Button
                size="sm"
                variant="outline"
                loading={resolving}
                onClick={onCancelPending}
              >
                Cancelar pendente
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Bottom Primary Actions */}
      <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
        {transactionId && onViewDetail && (
          <Button
            type="button"
            variant="primary"
            onClick={onViewDetail}
            className="flex-1"
          >
            <FileText className="h-4 w-4" /> Ver detalhe e comprovativo
          </Button>
        )}
        {onNewOperation && (
          <Button
            type="button"
            variant={transactionId && onViewDetail ? "outline" : "primary"}
            onClick={onNewOperation}
            className="flex-1"
          >
            {newOperationLabel}
          </Button>
        )}
      </div>
    </motion.div>
  );
}
