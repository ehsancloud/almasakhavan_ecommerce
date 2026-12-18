"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  AlertTriangleIcon,
  CalendarIcon,
  CheckIcon,
  ClockIcon,
  CreditCardIcon,
  PlusIcon,
  SendIcon,
} from "@/components/icons";
import { StatusBadge } from "@/components/admin/ui/status-badge";
import { useToast } from "@/components/admin/ui/toast";
import {
  InStoreListPage,
  type InStoreTableColumn,
} from "@/components/in-store/ui/in-store-list-page";
import type { InStoreStatCardProps } from "@/components/in-store/ui/in-store-stat-card";
import { Button } from "@/components/ui/button";
import { computeCheckReminderMeta } from "@/lib/in-store/check-reminder";
import { getDaysUntilDue, isCheckDueSoon } from "@/lib/in-store/date-filter";
import {
  formatAdminNumber,
  formatCheckNumber,
  formatInvoiceCode,
  formatJalaliDate,
  formatToman,
  toEnglishDigits,
} from "@/lib/in-store/format";
import { CHECK_TYPE_LABELS } from "@/lib/in-store/mock-data";
import {
  getInStoreCheckStats,
  useInStoreChecks,
  useInStoreSettings,
} from "@/lib/in-store/stores";
import type { CheckType, InStoreCheck } from "@/lib/in-store/types";
import { toCanonicalMobile } from "@/lib/mobile";
import { smsProvider, useSmsTemplates } from "@/lib/sms/provider";
import { cn } from "@/lib/cn";

const CHECK_STATUS_OPTIONS = [
  { value: "pending", label: "در انتظار" },
  { value: "cashed", label: "وصول شده" },
  { value: "unpaid", label: "پرداخت نشده" },
];

/**
 * Checks management list page (`/in-store/checks`).
 * Highlights checks due within 7 days (or overdue while pending).
 */
