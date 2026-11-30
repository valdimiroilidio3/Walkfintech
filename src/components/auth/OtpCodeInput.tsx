"use client";

import { useRef, type ClipboardEvent, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";

interface OtpCodeInputProps {
  value: string;
  onChange: (nextValue: string) => void;
  length?: number;
  disabled?: boolean;
  hasError?: boolean;
  onComplete?: (code: string) => void;
}

export function OtpCodeInput({
  value,
  onChange,
  length = 6,
  disabled = false,
  hasError = false,
  onComplete,
}: OtpCodeInputProps) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length }, (_, idx) => value[idx] ?? "");

  function commit(nextDigits: string[]) {
    const joined = nextDigits.join("").replace(/\D/g, "").slice(0, length);
    onChange(joined);
    if (joined.length === length && onComplete) {
      onComplete(joined);
    }
  }

  function handleChange(index: number, raw: string) {
    const cleaned = raw.replace(/\D/g, "");
    if (!cleaned) {
      const copy = [...digits];
      copy[index] = "";
      commit(copy);
      return;
    }

    // Handle multi-digit paste or device one-time-code autofill
    if (cleaned.length > 1) {
      const nextDigits = Array.from({ length }, (_, idx) =>
        cleaned[idx] ?? digits[idx] ?? ""
      );
      commit(nextDigits);
      const focusIdx = Math.min(cleaned.length, length - 1);
      inputRefs.current[focusIdx]?.focus();
      return;
    }

    const copy = [...digits];
    copy[index] = cleaned[0];
    commit(copy);
    if (index < length - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handleKeyDown(index: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace") {
      if (digits[index]) {
        const copy = [...digits];
        copy[index] = "";
        commit(copy);
      } else if (index > 0) {
        const copy = [...digits];
        copy[index - 1] = "";
        commit(copy);
        inputRefs.current[index - 1]?.focus();
      }
      e.preventDefault();
    } else if (e.key === "ArrowLeft" && index > 0) {
      e.preventDefault();
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < length - 1) {
      e.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handlePaste(e: ClipboardEvent<HTMLInputElement>) {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, length);
    if (!pasted) return;
    const nextDigits = Array.from({ length }, (_, idx) => pasted[idx] ?? "");
    commit(nextDigits);
    const focusIdx = Math.min(pasted.length, length - 1);
    inputRefs.current[focusIdx]?.focus();
  }

  return (
    <div
      role="group"
      aria-label="Código de verificação de 6 dígitos"
      className="flex items-center justify-center gap-2 sm:gap-2.5"
    >
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(el) => {
            inputRefs.current[index] = el;
          }}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={index === 0 ? length : 1}
          autoComplete={index === 0 ? "one-time-code" : "off"}
          aria-label={`Dígito ${index + 1} de ${length}`}
          aria-invalid={hasError || undefined}
          disabled={disabled}
          value={digit}
          onChange={(e) => handleChange(index, e.target.value)}
          onKeyDown={(e) => handleKeyDown(index, e)}
          onPaste={handlePaste}
          onFocus={(e) => e.currentTarget.select()}
          className={cn(
            "h-14 w-11 sm:h-16 sm:w-12 rounded-2xl border text-center text-xl sm:text-2xl font-bold tracking-wider transition-all",
            "bg-[#FFFFFF] text-[#050807] caret-[#075B3C]",
            "focus:outline-none focus:ring-2 focus:ring-[#075B3C]/20",
            "disabled:opacity-50 disabled:cursor-not-allowed",
            hasError
              ? "border-[#DC2626] focus:border-[#DC2626]"
              : digit
                ? "border-[#075B3C] bg-[#F2FBF6]"
                : "border-[#DCE2DF] hover:border-[#B9C5BF] focus:border-[#075B3C]"
          )}
        />
      ))}
    </div>
  );
}
