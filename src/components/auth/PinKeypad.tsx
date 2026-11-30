"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Delete, ScanFace } from "lucide-react";
import { cn } from "@/lib/utils";

function triggerSubtleHaptic(): void {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    try {
      navigator.vibrate(8);
    } catch {
      // ignore unsupported or blocked vibration
    }
  }
}

/* ============================================================================
 * PinDotsIndicator — 4 masked indicators (NEVER displays raw PIN digits)
 * ========================================================================== */
export function PinDotsIndicator({
  filledCount,
  length = 4,
  hasError = false,
  shakeKey = 0,
  isComplete = false,
  label = "Indicador de dígitos do PIN",
}: {
  filledCount: number;
  length?: number;
  hasError?: boolean;
  shakeKey?: number;
  isComplete?: boolean;
  label?: string;
}) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.div
      key={shakeKey}
      role="status"
      aria-label={`${label}: ${filledCount} de ${length} dígitos introduzidos`}
      animate={
        !prefersReducedMotion && hasError && shakeKey > 0
          ? { x: [0, -10, 10, -7, 7, -3, 3, 0] }
          : !prefersReducedMotion && isComplete
            ? { scale: [1, 1.03, 1] }
            : undefined
      }
      transition={{ duration: hasError ? 0.38 : 0.24, ease: "easeOut" }}
      className="flex items-center justify-center gap-3.5"
    >
      {Array.from({ length }, (_, idx) => {
        const isFilled = idx < filledCount;
        const isCurrent = idx === filledCount && !hasError;
        return (
          <div
            key={idx}
            aria-hidden="true"
            className={cn(
              "flex h-14 w-14 items-center justify-center rounded-2xl border bg-[#FFFFFF] transition-all duration-150",
              hasError
                ? "border-[#DC2626] bg-[#FEF2F2]"
                : isFilled
                  ? "border-[#075B3C]/45 bg-[#F4FAF6]"
                  : isCurrent
                    ? "border-[#075B3C] shadow-[0_0_0_3px_rgba(7,91,60,0.08)]"
                    : "border-[#E2E8E5]"
            )}
          >
            <motion.span
              initial={false}
              animate={
                isFilled
                  ? { scale: 1, opacity: 1 }
                  : { scale: 0.35, opacity: 0 }
              }
              transition={
                prefersReducedMotion
                  ? { duration: 0.01 }
                  : { duration: 0.14, ease: "easeOut" }
              }
              className={cn(
                "h-3.5 w-3.5 rounded-full",
                hasError ? "bg-[#DC2626]" : "bg-[#075B3C]"
              )}
            />
          </div>
        );
      })}
    </motion.div>
  );
}

/* ============================================================================
 * PinKeypad — One-hand accessible 3x4 numeric keypad (1-9 / Biometrics / 0 / Del)
 * ========================================================================== */
const TOP_DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"] as const;

export function PinKeypad({
  onDigit,
  onDelete,
  onBiometric,
  biometricAvailable = false,
  biometricLoading = false,
  disabled = false,
}: {
  onDigit: (digit: string) => void;
  onDelete: () => void;
  onBiometric?: () => void;
  biometricAvailable?: boolean;
  biometricLoading?: boolean;
  disabled?: boolean;
}) {
  function pressDigit(digit: string) {
    if (disabled) return;
    triggerSubtleHaptic();
    onDigit(digit);
  }

  function pressDelete() {
    if (disabled) return;
    triggerSubtleHaptic();
    onDelete();
  }

  function pressBiometric() {
    if (disabled || !biometricAvailable || !onBiometric) return;
    triggerSubtleHaptic();
    onBiometric();
  }

  const keyBaseClass =
    "flex min-h-[60px] w-full select-none items-center justify-center rounded-2xl border border-[#EAEEEC] bg-[#FFFFFF] text-[1.45rem] font-semibold text-[#050807] shadow-[0_2px_6px_rgba(5,8,7,0.03)] transition-all duration-100 hover:border-[#D4DDD8] hover:bg-[#F7F9F8] active:scale-[0.96] active:bg-[#EDF2EF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#075B3C] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFFFFF] disabled:cursor-not-allowed disabled:opacity-45 disabled:active:scale-100";

  return (
    <div
      role="group"
      aria-label="Teclado numérico do PIN"
      className="mx-auto grid w-full max-w-[300px] grid-cols-3 gap-3"
    >
      {TOP_DIGITS.map((digit) => (
        <button
          key={digit}
          type="button"
          disabled={disabled}
          aria-label={`Dígito ${digit}`}
          onClick={() => pressDigit(digit)}
          className={keyBaseClass}
        >
          {digit}
        </button>
      ))}

      {/* Bottom-left slot: real biometric trigger ONLY when platform + server passkey are genuinely supported */}
      {biometricAvailable && onBiometric ? (
        <button
          type="button"
          disabled={disabled || biometricLoading}
          aria-busy={biometricLoading || undefined}
          aria-label="Autenticar com biometria (Face ID / Touch ID)"
          onClick={pressBiometric}
          className={cn(
            keyBaseClass,
            "border-transparent bg-transparent text-[#075B3C] shadow-none hover:border-[#E2E8E5] hover:bg-[#EEF8F2]"
          )}
        >
          <ScanFace className="h-6 w-6" aria-hidden="true" />
        </button>
      ) : (
        <div aria-hidden="true" className="min-h-[60px]" />
      )}

      <button
        type="button"
        disabled={disabled}
        aria-label="Dígito 0"
        onClick={() => pressDigit("0")}
        className={keyBaseClass}
      >
        0
      </button>

      <button
        type="button"
        disabled={disabled}
        aria-label="Apagar último dígito"
        onClick={pressDelete}
        className={cn(
          keyBaseClass,
          "border-transparent bg-transparent text-[#38433E] shadow-none hover:border-[#E2E8E5] hover:bg-[#F3F6F4] hover:text-[#050807]"
        )}
      >
        <Delete className="h-6 w-6" aria-hidden="true" />
      </button>
    </div>
  );
}
