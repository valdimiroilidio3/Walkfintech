"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Copy, ArrowDownLeft, Plus } from "lucide-react";
import { CurrencyBadge } from "@/components/brand/CurrencyBadge";
import { AlertBanner, Button, Modal } from "@/components/ui/primitives";
import { formatMinorMoney } from "@/lib/money";
import { CURRENCY_META, type AccountSummary } from "@/lib/types";

interface ReceiveFundsModalProps {
  open: boolean;
  onClose: () => void;
  holderName: string;
  accounts: AccountSummary[];
  hideBalances?: boolean;
  isDemo?: boolean;
}

export function ReceiveFundsModal({
  open,
  onClose,
  holderName,
  accounts,
  hideBalances = false,
  isDemo = true,
}: ReceiveFundsModalProps) {
  const [selectedId, setSelectedId] = useState<string>(accounts[0]?.id ?? "");
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const activeAccount =
    accounts.find((a) => a.id === selectedId) ?? accounts[0] ?? null;

  async function copyValue(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(key);
      window.setTimeout(() => setCopiedField(null), 2000);
    } catch {
      // Fallback ignored if clipboard blocked in iframe
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Receber dinheiro"
      description="Partilha os dados da tua conta WALK para receber transferências na moeda escolhida."
    >
      {accounts.length === 0 ? (
        <AlertBanner
          tone="info"
          title="Sem contas disponíveis"
          description="Cria primeiro uma conta multimoeda na secção Contas para obteres coordenadas bancárias."
          action={
            <Link href="/app/contas" onClick={onClose}>
              <Button size="sm">Abrir Contas</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {/* Currency selector pills */}
          <div className="flex flex-wrap gap-2">
            {accounts.map((acc) => {
              const selected = acc.id === activeAccount?.id;
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => setSelectedId(acc.id)}
                  className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                    selected
                      ? "border-walk-green bg-walk-green-soft text-walk-green-text"
                      : "border-walk-border bg-walk-surface-alt text-walk-ink-secondary hover:text-walk-ink"
                  }`}
                >
                  <CurrencyBadge
                    currency={acc.currency}
                    size="sm"
                    className="h-5 w-5"
                  />
                  <span>{acc.currency}</span>
                </button>
              );
            })}
          </div>

          {activeAccount && (
            <div className="rounded-2xl border border-walk-border bg-walk-surface-alt p-4 space-y-3.5">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-walk-border">
                <div className="flex items-center gap-2.5">
                  <CurrencyBadge currency={activeAccount.currency} size="sm" />
                  <div>
                    <p className="text-xs font-bold text-walk-ink">
                      Conta {CURRENCY_META[activeAccount.currency].name}
                    </p>
                    <p className="text-[11px] text-walk-ink-muted">
                      Saldo atual:{" "}
                      <span className="font-mono font-semibold text-walk-ink tabular-nums">
                        {formatMinorMoney(
                          activeAccount.balanceMinor,
                          activeAccount.currency,
                          { masked: hideBalances }
                        )}
                      </span>
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-walk-green-soft px-2.5 py-0.5 text-[11px] font-bold text-walk-green-text">
                  {activeAccount.currency}
                </span>
              </div>

              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] uppercase tracking-wider text-walk-ink-muted">
                      Titular da conta
                    </p>
                    <p className="mt-0.5 font-semibold text-walk-ink truncate">
                      {holderName}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => void copyValue("holder", holderName)}
                    aria-label="Copiar nome do titular"
                  >
                    {copiedField === "holder" ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-walk-green-text" />{" "}
                        Copiado
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" /> Copiar
                      </>
                    )}
                  </Button>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] uppercase tracking-wider text-walk-ink-muted">
                      IBAN / Referência de conta
                    </p>
                    <p className="mt-0.5 font-mono text-xs font-semibold text-walk-ink break-all">
                      {activeAccount.accountNumber}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      void copyValue("iban", activeAccount.accountNumber)
                    }
                    aria-label="Copiar IBAN"
                  >
                    {copiedField === "iban" ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-walk-green-text" />{" "}
                        Copiado
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" /> Copiar
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </div>
          )}

          {isDemo && (
            <AlertBanner
              tone="info"
              title="Coordenadas de demonstração"
              description="Em modo demo, podes simular imediatamente um depósito / carregamento de fundos na página Contas."
              action={
                <Link href="/app/contas" onClick={onClose}>
                  <Button size="sm" variant="primary">
                    <Plus className="h-3.5 w-3.5" /> Carregar fundos
                  </Button>
                </Link>
              }
            />
          )}

          <div className="flex items-center justify-between pt-1">
            <Link
              href="/app/movimentos"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-walk-green-text hover:underline"
            >
              <ArrowDownLeft className="h-3.5 w-3.5" /> Ver entradas recentes
            </Link>
            <Button size="sm" variant="secondary" onClick={onClose}>
              Concluir
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
