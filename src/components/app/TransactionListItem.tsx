"use client";

import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Briefcase,
  Car,
  ChevronRight,
  CreditCard,
  Home,
  Laptop,
  Plane,
  Receipt,
  RefreshCw,
  ShoppingBag,
  Utensils,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { StatusBadge } from "@/components/ui/primitives";
import { formatMinorMoney } from "@/lib/money";
import { cn, formatDatePt } from "@/lib/utils";
import type { TransactionRecord } from "@/lib/types";

interface CategoryVisual {
  icon: LucideIcon;
  lightBg: string;
  darkBg: string;
  iconColor: string;
}

const CATEGORY_MAP: Array<{ match: RegExp; visual: CategoryVisual }> = [
  {
    match: /sal[aá]rio|receita|honor|rendimento|dep[oó]sito|carregamento/i,
    visual: {
      icon: ArrowDownLeft,
      lightBg: "bg-walk-green-soft",
      darkBg: "dark:bg-walk-green/20",
      iconColor: "text-walk-green-text",
    },
  },
  {
    match: /c[aâ]mbio|fx|convers[aã]o/i,
    visual: {
      icon: ArrowLeftRight,
      lightBg: "bg-emerald-50",
      darkBg: "dark:bg-emerald-950/60",
      iconColor: "text-walk-green-text",
    },
  },
  {
    match: /aliment|restaur|caf[eé]|supermerc|comida/i,
    visual: {
      icon: Utensils,
      lightBg: "bg-walk-muted",
      darkBg: "dark:bg-walk-muted",
      iconColor: "text-walk-ink-secondary",
    },
  },
  {
    match: /transport|mobil|uber|bolt|combust|comboio/i,
    visual: {
      icon: Car,
      lightBg: "bg-sky-50",
      darkBg: "dark:bg-sky-950/50",
      iconColor: "text-sky-700 dark:text-sky-300",
    },
  },
  {
    match: /viag|voo|hotel|a[eé]reo|tap|airbnb/i,
    visual: {
      icon: Plane,
      lightBg: "bg-teal-50",
      darkBg: "dark:bg-teal-950/50",
      iconColor: "text-teal-700 dark:text-teal-300",
    },
  },
  {
    match: /habit|renda|casa|im[oó]vel|aluguer/i,
    visual: {
      icon: Home,
      lightBg: "bg-stone-100",
      darkBg: "dark:bg-stone-800/70",
      iconColor: "text-stone-700 dark:text-stone-300",
    },
  },
  {
    match: /tecnolog|soft|cloud|subscri|saas|apple|amazon|aws/i,
    visual: {
      icon: Laptop,
      lightBg: "bg-indigo-50",
      darkBg: "dark:bg-indigo-950/50",
      iconColor: "text-indigo-700 dark:text-indigo-300",
    },
  },
  {
    match: /energia|telecom|utilid|servi[cç]o|fatura|pagamento/i,
    visual: {
      icon: Zap,
      lightBg: "bg-teal-50",
      darkBg: "dark:bg-teal-950/50",
      iconColor: "text-walk-info",
    },
  },
  {
    match: /cart[aã]o|compra|loja|retalho/i,
    visual: {
      icon: ShoppingBag,
      lightBg: "bg-walk-muted",
      darkBg: "dark:bg-walk-muted",
      iconColor: "text-walk-ink-secondary",
    },
  },
  {
    match: /neg[oó]cio|empresa|fornecedor/i,
    visual: {
      icon: Briefcase,
      lightBg: "bg-walk-muted",
      darkBg: "dark:bg-walk-muted",
      iconColor: "text-walk-ink-secondary",
    },
  },
];

export function resolveTransactionVisual(tx: TransactionRecord): CategoryVisual {
  const haystack = `${tx.category} ${tx.title} ${tx.type}`;
  for (const item of CATEGORY_MAP) {
    if (item.match.test(haystack)) {
      return item.visual;
    }
  }
  if (tx.type === "card_payment") {
    return {
      icon: CreditCard,
      lightBg: "bg-walk-muted",
      darkBg: "dark:bg-walk-muted",
      iconColor: "text-walk-ink-secondary",
    };
  }
  if (tx.type === "service_payment") {
    return {
      icon: Receipt,
      lightBg: "bg-walk-muted",
      darkBg: "dark:bg-walk-muted",
      iconColor: "text-walk-ink-secondary",
    };
  }
  return tx.direction === "credit"
    ? {
        icon: ArrowDownLeft,
        lightBg: "bg-walk-green-soft",
        darkBg: "dark:bg-walk-green/20",
        iconColor: "text-walk-green-text",
      }
    : {
        icon: ArrowUpRight,
        lightBg: "bg-walk-muted",
        darkBg: "dark:bg-walk-muted",
        iconColor: "text-walk-ink-secondary",
      };
}

const STATUS_META: Record<
  string,
  { label: string; tone: "success" | "warning" | "danger" | "neutral" } | undefined
> = {
  completed: { label: "Concluído", tone: "success" },
  pending: { label: "Pendente", tone: "warning" },
  failed: { label: "Falhado", tone: "danger" },
  cancelled: { label: "Cancelado", tone: "neutral" },
  reversed: { label: "Revertido", tone: "neutral" },
};

