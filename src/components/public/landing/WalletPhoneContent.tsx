"use client";

import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CreditCard,
  Wifi,
} from "lucide-react";
import { WalkBrandMark } from "@/components/brand/WalkBrandMark";
import { WalkLogo } from "@/components/brand/WalkLogo";
import { cn } from "@/lib/utils";
import {
  DEMO_WALLET_CURRENCIES,
  type DemoCurrencyCode,
  type DemoWalletCurrency,
} from "./landing-tokens";

interface CurrencySelectorProps {
  selected: DemoCurrencyCode;
  onSelect: (code: DemoCurrencyCode) => void;
}

/**
 * Interactive currency selector supporting real WALK product currencies (EUR, USD, GBP, MZN).
 */
export function CurrencySelector({ selected, onSelect }: CurrencySelectorProps) {
  return (
    <div
      role="group"
      aria-label="Selecionar moeda de demonstração"
      className="grid grid-cols-4 gap-1 rounded-xl border border-[rgba(160,255,205,0.14)] bg-[#06130F] p-1"
    >
      {DEMO_WALLET_CURRENCIES.map((currency) => {
        const active = currency.code === selected;
        return (
          <button
            key={currency.code}
            type="button"
            aria-pressed={active}
            onClick={() => onSelect(currency.code)}
            className={cn(
              "min-h-[28px] cursor-pointer rounded-lg font-mono text-[10px] font-semibold tracking-wide transition-all duration-150",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F58A]",
              active
                ? "bg-[#00F58A] text-[#020806] shadow-[0_4px_14px_rgba(0,245,138,0.28)]"
                : "text-[#A1ADA7] hover:bg-white/[0.06] hover:text-[#F5F8F6]"
            )}
          >
            {currency.code}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Sculpted metallic WALK card preview inside the front smartphone.
 * Masked digits only — never displays real PANs or CVVs.
 */
export function WalletCard({ currency }: { currency: DemoWalletCurrency }) {
  return (
    <div
      role="img"
      aria-label={`Cartão de demonstração ${currency.cardTier} em ${currency.code} terminado em ${currency.cardLast4}`}
      className="relative overflow-hidden rounded-2xl border border-[rgba(160,255,205,0.22)] bg-gradient-to-br from-[#0F2C21] via-[#091B14] to-[#040B08] p-3.5 shadow-[0_12px_28px_rgba(0,0,0,0.45)]"
    >
      {/* Subtle emerald metallic light sweep */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "linear-gradient(125deg, rgba(0,245,138,0.18) 0%, rgba(0,201,120,0.04) 42%, transparent 70%)",
        }}
      />

      <div className="relative z-10 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <WalkBrandMark
            variant="card"
            size={15}
            decorative
            className="text-[#00F58A]"
          />
          <span className="text-[9px] font-bold tracking-[0.16em] text-[#A2FFC9]">
            {currency.cardTier}
          </span>
        </div>
        <Wifi
          className="h-3.5 w-3.5 rotate-90 text-[#A2FFC9]/70"
          aria-hidden="true"
        />
      </div>

      <div className="relative z-10 mt-5 flex items-end justify-between">
        <div>
          <p className="font-mono text-[11px] tracking-[0.18em] text-[#F5F8F6]/90 tabular-nums">
            •••• {currency.cardLast4}
          </p>
          <p className="mt-0.5 text-[9px] font-medium uppercase tracking-[0.12em] text-[#A1ADA7]">
            Conta {currency.code} · Demo
          </p>
        </div>
        <div
          aria-hidden="true"
          className="h-5 w-7 rounded-[4px] border border-[#A2FFC9]/30 bg-gradient-to-br from-[#D8E5DF] via-[#90A69C] to-[#5B6E65] opacity-85"
        />
      </div>
    </div>
  );
}

const QUICK_ACTIONS = [
  {
    label: "Enviar",
    href: "/entrar?next=/app/transferencias",
    icon: ArrowUpRight,
  },
  {
    label: "Receber",
    href: "/entrar?next=/app/contas",
    icon: ArrowDownLeft,
  },
  {
    label: "Pagar",
    href: "/entrar?next=/app/pagamentos",
    icon: CreditCard,
  },
] as const;

export function WalletPhoneContent({
  selectedCurrency,
  onSelectCurrency,
}: {
  selectedCurrency: DemoCurrencyCode;
  onSelectCurrency: (code: DemoCurrencyCode) => void;
}) {
  const prefersReducedMotion = useReducedMotion();
  const activeCurrency =
    DEMO_WALLET_CURRENCIES.find((c) => c.code === selectedCurrency) ??
    DEMO_WALLET_CURRENCIES[0];

  return (
    <div className="space-y-3.5">
      {/* Top brand + demo greeting */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <WalkBrandMark variant="avatar" size={24} decorative />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <WalkLogo variant="light" showMark={false} size="sm" className="!h-3" />
              <span className="rounded-full border border-[#00F58A]/35 bg-[#00F58A]/12 px-1.5 py-0.5 text-[8px] font-semibold uppercase tracking-[0.12em] text-[#00F58A]">
                Demo
              </span>
            </div>
            <p className="truncate text-[10px] text-[#A1ADA7]">
              Olá, Daniel · Conta demonstrativa
            </p>
          </div>
        </div>
      </div>

      {/* Balance display (tabular numbers, explicitly labeled as demo) */}
      <div className="rounded-2xl border border-[rgba(160,255,205,0.12)] bg-[#0B1A15]/90 px-3.5 py-3">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-medium text-[#A1ADA7]">
            Saldo demonstrativo ({activeCurrency.code})
          </span>
          <span className="rounded-full bg-[#00F58A]/12 px-2 py-0.5 font-mono text-[9px] font-semibold text-[#00F58A] tabular-nums">
            {activeCurrency.monthlyDelta}
          </span>
        </div>

        <div className="mt-1 min-h-[30px]">
          <AnimatePresence mode="wait" initial={false}>
            <motion.p
              key={activeCurrency.code}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
              className="font-mono text-[1.28rem] font-bold tracking-tight text-[#F5F8F6] tabular-nums"
            >
              {activeCurrency.formattedBalance}
            </motion.p>
          </AnimatePresence>
        </div>

        <div className="mt-2.5">
          <CurrencySelector
            selected={selectedCurrency}
            onSelect={onSelectCurrency}
          />
        </div>
      </div>

      {/* Sculpted WALK card */}
      <WalletCard currency={activeCurrency} />

      {/* 3 real functional shortcuts */}
      <div className="grid grid-cols-3 gap-2 pt-0.5">
        {QUICK_ACTIONS.map((action) => {
          const Icon = action.icon;
          return (
            <Link
              key={action.label}
              href={action.href}
              className="group flex flex-col items-center justify-center gap-1 rounded-xl border border-[rgba(160,255,205,0.14)] bg-[#0B1A15]/90 py-2 text-center transition-all hover:border-[#00F58A]/50 hover:bg-[#0F241C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F58A]"
            >
              <span
                aria-hidden="true"
                className="flex h-6 w-6 items-center justify-center rounded-full bg-[#00F58A]/14 text-[#00F58A] transition-transform group-hover:scale-105"
              >
                <Icon className="h-3.5 w-3.5" strokeWidth={2.2} />
              </span>
              <span className="text-[10px] font-semibold text-[#F5F8F6]">
                {action.label}
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
