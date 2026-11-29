"use client";

import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Briefcase,
  Car,
  CreditCard,
  Home,
  Laptop,
  Plane,
  Receipt,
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
      lightBg: "bg-amber-50",
      darkBg: "dark:bg-amber-950/50",
      iconColor: "text-amber-700 dark:text-amber-300",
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
  { label: string; tone: "warning" | "danger" | "neutral" } | undefined
> = {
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

  return (
    <button
      type="button"
      onClick={() => onSelect?.(tx.id)}
      className={cn(
        "group w-full flex items-center justify-between gap-3.5 px-4 sm:px-5 py-3.5 text-left transition-colors duration-150 hover:bg-walk-surface-alt/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-walk-green",
        className
      )}
    >
      <div className="flex items-center gap-3.5 min-w-0">
        <span
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-walk-border/60 transition-transform duration-150 group-hover:scale-[1.03]",
            visual.lightBg,
            visual.darkBg,
            visual.iconColor
          )}
          aria-hidden="true"
        >
          <Icon className="h-4 w-4" />
        </span>

        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-walk-ink">
            {tx.title}
          </p>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-walk-ink-muted">
            <span className="truncate max-w-[160px] sm:max-w-[220px]">
              {tx.category}
            </span>
            <span aria-hidden="true">·</span>
            <span className="whitespace-nowrap">
              {formatDatePt(tx.createdAt, showTime)}
            </span>
          </div>
        </div>
      </div>

      <div className="shrink-0 text-right space-y-1">
        <p
          className={cn(
            "font-mono text-sm font-bold tabular-nums inline-flex items-center justify-end",
            tx.direction === "credit"
              ? "rounded-lg bg-walk-green-soft px-2 py-0.5 text-walk-green-text"
              : "text-walk-ink"
          )}
        >
          {formatMinorMoney(signedAmount, tx.currency, {
            signed: true,
            masked: hideBalances,
          })}
        </p>
        {statusMeta && (
          <div className="flex justify-end">
            <StatusBadge tone={statusMeta.tone} className="text-[10px]">
              {statusMeta.label}
            </StatusBadge>
          </div>
        )}
      </div>
    </button>
  );
}
