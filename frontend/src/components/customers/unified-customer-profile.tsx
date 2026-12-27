"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeftIcon,
  CreditCardIcon,
  EditIcon,
  PlusIcon,
  ReceiptIcon,
  WalletIcon,
} from "@/components/icons";
import { AdminCard } from "@/components/admin/ui/fields";
import { AdminPageHeader } from "@/components/admin/ui/page-header";
import { AdminEmptyState } from "@/components/admin/ui/states";
import { StatusBadge } from "@/components/admin/ui/status-badge";
import { InStoreStatCard } from "@/components/in-store/ui/in-store-stat-card";
import { Button } from "@/components/ui/button";
import { useAdminOrders, formatOrderNumber } from "@/lib/admin/orders-store";
import { useUnifiedCustomers } from "@/lib/customers/unified-store";
import {
  formatAdminNumber,
  formatCheckNumber,
  formatInvoiceCode,
  formatJalaliDate,
  formatToman,
  toPersianDigits,
} from "@/lib/in-store/format";
import {
  BALANCE_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  SALE_PAYMENT_METHOD_LABELS,
} from "@/lib/in-store/mock-data";
import {
  useInStoreChecks,
  useInStoreInvoices,
  useInStorePayments,
} from "@/lib/in-store/stores";
import { toCanonicalMobile } from "@/lib/mobile";
import { IS_LIVE_API } from "@/config/env";
import { liveDeleteCustomer } from "@/lib/live-mutations";
import { cn } from "@/lib/cn";

type UnifiedTab = "online" | "in_store" | "checks_payments";

export interface UnifiedCustomerProfileProps {
  customerId: string;
  panel: "admin" | "in_store";
  canEdit?: boolean;
}

/**
 * Shared Unified Customer Profile (D02) rendered inside both `/admin/customers/[id]`
 * and `/in-store/customers/[id]`. Aggregates online orders, in-store invoices,
 * checks & payments, account balance, and combined purchase total by canonical mobile.
 */
