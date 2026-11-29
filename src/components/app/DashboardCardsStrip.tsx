"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CreditCard,
  Lock,
  Plus,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { WalkCardVisual } from "@/components/cards/WalkCardVisual";
import {
  Button,
  Card,
  EmptyState,
  Skeleton,
  StatusBadge,
} from "@/components/ui/primitives";
import { formatMinorMoney } from "@/lib/money";
import type { AccountSummary, CardRecord, CurrencyCode } from "@/lib/types";

interface DashboardCardsStripProps {
  cards: CardRecord[];
  accounts?: AccountSummary[];
  fallbackCurrency?: CurrencyCode;
  loading?: boolean;
  hideBalances?: boolean;
}

const CARD_STATUS_META: Record<
  CardRecord["status"],
  { label: string; tone: "success" | "warning" | "danger" }
> = {
  active: { label: "Ativo", tone: "success" },
  frozen: { label: "Congelado", tone: "warning" },
  cancelled: { label: "Cancelado", tone: "danger" },
};

export function DashboardCardsStrip({
  cards,
  accounts = [],
  fallbackCurrency = "EUR",
  loading = false,
  hideBalances = false,
}: DashboardCardsStripProps) {
  const [activeIndex, setActiveIndex] = useState(0);

  if (loading) {
    return (
      <Card padding="md" className="space-y-4">
        <div className="flex items-center justify-between">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-4 w-20" />
        </div>
        <Skeleton className="aspect-[1.586/1] w-full max-w-[340px] rounded-2xl mx-auto" />
        <Skeleton className="h-10 w-full rounded-xl" />
      </Card>
    );
  }

  if (cards.length === 0) {
    return (
      <Card padding="md" className="flex flex-col justify-between">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-sm font-bold text-walk-ink">Cartões WALK</h2>
            <p className="text-xs text-walk-ink-muted">
              Físicos e virtuais ligados às tuas contas
            </p>
          </div>
        </div>
        <EmptyState
          icon={<CreditCard className="h-5 w-5" />}
          title="Sem cartões emitidos"
          description="Cria o teu primeiro cartão virtual ou físico WALK com controlo instantâneo de limites."
          action={
            <Link href="/app/cartoes">
              <Button size="sm">
                <Plus className="h-4 w-4" /> Criar cartão
              </Button>
            </Link>
          }
        />
      </Card>
    );
  }

  const safeIndex = Math.min(activeIndex, cards.length - 1);
  const selected = cards[safeIndex];
  const statusMeta = CARD_STATUS_META[selected.status];
  const linkedAccount = accounts.find((a) => a.id === selected.accountId);
  const cardCurrency: CurrencyCode =
    linkedAccount?.currency ?? fallbackCurrency;
  const spentPct =
    selected.monthlyLimitMinor > 0
      ? Math.min(
          100,
          Math.round(
            (selected.spentThisMonthMinor / selected.monthlyLimitMinor) * 100
          )
        )
      : 0;

  return (
    <Card padding="md" className="flex flex-col justify-between gap-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-walk-ink">Cartões WALK</h2>
          <p className="text-xs text-walk-ink-muted">
            {cards.length}{" "}
            {cards.length === 1 ? "cartão associado" : "cartões associados"}
          </p>
        </div>
        <Link
          href="/app/cartoes"
          className="inline-flex items-center gap-1 text-xs font-semibold text-walk-green-text hover:underline shrink-0"
        >
          Gerir <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Card selector pills when multiple cards exist */}
      {cards.length > 1 && (
        <div
          className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
          role="tablist"
          aria-label="Selecionar cartão"
        >
          {cards.map((card, idx) => {
            const active = idx === safeIndex;
            return (
              <button
                key={card.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveIndex(idx)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? "border-walk-green bg-walk-green-soft text-walk-green-text"
                    : "border-walk-border bg-walk-surface-alt text-walk-ink-secondary hover:text-walk-ink"
                }`}
              >
                {card.kind === "virtual" ? (
                  <Smartphone className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <CreditCard className="h-3 w-3" aria-hidden="true" />
                )}
                <span className="truncate max-w-[110px]">{card.label}</span>
                <span className="font-mono text-[10px] opacity-75">
                  ••{card.last4}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Visual Card */}
      <div className="flex justify-center py-0.5">
        <WalkCardVisual
          tier={selected.tier}
          material={selected.material}
          accent={selected.accent}
          holderName={selected.holderName}
          last4={selected.last4}
          expiryDisplay={selected.expiryDisplay}
          label={selected.label}
          status={selected.status}
          kind={selected.kind}
          compact
        />
      </div>

      {/* Card Status & Monthly Limit Bar */}
      <div className="rounded-xl border border-walk-border bg-walk-surface-alt p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <StatusBadge tone={statusMeta.tone}>{statusMeta.label}</StatusBadge>
            <span className="text-walk-ink-muted truncate">
              {selected.kind === "virtual" ? "Virtual" : "Físico"} · ••••{" "}
              {selected.last4}
            </span>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-walk-ink-muted shrink-0">
            {selected.status === "frozen" ? (
              <>
                <Lock className="h-3 w-3 text-walk-warning" /> Pausado
              </>
            ) : (
              <>
                <ShieldCheck className="h-3 w-3 text-walk-green-text" />{" "}
                Protegido
              </>
            )}
          </span>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-walk-ink-muted">Gasto mensal</span>
            <span className="font-mono font-semibold text-walk-ink tabular-nums">
              {formatMinorMoney(selected.spentThisMonthMinor, cardCurrency, {
                masked: hideBalances,
              })}{" "}
              /{" "}
              {formatMinorMoney(selected.monthlyLimitMinor, cardCurrency, {
                masked: hideBalances,
              })}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-walk-muted">
            <div
              className="h-full rounded-full bg-walk-green transition-all duration-300"
              style={{ width: `${spentPct}%` }}
            />
          </div>
        </div>
      </div>
    </Card>
  );
}
