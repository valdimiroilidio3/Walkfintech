"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { Check, Copy, ArrowDownLeft, Plus } from "lucide-react";
import { CurrencyBadge } from "@/components/brand/CurrencyBadge";
import { AlertBanner, Button, Input, Modal } from "@/components/ui/primitives";
import { formatMinorMoney, parseMoneyInputToMinor } from "@/lib/money";
import { CURRENCY_META, type AccountSummary } from "@/lib/types";

interface ReceiveFundsModalProps {
  open: boolean;
  onClose: () => void;
  holderName: string;
  accounts: AccountSummary[];
  hideBalances?: boolean;
  isDemo?: boolean;
  defaultMode?: "receive" | "topup";
  onFundsAdded?: () => void;
}

const QUICK_TOPUP_PRESETS: Record<string, string[]> = {
  EUR: ["100,00", "250,00", "500,00"],
  USD: ["100,00", "250,00", "500,00"],
  GBP: ["100,00", "250,00", "500,00"],
  MZN: ["5000,00", "15000,00", "30000,00"],
};

function createClientIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `topup-${crypto.randomUUID()}`;
  }
  return `topup-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export function ReceiveFundsModal({
  open,
  onClose,
  holderName,
  accounts,
  hideBalances = false,
  isDemo = true,
  defaultMode = "receive",
  onFundsAdded,
}: ReceiveFundsModalProps) {
  const [mode, setMode] = useState<"receive" | "topup">(defaultMode);
  const [selectedId, setSelectedId] = useState<string>(accounts[0]?.id ?? "");
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [topupAmount, setTopupAmount] = useState("250,00");
  const [topupNote, setTopupNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [topupError, setTopupError] = useState<string | null>(null);
  const [topupSuccess, setTopupSuccess] = useState<string | null>(null);
  const idempotencyKeyRef = useRef<string>(createClientIdempotencyKey());

  useEffect(() => {
    if (!open) return;
    setMode(defaultMode);
    setTopupError(null);
    setTopupSuccess(null);
    idempotencyKeyRef.current = createClientIdempotencyKey();
  }, [open, defaultMode]);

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

  async function handleDemoTopup(e: FormEvent) {
    e.preventDefault();
    if (!activeAccount || submitting) return;

    setTopupError(null);
    setTopupSuccess(null);

    let amountMinor: number;
    try {
      amountMinor = parseMoneyInputToMinor(topupAmount, activeAccount.currency);
    } catch (err) {
      setTopupError(
        err instanceof Error ? err.message : "Introduz um montante válido."
      );
      return;
    }

    if (amountMinor <= 0 || amountMinor > 10_000_000) {
      setTopupError(
        `O montante deve situar-se entre 0,01 e ${formatMinorMoney(10_000_000, activeAccount.currency)}.`
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/accounts/demo-topup", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKeyRef.current,
        },
        body: JSON.stringify({
          currency: activeAccount.currency,
          amountMinor,
          note: topupNote.trim() || undefined,
          idempotencyKey: idempotencyKeyRef.current,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setTopupError(
          typeof data?.error === "string"
            ? data.error
            : "Não foi possível creditar fundos de demonstração."
        );
        return;
      }

      // Rotate idempotency key for any subsequent intentional top-up
      idempotencyKeyRef.current = createClientIdempotencyKey();
      setTopupSuccess(
        `Dotação sintética de ${formatMinorMoney(amountMinor, activeAccount.currency)} registada no ledger.`
      );
      setTopupNote("");
      onFundsAdded?.();
    } catch {
      setTopupError(
        "Falha de ligação ao servidor WALK. Podes tentar novamente com segurança sem duplicar o carregamento."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={mode === "topup" ? "Adicionar fundos (Demo)" : "Receber dinheiro"}
      description={
        mode === "topup"
          ? "Credita fundos sintéticos isolados diretamente no ledger da conta escolhida para testar fluxos."
          : "Partilha as coordenadas da tua conta WALK ou adiciona fundos sintéticos no ambiente de demonstração."
      }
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
          {/* Mode Switcher when Demo top-up is available */}
          {isDemo && (
            <div
              role="tablist"
              aria-label="Modo de entrada de fundos"
              className="grid grid-cols-2 rounded-xl border border-walk-border bg-walk-surface-alt p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === "receive"}
                onClick={() => {
                  setMode("receive");
                  setTopupError(null);
                  setTopupSuccess(null);
                }}
                className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                  mode === "receive"
                    ? "bg-walk-surface text-walk-ink shadow-walk-xs"
                    : "text-walk-ink-secondary hover:text-walk-ink"
                }`}
              >
                Dados da conta
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "topup"}
                onClick={() => {
                  setMode("topup");
                  setTopupError(null);
                  setTopupSuccess(null);
                }}
                className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                  mode === "topup"
                    ? "bg-walk-surface text-walk-ink shadow-walk-xs"
                    : "text-walk-ink-secondary hover:text-walk-ink"
                }`}
              >
                Adicionar fundos (Demo)
              </button>
            </div>
          )}

          {/* Currency selector pills */}
          <div className="flex flex-wrap gap-2">
            {accounts.map((acc) => {
              const selected = acc.id === activeAccount?.id;
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(acc.id);
                    setTopupError(null);
                    setTopupSuccess(null);
                    const firstPreset = QUICK_TOPUP_PRESETS[acc.currency]?.[1];
                    if (firstPreset) setTopupAmount(firstPreset);
                    idempotencyKeyRef.current = createClientIdempotencyKey();
                  }}
                  className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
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

          {activeAccount && mode === "receive" && (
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

          {activeAccount && mode === "topup" && isDemo && (
            <form onSubmit={handleDemoTopup} className="space-y-3.5">
              <div className="rounded-2xl border border-walk-border bg-walk-surface-alt p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-walk-ink">
                    Conta de destino: {activeAccount.currency}
                  </span>
                  <span className="font-mono text-walk-ink-secondary tabular-nums">
                    Atual:{" "}
                    {formatMinorMoney(
                      activeAccount.balanceMinor,
                      activeAccount.currency,
                      { masked: hideBalances }
                    )}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(QUICK_TOPUP_PRESETS[activeAccount.currency] ?? ["100,00", "250,00", "500,00"]).map(
                    (preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setTopupAmount(preset);
                          setTopupError(null);
                          idempotencyKeyRef.current = createClientIdempotencyKey();
                        }}
                        className="rounded-lg border border-walk-border bg-walk-surface px-2.5 py-1.5 text-xs font-mono font-semibold text-walk-ink hover:border-walk-green transition-colors"
                      >
                        +{preset} {activeAccount.currency}
                      </button>
                    )
                  )}
                </div>

                <Input
                  label={`Montante (${activeAccount.currency})`}
                  name="demo-topup-amount"
                  inputMode="decimal"
                  value={topupAmount}
                  onChange={(e) => {
                    setTopupAmount(e.target.value);
                    idempotencyKeyRef.current = createClientIdempotencyKey();
                  }}
                  placeholder="250,00"
                  required
                />

                <Input
                  label="Nota (opcional)"
                  name="demo-topup-note"
                  value={topupNote}
                  onChange={(e) => setTopupNote(e.target.value)}
                  maxLength={120}
                  placeholder="Ex.: Reforço de testes"
                />
              </div>

              {topupError && (
                <AlertBanner
                  tone="danger"
                  title="Não foi possível adicionar fundos"
                  description={topupError}
                />
              )}

              {topupSuccess && (
                <AlertBanner
                  tone="success"
                  title="Carregamento concluído"
                  description={topupSuccess}
                />
              )}

              <Button type="submit" fullWidth loading={submitting}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Creditar fundos demo em {activeAccount.currency}
              </Button>
            </form>
          )}

          {isDemo && mode === "receive" && (
            <AlertBanner
              tone="info"
              title="Coordenadas de demonstração"
              description="Em modo demo, podes adicionar fundos sintéticos imediatamente aqui ou na página Contas."
              action={
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => setMode("topup")}
                >
                  <Plus className="h-3.5 w-3.5" /> Adicionar fundos
                </Button>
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