export function UnifiedCustomerProfile({
  customerId,
  panel,
  canEdit = true,
}: UnifiedCustomerProfileProps) {
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const { customers, ready } = useUnifiedCustomers();
  const { orders } = useAdminOrders();
  const { value: invoices } = useInStoreInvoices();
  const { value: checks } = useInStoreChecks();
  const { value: payments } = useInStorePayments();
  const [activeTab, setActiveTab] = useState<UnifiedTab>(
    panel === "admin" ? "online" : "in_store",
  );

  const customer =
    customers.find(
      (c) =>
        c.id === customerId ||
        c.userId === customerId ||
        c.partyId === customerId ||
        c.mobile === toCanonicalMobile(customerId),
    ) ?? null;

  const backHref = panel === "admin" ? "/admin/customers" : "/in-store/customers";
  const editHref =
    panel === "admin"
      ? `/admin/customers/${customer?.userId ?? customerId}/edit`
      : `/in-store/customers/${customer?.partyId ?? customerId}/edit`;

  if (!customer && !ready) {
    return (
      <div className="rounded-[24px] border border-border-subtle bg-surface-card p-6 shadow-card">
        <AdminEmptyState title="در حال بارگذاری مشتری…" />
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="rounded-[24px] border border-border-subtle bg-surface-card p-6 shadow-card">
        <AdminEmptyState
          title="مشتری مورد نظر پیدا نشد"
          action={
            <Button
              href={backHref}
              size="sm"
              endIcon={<ArrowLeftIcon className="h-3.5 w-3.5" />}
            >
              بازگشت به مشتریان
            </Button>
          }
        />
      </div>
    );
  }

  // Match online orders by canonical mobile OR customer ID (so guest OTP orders merge automatically!)
  const onlineOrders = orders.filter(
    (ord) =>
      ord.customerId === customer.id ||
      toCanonicalMobile(ord.customerMobile) === customer.mobile,
  );
  const inStoreInvoices = invoices.filter(
    (inv) => inv.customerId === customer.id || inv.customerName === customer.fullName,
  );
  const customerChecks = checks.filter(
    (chk) =>
      chk.ownerId === customer.id ||
      toCanonicalMobile(chk.mobile) === customer.mobile,
  );
  const customerPayments = payments.filter(
    (pay) => pay.partyId === customer.id || pay.partyName === customer.fullName,
  );

  const totalOnline = onlineOrders.reduce((s, o) => s + o.total, 0);
  const totalInStore = inStoreInvoices.reduce((s, i) => s + i.total, 0);
  const combinedTotal = totalOnline + totalInStore;

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <AdminPageHeader
        title={customer.fullName}
        subtitle={`موبایل یکتا: ${toPersianDigits(customer.mobile)} · عضویت: ${formatJalaliDate(customer.createdAt)}`}
        badge={<StatusBadge status={customer.status} />}
        breadcrumbItems={[
          { label: "مشتریان", href: backHref },
          { label: customer.fullName },
        ]}
        secondaryAction={
          canEdit ? (
            <span className="flex flex-wrap items-center gap-2">
              <Button
                href={editHref}
                variant="outline"
                size="md"
                startIcon={<EditIcon className="h-4 w-4" />}
              >
                ویرایش اطلاعات
              </Button>
              {panel === "admin" && IS_LIVE_API && customer.userId ? (
                <Button
                  variant="outline"
                  size="md"
                  disabled={deleting}
                  onClick={async () => {
                    if (
                      !window.confirm(
                        `مشتری «${customer.fullName}» حذف شود؟ حساب غیرفعال و نشست‌ها لغو می‌شوند؛ قابل بازگردانی از داشبورد دیتابیس است.`,
                      )
                    )
                      return;
                    setDeleting(true);
                    setDeleteError(null);
                    try {
                      await liveDeleteCustomer(customer.userId!);
                      router.push(backHref);
                    } catch (e) {
                      setDeleteError(
                        e instanceof Error ? e.message : "حذف مشتری ناموفق بود",
                      );
                      setDeleting(false);
                    }
                  }}
                >
                  {deleting ? "در حال حذف…" : "حذف مشتری"}
                </Button>
              ) : null}
            </span>
          ) : undefined
        }
        action={
          panel === "in_store" ? (
            <Button
              href={`/in-store/sales/new?customer=${customer.id}`}
              size="md"
              startIcon={<PlusIcon className="h-4 w-4" />}
            >
              ثبت فروش جدید
            </Button>
          ) : (
            <Button
              href={backHref}
              variant="outline"
              size="md"
              endIcon={<ArrowLeftIcon className="h-4 w-4" />}
            >
              بازگشت
            </Button>
          )
        }
      />

      {deleteError ? (
        <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-700">
          {deleteError}
        </p>
      ) : null}

      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4 xl:gap-4">
        <InStoreStatCard
          title="مجموع خرید کل (آنلاین + حضوری)"
          value={combinedTotal}
          unit="تومان"
          variant="green"
          icon={<WalletIcon className="h-4.5 w-4.5" />}
        />
        <InStoreStatCard
          title="سفارش‌های آنلاین"
          value={onlineOrders.length}
          unit="سفارش"
          variant="blue"
          icon={<ReceiptIcon className="h-4.5 w-4.5" />}
        />
        <InStoreStatCard
          title="فاکتورهای حضوری"
          value={inStoreInvoices.length}
          unit="فاکتور"
          variant="purple"
          icon={<CreditCardIcon className="h-4.5 w-4.5" />}
        />
        <InStoreStatCard
          title={`مانده حساب (${BALANCE_TYPE_LABELS[customer.balanceType]})`}
          value={customer.balance}
          unit="تومان"
          variant="amber"
          icon={<WalletIcon className="h-4.5 w-4.5" />}
        />
      </section>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-5 lg:col-span-8">
          <AdminCard bodyClassName="p-0 sm:p-0">
            <div
              role="tablist"
              aria-label="پرونده‌ی یکتای مشتری"
              className="flex flex-wrap gap-1.5 border-b border-border-subtle px-4 pt-3.5 pb-2.5 sm:px-5"
            >
              {[
                { key: "online" as const, label: "سفارش‌های آنلاین", count: onlineOrders.length },
                { key: "in_store" as const, label: "فاکتورهای حضوری", count: inStoreInvoices.length },
                {
                  key: "checks_payments" as const,
                  label: "چک‌ها و پرداخت‌ها",
                  count: customerChecks.length + customerPayments.length,
                },
              ].map((tab) => {
                const active = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(tab.key)}
                    className={cn(
                      "rounded-full px-4 py-2 text-xs font-bold transition-colors cursor-pointer",
                      active
                        ? "bg-brand-primary text-white"
                        : "text-text-muted hover:bg-surface-light hover:text-brand-dark",
                    )}
                  >
                    {tab.label} ({formatAdminNumber(tab.count)})
                  </button>
                );
              })}
            </div>

            {activeTab === "online" &&
              (onlineOrders.length === 0 ? (
                <AdminEmptyState title="سفارش آنلاینی ثبت نشده است" />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[460px] text-start text-xs sm:text-[13px]">
                    <thead>
                      <tr className="border-b border-border-subtle bg-background/60 text-[11px] text-text-muted">
                        <th scope="col" className="px-5 py-3 text-start font-bold">شماره سفارش</th>
                        <th scope="col" className="px-5 py-3 text-start font-bold">تاریخ</th>
                        <th scope="col" className="px-5 py-3 text-start font-bold">مبلغ کل</th>
                        <th scope="col" className="px-5 py-3 text-end font-bold">وضعیت</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-subtle">
                      {onlineOrders.map((ord) => (
                        <tr key={ord.code} className="hover:bg-background/60">
                          <td className="px-5 py-3.5">
                            <Link
                              href={`/admin/orders/${ord.code.replace(/^#+/, "")}`}
                              dir="ltr"
                              className="font-mono text-xs font-bold text-brand-primary hover:text-brand-dark"
                            >
                              {formatOrderNumber(ord.code)}
                            </Link>
                          </td>
                          <td className="px-5 py-3.5 tabular-nums text-text-muted">
                            {formatJalaliDate(ord.createdAt)}
                          </td>
                          <td className="px-5 py-3.5 font-bold tabular-nums text-brand-dark">
                            {formatToman(ord.total)}
                          </td>
                          <td className="px-5 py-3.5 text-end">
                            <StatusBadge status={ord.status} size="xs" />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}

            {activeTab === "in_store" &&
              (inStoreInvoices.length === 0 ? (
                <AdminEmptyState title="فاکتور حضوری ثبت نشده است" />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[460px] text-start text-xs sm:text-[13px]">
                    <thead>
                      <tr className="border-b border-border-subtle bg-background/60 text-[11px] text-text-muted">
                        <th scope="col" className="px-5 py-3 text-start font-bold">شماره فاکتور</th>
                        <th scope="col" className="px-5 py-3 text-start font-bold">تاریخ</th>
                        <th scope="col" className="px-5 py-3 text-start font-bold">روش پرداخت</th>
                        <th scope="col" className="px-5 py-3 text-start font-bold">مبلغ کل</th>
                        <th scope="col" className="px-5 py-3 text-end font-bold">وضعیت</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-subtle">
                      {inStoreInvoices.map((inv) => (
                        <tr key={inv.code} className="hover:bg-background/60">
                          <td className="px-5 py-3.5">
                            <Link
                              href={`/in-store/sales/${inv.code}/edit`}
                              dir="ltr"
                              className="font-mono text-xs font-bold text-brand-primary hover:text-brand-dark"
                            >
                              {formatInvoiceCode(inv.code)}
                            </Link>
                          </td>
                          <td className="px-5 py-3.5 tabular-nums text-text-muted">
                            {formatJalaliDate(inv.date)}
                          </td>
                          <td className="px-5 py-3.5 text-text-primary">
                            {SALE_PAYMENT_METHOD_LABELS[inv.paymentMethod]}
                          </td>
                          <td className="px-5 py-3.5 font-bold tabular-nums text-brand-dark">
                            {formatToman(inv.total)}
                          </td>
                          <td className="px-5 py-3.5 text-end">
                            <StatusBadge status={inv.status} size="xs" />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}

            {activeTab === "checks_payments" &&
              (customerChecks.length === 0 && customerPayments.length === 0 ? (
                <AdminEmptyState title="چک یا سند پرداختی ثبت نشده است" />
              ) : (
                <div className="divide-y divide-border-subtle">
                  {customerChecks.length > 0 && (
                    <div className="p-5">
                      <h3 className="mb-3 text-xs font-bold text-brand-dark">چک‌ها</h3>
                      <div className="flex flex-col gap-2">
                        {customerChecks.map((chk) => (
                          <div
                            key={chk.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border-subtle bg-background/60 px-4 py-2.5 text-xs"
                          >
                            <Link
                              href={`/in-store/checks/${chk.id}/edit`}
                              className="font-bold tabular-nums text-brand-primary hover:text-brand-dark"
                            >
                              {formatCheckNumber(chk.checkNumber)} ({chk.bank})
                            </Link>
                            <span className="tabular-nums text-text-muted">
                              سررسید: {formatJalaliDate(chk.dueDate)}
                            </span>
                            <span className="font-bold tabular-nums text-brand-dark">
                              {formatToman(chk.amount)}
                            </span>
                            <StatusBadge status={chk.status} size="xs" />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {customerPayments.length > 0 && (
                    <div className="p-5">
                      <h3 className="mb-3 text-xs font-bold text-brand-dark">پرداخت‌ها</h3>
                      <div className="flex flex-col gap-2">
                        {customerPayments.map((pay) => (
                          <div
                            key={pay.code}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border-subtle bg-background/60 px-4 py-2.5 text-xs"
                          >
                            <Link
                              href={`/in-store/payments/${pay.code}/edit`}
                              dir="ltr"
                              className="font-mono font-bold text-brand-primary hover:text-brand-dark"
                            >
                              {formatInvoiceCode(pay.code)}
                            </Link>
                            <span className="text-text-muted">
                              {PAYMENT_METHOD_LABELS[pay.method]} · {formatJalaliDate(pay.date)}
                            </span>
                            <span className="font-bold tabular-nums text-brand-dark">
                              {formatToman(pay.amount)}
                            </span>
                            <StatusBadge status={pay.status} size="xs" />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
          </AdminCard>
        </div>

        <aside className="flex min-w-0 flex-col gap-5 lg:col-span-4 lg:sticky lg:top-6">
          <AdminCard title="اطلاعات تماس و کانال‌ها">
            <dl className="divide-y divide-border-subtle text-xs sm:text-[13px]">
              <div className="flex items-center justify-between gap-2 py-2.5 first:pt-0">
                <dt className="text-text-muted">کانال خرید</dt>
                <dd className="flex flex-wrap gap-1.5">
                  {customer.channels.map((ch) => (
                    <span
                      key={ch}
                      className="rounded-full bg-brand-light px-2.5 py-0.5 text-[10px] font-bold text-brand-dark"
                    >
                      {ch === "online" ? "آنلاین" : "حضوری"}
                    </span>
                  ))}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-text-muted">شماره همراه</dt>
                <dd dir="ltr" className="font-bold tabular-nums text-brand-dark">
                  {toPersianDigits(customer.mobile)}
                </dd>
              </div>
              {customer.email && (
                <div className="flex items-center justify-between gap-2 py-2.5">
                  <dt className="text-text-muted">ایمیل</dt>
                  <dd dir="ltr" className="truncate text-text-primary">
                    {customer.email}
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-text-muted">مانده حساب</dt>
                <dd className="font-bold tabular-nums text-brand-dark">
                  {formatToman(customer.balance)} ({BALANCE_TYPE_LABELS[customer.balanceType]})
                </dd>
              </div>
              <div className="py-2.5">
                <dt className="text-text-muted">نشانی</dt>
                <dd className="mt-1 font-bold leading-6 text-text-primary">
                  {customer.address || `${customer.province}، ${customer.city}` || "ثبت نشده"}
                </dd>
              </div>
            </dl>
          </AdminCard>
        </aside>
      </div>
    </div>
  );
}
