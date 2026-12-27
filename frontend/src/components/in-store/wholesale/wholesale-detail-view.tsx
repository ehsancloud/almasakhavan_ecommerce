"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  CheckIcon,
  PlusIcon,
  UserIcon,
} from "@/components/icons";
import {
  AdminCard,
  SelectField,
  TextAreaField,
} from "@/components/admin/ui/fields";
import { AdminPageHeader } from "@/components/admin/ui/page-header";
import { AdminEmptyState } from "@/components/admin/ui/states";
import { StatusBadge } from "@/components/admin/ui/status-badge";
import { useToast } from "@/components/admin/ui/toast";
import { Button } from "@/components/ui/button";
import { useAdminAuth } from "@/lib/admin/auth";
import {
  findUnifiedCustomerByMobile,
  upsertUnifiedCustomerByMobile,
} from "@/lib/customers/unified-store";
import {
  formatJalaliDateTime,
  toPersianDigits,
} from "@/lib/in-store/format";
import { useInStoreCustomers } from "@/lib/in-store/stores";
import type { InStoreCustomer } from "@/lib/in-store/types";
import { toCanonicalMobile } from "@/lib/mobile";
import {
  addWholesaleRequestNote,
  markWholesaleConverted,
  updateWholesaleRequestStatus,
  useWholesaleRequests,
  WHOLESALE_STATUS_OPTIONS,
  type WholesaleRequestStatus,
} from "@/lib/wholesale/store";

export interface InStoreWholesaleDetailViewProps {
  requestId: string;
}

function nextCustomerId(): string {
  return `ic-${Date.now().toString(36)}`;
}

/**
 * Detail view for an incoming wholesale request (`/in-store/wholesale/[id]` — D05).
 * Includes status transitions, timestamped internal notes, and duplicate-safe customer conversion.
 */
