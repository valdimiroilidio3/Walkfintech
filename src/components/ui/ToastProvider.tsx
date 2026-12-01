"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlertCircle, CheckCircle2, Clock, Info, X } from "lucide-react";

export type ToastVariant = "success" | "pending" | "error" | "info";

export interface ToastItem {
  id: string;
  variant: ToastVariant;
  title: string;
  description?: string;
}

interface ToastContextValue {
  toast: (item: Omit<ToastItem, "id"> & { durationMs?: number }) => string;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const VARIANT_STYLES: Record<
  ToastVariant,
  { border: string; icon: typeof CheckCircle2; iconClass: string }
> = {
  success: {
    border: "border-[#008542]/45 bg-[#071F15]/95 text-white",
    icon: CheckCircle2,
    iconClass: "text-[#9FE870]",
  },
  pending: {
    border: "border-amber-400/40 bg-[#1B1707]/95 text-white",
    icon: Clock,
    iconClass: "text-amber-300",
  },
  error: {
    border: "border-red-500/45 bg-[#230B0B]/95 text-white",
    icon: AlertCircle,
    iconClass: "text-red-400",
  },
  info: {
    border: "border-white/15 bg-[#101411]/95 text-white",
    icon: Info,
    iconClass: "text-white/80",
  },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const prefersReducedMotion = useReducedMotion();

  const dismissToast = useCallback((id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback(
    ({
      durationMs = 4200,
      ...item
    }: Omit<ToastItem, "id"> & { durationMs?: number }) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setItems((prev) => [...prev.slice(-3), { id, ...item }]);
      if (durationMs > 0) {
        setTimeout(() => {
          dismissToast(id);
        }, durationMs);
      }
      return id;
    },
    [dismissToast]
  );

  const value = useMemo(() => ({ toast, dismissToast }), [toast, dismissToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        data-testid="walk-toast-region"
        className="pointer-events-none fixed bottom-20 inset-x-4 z-50 flex flex-col gap-2 sm:bottom-6 sm:right-6 sm:left-auto sm:w-96"
      >
        <AnimatePresence initial={false}>
          {items.map((item) => {
            const style = VARIANT_STYLES[item.variant];
            const Icon = style.icon;
            return (
              <motion.div
                key={item.id}
                role={item.variant === "error" ? "alert" : "status"}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 12, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.97 }}
                transition={{ duration: 0.18 }}
                className={`pointer-events-auto flex items-start gap-3 rounded-2xl border px-4 py-3 shadow-lg backdrop-blur-md ${style.border}`}
              >
                <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${style.iconClass}`} aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold leading-snug">{item.title}</p>
                  {item.description && (
                    <p className="mt-0.5 text-xs text-white/75 leading-relaxed">
                      {item.description}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => dismissToast(item.id)}
                  aria-label="Fechar notificação"
                  className="rounded-lg p-1 text-white/60 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return ctx;
}
