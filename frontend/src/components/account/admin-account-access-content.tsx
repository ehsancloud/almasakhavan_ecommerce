"use client";

import { useEffect, useState } from "react";
import {
  AdminAccountCard,
  AdminAccountEmptyState,
  AdminAccountError,
  AdminAccountField,
  AdminAccountLoading,
  AdminAccountMockNotice,
  useAdminAccountData,
} from "@/components/account/admin-account-shared";
import {
  CheckIcon,
  ClockIcon,
  RefreshIcon,
  ShieldCheckIcon,
  UsersIcon,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  adminAccountStatusLabelFa,
  adminActivityActionLabelFa,
  adminActivityEntityLabelFa,
  adminPermissionLabelFa,
  adminRoleLabelFa,
  fetchAdminActivity,
  formatAdminAccountDateTime,
  type AdminAccountActivityEntry,
  type AdminAccountListResult,
} from "@/lib/admin-account";
import { toPersianDigits } from "@/lib/format";

/**
 * دسترسی‌ها و فعالیت: نقش سازمانی و مجوزهای حساب کاربری مدیریت، به
 * همراه فعالیت‌های اخیر ثبت‌شده برای این حساب.
 */
export function AdminAccountAccessContent() {
  const { account, loading, error, reload } = useAdminAccountData();

  if (loading && !account) {
    return <AdminAccountLoading label="در حال دریافت دسترسی‌های حساب کاربری…" />;
  }
  if (error && !account) {
    return <AdminAccountError message={error} onRetry={reload} />;
  }
  if (!account) return <AdminAccountLoading />;

  const roleLabel = adminRoleLabelFa(account.role?.key, account.role?.nameFa);

  return (
    <div className="flex flex-col gap-5">
      {account.isMock && (
        <AdminAccountMockNotice>
          حالت نمایشی: دسترسی‌های نمایش‌داده‌شده از نقش نمایشی این حساب
          خوانده می‌شود و فعالیت‌های اخیر در این حالت ثبت نمی‌شود.
        </AdminAccountMockNotice>
      )}

      <AdminAccountCard
        title="نقش و دسترسی‌ها"
        description="مجوزهای این حساب کاربری بر اساس نقش سازمانی تعیین می‌شود و تغییر آن فقط از طریق مدیر کل سامانه امکان‌پذیر است."
      >
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <AdminAccountField label="نقش سازمانی">{roleLabel}</AdminAccountField>
          <AdminAccountField label="وضعیت حساب">
            {adminAccountStatusLabelFa(account.status)}
          </AdminAccountField>
        </dl>

        {account.isSuperAdmin ? (
          <p className="flex items-start gap-2 rounded-2xl bg-brand-light/60 px-3.5 py-3 text-[11px] font-bold leading-6 text-brand-dark sm:text-xs">
            <ShieldCheckIcon className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              دسترسی کامل: حساب مدیر کل به تمامی بخش‌ها و تنظیمات سامانه
              دسترسی دارد و محدودیت مجوزی برای آن اعمال نمی‌شود.
            </span>
          </p>
        ) : account.permissions.length > 0 ? (
          <ul
            className="flex flex-wrap gap-2"
            aria-label="مجوزهای حساب کاربری"
          >
            {account.permissions.map((permission) => (
              <li
                key={permission}
                className="inline-flex items-center gap-1.5 rounded-full bg-surface-light px-3 py-1.5 text-[11px] font-bold text-brand-dark"
              >
                <CheckIcon className="h-3.5 w-3.5 text-brand-primary" />
                {adminPermissionLabelFa(permission)}
              </li>
            ))}
          </ul>
        ) : (
          <AdminAccountEmptyState
            title="مجوزی برای این حساب ثبت نشده است"
            description="برای نقش سازمانی این حساب در حال حاضر مجوز مشخصی در سامانه ثبت نشده است. در صورت نیاز، موضوع را از طریق مدیر کل سامانه پیگیری کنید."
            icon={<UsersIcon className="h-5 w-5" />}
          />
        )}
      </AdminAccountCard>

      <RecentActivityCard />
    </div>
  );
}

function RecentActivityCard() {
  const [result, setResult] = useState<AdminAccountListResult<AdminAccountActivityEntry> | null>(null);
  const [errorState, setErrorState] = useState<{ token: number; message: string } | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const error = errorState?.token === reloadToken ? errorState.message : null;

  useEffect(() => {
    let cancelled = false;
    fetchAdminActivity()
      .then((next) => {
        if (!cancelled) setResult(next);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setErrorState({
            token: reloadToken,
            message: err instanceof Error ? err.message : "دریافت فعالیت‌های اخیر انجام نشد.",
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  return (
    <AdminAccountCard
      title="فعالیت‌های اخیر حساب کاربری"
      description="آخرین رویدادهای ثبت‌شده برای این حساب کاربری در سامانه."
    >
      {error ? (
        <div role="alert" className="flex flex-col items-start gap-3">
          <p className="text-[11px] font-bold leading-6 text-rose-text sm:text-xs">
            {error}
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setReloadToken((token) => token + 1)}
            startIcon={<RefreshIcon className="h-4 w-4" />}
          >
            تلاش مجدد
          </Button>
        </div>
      ) : result === null ? (
        <p className="flex items-center gap-2.5 text-xs font-bold text-text-muted" aria-live="polite">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-brand-primary/25 border-t-brand-primary" />
          در حال دریافت فعالیت‌های اخیر…
        </p>
      ) : result.isMock ? (
        <AdminAccountEmptyState
          title="فعالیت‌های اخیر در حالت نمایشی در دسترس نیست"
          description="در حالت نمایشی رویدادی در سامانه ثبت نمی‌شود؛ فعالیت‌های اخیر حساب کاربری پس از اتصال به سامانه عملیاتی در این بخش نمایش داده خواهد شد."
          icon={<ClockIcon className="h-5 w-5" />}
        />
      ) : result.items.length === 0 ? (
        <AdminAccountEmptyState
          title="فعالیتی ثبت نشده است"
          description="برای این حساب کاربری هنوز رویدادی در سامانه ثبت نشده است."
          icon={<ClockIcon className="h-5 w-5" />}
        />
      ) : (
        <ul className="flex flex-col gap-2.5">
          {result.items.map((entry) => {
            const entityLabel = adminActivityEntityLabelFa(entry.entity);
            return (
              <li
                key={entry.id}
                className="flex flex-col gap-1.5 rounded-2xl border border-border-subtle px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-brand-dark">
                    {adminActivityActionLabelFa(entry.action)}
                    {entityLabel ? (
                      <span className="font-bold text-text-muted">
                        {" "}
                        · {entityLabel}
                        {entry.entityId ? (
                          <span dir="ltr" className="tabular-nums">
                            {" "}
                            ({toPersianDigits(entry.entityId)})
                          </span>
                        ) : null}
                      </span>
                    ) : null}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-5 text-text-muted">
                    {formatAdminAccountDateTime(entry.createdAt)}
                  </p>
                </div>
                {entry.ip && (
                  <p dir="ltr" className="shrink-0 text-end text-[11px] font-bold tabular-nums text-text-muted">
                    {toPersianDigits(entry.ip)}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </AdminAccountCard>
  );
}
