"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  AlertTriangleIcon,
  CheckIcon,
  CloseIcon,
  InfoIcon,
} from "@/components/icons";
import { cn } from "@/lib/cn";

export type ToastTone = "success" | "error" | "warning" | "info";

export interface ToastInput {
  tone?: ToastTone;
  title: string;
  description?: string;
  durationMs?: number;
}

interface ToastItem extends ToastInput {
  id: string;
  tone: ToastTone;
}

interface ToastContextValue {
  push: (input: ToastInput) => string;
  dismiss: (id: string) => void;
  success: (title: string, description?: string) => string;
  error: (title: string, description?: string) => string;
  warning: (title: string, description?: string) => string;
  info: (title: string, description?: string) => string;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const TONE_STYLES: Record<
  ToastTone,
  { wrapper: string; iconWrap: string; icon: ReactNode }
> = {
  success: {
    wrapper: "border-brand-primary/20 bg-surface-card text-text-primary",
    iconWrap: "bg-brand-light text-brand-dark",
    icon: <CheckIcon className="h-4 w-4" />,
  },
  error: {
    wrapper: "border-rose-text/25 bg-surface-card text-text-primary",
    iconWrap: "bg-rose-soft text-rose-text",
    icon: <AlertTriangleIcon className="h-4 w-4" />,
  },
  warning: {
    wrapper: "border-warning-text/20 bg-surface-card text-text-primary",
    iconWrap: "bg-warning-soft text-warning-text",
    icon: <AlertTriangleIcon className="h-4 w-4" />,
  },
  info: {
    wrapper: "border-info-text/20 bg-surface-card text-text-primary",
    iconWrap: "bg-info-soft text-info-text",
    icon: <InfoIcon className="h-4 w-4" />,
  },
};

const DEFAULT_DURATION_MS = 4000;

/**
 * Provides lightweight RTL toast notifications across the admin panel.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<string, number>>(new Map());

  const dismiss = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const push = useCallback(
    (input: ToastInput) => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const tone = input.tone ?? "info";
      const duration = input.durationMs ?? DEFAULT_DURATION_MS;

      setToasts((prev) => [...prev.slice(-3), { ...input, id, tone }]);

      if (duration > 0 && typeof window !== "undefined") {
        const timer = window.setTimeout(() => {
          dismiss(id);
        }, duration);
        timersRef.current.set(id, timer);
      }

      return id;
    },
    [dismiss],
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const value = useMemo<ToastContextValue>(
    () => ({
      push,
      dismiss,
      success: (title, description) => push({ tone: "success", title, description }),
      error: (title, description) => push({ tone: "error", title, description }),
      warning: (title, description) => push({ tone: "warning", title, description }),
      info: (title, description) => push({ tone: "info", title, description }),
    }),
    [push, dismiss],
  );

  return (
    <ToastContext value={value}>
      {children}

      {/* Toast stack positioned at bottom-end (bottom-left in RTL). */}
      <div
        aria-live="polite"
        aria-relevant="additions text"
        className="pointer-events-none fixed bottom-4 end-4 z-[80] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2.5 sm:bottom-6 sm:end-6"
      >
        {toasts.map((item) => {
          const style = TONE_STYLES[item.tone];
          return (
            <div
              key={item.id}
              role={item.tone === "error" ? "alert" : "status"}
              className={cn(
                "pointer-events-auto flex items-start gap-3 rounded-2xl border p-3.5 shadow-card-hover animate-[search-dropdown_180ms_ease-out]",
                style.wrapper,
              )}
            >
              <span
                className={cn(
                  "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl",
                  style.iconWrap,
                )}
              >
                {style.icon}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold leading-5 text-brand-dark sm:text-[13px]">
                  {item.title}
                </p>
                {item.description && (
                  <p className="mt-0.5 text-[11px] leading-5 text-text-muted">
                    {item.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                aria-label="بستن اعلان"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-text-muted transition-colors hover:bg-surface-light hover:text-text-primary cursor-pointer"
              >
                <CloseIcon className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext>
  );
}

/**
 * Accesses the admin toast notification API. Must be rendered inside `ToastProvider`.
 */
export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast باید درون ToastProvider استفاده شود.");
  }
  return ctx;
}
