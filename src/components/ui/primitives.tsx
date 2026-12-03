"use client";

import {
  forwardRef,
  useEffect,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
} from "react";
import { Loader2, X } from "lucide-react";
import { cn } from "@/lib/utils";

/* ===================== BUTTON ===================== */
export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger" | "forest";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
  fullWidth?: boolean;
}

const variantClasses: Record<NonNullable<ButtonProps["variant"]>, string> = {
  primary:
    "bg-walk-green text-[#F7F8F7] hover:bg-walk-green-hover active:bg-walk-green-pressed shadow-walk-xs",
  forest:
    "bg-walk-forest text-[#F7F8F7] hover:bg-walk-forest-light active:bg-walk-forest-deep border border-white/10 shadow-walk-xs",
  secondary:
    "bg-walk-muted text-walk-ink hover:bg-walk-border/80 active:bg-walk-border",
  outline:
    "bg-walk-surface text-walk-ink border border-walk-border-strong hover:border-walk-ink/40 hover:bg-walk-surface-alt",
  ghost:
    "bg-transparent text-walk-ink-secondary hover:bg-walk-muted/70 hover:text-walk-ink",
  danger:
    "bg-[#B42323] text-[#F7F8F7] hover:bg-[#991B1B] active:bg-[#7F1D1D] shadow-walk-xs",
};

const sizeClasses: Record<NonNullable<ButtonProps["size"]>, string> = {
  sm: "h-9 px-3.5 text-xs font-semibold rounded-xl gap-1.5 shadow-walk-xs",
  md: "h-11 px-5 text-sm font-semibold rounded-xl gap-2 shadow-walk-xs",
  lg: "h-12 px-7 text-base font-bold rounded-2xl gap-3 shadow-walk-sm",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      className,
      variant = "primary",
      size = "md",
      loading = false,
      disabled,
      fullWidth,
      children,
      type = "button",
      ...props
    },
    ref
  ) {
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || loading}
        className={cn(
          "inline-flex items-center justify-center whitespace-nowrap transition-all duration-150 ease-walk active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green focus-visible:ring-offset-2 focus-visible:ring-offset-walk-surface disabled:pointer-events-none disabled:opacity-50",
          variantClasses[variant],
          sizeClasses[size],
          fullWidth && "w-full",
          className
        )}
        {...props}
      >
        {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
        {children}
      </button>
    );
  }
);

/* ===================== INPUT ===================== */
export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  rightSlot?: ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, error, hint, rightSlot, className, id, ...props },
  ref
) {
  const inputId = id || props.name;
  return (
    <div className="space-y-1.5">
      {label && (
        <label
          htmlFor={inputId}
          className="block text-xs font-semibold tracking-wide text-walk-ink-secondary"
        >
          {label}
        </label>
      )}
      <div className="relative">
        <input
          ref={ref}
          id={inputId}
          aria-invalid={Boolean(error)}
          className={cn(
            "h-11 w-full rounded-xl border bg-walk-surface-elevated px-3.5 text-sm text-walk-ink placeholder:text-walk-ink-muted/75 transition-colors duration-150 focus:border-walk-green focus:outline-none focus:ring-2 focus:ring-walk-green/20 disabled:bg-walk-muted/70 disabled:text-walk-ink-muted",
            error ? "border-walk-danger focus:border-walk-danger focus:ring-red-500/20" : "border-walk-border-strong",
            rightSlot && "pr-11",
            className
          )}
          {...props}
        />
        {rightSlot && (
          <div className="absolute inset-y-0 right-2 flex items-center">
            {rightSlot}
          </div>
        )}
      </div>
      {error && (
        <p role="alert" className="text-xs font-medium text-walk-danger">
          {error}
        </p>
      )}
      {!error && hint && (
        <p className="text-xs text-walk-ink-muted">{hint}</p>
      )}
    </div>
  );
});

/* ===================== CARD ===================== */
export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  className?: string;
  padding?: "none" | "sm" | "md" | "lg";
  hover?: boolean;
  variant?: "default" | "elevated" | "subtle";
}

