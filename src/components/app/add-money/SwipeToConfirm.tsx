"use client";

import { useRef, useState } from "react";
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
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const startXRef = useRef(0);
  const maxTravelRef = useRef(0);
  const triggeredRef = useRef(false);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (disabled || loading || !trackRef.current) return;
    const trackWidth = trackRef.current.clientWidth;
    maxTravelRef.current = Math.max(1, trackWidth - 56);
    startXRef.current = e.clientX - dragX;
    triggeredRef.current = false;
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragging || disabled || loading) return;
    const nextX = Math.max(
      0,
      Math.min(maxTravelRef.current, e.clientX - startXRef.current)
    );
    setDragX(nextX);

    if (nextX >= maxTravelRef.current * 0.85 && !triggeredRef.current) {
      triggeredRef.current = true;
      setDragging(false);
      setDragX(maxTravelRef.current);
      onConfirm();
    }
  };

  const handlePointerUp = () => {
    if (!dragging) return;
    setDragging(false);
    if (!triggeredRef.current) {
      setDragX(0);
    }
  };

  const progressPct =
    maxTravelRef.current > 0
      ? Math.min(100, Math.round((dragX / maxTravelRef.current) * 100))
      : 0;

  return (
    <div className="space-y-2.5 w-full">
      <div
        ref={trackRef}
        data-testid="swipe-to-confirm-track"
        className={`relative flex h-14 w-full items-center overflow-hidden rounded-full border p-1 transition-colors ${
          disabled
            ? "border-white/10 bg-white/5 opacity-50"
            : "border-walk-green/40 bg-[#071F15]"
        }`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 bg-walk-green/35 transition-all"
          style={{ width: `${progressPct}%` }}
        />

        <span className="pointer-events-none w-full text-center text-sm font-semibold text-white/85 select-none">
          {loading ? "A processar..." : label}
        </span>

        <button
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
          style={{ transform: `translateX(${dragX}px)` }}
          className={`absolute left-1 flex h-12 w-12 items-center justify-center rounded-full bg-walk-green text-white shadow-[0_4px_16px_rgba(0,133,66,0.45)] touch-none ${
            dragging ? "" : "transition-transform duration-200"
          } disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white`}
        >
          <ArrowRight className="h-5 w-5" aria-hidden="true" />
        </button>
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
