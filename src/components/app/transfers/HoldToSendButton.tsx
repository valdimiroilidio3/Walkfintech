"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";

interface HoldToSendButtonProps {
  label?: string;
  disabled?: boolean;
  loading?: boolean;
  durationMs?: number;
  onComplete: () => void;
}

export function HoldToSendButton({
  label = "Manter premido para enviar",
  disabled = false,
  loading = false,
  durationMs = 850,
  onComplete,
}: HoldToSendButtonProps) {
  const [progress, setProgress] = useState(0);
  const [holding, setHolding] = useState(false);
  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const completedRef = useRef(false);

  const cancelHold = () => {
    setHolding(false);
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (!completedRef.current) {
      setProgress(0);
    }
  };

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const startHold = () => {
    if (disabled || loading || holding) return;
    completedRef.current = false;
    setHolding(true);
    startTimeRef.current = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTimeRef.current;
      const pct = Math.min(100, (elapsed / durationMs) * 100);
      setProgress(pct);

      if (pct >= 100) {
        completedRef.current = true;
        setHolding(false);
        rafRef.current = null;
        onComplete();
        return;
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  };

  return (
    <button
      type="button"
      data-testid="hold-to-send-button"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(progress)}
      disabled={disabled || loading}
      onPointerDown={startHold}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && !e.repeat) {
          e.preventDefault();
          startHold();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          cancelHold();
        }
      }}
      className="relative flex h-14 w-full items-center justify-center overflow-hidden rounded-full bg-walk-green px-6 text-[15px] font-semibold text-white shadow-[0_8px_24px_rgba(0,133,66,0.30)] transition-transform active:scale-[0.99] disabled:opacity-45 disabled:cursor-not-allowed select-none touch-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green focus-visible:ring-offset-2"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 bg-walk-forest/45 transition-none"
        style={{ width: `${progress}%` }}
      />
      <span className="relative z-10 flex items-center gap-2">
        <span>{loading ? "A enviar..." : label}</span>
        {!loading && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
      </span>
    </button>
  );
}
