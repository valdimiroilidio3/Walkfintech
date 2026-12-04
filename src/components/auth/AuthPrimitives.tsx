"use client";

import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  Ref,
  SelectHTMLAttributes,
} from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronLeft,
  Info,
  Loader2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { PasswordStrengthResult } from "./auth-helpers";

/* ============================================================================
 * AuthBackButton — Circular Apple-style back trigger (top-left of auth screens)
 * ========================================================================== */
export function AuthBackButton({
  href,
  onClick,
  label = "Voltar",
  className,
}: {
  href?: string;
  onClick?: () => void;
  label?: string;
  className?: string;
}) {
  const baseClass = cn(
    "inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E6ECE9] bg-[#F5F7F6] text-[#050807] transition-all",
    "hover:border-[#CFD8D3] hover:bg-[#ECF0EE] active:scale-[0.96]",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#075B3C] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFFFFF]",
    className
  );

  if (href) {
    return (
      <Link href={href} aria-label={label} className={baseClass}>
        <ChevronLeft className="h-5 w-5" aria-hidden="true" />
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={baseClass}
    >
      <ChevronLeft className="h-5 w-5" aria-hidden="true" />
    </button>
  );
}

/* ============================================================================
 * AuthButton — Minimalist high-contrast pill buttons (WALK #075B3C / #087A4B)
 * ========================================================================== */
interface AuthButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "lime" | "secondary" | "ghost";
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
        "inline-flex cursor-pointer select-none items-center justify-center gap-2 rounded-full font-semibold transition-all duration-150",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#075B3C] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFFFFF]",
        "active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-55 disabled:active:scale-100",
        size === "md"
          ? "min-h-[44px] px-5 text-sm"
          : "min-h-[52px] px-6 text-[15px]",
        fullWidth && "w-full",
        variant === "primary" &&
          "bg-[#075B3C] text-[#FFFFFF] shadow-[0_8px_22px_rgba(7,91,60,0.22)] hover:bg-[#087A4B] active:bg-[#05452D]",
        variant === "lime" &&
          "bg-[#B9FF00] text-[#050807] shadow-[0_8px_22px_rgba(185,255,0,0.24)] hover:bg-[#C6FF2E] active:bg-[#A6E600]",
        variant === "secondary" &&
          "border border-[#DCE2DF] bg-[#FFFFFF] text-[#050807] hover:border-[#B9C5BF] hover:bg-[#F5F7F6]",
        variant === "ghost" &&
          "bg-transparent text-[#48524D] hover:bg-[#F3F6F4] hover:text-[#050807]",
        className
      )}
      {...props}
    >
      {loading && (
        <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
      )}
      {children}
    </button>
  );
}

/* ============================================================================
 * AuthField — Minimalist rounded input on pure white with left/right slots
 * ========================================================================== */
interface AuthFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  id: string;
  label: string;
  hideLabel?: boolean;
  error?: string | null;
  hint?: string;
  leftIcon?: ReactNode;
  labelRight?: ReactNode;
  rightSlot?: ReactNode;
  ref?: Ref<HTMLInputElement>;
}

