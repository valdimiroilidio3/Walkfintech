import type { CSSProperties } from "react";
import { forwardRef } from "react";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/primitives";
import { formatMinorMoney } from "@/lib/money";
import type { CurrencyCode } from "@/lib/types";

export interface ConfirmSendProps {
  totalMinor: number;
  currency: CurrencyCode;
  submitting?: boolean;
  loading?: boolean;
  disabled?: boolean;
  onConfirm: () => void;
}

export const ConfirmSend = forwardRef<HTMLButtonElement, ConfirmSendProps>(
  (
    {
      totalMinor,
      currency,
      submitting,
      loading,
      disabled,
      onConfirm,
    },
    ref
  ) => {
    const labeledTotal = formatMinorMoney(totalMinor, currency);
    return (
      <Button
        ref={ref}
        type="button"
        variant="primary"
        size="lg"
        loading={submitting || loading}
        disabled={disabled || submitting || loading}
        onClick={onConfirm}
        className="[&>span]:line-height-1 grab-target highlight-lift"
      >
        <Send className="h-5 w-5" aria-hidden="true" />
        {submitting || loading ? "A confirmar…" : `Confirmar envio de ${labeledTotal}`}
      </Button>
    );
  }
);

ConfirmSend.displayName = "ConfirmSend";