export function Card({
  children,
  className,
  padding = "md",
  hover = false,
  variant = "default",
  ...props
}: CardProps) {
  const pad = {
    none: "",
    sm: "p-4 sm:p-5",
    md: "p-5 sm:p-6",
    lg: "p-6 sm:p-8",
  };
  const variantStyles = {
    default: "border-walk-border/90 bg-walk-surface shadow-walk-xs",
    elevated: "border-walk-border bg-walk-surface-elevated shadow-walk-sm",
    subtle: "border-walk-border/70 bg-walk-surface-alt/75 shadow-none",
  };
  return (
    <div
      {...props}
      className={cn(
        "w-full max-w-full min-w-0 rounded-2xl border",
        variantStyles[variant],
        hover &&
          "transition-all duration-200 ease-walk hover:border-walk-border-strong hover:shadow-walk-sm",
        pad[padding],
        className
      )}
    >
      {children}
    </div>
  );
}

/* ===================== PAGE HEADER (Editorial Unified Scale) ===================== */
export function PageHeader({
  title,
  description,
  actions,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div
      data-testid="walk-page-header"
      className={cn(
        "flex flex-col md:flex-row md:items-end justify-between gap-4 min-w-0",
        className
      )}
    >
      <div className="space-y-1.5 min-w-0">
        <h1 className="walk-page-title text-walk-ink truncate">{title}</h1>
        {description && (
          <div className="text-xs sm:text-[13px] text-walk-ink-secondary leading-relaxed">
            {description}
          </div>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center justify-between md:justify-end gap-2.5 w-full md:w-auto min-w-0 shrink-0">
          {actions}
        </div>
      )}
    </div>
  );
}

