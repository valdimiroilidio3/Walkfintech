"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Landmark,
  RefreshCw,
} from "lucide-react";
import { useAppContext } from "@/components/app/AppContext";
import { SwipeToConfirm } from "@/components/app/add-money/SwipeToConfirm";
import {
  AmountKeypad,
} from "@/components/app/transfers/AmountKeypad";
import { CurrencyBadge } from "@/components/brand/CurrencyBadge";
import { WalkBrandMark } from "@/components/brand/WalkBrandMark";
import { AlertBanner, Button, Skeleton } from "@/components/ui/primitives";
import { formatMinorMoney, parseMoneyInputToMinor } from "@/lib/money";
import { fetchJsonWithTimeout } from "@/lib/wallet-helpers";
import type {
  CurrencyCode,
  DashboardAnalytics,
  TransactionRecord,
} from "@/lib/types";

type DepositPhase = "entry" | "processing" | "succeeded" | "failed";

export default function AddMoneyPage() {
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();
  const { user, markSessionExpired, notifyFinancialMutation } = useAppContext();

  const [accounts, setAccounts] = useState<DashboardAnalytics["accounts"]>([]);
  const [loadingAccounts, setLoadingAccounts] = useState(true);
  const [selectedCurrency, setSelectedCurrency] = useState<CurrencyCode>(
    user.displayCurrency
  );
  const [fundingSource, setFundingSource] = useState<"card" | "bank">("card");
  const [amountInput, setAmountInput] = useState("0");
  const [phase, setPhase] = useState<DepositPhase>("entry");
  const [error, setError] = useState<string | null>(null);
  const [confirmedTx, setConfirmedTx] = useState<TransactionRecord | null>(null);

  const loadAccounts = useCallback(async () => {
    setLoadingAccounts(true);
    const res = await fetchJsonWithTimeout<{ analytics: DashboardAnalytics }>(
      `/api/dashboard?currency=${encodeURIComponent(user.displayCurrency)}&days=30`
    );
    if (!res.ok) {
      if (res.sessionExpired) markSessionExpired();
      setLoadingAccounts(false);
      return;
    }
    setAccounts(res.data.analytics.accounts);
    if (res.data.analytics.accounts.length > 0) {
      const hasPreferred = res.data.analytics.accounts.some(
        (a) => a.currency === user.displayCurrency
      );
      if (!hasPreferred) {
        setSelectedCurrency(res.data.analytics.accounts[0].currency);
      }
    }
    setLoadingAccounts(false);
  }, [markSessionExpired, user.displayCurrency]);

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts]);

  const amountMinor = useMemo(
    () => parseMoneyInputToMinor(amountInput, selectedCurrency) ?? 0,
    [amountInput, selectedCurrency]
  );

  const isValidAmount = amountMinor >= 100 && amountMinor <= 10_000_000;

  const selectedAccount = useMemo(
    () => accounts.find((a) => a.currency === selectedCurrency) ?? null,
    [accounts, selectedCurrency]
  );

  const handleConfirmDeposit = async () => {
    if (!isValidAmount || phase === "processing") return;

    setPhase("processing");
    setError(null);

    const idempotencyKey = `topup_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

    const res = await fetchJsonWithTimeout<{ transaction: TransactionRecord }>(
      "/api/accounts/demo-topup",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          currency: selectedCurrency,
          amountMinor,
          note:
            fundingSource === "card"
              ? "Carregamento por cartão (Demonstração)"
              : "Transferência bancária (Demonstração)",
          idempotencyKey,
        }),
      }
    );

    if (!res.ok) {
      if (res.sessionExpired) {
        markSessionExpired();
        return;
      }
      setError(res.error);
      setPhase("failed");
      return;
    }

    setConfirmedTx(res.data.transaction);
    notifyFinancialMutation();
    setPhase("succeeded");
  };

  if (phase === "processing") {
    return (
      <div
        data-testid="deposit-processing-screen"
        className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0F0F0F] px-6 text-white"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 50% 45%, rgba(0, 133, 66, 0.25) 0%, rgba(0, 51, 40, 0.12) 45%, transparent 72%)",
          }}
        />
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="relative z-10 flex flex-col items-center text-center space-y-5"
        >
          <div className="h-14 w-14 rounded-full border-2 border-walk-green border-t-transparent animate-spin" />
          <div className="space-y-1.5">
            <p className="text-lg font-semibold tracking-tight">
              A processar depósito
            </p>
            <p className="font-mono text-2xl font-bold text-white/70 tabular-nums">
              {formatMinorMoney(amountMinor, selectedCurrency)}
            </p>
          </div>
        </motion.div>
      </div>
    );
  }

  if (phase === "succeeded" && confirmedTx) {
    return (
      <div
        data-testid="deposit-success-screen"
        className="mx-auto flex min-h-[75vh] max-w-md flex-col items-center justify-center space-y-6 rounded-3xl bg-[#0F0F0F] p-6 text-white shadow-2xl"
      >
        <span className="inline-flex items-center gap-1.5 rounded-full bg-walk-green/20 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#4ADE80]">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          DEPÓSITO CONFIRMADO
        </span>

        {/* Cartão visual WALK */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full rounded-2xl border border-white/15 bg-gradient-to-br from-[#003328] via-[#071F15] to-[#0F0F0F] p-6 shadow-xl space-y-6"
        >
          <div className="flex items-center justify-between">
            <WalkBrandMark variant="card" size={24} decorative />
            <span className="text-xs font-semibold text-white/60">
              Conta {selectedCurrency}
            </span>
          </div>
          <div>
            <p className="text-xs text-white/60">Montante adicionado</p>
            <p className="mt-1 font-mono text-3xl font-bold tracking-tight text-white tabular-nums">
              {formatMinorMoney(confirmedTx.amountMinor, confirmedTx.currency)}
            </p>
          </div>
          <p className="text-[11px] font-mono text-white/50">
            Ref: {confirmedTx.id}
          </p>
        </motion.div>

        <Button
          onClick={() => router.push("/app")}
          className="w-full h-12 rounded-full bg-walk-green text-white hover:bg-walk-green-hover"
        >
          Concluir
        </Button>
      </div>
    );
  }

  return (
    <div className="volt-pay mx-auto flex min-h-[100dvh] w-full max-w-[560px] flex-col gap-5 bg-volt-canvas px-4 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))] text-volt-ink sm:px-6 sm:pt-6 md:my-8 md:min-h-0 md:rounded-[36px] md:border md:border-white/10 md:bg-volt-surface">
      {/* Cabeçalho */}
      <header className="flex items-center justify-between gap-3">
        <Link
          href="/app"
          aria-label="Voltar ao início"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/15 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </Link>
        <h1 className="text-sm font-semibold tracking-tight">
          Adicionar dinheiro
        </h1>
        <div className="w-10" aria-hidden="true" />
      </header>

      {/* Visor de montante */}
      <div className="py-3 text-center space-y-2">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-volt-ink-muted sm:text-[11px] sm:tracking-[0.18em]">
          Para conta {selectedCurrency}
          {selectedAccount
            ? ` · Saldo atual: ${formatMinorMoney(
                selectedAccount.balanceMinor,
                selectedAccount.currency
              )}`
            : ""}
        </p>

        <p
          data-testid="add-money-amount-display"
          aria-live="polite"
          className="font-sans leading-none tracking-tighter tabular-nums text-volt-ink"
        >
          <span className="mr-0.5 align-top text-[clamp(1.5rem,6.5vw,2.25rem)] font-semibold leading-none text-volt-ink-muted">
            {({ EUR: "€", USD: "$", GBP: "£", MZN: "MT" } as const)[
              selectedCurrency
            ] ?? selectedCurrency}
          </span>
          <span className="text-[clamp(3.25rem,17vw,4.75rem)] font-bold leading-[0.86] tracking-[-0.05em]">
            {formatMinorMoney(amountMinor, selectedCurrency)
              .replace(selectedCurrency, "")
              .trim()}
          </span>
        </p>

        <p className="text-[11px] text-volt-ink-muted">
          Mínimo 1,00 · Modo demonstração
        </p>
      </div>

      {/* Seleção de conta de destino e origem */}
      <div className="grid grid-cols-2 gap-2.5 min-[380px]:gap-3">
        {loadingAccounts ? (
          <Skeleton className="h-12 col-span-2 rounded-2xl bg-white/10" />
        ) : (
          <div className="rounded-2xl bg-volt-capsule px-3 py-2">
            <label
              htmlFor="dest-account-select"
              className="block text-[10px] font-semibold uppercase tracking-wider text-volt-ink-muted"
            >
              Conta destino
            </label>
            <div className="mt-1 flex items-center gap-2">
              <CurrencyBadge currency={selectedCurrency} size="sm" />
              <select
                id="dest-account-select"
                value={selectedCurrency}
                onChange={(e) =>
                  setSelectedCurrency(e.target.value as CurrencyCode)
                }
                className="w-full bg-transparent text-xs font-bold text-white focus:outline-none"
              >
                {(accounts.length > 0
                  ? accounts.map((a) => a.currency)
                  : (["EUR", "USD", "GBP", "MZN"] as CurrencyCode[])
                ).map((cur) => (
                  <option key={cur} value={cur} className="text-black">
                    {cur}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() =>
            setFundingSource((prev) => (prev === "card" ? "bank" : "card"))
          }
          className="rounded-2xl bg-volt-capsule px-3 py-2 text-left transition-colors hover:bg-volt-capsule-hover"
        >
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-white/50">
            Origem
          </span>
          <span className="mt-1 flex items-center gap-1.5 text-xs font-bold text-volt-ink">
            {fundingSource === "card" ? (
              <>
                <CreditCard className="h-3.5 w-3.5 text-volt-lime" />
                Cartão •••• 4820
              </>
            ) : (
              <>
                <Landmark className="h-3.5 w-3.5 text-volt-lime" />
                Conta bancária
              </>
            )}
          </span>
        </button>
      </div>

      {phase === "failed" && error && (
        <AlertBanner
          tone="danger"
          title="Não foi possível concluir o depósito"
          description={error}
          action={
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void handleConfirmDeposit()}
            >
              <RefreshCw className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
              Tentar novamente
            </Button>
          }
        />
      )}

      {/* Teclado numérico Apple-inspired */}
      <AmountKeypad
        value={amountInput}
        onChange={setAmountInput}
        className="mt-auto"
      />

      {/* Swipe to Confirm + alternativa acessível */}
      <SwipeToConfirm
        disabled={!isValidAmount}
        onConfirm={() => void handleConfirmDeposit()}
      />
    </div>
  );
}
