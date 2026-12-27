"use client";

import { useEffect, useState } from "react";
import {
  AdminAccountCard,
  AdminAccountConfirmModal,
  AdminAccountEmptyState,
  AdminAccountError,
  AdminAccountLoading,
  AdminAccountMockNotice,
} from "@/components/account/admin-account-shared";
import { useToast } from "@/components/admin/ui/toast";
import { ClockIcon, LockIcon, LogOutIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  fetchAdminSessions,
  formatAdminAccountDateTime,
  parseUserAgentFa,
  revokeAdminSession,
  revokeOtherAdminSessions,
  type AdminAccountListResult,
  type AdminAccountSession,
} from "@/lib/admin-account";
import { logout } from "@/lib/auth";
import { toPersianDigits } from "@/lib/format";

/**
 * نشست‌های فعال: فهرست نشست‌های جاری حساب کاربری مدیریت با امکان لغو
 * هر نشست و خروج از سایر نشست‌ها. لغو نشست فعلی به خروج از حساب و
 * بازگشت به صفحه ورود مدیریت منجر می‌شود.
 */
export function AdminAccountSessionsContent() {
  const toast = useToast();
  const [result, setResult] = useState<AdminAccountListResult<AdminAccountSession> | null>(null);
  const [errorState, setErrorState] = useState<{ token: number; message: string } | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [pendingRevoke, setPendingRevoke] = useState<AdminAccountSession | null>(null);
  const [revokeOthersOpen, setRevokeOthersOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const error = errorState?.token === reloadToken ? errorState.message : null;

  useEffect(() => {
    let cancelled = false;
    fetchAdminSessions()
      .then((next) => {
        if (!cancelled) setResult(next);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setErrorState({
            token: reloadToken,
            message: err instanceof Error ? err.message : "دریافت نشست‌های فعال انجام نشد.",
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  const reload = () => setReloadToken((token) => token + 1);

  const handleRevoke = async () => {
    if (!pendingRevoke || busy) return;
    const target = pendingRevoke;
    setBusy(true);
    try {
      await revokeAdminSession(target.familyId);
      setPendingRevoke(null);
      if (target.current) {
        toast.success(
          "نشست فعلی لغو شد",
          "نشست جاری این حساب پایان یافت؛ برای ادامه مجدداً وارد شوید.",
        );
        await logout();
        window.setTimeout(() => window.location.replace("/admin/login"), 1200);
        return;
      }
      toast.success("نشست لغو شد", "نشست انتخاب‌شده با موفقیت پایان یافت.");
      setResult((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.filter(
                (session) => session.familyId !== target.familyId,
              ),
            }
          : prev,
      );
      setBusy(false);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "لغو نشست انجام نشد.";
      toast.error("لغو نشست انجام نشد", message);
      setBusy(false);
    }
  };

  const handleRevokeOthers = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const outcome = await revokeOtherAdminSessions();
      setRevokeOthersOpen(false);
      if (!outcome.currentKnown) {
        // Backend could not identify the current session, so every
        // session — including this one — was revoked.
        toast.success(
          "خروج از تمامی نشست‌ها انجام شد",
          "نشست فعلی قابل شناسایی نبود و تمامی نشست‌های فعال این حساب لغو شد؛ برای ادامه مجدداً وارد شوید.",
        );
        await logout();
        window.setTimeout(() => window.location.replace("/admin/login"), 1400);
        return;
      }
      toast.success(
        "خروج از سایر نشست‌ها انجام شد",
        outcome.sessionsRevoked !== null
          ? `${toPersianDigits(outcome.sessionsRevoked)} نشست فعال این حساب، به‌جز نشست فعلی، لغو شد.`
          : "تمامی نشست‌های فعال این حساب، به‌جز نشست فعلی، لغو شد.",
      );
      setResult((prev) =>
        prev ? { ...prev, items: prev.items.filter((s) => s.current) } : prev,
      );
      setBusy(false);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "خروج از سایر نشست‌ها انجام نشد.";
      toast.error("عملیات انجام نشد", message);
      setBusy(false);
    }
  };

  if (error && result === null) {
    return <AdminAccountError message={error} onRetry={reload} />;
  }
  if (result === null) {
    return <AdminAccountLoading label="در حال دریافت نشست‌های فعال…" />;
  }

  const otherSessions = result.items.filter((session) => !session.current);

  return (
    <div className="flex flex-col gap-5">
      {result.isMock && (
        <AdminAccountMockNotice>
          حالت نمایشی: در این حالت نشست واقعی در سامانه ثبت نمی‌شود و فهرست
          نشست‌های فعال پس از اتصال به سامانه عملیاتی نمایش داده خواهد شد.
        </AdminAccountMockNotice>
      )}

      <AdminAccountCard
        title="نشست‌های فعال"
        description="دستگاه‌هایی که در حال حاضر به این حساب کاربری مدیریت متصل هستند. نشست‌های ناشناس را لغو کنید و در صورت مشاهده فعالیت مشکوک، گذرواژه حساب را نیز تغییر دهید."
        action={
          !result.isMock && otherSessions.length > 0 ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setRevokeOthersOpen(true)}
              startIcon={<LogOutIcon className="h-4 w-4" />}
            >
              خروج از سایر نشست‌ها
            </Button>
          ) : undefined
        }
      >
        {result.isMock ? (
          <AdminAccountEmptyState
            title="نشست فعالی در حالت نمایشی ثبت نشده است"
            description="نشست‌های فعال حساب کاربری مدیریت در حالت عملیاتی سامانه در این بخش فهرست می‌شود و امکان لغو هر نشست از همین بخش فراهم خواهد بود."
            icon={<LockIcon className="h-5 w-5" />}
          />
        ) : result.items.length === 0 ? (
          <AdminAccountEmptyState
            title="نشست فعالی یافت نشد"
            description="در حال حاضر هیچ نشست فعالی برای این حساب کاربری در سامانه ثبت نشده است."
            icon={<LockIcon className="h-5 w-5" />}
          />
        ) : (
          <ul className="flex flex-col gap-2.5">
            {result.items.map((session) => {
              const device = parseUserAgentFa(session.userAgent);
              return (
                <li
                  key={session.familyId}
                  className="flex flex-col gap-3 rounded-2xl border border-border-subtle px-3.5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-xs font-bold text-brand-dark">
                      {device.label}
                      <span className="rounded-full bg-surface-light px-2 py-0.5 text-[10px] font-bold text-text-muted">
                        {device.device}
                      </span>
                      {session.current && (
                        <span className="rounded-full bg-brand-light px-2 py-0.5 text-[10px] font-bold text-brand-dark">
                          نشست فعلی
                        </span>
                      )}
                    </p>
                    <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] leading-5 text-text-muted">
                      <span className="inline-flex items-center gap-1">
                        <ClockIcon className="h-3.5 w-3.5" />
                        آغاز نشست: {formatAdminAccountDateTime(session.createdAt)}
                      </span>
                      <span>
                        آخرین فعالیت: {formatAdminAccountDateTime(session.lastUsedAt)}
                      </span>
                      {session.expiresAt && (
                        <span>
                          انقضای نشست: {formatAdminAccountDateTime(session.expiresAt)}
                        </span>
                      )}
                    </p>
                    <p className="mt-1 text-[11px] text-text-muted">
                      نشانی IP:{" "}
                      <span dir="ltr" className="font-bold tabular-nums">
                        {session.ip ? toPersianDigits(session.ip) : "ثبت نشده است"}
                      </span>
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPendingRevoke(session)}
                    disabled={busy}
                    className="shrink-0 self-start border-rose-text/40 text-rose-text hover:bg-rose-soft sm:self-center"
                  >
                    {session.current ? "پایان نشست فعلی" : "لغو نشست"}
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </AdminAccountCard>

      <AdminAccountConfirmModal
        open={pendingRevoke !== null}
        title={pendingRevoke?.current ? "پایان نشست فعلی" : "لغو نشست"}
        description={
          pendingRevoke?.current
            ? "با لغو نشست فعلی، از حساب کاربری مدیریت خارج می‌شوید و برای ادامه کار ورود مجدد الزامی است. آیا از اجرای این عملیات اطمینان دارید؟"
            : "نشست انتخاب‌شده پایان می‌یابد و دستگاه مربوطه برای ادامه کار باید مجدداً وارد حساب کاربری شود. آیا از اجرای این عملیات اطمینان دارید؟"
        }
        confirmLabel={pendingRevoke?.current ? "پایان نشست فعلی" : "لغو نشست"}
        busy={busy}
        onConfirm={handleRevoke}
        onClose={() => setPendingRevoke(null)}
      />

      <AdminAccountConfirmModal
        open={revokeOthersOpen}
        title="خروج از سایر نشست‌ها"
        description="تمامی نشست‌های فعال این حساب کاربری، به‌جز نشست فعلی، لغو خواهد شد. آیا از اجرای این عملیات اطمینان دارید؟"
        confirmLabel="خروج از سایر نشست‌ها"
        busy={busy}
        onConfirm={handleRevokeOthers}
        onClose={() => setRevokeOthersOpen(false)}
      />
    </div>
  );
}