/* ===================== SECTION HEADER ===================== */
export function SectionHeader({
  title,
  description,
  action,
  bordered = false,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  bordered?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-start sm:items-center justify-between gap-3 min-w-0",
        bordered && "px-5 sm:px-6 py-4 border-b border-walk-border/80",
        className
      )}
    >
      <div className="min-w-0 space-y-0.5">
        <h2 className="walk-section-title text-walk-ink truncate">{title}</h2>
        {description && (
          <p className="text-xs text-walk-ink-muted leading-snug">
            {description}
          </p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/* ===================== STATUS BADGE ===================== */
export type BadgeTone = "success" | "warning" | "danger" | "info" | "neutral" | "forest";

const badgeTones: Record<BadgeTone, string> = {
  success: "bg-walk-success-bg text-walk-success border-walk-green/20",
  warning: "bg-walk-warning-bg text-walk-warning border-amber-500/25",
  danger: "bg-walk-danger-bg text-walk-danger border-red-500/25",
  info: "bg-walk-info-bg text-walk-info border-teal-500/25",
  neutral: "bg-walk-muted text-walk-ink-secondary border-walk-border",
  forest: "bg-walk-forest text-white border-white/10",
};

export function StatusBadge({
  children,
  tone = "neutral",
  className,
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide",
        badgeTones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

/* ===================== ALERT BANNER ===================== */
export function AlertBanner({
  tone = "info",
  title,
  description,
  action,
  className,
}: {
  tone?: "info" | "warning" | "danger" | "success";
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  const styles = {
    info: "bg-walk-info-bg border-teal-500/25 text-walk-ink",
    warning: "bg-walk-warning-bg border-amber-500/30 text-walk-ink",
    danger: "bg-walk-danger-bg border-red-500/30 text-walk-ink",
    success: "bg-walk-success-bg border-walk-green/25 text-walk-ink",
  };
  const titleStyles = {
    info: "text-walk-info",
    warning: "text-walk-warning",
    danger: "text-walk-danger",
    success: "text-walk-green-text",
  };
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn(
        "flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 text-sm",
        styles[tone],
        className
      )}
    >
      <div className="space-y-0.5 min-w-0">
        <p className={cn("font-semibold", titleStyles[tone])}>{title}</p>
        {description && (
          <p className="text-xs leading-relaxed text-walk-ink-secondary">
            {description}
          </p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/* ===================== MODAL ===================== */
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  size = "md",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  size?: "sm" | "md" | "lg";
}) {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [open, onClose]);

  if (!open) return null;
  const maxW = {
    sm: "max-w-md",
    md: "max-w-lg",
    lg: "max-w-2xl",
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="walk-modal-title"
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-[3px] p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={cn(
          "w-full rounded-t-3xl sm:rounded-2xl border border-walk-border bg-walk-surface shadow-walk-lg overflow-hidden max-h-[90dvh] flex flex-col pb-safe sm:pb-0 motion-safe:animate-[walk-panel-in_160ms_ease-out]",
          maxW[size]
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-walk-border px-5 sm:px-6 py-4">
          <div className="min-w-0">
            <h2
              id="walk-modal-title"
              className="text-base sm:text-lg font-bold tracking-tight text-walk-ink"
            >
              {title}
            </h2>
            {description && (
              <p className="mt-0.5 text-xs text-walk-ink-muted">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-walk-ink-muted hover:bg-walk-muted hover:text-walk-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walk-green transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto overscroll-contain px-5 sm:px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

/* ===================== EMPTY STATE ===================== */
export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-walk-border bg-walk-surface-alt/60 px-6 py-11 text-center">
      {icon && (
        <div className="mb-3.5 flex h-11 w-11 items-center justify-center rounded-xl bg-walk-muted text-walk-ink-secondary">
          {icon}
        </div>
      )}
      <h3 className="text-sm font-bold text-walk-ink">{title}</h3>
      <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-walk-ink-muted">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/* ===================== PROGRESS METRIC (Rule 5: Big number, small text underneath) ===================== */
export function ProgressMetric({
  value,
  label,
  percent,
  tone = "default",
  inverted = false,
  size = "md",
  className,
}: {
  value: string;
  label: string;
  percent?: number;
  tone?: "default" | "warning" | "danger";
  inverted?: boolean;
  size?: "sm" | "md";
  className?: string;
}) {
  const clamped =
    typeof percent === "number" ? Math.max(0, Math.min(100, percent)) : null;

  const barColor =
    tone === "danger"
      ? "bg-walk-danger"
      : tone === "warning"
        ? "bg-walk-warning"
        : inverted
          ? "bg-[#EEF1EF]"
          : size === "sm"
            ? "bg-walk-green"
            : "bg-walk-ink";

  return (
    <div className={cn("space-y-2", className)}>
      {size === "sm" ? (
        <div className="flex items-baseline justify-between gap-2 min-w-0">
          <p
            className={cn(
              "text-xs leading-snug truncate",
              inverted ? "text-[#EEF1EF]/75" : "text-walk-ink-secondary"
            )}
          >
            {label}
          </p>
          <p
            className={cn(
              "font-mono text-sm font-bold tracking-tight tabular-nums shrink-0",
              inverted ? "text-[#EEF1EF]" : "text-walk-ink"
            )}
          >
            {value}
          </p>
        </div>
      ) : (
        <div>
          <p
            className={cn(
              "font-mono text-3xl sm:text-4xl font-bold tracking-tight tabular-nums leading-none",
              inverted ? "text-[#EEF1EF]" : "text-walk-ink"
            )}
          >
            {value}
          </p>
          <p
            className={cn(
              "mt-1.5 text-xs leading-snug",
              inverted ? "text-[#EEF1EF]/70" : "text-walk-ink-muted"
            )}
          >
            {label}
          </p>
        </div>
      )}
      {clamped !== null && (
        <div
          className={cn(
            "h-1.5 w-full overflow-hidden rounded-full",
            inverted ? "bg-[#EEF1EF]/15" : "bg-walk-muted"
          )}
        >
          <div
            className={cn("h-full rounded-full transition-all duration-300", barColor)}
            style={{ width: `${clamped}%` }}
          />
        </div>
      )}
    </div>
  );
}

/* ===================== SKELETON ===================== */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn("animate-pulse rounded-xl bg-walk-muted/85", className)}
      aria-hidden="true"
    />
  );
}