export function AuthField({
  id,
  label,
  hideLabel = false,
  error,
  hint,
  leftIcon,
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
      <div
        className={cn(
          "flex items-center justify-between gap-2",
          hideLabel && !labelRight && "sr-only"
        )}
      >
        <label
          htmlFor={id}
          className={cn(
            "block text-xs font-semibold tracking-wide text-[#38433E]",
            hideLabel && "sr-only"
          )}
        >
          {label}
        </label>
        {labelRight}
      </div>

      <div className="relative">
        {leftIcon && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#6B7670]"
          >
            {leftIcon}
          </div>
        )}

        <input
          ref={ref}
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          className={cn(
            "min-h-[50px] w-full rounded-2xl border bg-[#FFFFFF] text-[15px] text-[#050807] placeholder:text-[#8A9590] transition-colors",
            "focus:outline-none focus:ring-2 focus:ring-[#075B3C]/18",
            leftIcon ? "pl-11" : "pl-4",
            rightSlot ? "pr-12" : "pr-4",
            error
              ? "border-[#DC2626] focus:border-[#DC2626] focus:ring-[#DC2626]/15"
              : "border-[#E2E8E5] hover:border-[#C5D0CA] focus:border-[#075B3C]",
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
          className="flex items-center gap-1.5 text-xs font-medium text-[#B91C1C]"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : hint ? (
        <p id={hintId} className="text-xs text-[#6B7670]">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/* ============================================================================
 * AuthSelect — Accessible light minimalist select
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
        className="block text-xs font-semibold tracking-wide text-[#38433E]"
      >
        {label}
      </label>
      <select
        id={id}
        className={cn(
          "min-h-[50px] w-full rounded-2xl border border-[#E2E8E5] bg-[#FFFFFF] px-4 text-[15px] text-[#050807] transition-colors",
          "hover:border-[#C5D0CA] focus:border-[#075B3C] focus:outline-none focus:ring-2 focus:ring-[#075B3C]/18",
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
 * AuthFeedback — High-contrast status / error / success alert on light surface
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
    tone === "success" ? CheckCircle2 : tone === "info" ? Info : AlertCircle;

  const toneClasses = {
    error: "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]",
    success: "border-[#BBF7D0] bg-[#F0FDF4] text-[#075B3C]",
    warning: "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]",
    info: "border-[#DCE2DF] bg-[#F5F7F6] text-[#38433E]",
  }[tone];

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn("rounded-2xl border p-3.5 text-xs leading-relaxed", toneClasses)}
    >
      <div className="flex items-start gap-2.5">
        <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <div className="min-w-0 flex-1 space-y-1">
          <p className="font-semibold text-[#050807]">{title}</p>
          {description && <p className="opacity-95">{description}</p>}
          {children}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * PasswordStrengthMeter — Clean light-surface strength meter + checklist
 * ========================================================================== */
export function PasswordStrengthMeter({
  strength,
}: {
  strength: PasswordStrengthResult;
}) {
  const activeColor =
    strength.score >= 4
      ? "bg-[#087A4B]"
      : strength.score === 3
        ? "bg-[#075B3C]"
        : strength.score === 2
          ? "bg-[#D97706]"
          : strength.score === 1
            ? "bg-[#DC2626]"
            : "bg-[#E2E8E5]";

  return (
    <div className="space-y-2.5 pt-1" aria-live="polite">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-[#5B6660]">Força da palavra-passe</span>
        <span className="font-semibold text-[#050807]">{strength.label}</span>
      </div>
      <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4].map((level) => (
          <div
            key={level}
            className={cn(
              "h-1.5 rounded-full transition-colors duration-200",
              strength.score >= level ? activeColor : "bg-[#E6ECE9]"
            )}
          />
        ))}
      </div>
      <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
        {strength.checks.map((item) => (
          <li
            key={item.id}
            className={cn(
              "flex items-center gap-1.5 text-[11px] font-medium transition-colors",
              item.met ? "text-[#075B3C]" : "text-[#7A8680]"
            )}
          >
            <Check
              className={cn(
                "h-3.5 w-3.5 shrink-0",
                item.met ? "opacity-100" : "opacity-35"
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
 * AuthCardTransition — Crisp minimalist white card (full-bleed on mobile)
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
      initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      // Spring, not a fixed tween: the card settles physically and the motion
      // stays interruptible. Reduced motion keeps only the cross-fade.
      transition={
        prefersReducedMotion
          ? { duration: 0.2, ease: "easeOut" }
          : { type: "spring", bounce: 0, duration: 0.4 }
      }
      className={cn(
        "w-full rounded-[28px] bg-[#FFFFFF] px-2 py-4 sm:border sm:border-[#E6ECE9] sm:p-8 sm:shadow-[0_14px_42px_rgba(5,8,7,0.06)]",
        className
      )}
    >
      {children}
    </motion.div>
  );
}