export function InStoreWholesaleDetailView({
  requestId,
}: InStoreWholesaleDetailViewProps) {
  const toast = useToast();
  const { user } = useAdminAuth();
  const { requests } = useWholesaleRequests();
  const { value: inStoreCustomers, save: saveInStoreCustomers } =
    useInStoreCustomers();

  const decodedId = decodeURIComponent(requestId);
  const request = requests.find((item) => item.id === decodedId) ?? null;

  const [noteText, setNoteText] = useState("");
  const [confirmMerge, setConfirmMerge] = useState(false);

  if (!request) {
    return (
      <div className="rounded-[24px] border border-border-subtle bg-surface-card p-6 shadow-card">
        <AdminEmptyState
          title="درخواست عمده یافت نشد"
          description="شناسه درخواست واردشده معتبر نیست یا حذف شده است."
          action={
            <Button
              href="/in-store/wholesale"
              size="sm"
              endIcon={<ArrowLeftIcon className="h-3.5 w-3.5" />}
            >
              بازگشت به درخواست‌های عمده
            </Button>
          }
        />
      </div>
    );
  }

  const canonicalMobile = toCanonicalMobile(request.mobile) ?? request.mobile;
  const existingCustomer = findUnifiedCustomerByMobile(canonicalMobile);

  const handleStatusChange = (nextStatus: WholesaleRequestStatus) => {
    updateWholesaleRequestStatus(request.id, nextStatus);
    toast.success("وضعیت درخواست عمده به‌روزرسانی شد.");
  };

  const handleAddNote = () => {
    if (!noteText.trim()) return;
    addWholesaleRequestNote(
      request.id,
      noteText,
      user?.displayName ?? "مدیر ارشد",
    );
    setNoteText("");
    toast.success("یادداشت داخلی ثبت شد.");
  };

  const handleConvertNew = () => {
    const newId = nextCustomerId();
    const newCustomer: InStoreCustomer = {
      id: newId,
      fullName: request.fullName,
      mobile: canonicalMobile,
      landline: "",
      nationalCode: "",
      city: request.city,
      address: request.companyName ? `${request.city} — ${request.companyName}` : request.city,
      group: "مشتری عمده",
      balance: 0,
      balanceType: "settled",
      status: "active",
      note: `تبدیل‌شده از درخواست عمده (${request.productInterest || "نامشخص"})`,
      createdAt: new Date().toISOString(),
    };
    const { customer: unified } = upsertUnifiedCustomerByMobile({
      fullName: newCustomer.fullName,
      mobile: canonicalMobile,
      channel: "in_store",
      city: newCustomer.city,
      address: newCustomer.address,
    });
    const linkedRecord: InStoreCustomer = { ...newCustomer, id: unified.id };
    if (!inStoreCustomers.some((c) => c.id === linkedRecord.id)) {
      saveInStoreCustomers([linkedRecord, ...inStoreCustomers]);
    }
    markWholesaleConverted(request.id, linkedRecord.id);
    toast.success(`درخواست به پرونده مشتری «${linkedRecord.fullName}» تبدیل شد.`);
  };

  const handleConfirmMerge = () => {
    if (!existingCustomer) return;
    upsertUnifiedCustomerByMobile({
      fullName: existingCustomer.fullName,
      mobile: canonicalMobile,
      channel: "in_store",
      city: existingCustomer.city || request.city,
    });
    if (!inStoreCustomers.some((c) => c.id === existingCustomer.id)) {
      saveInStoreCustomers([
        {
          id: existingCustomer.id,
          fullName: existingCustomer.fullName,
          mobile: canonicalMobile,
          landline: existingCustomer.landline,
          nationalCode: existingCustomer.nationalCode,
          province: existingCustomer.province,
          city: existingCustomer.city,
          address: existingCustomer.address,
          group: existingCustomer.group || "مشتری عمده",
          balance: existingCustomer.balance,
          balanceType: existingCustomer.balanceType,
          status: existingCustomer.status === "blocked" ? "inactive" : existingCustomer.status,
          note: existingCustomer.note,
          createdAt: existingCustomer.createdAt,
        },
        ...inStoreCustomers,
      ]);
    }
    markWholesaleConverted(request.id, existingCustomer.id);
    setConfirmMerge(false);
    toast.success(`درخواست به پرونده موجود «${existingCustomer.fullName}» متصل شد.`);
  };

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <AdminPageHeader
        title={`درخواست عمده — ${request.fullName}`}
        subtitle={`ثبت‌شده در ${formatJalaliDateTime(request.createdAt)}`}
        breadcrumbItems={[
          { label: "درخواست‌های عمده", href: "/in-store/wholesale" },
          { label: request.fullName },
        ]}
        action={
          <Button
            href="/in-store/wholesale"
            variant="outline"
            size="sm"
            endIcon={<ArrowLeftIcon className="h-3.5 w-3.5" />}
          >
            بازگشت
          </Button>
        }
      />

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex flex-col gap-5">
          <AdminCard
            title="اطلاعات درخواست"
            action={<StatusBadge status={request.status} size="xs" />}
          >
            <dl className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
              <div>
                <dt className="text-text-muted">نام و نام خانوادگی</dt>
                <dd className="mt-1 font-bold text-brand-dark">{request.fullName}</dd>
              </div>
              <div>
                <dt className="text-text-muted">فروشگاه / شرکت</dt>
                <dd className="mt-1 font-bold text-text-primary">
                  {request.companyName || "ثبت نشده"}
                </dd>
              </div>
              <div>
                <dt className="text-text-muted">شماره موبایل</dt>
                <dd dir="ltr" className="mt-1 text-start font-bold tabular-nums text-text-primary">
                  {toPersianDigits(canonicalMobile)}
                </dd>
              </div>
              <div>
                <dt className="text-text-muted">شهر</dt>
                <dd className="mt-1 font-bold text-text-primary">{request.city}</dd>
              </div>
              <div>
                <dt className="text-text-muted">محصول / وزن مورد نظر</dt>
                <dd className="mt-1 font-bold text-text-primary">
                  {request.productInterest || "—"}
                </dd>
              </div>
              <div>
                <dt className="text-text-muted">مقدار تقریبی</dt>
                <dd className="mt-1 font-bold text-text-primary">
                  {request.approxQuantity || "—"}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-text-muted">توضیحات</dt>
                <dd className="mt-1 rounded-2xl bg-background/70 p-3 leading-6 text-text-secondary">
                  {request.description || "بدون توضیحات تکمیلی"}
                </dd>
              </div>
            </dl>
          </AdminCard>

          <AdminCard title="یادداشت‌های داخلی پیگیری">
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <TextAreaField
                    id="wh-note-input"
                    label="ثبت یادداشت تماس یا پیگیری"
                    rows={2}
                    placeholder="مثال: با مشتری تماس گرفته شد، پیش‌فاکتور تلفنی اعلام گردید..."
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                  />
                </div>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleAddNote}
                  startIcon={<PlusIcon className="h-3.5 w-3.5" />}
                >
                  افزودن یادداشت
                </Button>
              </div>

              {request.notes.length === 0 ? (
                <p className="text-xs text-text-muted">
                  هنوز یادداشتی برای این درخواست ثبت نشده است.
                </p>
              ) : (
                <ul className="flex flex-col gap-2.5">
                  {request.notes.map((n) => (
                    <li
                      key={n.id}
                      className="rounded-2xl border border-border-subtle bg-background/60 p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] text-text-muted">
                        <span className="font-bold text-brand-dark">{n.actorName}</span>
                        <span className="tabular-nums">{formatJalaliDateTime(n.at)}</span>
                      </div>
                      <p className="mt-1.5 leading-6 text-text-secondary">{n.text}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </AdminCard>
        </div>

        <div className="flex flex-col gap-5">
          <AdminCard title="وضعیت درخواست">
            <SelectField
              id="wh-status-select"
              label="تغییر وضعیت پیگیری"
              value={request.status}
              onChange={(e) =>
                handleStatusChange(e.target.value as WholesaleRequestStatus)
              }
            >
              {WHOLESALE_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </SelectField>
          </AdminCard>

          <AdminCard title="تبدیل به مشتری">
            {request.status === "converted" && request.convertedCustomerId ? (
              <div className="flex flex-col gap-3 rounded-2xl bg-brand-light/70 p-3.5 text-xs text-brand-dark">
                <div className="flex items-center gap-2 font-bold">
                  <CheckIcon className="h-4 w-4 text-brand-primary" />
                  این درخواست به مشتری تبدیل شده است.
                </div>
                <Button
                  href={`/in-store/customers/${request.convertedCustomerId}`}
                  size="sm"
                  variant="outline"
                  endIcon={<ArrowLeftIcon className="h-3.5 w-3.5" />}
                >
                  مشاهده‌ی پرونده مشتری
                </Button>
              </div>
            ) : existingCustomer ? (
              <div className="flex flex-col gap-3 text-xs">
                <div className="flex items-start gap-2 rounded-2xl border border-warning-text/20 bg-warning-soft p-3 text-warning-text">
                  <AlertTriangleIcon className="mt-0.5 h-4 w-4 shrink-0" />
                  <p className="leading-5">
                    شماره موبایل این متقاضی قبلاً در پرونده‌ی یکتای{" "}
                    <strong>«{existingCustomer.fullName}»</strong> ثبت شده است. ادغام
                    خودکار انجام نمی‌شود.
                  </p>
                </div>
                <Link
                  href={`/in-store/customers/${existingCustomer.id}`}
                  className="text-center font-bold text-brand-primary underline hover:text-brand-dark"
                >
                  مشاهده‌ی پرونده موجود
                </Link>
                {!confirmMerge ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setConfirmMerge(true)}
                  >
                    اتصال به پرونده موجود (با تأیید)
                  </Button>
                ) : (
                  <div className="flex flex-col gap-2 rounded-2xl border border-border-subtle bg-background/70 p-3">
                    <p className="text-[11px] font-bold text-brand-dark">
                      آیا از اتصال این درخواست به «{existingCustomer.fullName}» مطمئن هستید؟
                    </p>
                    <div className="flex items-center gap-2">
                      <Button type="button" size="xs" onClick={handleConfirmMerge}>
                        تأیید و اتصال
                      </Button>
                      <Button
                        type="button"
                        size="xs"
                        variant="ghost"
                        onClick={() => setConfirmMerge(false)}
                      >
                        انصراف
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-3 text-xs">
                <p className="leading-6 text-text-muted">
                  مشتری با این شماره موبایل در سیستم وجود ندارد. با کلیک روی دکمه‌ی زیر،
                  پرونده‌ی یکتای جدید ساخته می‌شود.
                </p>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleConvertNew}
                  startIcon={<UserIcon className="h-4 w-4" />}
                >
                  تبدیل به مشتری جدید
                </Button>
              </div>
            )}
          </AdminCard>
        </div>
      </div>
    </div>
  );
}
