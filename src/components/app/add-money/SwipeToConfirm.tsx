"use client";

import { useRef, useState } from "react";
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "framer-motion";
import { ArrowRight } from "lucide-react";

interface SwipeToConfirmProps {
  label?: string;
  disabled?: boolean;
  loading?: boolean;
  onConfirm: () => void;
}

export function SwipeToConfirm({
  label = "Deslize para adicionar",
  disabled = false,
  loading = false,
  onConfirm,
}: SwipeToConfirmProps) {
  const prefersReducedMotion = useReducedMotion();
  const trackRef = useRef<HTMLDivElement | null>(null);
  const x = useMotionValue(0);
  const [maxTravel, setMaxTravel] = useState(200);
  const [dragging, setDragging] = useState(false);
  const [progressPct, setProgressPct] = useState(0);

  const startXRef = useRef(0);
  const grabOffsetRef = useRef(0);
  const triggeredRef = useRef(false);

  const fillWidth = useTransform(x, (latest) =>
    maxTravel > 0 ? `${Math.min(100, Math.max(0, (latest / maxTravel) * 100))}%` : "0%"
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (disabled || loading || !trackRef.current) return;
    const travel = Math.max(1, trackRef.current.clientWidth - 56);
    setMaxTravel(travel);
    grabOffsetRef.current = x.get();
    startXRef.current = e.clientX;
    triggeredRef.current = false;
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragging || disabled || loading) return;
    const delta = e.clientX - startXRef.current;
    const nextX = Math.max(0, Math.min(maxTravel, grabOffsetRef.current + delta));
    x.set(nextX);
    setProgressPct(Math.round((nextX / maxTravel) * 100));

    if (nextX >= maxTravel * 0.85 && !triggeredRef.current) {
      triggeredRef.current = true;
      setDragging(false);
      setProgressPct(100);
      if (prefersReducedMotion) {
        x.set(maxTravel);
      } else {
        animate(x, maxTravel, { type: "spring", bounce: 0, duration: 0.25 });
      }
      onConfirm();
    }
  };

  const handlePointerUp = () => {
    if (!dragging) return;
    setDragging(false);
    if (!triggeredRef.current) {
      setProgressPct(0);
      if (prefersReducedMotion) {
        x.set(0);
      } else {
        animate(x, 0, { type: "spring", bounce: 0, duration: 0.35 });
      }
    }
  };

  return (
    <div className="space-y-2.5 w-full">
      <div
        ref={trackRef}
        data-testid="swipe-to-confirm-track"
        className={`relative flex h-14 w-full items-center overflow-hidden rounded-full border p-1 transition-colors ${
          disabled
            ? "border-white/10 bg-white/10 opacity-50"
            : "border-volt-lime/60 bg-volt-lime"
        }`}
      >
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 bg-volt-lime-strong/40"
          style={{ width: fillWidth }}
        />

        <span
          className={`pointer-events-none w-full select-none text-center text-sm font-semibold ${
            disabled ? "text-volt-ink-muted" : "text-volt-lime-ink"
          }`}
        >
          {loading ? "A processar..." : label}
        </span>

        <motion.button
          type="button"
          role="slider"
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progressPct}
          disabled={disabled || loading}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{ x }}
          whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
          className="absolute left-1 flex h-12 w-12 items-center justify-center rounded-full bg-volt-canvas text-volt-lime shadow-[0_4px_16px_rgba(0,0,0,0.35)] touch-none disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <ArrowRight className="h-5 w-5" aria-hidden="true" />
        </motion.button>
      </div>

      {/* Alternativa acessível por teclado / leitor de ecrã */}
      <button
        type="button"
        disabled={disabled || loading}
        onClick={onConfirm}
        className="w-full py-1.5 text-center text-xs font-medium text-white/60 hover:text-white underline-offset-4 hover:underline disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green rounded-lg"
      >
        Confirmar depósito
      </button>
    </div>
  );
}