export interface TransactionListItemProps {
  tx: TransactionRecord;
  hideBalances?: boolean;
  onSelect?: (txId: string) => void;
  showTime?: boolean;
  className?: string;
}

function extractCalendarStamp(isoDate: string): { day: string; weekday: string } | null {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return null;
  try {
    const day = new Intl.DateTimeFormat("pt-PT", { day: "numeric" }).format(parsed);
    const weekday = new Intl.DateTimeFormat("pt-PT", { weekday: "short" })
      .format(parsed)
      .replace(".", "");
    return { day, weekday };
  } catch {
    return null;
  }
}

export function TransactionListItem({
  tx,
  hideBalances = false,
  onSelect,
  showTime = true,
  className,
}: TransactionListItemProps) {
  const visual = resolveTransactionVisual(tx);
  const Icon = visual.icon;
  const statusMeta = STATUS_META[tx.status];

  const signedAmount =
    tx.direction === "debit" ? -tx.amountMinor : tx.amountMinor;
  const isCredit = tx.direction === "credit";
  const isRecurring =
    /subscri|netflix|spotify|icloud|mensal|plano/i.test(
      `${tx.category} ${tx.title}`
    );
  const calendarStamp = extractCalendarStamp(tx.createdAt);

  const trimmedCounterparty = tx.counterpartyName?.trim() || "";
  const showCounterparty =
    trimmedCounterparty.length > 0 &&
    trimmedCounterparty.toLowerCase() !== tx.title.trim().toLowerCase();

  const formattedAmount = formatMinorMoney(signedAmount, tx.currency, {
    signed: true,
    masked: hideBalances,
  });

  return (
    <button
      type="button"
      data-testid={`transaction-item-${tx.id}`}
      data-tx-id={tx.id}
      onClick={() => onSelect?.(tx.id)}
      aria-label={`Ver detalhe de ${tx.title}, ${isCredit ? "entrada" : "saída"} de ${formattedAmount}`}
      className={cn(
        "group w-full min-h-[68px] flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 text-left transition-colors duration-150 hover:bg-walk-muted/35 active:bg-walk-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-walk-green",
        className
      )}
    >
      <div className="flex items-center gap-3 sm:gap-3.5 min-w-0 flex-1">
        {/* Editorial day + weekday calendar column (Billi rhythm) */}
        {calendarStamp && (
          <div
            aria-hidden="true"
            className="hidden sm:flex w-11 shrink-0 items-baseline gap-1 font-mono tabular-nums"
          >
            <span className="text-sm font-bold text-walk-ink">
              {calendarStamp.day}
            </span>
            <span className="text-[11px] font-medium capitalize text-walk-ink-muted">
              {calendarStamp.weekday}
            </span>
          </div>
        )}

        <span
          className={cn(
            "flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-full transition-transform duration-150 group-hover:scale-[1.03]",
            visual.lightBg,
            visual.darkBg,
            visual.iconColor
          )}
          aria-hidden="true"
        >
          <Icon className="h-4 w-4" />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 min-w-0">
            <p className="truncate text-[13.5px] sm:text-sm font-semibold text-walk-ink leading-snug">
              {tx.title}
            </p>
            {tx.status !== "completed" && statusMeta && (
              <StatusBadge tone={statusMeta.tone} className="text-[10px] shrink-0">
                {statusMeta.label}
              </StatusBadge>
            )}
          </div>
          {showCounterparty && (
            <p
              data-testid="transaction-counterparty"
              className="truncate text-xs text-walk-ink-secondary mt-0.5"
            >
              {trimmedCounterparty}
            </p>
          )}
          <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] sm:text-xs text-walk-ink-muted">
            <span className="truncate max-w-[140px] sm:max-w-[190px]">
              {tx.category}
            </span>
            <span aria-hidden="true">·</span>
            <span className="whitespace-nowrap">
              {formatDatePt(tx.createdAt, showTime)}
            </span>
            {tx.status === "completed" && statusMeta && (
              <>
                <span aria-hidden="true" className="hidden sm:inline">·</span>
                <span className="hidden sm:inline text-[11px] text-walk-ink-muted">
                  {statusMeta.label}
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="shrink-0 flex items-center gap-2 sm:gap-2.5">
        <div className="text-right space-y-0.5">
          <p
            className={cn(
              "font-mono text-[13.5px] sm:text-[15px] font-bold tracking-tight tabular-nums inline-flex items-center justify-end gap-1.5",
              isCredit
                ? "text-walk-green-text"
                : "text-walk-ink"
            )}
          >
            <span className="sr-only">
              {isCredit ? "Entrada:" : "Saída:"}
            </span>
            {isRecurring && !isCredit && (
              <RefreshCw
                className="h-3.5 w-3.5 shrink-0 text-walk-info"
                aria-hidden="true"
              />
            )}
            <span>{formattedAmount}</span>
          </p>
          <p className="text-[10px] font-medium text-walk-ink-muted uppercase tracking-wider">
            {tx.currency}
          </p>
        </div>

        <ChevronRight
          className="h-4 w-4 text-walk-ink-muted/50 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-walk-ink-secondary hidden min-[420px]:block"
          aria-hidden="true"
        />
      </div>
    </button>
  );
}
