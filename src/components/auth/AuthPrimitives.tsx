"use client";

import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  Ref,
  SelectHTMLAttributes,
} from "react";
import { motion, useReducedMotion } from "framer-motion";
import { AlertCircle, Check, CheckCircle2, Info, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { PasswordStrengthResult } from "./auth-helpers";

/* ============================================================================
 * AuthButton — High-contrast rounded pill buttons with tactile feedback
 * ========================================================================== */
interface AuthButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost";
  size?: "md" | "lg";
  loading?: boolean;
  fullWidth?: boolean;
}

export function AuthButton({
  variant = "primary",
  size = "lg",
  loading = false,
  fullWidth = true,
  className,
  disabled,
  children,
  ...props
}: AuthButtonProps) {
  return (
    <button
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-all duration-150 select-none cursor-pointer",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#21F58A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#07130F]",
        "active:scale-[0.985] disabled:opacity-55 disabled:cursor-not-allowed disabled:active:scale-100",
        size === "md" ? "min-h-[44px] px-5 text-sm" : "min-h-[52px] px-6 text-sm sm:text-[15px]",
        fullWidth && "w-full",
        variant === "primary" &&
          "bg-[#008542] text-white shadow-[0_10px_28px_rgba(0,133,66,0.34)] hover:bg-[#00994C] active:bg-[#006E36]",
        variant === "secondary" &&
          "border border-white/18 bg-white/[0.07] text-white backdrop-blur-sm hover:bg-white/[0.13] hover:border-white/30",
        variant === "ghost" &&
          "bg-transparent text-white/75 hover:bg-white/[0.07] hover:text-white",
        className
      )}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />}
      {children}
    </button>
  );
}

/* ============================================================================
 * AuthField — Accessible dark-surface input with label, error icon & right slot
 * ========================================================================== */
interface AuthFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  id: string;
  label: string;
  error?: string | null;
  hint?: string;
  labelRight?: ReactNode;
  rightSlot?: ReactNode;
  ref?: Ref<HTMLInputElement>;
}

export function AuthField({
  id,
  label,
  error,
  hint,
  labelRight,
  rightSlot,
  className,
  ref,
  ...props
}: AuthFieldProps) {
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [error ? errorId : null, hint && !error ? hintId : null]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="block text-xs font-semibold tracking-wide text-white/85"
        >
          {label}
        </label>
        {labelRight}
      </div>
      <div className="relative">
        <input
          ref={ref}
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          className={cn(
            "w-full min-h-[48px] rounded-2xl border bg-white/[0.05] px-4 text-sm sm:text-[15px] text-white placeholder:text-white/35 transition-colors",
            "focus:outline-none focus:bg-white/[0.08] focus:ring-2 focus:ring-[#21F58A]/25",
            rightSlot ? "pr-12" : "pr-4",
            error
              ? "border-[#F87171]/80 focus:border-[#F87171]"
              : "border-white/15 hover:border-white/25 focus:border-[#21F58A]/75",
            className
          )}
          {...props}
        />
        {rightSlot && (
          <div className="absolute right-1.5 top-1/2 -translate-y-1/2">
            {rightSlot}
          </div>
        )}
      </div>
      {error ? (
        <p
          id={errorId}
          role="alert"
          className="flex items-center gap-1.5 text-xs font-medium text-[#FCA5A5]"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : hint ? (
        <p id={hintId} className="text-xs text-white/55">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/* ============================================================================
 * AuthSelect — Accessible dark-surface select
 * ========================================================================== */
interface AuthSelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  id: string;
  label: string;
  children: ReactNode;
}

export function AuthSelect({
  id,
  label,
  className,
  children,
  ...props
}: AuthSelectProps) {
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className="block text-xs font-semibold tracking-wide text-white/85"
      >
        {label}
      </label>
      <select
        id={id}
        className={cn(
          "w-full min-h-[48px] rounded-2xl border border-white/15 bg-[#0D1D17] px-4 text-sm sm:text-[15px] text-white transition-colors",
          "hover:border-white/25 focus:border-[#21F58A]/75 focus:outline-none focus:ring-2 focus:ring-[#21F58A]/25",
          className
        )}
        {...props}
      >
        {children}
      </select>
    </div>
  );
}

/* ============================================================================
 * AuthFeedback — Status/Error/Success alert with explicit iconography
 * ========================================================================== */
export function AuthFeedback({
  tone,
  title,
  description,
  children,
}: {
  tone: "error" | "success" | "warning" | "info";
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  const Icon =
    tone === "success"
      ? CheckCircle2
      : tone === "info"
      ? Info
      : AlertCircle;

  const toneClasses = {
    error: "border-[#F87171]/35 bg-[#7F1D1D]/25 text-[#FECACA]",
    success: "border-[#21F58A]/35 bg-[#008542]/20 text-[#D1FAE5]",
    warning: "border-[#FBBF24]/35 bg-[#78350F]/25 text-[#FDE68A]",
    info: "border-white/15 bg-white/[0.05] text-white/85",
  }[tone];

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn("rounded-2xl border p-3.5 text-xs leading-relaxed", toneClasses)}
    >
      <div className="flex items-start gap-2.5">
        <Icon className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-1 min-w-0 flex-1">
          <p className="font-semibold text-white">{title}</p>
          {description && <p className="opacity-90">{description}</p>}
          {children}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * PasswordStrengthMeter — Real-time strength indicator + accessible checklist
 * ========================================================================== */
export function PasswordStrengthMeter({
  strength,
}: {
  strength: PasswordStrengthResult;
}) {
  const activeColor =
    strength.score >= 4
      ? "bg-[#21F58A]"
      : strength.score === 3
      ? "bg-[#008542]"
      : strength.score === 2
      ? "bg-[#FBBF24]"
      : strength.score === 1
      ? "bg-[#F87171]"
      : "bg-white/10";

  return (
    <div className="space-y-2.5 pt-1" aria-live="polite">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-white/60">Força da palavra-passe</span>
        <span className="font-semibold text-white">{strength.label}</span>
      </div>
      <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4].map((level) => (
          <div
            key={level}
            className={cn(
              "h-1.5 rounded-full transition-colors duration-200",
              strength.score >= level ? activeColor : "bg-white/12"
            )}
          />
        ))}
      </div>
      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
        {strength.checks.map((item) => (
          <li
            key={item.id}
            className={cn(
              "flex items-center gap-1.5 text-[11px] font-medium transition-colors",
              item.met ? "text-[#21F58A]" : "text-white/50"
            )}
          >
            <Check
              className={cn(
                "h-3.5 w-3.5 shrink-0",
                item.met ? "opacity-100" : "opacity-40"
              )}
              aria-hidden="true"
            />
            <span>{item.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ============================================================================
 * AuthCardTransition — Smooth dark-glass card reveal respecting reduced motion
 * ========================================================================== */
export function AuthCardTransition({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        "w-full rounded-[2rem] border border-white/12 bg-[#0F0F0F]/75 backdrop-blur-xl p-6 sm:p-8 shadow-[0_24px_64px_rgba(0,0,0,0.48)]",
        className
      )}
    >
      {children}
    </motion.div>
  );
}
