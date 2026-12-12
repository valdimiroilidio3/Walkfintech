"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowDownLeft } from "lucide-react";

export interface DepositReceivedBannerProps {
  visible: boolean;
  amountFormatted: string;
  senderLabel?: string;
  onCollapse?: () => void;
}

export function DepositReceivedBanner({
  visible,
  amountFormatted,
  senderLabel = "Depósito DEMO recebido",
  onCollapse,
}: DepositReceivedBannerProps) {
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => {
      onCollapse?.();
    }, 2200);
    return () => clearTimeout(timer);
  }, [visible, onCollapse]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={prefersReducedMotion ? { opacity: 0 } : { y: -72, opacity: 0, scale: 0.96 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { y: -72, opacity: 0, scale: 0.95 }}
          transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
          className="fixed left-1/2 top-4 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-2xl border border-emerald-400/30 bg-[#0B1410] px-4 py-3 text-[#F5F7F6] shadow-[0_14px_40px_rgba(16,185,129,0.28)]"
          role="status"
          aria-live="polite"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
                <ArrowDownLeft className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-emerald-300">
                  {senderLabel}
                </p>
                <p className="text-[11px] text-white/60">
                  A atualizar saldo disponível…
                </p>
              </div>
            </div>
            <span className="tabular-nums text-sm font-bold text-[#B9FF00]">
              +{amountFormatted}
            </span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function useCountUpBalance(targetMinor: number, active: boolean) {
  const prefersReducedMotion = useReducedMotion();
  const [displayMinor, setDisplayMinor] = useState(targetMinor);
  const [isCounting, setIsCounting] = useState(false);

  useEffect(() => {
    if (!active || prefersReducedMotion) {
      setDisplayMinor(targetMinor);
      setIsCounting(false);
      return;
    }

    const startVal = Math.max(0, targetMinor - Math.round(targetMinor * 0.08));
    const duration = 850;
    const startTime = performance.now();
    setIsCounting(true);

    let rafId = 0;
    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      // easeOutExpo
      const eased = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
      const current = Math.round(startVal + (targetMinor - startVal) * eased);
      setDisplayMinor(current);
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        setIsCounting(false);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [targetMinor, active, prefersReducedMotion]);

  return { displayMinor, isCounting };
}
