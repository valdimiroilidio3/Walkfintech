"use client";

import { motion, useReducedMotion } from "framer-motion";
import { ArrowLeftRight, CreditCard, ShieldCheck } from "lucide-react";
import { WalkLogo } from "@/components/brand/WalkLogo";
import { cn } from "@/lib/utils";

interface WalkAuthPhoneMockupProps {
  compact?: boolean;
  className?: string;
}

const DEMO_CURRENCIES = [
  { code: "EUR", label: "Euro", active: true },
  { code: "USD", label: "Dólar", active: false },
  { code: "GBP", label: "Libra", active: false },
  { code: "MZN", label: "Metical", active: false },
];

export function WalkAuthPhoneMockup({
  compact = false,
  className,
}: WalkAuthPhoneMockupProps) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 18, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.55, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        "relative mx-auto select-none",
        compact ? "w-[228px] sm:w-[258px]" : "w-[272px] sm:w-[304px]",
        className
      )}
      aria-label="Pré-visualização da aplicação WALK no smartphone"
      role="img"
    >
      {/* Subtle luminous emerald ring halo behind device */}
      <div
        className="pointer-events-none absolute -inset-5 -z-10 rounded-[3rem] opacity-60 blur-2xl"
        style={{
          background:
            "radial-gradient(circle at 50% 42%, rgba(33,245,138,0.22) 0%, rgba(0,133,66,0.16) 46%, transparent 72%)",
        }}
        aria-hidden="true"
      />

      {/* Subtle architectural concentric pulse ring */}
      {!prefersReducedMotion && (
        <motion.div
          className="pointer-events-none absolute -inset-3 -z-10 rounded-[2.9rem] border border-[#21F58A]/20"
          animate={{ opacity: [0.25, 0.55, 0.25], scale: [0.99, 1.015, 0.99] }}
          transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
          aria-hidden="true"
        />
      )}

      {/* Minimalist Dark Obsidian Smartphone Frame */}
      <div
        className={cn(
          "relative overflow-hidden border border-white/15 bg-[#0F0F0F] shadow-[0_28px_70px_rgba(0,0,0,0.65)]",
          compact ? "rounded-[2.3rem] p-2.5" : "rounded-[2.7rem] p-3"
        )}
      >
        {/* Subtle metallic edge highlight */}
        <div
          className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-white/10"
          aria-hidden="true"
        />

        {/* Inner Screen */}
        <div
          className={cn(
            "relative overflow-hidden bg-gradient-to-b from-[#0A1E17] via-[#091813] to-[#0D1110] border border-white/10",
            compact ? "rounded-[1.85rem] p-3.5 space-y-3" : "rounded-[2.1rem] p-4.5 sm:p-5 space-y-4"
          )}
        >
          {/* Soft diagonal glass reflection sweep */}
          <div
            className="pointer-events-none absolute -top-16 -right-14 h-44 w-44 rotate-12 rounded-full bg-white/[0.06] blur-xl"
            aria-hidden="true"
          />

          {/* Top Dynamic Pill */}
          <div className="flex items-center justify-center">
            <div className="h-4 w-20 rounded-full bg-[#070A09] border border-white/10 flex items-center justify-end px-2">
              <span className="h-1.5 w-1.5 rounded-full bg-[#21F58A]/80" />
            </div>
          </div>

          {/* Screen Brand Header */}
          <div className="flex items-center justify-between pt-0.5">
            <WalkLogo variant="light" size="sm" />
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#21F58A]/25 bg-[#21F58A]/10 px-2 py-0.5 text-[10px] font-semibold text-[#21F58A]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#21F58A]" />
              Demo
            </span>
          </div>

          {/* Mini Matte Black & Forest WALK Card inside screen */}
          <div className="relative overflow-hidden rounded-2xl border border-[#21F58A]/25 bg-gradient-to-br from-[#10261E] via-[#0A1914] to-[#0F0F0F] p-3.5 shadow-inner">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold tracking-wider text-white/60">
                CARTÃO WALK
              </span>
              <CreditCard className="h-3.5 w-3.5 text-[#21F58A]" />
            </div>
            <div className={cn("mt-3 flex items-end justify-between", compact && "mt-2.5")}>
              <div>
                <p className="text-[10px] text-white/55">Multimoeda</p>
                <p className="font-mono text-sm font-bold tracking-wider text-white">
                  •••• 4821
                </p>
              </div>
              <div className="h-5 w-7 rounded-md border border-[#21F58A]/40 bg-[#008542]/25" />
            </div>
          </div>

          {/* 4 Supported Currencies Pills */}
          <div className="grid grid-cols-4 gap-1.5">
            {DEMO_CURRENCIES.map((cur) => (
              <div
                key={cur.code}
                className={cn(
                  "rounded-xl border px-1.5 py-1.5 text-center transition-colors",
                  cur.active
                    ? "border-[#21F58A]/40 bg-[#008542]/25 text-white"
                    : "border-white/10 bg-white/[0.03] text-white/65"
                )}
              >
                <p className="font-mono text-[10px] font-bold">{cur.code}</p>
              </div>
            ))}
          </div>

          {/* Live Security & Connectivity Row */}
          <div className="space-y-1.5 pt-0.5">
            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2">
              <span className="inline-flex items-center gap-2 text-[11px] font-medium text-white/85">
                <ArrowLeftRight className="h-3.5 w-3.5 text-[#21F58A]" />
                Câmbio 60s
              </span>
              <span className="font-mono text-[10px] text-[#21F58A]">Ativo</span>
            </div>

            {!compact && (
              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2">
                <span className="inline-flex items-center gap-2 text-[11px] font-medium text-white/85">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#21F58A]" />
                  Ledger 2x
                </span>
                <span className="font-mono text-[10px] text-white/60">
                  Verificado
                </span>
              </div>
            )}
          </div>

          {/* Bottom Home Gesture Indicator */}
          <div className="flex justify-center pt-1">
            <div className="h-1 w-20 rounded-full bg-white/25" />
          </div>
        </div>
      </div>
    </motion.div>
  );
}
