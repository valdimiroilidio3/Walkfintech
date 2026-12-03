import { forwardRef } from "react";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/primitives";
import { formatMinorMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { CurrencyCode } from "@/lib/types";

export interface ConfirmSendProps {
  totalMinor: number;
  currency: CurrencyCode;
  submitting?: boolean;
  loading?: boolean;
  disabled?: boolean;
  onConfirm: () => void;
  className?: string;
}

/**
 * The single commitment action of the transfer flow. It carries the total it
 * authorises inline, so the amount being debited never leaves the button that
 * triggers the debit.
 */
export const ConfirmSend = forwardRef<HTMLButtonElement, ConfirmSendProps>(
  (
    { totalMinor, currency, submitting, loading, disabled, onConfirm, className },
    ref
  ) => {
    const busy = Boolean(submitting || loading);
    return (
      <Button
        ref={ref}
        type="button"
        variant="primary"
        size="lg"
        loading={busy}
        disabled={disabled || busy}
        onClick={onConfirm}
        className={cn(
          "h-auto min-h-[54px] flex-wrap gap-x-2.5 gap-y-1 rounded-full bg-volt-lime px-4 py-2 text-[15px] font-bold text-volt-lime-ink sm:px-5 sm:py-0",
          "shadow-[0_10px_30px_-10px_rgba(199,249,76,0.55)] transition-all",
          "hover:bg-volt-lime-strong hover:shadow-[0_14px_34px_-10px_rgba(199,249,76,0.65)]",
          "active:scale-[0.99] focus-visible:ring-volt-lime focus-visible:ring-offset-volt-canvas",
          "disabled:bg-volt-capsule disabled:text-volt-ink-muted disabled:shadow-none",
          className
        )}
      >
        <Send className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
        {/* The label never truncates: if the total does not fit beside it, the chip
            drops to a second line instead of squeezing the action's name. */}
        <span className="whitespace-nowrap">{busy ? "A confirmar…" : "Confirmar envio"}</span>
        {!busy && (
          <span className="shrink-0 whitespace-nowrap rounded-full bg-volt-lime-ink/10 px-2 py-0.5 font-mono text-[13px] font-extrabold tabular-nums">
            {formatMinorMoney(totalMinor, currency)}
          </span>
        )}
      </Button>
    );
  }
);

ConfirmSend.displayName = "ConfirmSend";