export function InStoreChecksListView() {
  const toast = useToast();
  const { value: checks, save: saveChecks } = useInStoreChecks();
  const { value: settings } = useInStoreSettings();
  const { templates: smsTemplates } = useSmsTemplates();
  const [typeFilter, setTypeFilter] = useState<"all" | CheckType>("all");
  const [dueSoonOnly, setDueSoonOnly] = useState(false);

  const stats = useMemo<InStoreStatCardProps[]>(() => {
    const counts = getInStoreCheckStats(checks);
    return [
      {
        title: "چک‌های در انتظار",
        value: counts.pendingCount,
        unit: "فقره",
        variant: "amber",
        icon: <ClockIcon className="h-4.5 w-4.5" />,
      },
      {
        title: "مبلغ چک‌های دریافتی",
        value: counts.receivableAmount,
        unit: "تومان",
        variant: "blue",
        icon: <CreditCardIcon className="h-4.5 w-4.5" />,
      },
      {
        title: "وصول شده",
        value: counts.cashedCount,
        unit: "فقره",
        variant: "green",
        icon: <CheckIcon className="h-4.5 w-4.5" />,
      },
      {
        title: "سررسید این هفته",
        value: counts.dueThisWeekCount,
        unit: "فقره",
        variant: "purple",
        icon: <CalendarIcon className="h-4.5 w-4.5" />,
      },
    ];
  }, [checks]);

  const filteredChecks = useMemo(() => {
    return checks.filter((check) => {
      if (typeFilter !== "all" && check.type !== typeFilter) return false;
      if (dueSoonOnly && !isCheckDueSoon(check.status, check.dueDate)) {
        return false;
      }
      return true;
    });
  }, [checks, typeFilter, dueSoonOnly]);

  const columns = useMemo<InStoreTableColumn<InStoreCheck>[]>(
    () => [
      {
        key: "checkNumber",
        header: "شماره چک",
        cell: (item) => (
          <div className="min-w-0">
            <Link
              href={`/in-store/checks/${item.id}/edit`}
              className="inline-block whitespace-nowrap font-bold tabular-nums text-brand-dark transition-colors hover:text-brand-primary"
            >
              {formatCheckNumber(item.checkNumber)}
            </Link>
            <p className="mt-0.5 text-[11px] text-text-muted">
              {CHECK_TYPE_LABELS[item.type]}
            </p>
          </div>
        ),
      },
      {
        key: "owner",
        header: "صاحب چک",
        cell: (item) => {
          const isCustomer = item.ownerId.startsWith("ic-");
          const relatedHref = item.relatedInvoiceCode
            ? item.relatedInvoiceCode.startsWith("P-")
              ? `/in-store/purchases/${item.relatedInvoiceCode}/edit`
              : `/in-store/sales/${item.relatedInvoiceCode}/edit`
            : null;
          return (
            <div className="min-w-0">
              {isCustomer ? (
                <Link
                  href={`/in-store/customers/${item.ownerId}`}
                  className="font-bold text-text-primary transition-colors hover:text-brand-primary"
                >
                  {item.ownerName}
                </Link>
              ) : (
                <span className="font-bold text-text-primary">
                  {item.ownerName}
                </span>
              )}
              {relatedHref && item.relatedInvoiceCode && (
                <p className="mt-0.5 text-[11px] text-text-muted">
                  مرتبط با{" "}
                  <Link
                    href={relatedHref}
                    dir="ltr"
                    className="font-mono font-bold text-brand-primary hover:text-brand-dark"
                  >
                    {formatInvoiceCode(item.relatedInvoiceCode)}
                  </Link>
                </p>
              )}
            </div>
          );
        },
      },
      {
        key: "dueDate",
        header: "سررسید",
        cell: (item) => {
          const dueSoon = isCheckDueSoon(item.status, item.dueDate);
          const days = dueSoon ? getDaysUntilDue(item.dueDate) : null;
          const isOverdue = days !== null && days < 0;

          return (
            <div className="flex flex-col items-start gap-1">
              <span className="whitespace-nowrap tabular-nums text-text-muted">
                {formatJalaliDate(item.dueDate)}
              </span>
              {dueSoon && days !== null && (
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold whitespace-nowrap",
                    isOverdue
                      ? "bg-rose-soft text-rose-text"
                      : "bg-warning-soft text-warning-text",
                  )}
                >
                  <AlertTriangleIcon className="h-3 w-3 shrink-0" />
                  {isOverdue
                    ? `سررسید گذشته (${formatAdminNumber(Math.abs(days))} روز)`
                    : days === 0
                      ? "سررسید امروز"
                      : `سررسید نزدیک (${formatAdminNumber(days)} روز)`}
                </span>
              )}
            </div>
          );
        },
      },
      {
        key: "amount",
        header: "مبلغ (تومان)",
        cell: (item) => (
          <span className="whitespace-nowrap font-bold tabular-nums text-brand-dark">
            {formatToman(item.amount)}
          </span>
        ),
      },
      {
        key: "bank",
        header: "بانک",
        cell: (item) => (
          <span className="whitespace-nowrap rounded-full bg-surface-light px-2.5 py-1 text-[11px] font-bold text-brand-dark">
            {item.bank}
          </span>
        ),
      },
      {
        key: "reminder",
        header: "پیامک یادآوری",
        cell: (item) => {
          const meta = computeCheckReminderMeta(
            item,
            settings.checkReminderEnabled,
            smsTemplates,
          );
          const handleQuickRemind = async () => {
            const canonical = toCanonicalMobile(item.mobile);
            if (!canonical) return;
            await smsProvider.send({
              to: canonical,
              template: "check_reminder",
              variables: {
                name: item.ownerName,
                check_number: formatCheckNumber(item.checkNumber),
                amount: formatToman(item.amount).replace(/\s*تومان$/, ""),
                due_date: formatJalaliDate(item.dueDate),
              },
            });
            saveChecks(
              checks.map((c) =>
                c.id === item.id
                  ? {
                      ...c,
                      reminderSentAt: new Date().toISOString(),
                      reminderStatus: "sent",
                    }
                  : c,
              ),
            );
            toast.success(
              `یادآوری پیامکی چک ${formatCheckNumber(item.checkNumber)} ارسال شد (Mock).`,
            );
          };

          return (
            <div className="flex flex-col items-start gap-1 text-[11px]">
              <span
                className={cn(
                  "whitespace-nowrap font-bold",
                  meta.status === "sent"
                    ? "text-brand-primary"
                    : meta.status === "scheduled"
                      ? "text-info-text"
                      : "text-text-muted",
                )}
              >
                {meta.statusLabel}
              </span>
              {meta.missingMobile && (
                <span className="inline-flex items-center gap-1 rounded-full bg-warning-soft px-2 py-0.5 text-[10px] font-bold text-warning-text">
                  <AlertTriangleIcon className="h-3 w-3 shrink-0" />
                  بدون موبایل
                </span>
              )}
              {meta.canSendManual && (
                <button
                  type="button"
                  onClick={handleQuickRemind}
                  className="inline-flex items-center gap-1 font-bold text-brand-primary transition-colors hover:text-brand-dark cursor-pointer"
                >
                  <SendIcon className="h-3 w-3" />
                  ارسال دستی یادآوری
                </button>
              )}
            </div>
          );
        },
      },
      {
        key: "status",
        header: "وضعیت",
        cell: (item) => <StatusBadge status={item.status} size="xs" />,
      },
    ],
    [checks, saveChecks, settings.checkReminderEnabled, smsTemplates, toast],
  );

  return (
    <InStoreListPage<InStoreCheck>
      title="مدیریت چک‌ها"
      subtitle="پیگیری چک‌های دریافتی و سررسیدها"
      primaryAction={
        <Button
          href="/in-store/checks/new"
          size="md"
          startIcon={<PlusIcon className="h-4 w-4" />}
        >
          ثبت چک جدید
        </Button>
      }
      stats={stats}
      listTitle="فهرست مدیریت چک‌ها"
      items={filteredChecks}
      columns={columns}
      getRowKey={(item) => item.id}
      getSearchText={(item) =>
        `${item.checkNumber} ${toEnglishDigits(item.checkNumber)} ${formatCheckNumber(item.checkNumber)} ${item.ownerName} ${item.bank} ${CHECK_TYPE_LABELS[item.type]} ${item.relatedInvoiceCode ?? ""}`
      }
      getDate={(item) => item.dueDate}
      getStatus={(item) => item.status}
      statusOptions={CHECK_STATUS_OPTIONS}
      searchPlaceholder="جستجو بر اساس شماره چک، صاحب چک یا بانک..."
      getEditHref={(item) => `/in-store/checks/${item.id}/edit`}
      extraFilters={
        <>
          <select
            value={typeFilter}
            onChange={(event) =>
              setTypeFilter(event.target.value as "all" | CheckType)
            }
            aria-label="فیلتر نوع چک"
            className="h-10 min-w-[132px] cursor-pointer rounded-2xl border border-border-subtle bg-background/70 px-3 text-xs font-bold text-text-primary transition-colors focus:border-brand-primary focus:bg-white focus:outline-none sm:text-[13px]"
          >
            <option value="all">همه انواع</option>
            <option value="receivable">دریافتی</option>
            <option value="payable">پرداختی</option>
          </select>

          <button
            type="button"
            aria-pressed={dueSoonOnly}
            onClick={() => setDueSoonOnly((prev) => !prev)}
            className={cn(
              "inline-flex h-10 items-center gap-1.5 rounded-2xl border px-3 text-xs font-bold transition-colors cursor-pointer",
              dueSoonOnly
                ? "border-warning-text/40 bg-warning-soft text-warning-text"
                : "border-border-subtle bg-background/70 text-text-primary hover:bg-surface-light",
            )}
          >
            <AlertTriangleIcon className="h-3.5 w-3.5 shrink-0" />
            سررسید نزدیک
          </button>
        </>
      }
      pageSize={5}
      emptyTitle="چکی مطابق فیلترها یافت نشد"
    />
  );
}
