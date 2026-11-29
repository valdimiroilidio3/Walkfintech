"use client";

import {
  useEffect,
  useId,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
} from "react";
import { AlertCircle, CheckCircle2, Info, Loader2, ShieldAlert, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger" | "forest";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
}

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  disabled,
  className,
  children,
  ...props
}: ButtonProps) {
  const variants = {
    primary:
      "bg-walk-green text-white hover:bg-walk-green-hover active:bg-walk-green-pressed shadow-walk-xs",
    forest:
      "bg-walk-forest text-white hover:bg-walk-forest-light active:bg-walk-forest-deep shadow-walk-xs",
    secondary:
      "bg-walk-surface-alt text-walk-ink hover:bg-walk-muted border border-walk-border",
    outline:
      "bg-white text-walk-ink border border-walk-border-strong hover:border-walk-ink hover:bg-walk-surface-alt",
    ghost:
      "bg-transparent text-walk-ink-secondary hover:bg-walk-surface-alt hover:text-walk-ink",
    danger:
      "bg-walk-danger text-white hover:bg-red-800 shadow-walk-xs",
  };

  const sizes = {
    sm: "h-9 px-3.5 text-xs font-semibold rounded-lg gap-1.5",
    md: "h-11 px-5 text-sm font-semibold rounded-xl gap-2",
    lg: "h-12 px-6 text-sm font-semibold rounded-xl gap-2",
  };

  return (
    <button
      disabled={disabled || loading}
      className={cn(
        "inline-flex items-center justify-center transition-colors duration-150 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap",
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export function Input({ label, error, hint, id, className, ...props }: InputProps) {
  const inputId = id || (label ? `field-${label.toLowerCase().replace(/\s+/g, "-")}` : undefined);
  return (
    <div className="space-y-1.5">
      {label && (
        <label
          htmlFor={inputId}
          className="block text-xs font-semibold uppercase tracking-wider text-walk-ink-secondary"
        >
          {label}
        </label>
      )}
      <input
        id={inputId}
        aria-invalid={Boolean(error)}
        className={cn(
          "w-full h-11 rounded-xl border bg-white px-3.5 text-sm text-walk-ink placeholder:text-walk-ink-muted transition-colors",
          error
            ? "border-walk-danger focus:border-walk-danger"
            : "border-walk-border-strong hover:border-walk-ink/40 focus:border-walk-green",
          className
        )}
        {...props}
      />
      {error && (
        <p className="flex items-center gap-1.5 text-xs font-medium text-walk-danger" role="alert">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
      {!error && hint && (
        <p className="text-xs text-walk-ink-muted">{hint}</p>
      )}
    </div>
  );
}

export function Card({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-walk-border bg-white shadow-walk-xs",
        className
      )}
    >
      {children}
    </div>
  );
}

export function StatusBadge({
  tone,
  children,
  className,
}: {
  tone: "success" | "warning" | "danger" | "info" | "neutral";
  children: ReactNode;
  className?: string;
}) {
  const styles = {
    success: "bg-walk-success-bg text-walk-success border-walk-green/20",
    warning: "bg-walk-warning-bg text-walk-warning border-amber-500/25",
    danger: "bg-walk-danger-bg text-walk-danger border-red-500/25",
    info: "bg-walk-info-bg text-walk-info border-teal-700/20",
    neutral: "bg-walk-muted text-walk-ink-secondary border-walk-border",
  };
  const Icon =
    tone === "success"
      ? CheckCircle2
      : tone === "warning"
        ? ShieldAlert
        : tone === "danger"
          ? AlertCircle
          : Info;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        styles[tone],
        className
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {children}
    </span>
  );
}

export function AlertBanner({
  tone,
  title,
  description,
  action,
  className,
}: {
  tone: "info" | "warning" | "danger" | "success";
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  const styles = {
    info: "bg-walk-info-bg border-teal-800/15 text-walk-info",
    warning: "bg-walk-warning-bg border-amber-600/20 text-amber-950",
    danger: "bg-walk-danger-bg border-red-600/20 text-red-950",
    success: "bg-walk-success-bg border-walk-green/25 text-walk-forest",
  };
  const Icon =
    tone === "success"
      ? CheckCircle2
      : tone === "danger"
        ? AlertCircle
        : tone === "warning"
          ? ShieldAlert
          : Info;

  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn(
        "flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border p-4",
        styles[tone],
        className
      )}
    >
      <div className="flex items-start gap-3">
        <Icon className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-0.5 text-sm">
          <p className="font-semibold">{title}</p>
          {description && <p className="text-xs opacity-90 leading-relaxed">{description}</p>}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-white border border-walk-border shadow-walk-lg p-6">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-walk-border">
          <div>
            <h2 id={titleId} className="text-lg font-bold text-walk-ink">
              {title}
            </h2>
            {description && (
              <p className="mt-1 text-xs text-walk-ink-secondary">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela"
            className="rounded-lg p-1.5 text-walk-ink-muted hover:bg-walk-surface-alt hover:text-walk-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="pt-5">{children}</div>
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6 rounded-2xl border border-dashed border-walk-border-strong bg-walk-surface-alt/60">
      <div className="h-12 w-12 rounded-2xl bg-white border border-walk-border flex items-center justify-center text-walk-forest mb-4 shadow-walk-xs">
        {icon}
      </div>
      <h3 className="text-base font-bold text-walk-ink">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-walk-ink-secondary leading-relaxed">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn("animate-pulse rounded-xl bg-walk-muted", className)}
      aria-hidden="true"
    />
  );
}
