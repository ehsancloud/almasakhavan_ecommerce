"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AdminModal } from "@/components/admin/ui/modal";
import {
  AlertTriangleIcon,
  InfoIcon,
  RefreshIcon,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  fetchAdminAccount,
  useAccountIdentity,
  type AccountIdentity,
  type AdminAccount,
} from "@/lib/admin-account";
import { cn } from "@/lib/cn";

/**
 * Shared building blocks for the admin account sections
 * (اطلاعات حساب کاربری / امنیت حساب / نشست‌های فعال / اعلان‌ها /
 * دسترسی‌ها و فعالیت). Formal tone throughout; no emoji, no pill tabs.
 */

export interface AdminAccountData {
  identity: AccountIdentity;
  account: AdminAccount | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
  setAccount: (account: AdminAccount) => void;
}

/** Loads GET /admin/account (or the mock derivation) for the admin identity. */
export function useAdminAccountData(): AdminAccountData {
  const identity = useAccountIdentity();
  const hint = identity.hint;
  const hintRef = useRef(hint);
  useEffect(() => {
    hintRef.current = hint;
  }, [hint]);

  const [account, setAccount] = useState<AdminAccount | null>(null);
  const [loading, setLoading] = useState(true);
  // Error is tagged with the identity it belongs to, so a stale failure
  // can never surface for a different account (and no synchronous
  // setState reset is needed inside the fetch effect).
  const [errorState, setErrorState] = useState<{
    hintId: string;
    message: string;
  } | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const hintId = hint?.id ?? null;

  useEffect(() => {
    const currentHint = hintRef.current;
    if (!currentHint || currentHint.id !== hintId) return;
    let cancelled = false;
    fetchAdminAccount(currentHint)
      .then((next) => {
        if (!cancelled) {
          setAccount(next);
          setErrorState(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setErrorState({
            hintId: currentHint.id,
            message:
              err instanceof Error
                ? err.message
                : "دریافت اطلاعات حساب کاربری انجام نشد.",
          });
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [hintId, reloadToken]);

  const reload = useCallback(() => {
    setErrorState(null);
    setLoading(true);
    setReloadToken((token) => token + 1);
  }, []);

  const error =
    errorState && errorState.hintId === hintId ? errorState.message : null;
  // A cached account from a previous identity counts as still loading.
  const staleAccount =
    account !== null && hintId !== null && account.id !== hintId;

  return {
    identity,
    account: staleAccount ? null : account,
    loading: loading || staleAccount,
    error,
    reload,
    setAccount,
  };
}

/** Rounded white section card matching the account area surfaces. */
export function AdminAccountCard({
  title,
  description,
  action,
  children,
  className,
  tone = "default",
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  tone?: "default" | "danger";
}) {
  return (
    <section
      className={cn(
        "flex flex-col gap-4 rounded-[22px] border bg-white p-4 shadow-card sm:p-5",
        tone === "danger" ? "border-rose-text/30" : "border-border-subtle",
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2
            className={cn(
              "text-sm font-bold",
              tone === "danger" ? "text-rose-text" : "text-brand-dark",
            )}
          >
            {title}
          </h2>
          {description && (
            <p className="mt-1 max-w-[62ch] text-[11px] leading-6 text-text-muted sm:text-xs">
              {description}
            </p>
          )}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Label/value row for identity summaries. */
export function AdminAccountField({
  label,
  children,
  dir,
}: {
  label: string;
  children: ReactNode;
  dir?: "ltr" | "rtl";
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-2xl bg-surface-light px-3.5 py-3">
      <dt className="text-[10px] font-bold text-text-muted">{label}</dt>
      <dd
        dir={dir}
        className={cn(
          "min-w-0 truncate text-xs font-bold text-brand-dark",
          dir === "ltr" && "text-end tabular-nums",
        )}
      >
        {children}
      </dd>
    </div>
  );
}

export function AdminAccountLoading({ label = "در حال دریافت اطلاعات حساب کاربری…" }: { label?: string }) {
  return (
    <div
      className="flex flex-col gap-3 rounded-[22px] border border-border-subtle bg-white p-4 shadow-card sm:p-5"
      aria-live="polite"
    >
      <div className="flex items-center gap-2.5">
        <span className="h-5 w-5 animate-spin rounded-full border-2 border-brand-primary/25 border-t-brand-primary" />
        <p className="text-xs font-bold text-text-muted">{label}</p>
      </div>
      {[0, 1, 2].map((index) => (
        <span
          key={index}
          className="h-11 animate-pulse rounded-2xl bg-surface-light"
          aria-hidden="true"
        />
      ))}
    </div>
  );
}

export function AdminAccountError({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 rounded-[22px] border border-rose-text/25 bg-white px-5 py-9 text-center shadow-card"
    >
      <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-rose-soft text-rose-text">
        <AlertTriangleIcon className="h-5 w-5" />
      </span>
      <div className="flex max-w-md flex-col gap-1">
        <p className="text-sm font-bold text-brand-dark">
          دریافت اطلاعات انجام نشد
        </p>
        <p className="text-[11px] leading-6 text-text-muted sm:text-xs">
          {message}
        </p>
      </div>
      <Button
        variant="outline"
        size="sm"
        onClick={onRetry}
        startIcon={<RefreshIcon className="h-4 w-4" />}
      >
        تلاش مجدد
      </Button>
    </div>
  );
}

/** Honest mock-mode notice: never present demo data as live records. */
export function AdminAccountMockNotice({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-2xl bg-warning-soft px-3.5 py-3 text-[11px] font-bold leading-6 text-warning-text sm:text-xs">
      <InfoIcon className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

export function AdminAccountEmptyState({
  title,
  description,
  icon,
}: {
  title: string;
  description: string;
  icon?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2.5 rounded-2xl bg-surface-light px-5 py-9 text-center">
      {icon && (
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-brand-dark">
          {icon}
        </span>
      )}
      <p className="text-sm font-bold text-brand-dark">{title}</p>
      <p className="max-w-[54ch] text-[11px] leading-6 text-text-muted sm:text-xs">
        {description}
      </p>
    </div>
  );
}

/** Formal confirmation dialog for destructive account actions. */
export function AdminAccountConfirmModal({
  open,
  title,
  description,
  confirmLabel,
  busy = false,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <AdminModal
      open={open}
      onClose={busy ? () => {} : onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose} disabled={busy}>
            انصراف
          </Button>
          <Button
            size="sm"
            onClick={onConfirm}
            isLoading={busy}
            className="bg-rose-text text-white hover:bg-[#a83a3a] focus-visible:ring-rose-text/35"
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-xs leading-6 text-text-muted">{description}</p>
    </AdminModal>
  );
}
