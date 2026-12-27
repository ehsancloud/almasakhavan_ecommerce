"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeftIcon, InfoIcon } from "@/components/icons";
import {
  AdminCard,
  CheckboxField,
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/admin/ui/fields";
import { validateRequiredFields } from "@/components/admin/ui/form-page";
import { AdminEmptyState } from "@/components/admin/ui/states";
import { InStoreFormPage } from "@/components/in-store/ui/in-store-form-page";
import { Button } from "@/components/ui/button";
import { toEnglishDigits } from "@/lib/in-store/format";
import { useInStoreCustomers } from "@/lib/in-store/stores";
import type {
  InStoreBalanceType,
  InStoreCustomer,
} from "@/lib/in-store/types";
import Link from "next/link";
import { findUnifiedCustomerByMobile, upsertUnifiedCustomerByMobile } from "@/lib/customers/unified-store";
import { toCanonicalMobile } from "@/lib/mobile";
import { isValidIranianNationalCode } from "@/lib/validation";

function parseDigits(value: string): number {
  const cleaned = toEnglishDigits(value).replace(/[^\d]/g, "");
  return cleaned ? Number.parseInt(cleaned, 10) : 0;
}

export interface InStoreCustomerFormProps {
  mode: "create" | "edit";
  customerId?: string;
}

/**
 * Shared create/edit in-store customer form.
 */
export function InStoreCustomerForm({
  mode,
  customerId,
}: InStoreCustomerFormProps) {
  const router = useRouter();
  const { value: customers, save: saveCustomers } = useInStoreCustomers();

  const existing =
    mode === "edit" && customerId
      ? customers.find((item) => item.id === customerId) ?? null
      : null;

  if (mode === "edit" && !existing) {
    return (
      <div className="rounded-[24px] border border-border-subtle bg-surface-card p-6 shadow-card">
        <AdminEmptyState
          title="مشتری مورد نظر پیدا نشد"
          action={
            <Button
              href="/in-store/customers"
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

  return (
    <CustomerFormInner
      key={existing?.id ?? "new-instore-customer"}
      mode={mode}
      existing={existing}
      onPersist={(record) => {
        if (mode === "edit" && existing) {
          saveCustomers(
            customers.map((row) => (row.id === existing.id ? record : row)),
          );
        } else {
          saveCustomers([record, ...customers]);
        }
        router.push(`/in-store/customers/${record.id}`);
      }}
    />
  );
}

function CustomerFormInner({
  mode,
  existing,
  onPersist,
}: {
  mode: "create" | "edit";
  existing: InStoreCustomer | null;
  onPersist: (customer: InStoreCustomer) => void;
}) {
  const isEdit = mode === "edit" && Boolean(existing);

  const [fullName, setFullName] = useState(existing?.fullName ?? "");
  const [mobile, setMobile] = useState(existing?.mobile ?? "");
  const [landline, setLandline] = useState(existing?.landline ?? "");
  const [nationalCode, setNationalCode] = useState(existing?.nationalCode ?? "");
  const [province, setProvince] = useState(existing?.province ?? "مرکزی");
  const [city, setCity] = useState(existing?.city ?? "اراک");
  const [address, setAddress] = useState(existing?.address ?? "");
  const [initialBalance, setInitialBalance] = useState(
    existing ? String(existing.balance) : "0",
  );
  const [balanceType, setBalanceType] = useState<InStoreBalanceType>(
    existing?.balanceType === "creditor" ? "creditor" : "debtor",
  );
  const [note, setNote] = useState(existing?.note ?? "");
  const [isActive, setIsActive] = useState(
    existing ? existing.status === "active" : true,
  );
  const [group, setGroup] = useState(existing?.group ?? "مشتری حضوری");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [errorSummary, setErrorSummary] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const clearError = (field: string) => {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
    if (errorSummary) setErrorSummary(null);
  };

  const canonicalPreview = toCanonicalMobile(mobile);
  const duplicateCustomer =
    !isEdit && canonicalPreview ? findUnifiedCustomerByMobile(canonicalPreview) : null;

  const handleSubmit = async () => {
    const nextErrors = validateRequiredFields([
      { field: "fullName", label: "نام و نام خانوادگی", value: fullName },
      { field: "mobile", label: "شماره همراه", value: mobile },
    ]);

    const canonicalMobile = toCanonicalMobile(mobile);
    if (mobile.trim() && !canonicalMobile) {
      nextErrors.mobile = "شماره همراه معتبر نیست (مثال: ۰۹۱۲۱۲۳۴۵۶۷).";
    }

    const cleanNational = toEnglishDigits(nationalCode).replace(/\D/g, "");
    if (nationalCode.trim() && !isValidIranianNationalCode(cleanNational)) {
      nextErrors.nationalCode = "کد ملی واردشده معتبر نیست (باید ۱۰ رقم با رقم کنترل صحیح باشد).";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setErrorSummary("لطفاً فیلدهای اجباری و فرمت اطلاعات را بررسی کنید.");
      return false;
    }

    if (!isEdit && duplicateCustomer) {
      setErrorSummary(
        `این مشتری با نام «${duplicateCustomer.fullName}» از قبل در سیستم ثبت شده است.`,
      );
      return false;
    }

    setErrorSummary(null);
    setIsSaving(true);
    await new Promise((resolve) => window.setTimeout(resolve, 300));

    const numericBalance = parseDigits(initialBalance);
    const saved: InStoreCustomer = {
      id: existing?.id ?? `ic-${Date.now().toString(36)}`,
      fullName: fullName.trim(),
      mobile: canonicalMobile ?? mobile.trim(),
      landline: landline.trim(),
      nationalCode: cleanNational,
      province: province.trim(),
      city: city.trim(),
      address: address.trim(),
      group,
      balance: numericBalance,
      balanceType: numericBalance === 0 ? "settled" : balanceType,
      status: isActive ? "active" : "inactive",
      note: note.trim(),
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    };

    upsertUnifiedCustomerByMobile({
      fullName: saved.fullName,
      mobile: saved.mobile,
      channel: "in_store",
      landline: saved.landline,
      nationalCode: saved.nationalCode,
      province: saved.province,
      city: saved.city,
      address: saved.address,
    });
    onPersist(saved);
    setIsSaving(false);
    return isEdit
      ? `اطلاعات «${saved.fullName}» به‌روزرسانی شد.`
      : `مشتری «${saved.fullName}» با موفقیت ثبت شد.`;
  };

  return (
    <InStoreFormPage
      formId="in-store-customer-form"
      title="ثبت و ویرایش مشتری"
      subtitle="مدیریت مشخصات هویتی، اطلاعات تماس و حساب مشتری حضوری"
      breadcrumbItems={[
        { label: "مشتریان", href: "/in-store/customers" },
        { label: "اطلاعات مشتری" },
      ]}
      saveLabel="ذخیره مشتری"
      cancelHref={
        existing ? `/in-store/customers/${existing.id}` : "/in-store/customers"
      }
      isSaving={isSaving}
      errorSummary={errorSummary}
      onSubmit={handleSubmit}
      mainContent={
        <>
          {duplicateCustomer && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-warning-text/20 bg-warning-soft px-4 py-3 text-xs font-bold text-warning-text">
              <span>
                این مشتری از قبل در سیستم یکتا ثبت شده است ({duplicateCustomer.fullName}).
              </span>
              <Link
                href={`/in-store/customers/${duplicateCustomer.id}`}
                className="underline hover:text-brand-dark"
              >
                مشاهده‌ی پرونده
              </Link>
            </div>
          )}
          <AdminCard title="مشخصات مشتری">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField
                id="ic-fullname"
                label="نام و نام خانوادگی"
                required
                placeholder="مثال: علی محمدی"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  clearError("fullName");
                }}
                error={errors.fullName}
                className="sm:col-span-2"
              />

              <TextField
                id="ic-mobile"
                label="شماره همراه"
                required
                dir="ltr"
                inputMode="tel"
                placeholder="09121234567"
                value={mobile}
                onChange={(e) => {
                  setMobile(e.target.value);
                  clearError("mobile");
                }}
                error={errors.mobile}
                className="[&_input]:text-start [&_input]:tabular-nums"
              />

              <TextField
                id="ic-landline"
                label="شماره تماس ثابت"
                dir="ltr"
                inputMode="tel"
                placeholder="08632241122"
                value={landline}
                onChange={(e) => setLandline(e.target.value)}
                className="[&_input]:text-start [&_input]:tabular-nums"
              />

              <TextField
                id="ic-national-code"
                label="کد ملی"
                dir="ltr"
                inputMode="numeric"
                maxLength={10}
                placeholder="0530123456"
                value={nationalCode}
                onChange={(e) => {
                  setNationalCode(e.target.value);
                  clearError("nationalCode");
                }}
                error={errors.nationalCode}
                className="sm:col-span-2 [&_input]:text-start [&_input]:font-mono [&_input]:tabular-nums"
              />

              <TextField
                id="ic-province"
                label="استان"
                placeholder="مرکزی"
                value={province}
                onChange={(e) => setProvince(e.target.value)}
              />

              <TextField
                id="ic-city"
                label="شهر"
                placeholder="اراک"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />

              <TextAreaField
                id="ic-address"
                label="نشانی کامل"
                rows={3}
                placeholder="خیابان، کوچه، پلاک…"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="sm:col-span-2"
              />
            </div>
          </AdminCard>

          <AdminCard title="حساب مشتری">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField
                id="ic-balance"
                label="مانده اولیه (تومان)"
                dir="ltr"
                inputMode="numeric"
                value={initialBalance}
                onChange={(e) => setInitialBalance(e.target.value)}
                className="[&_input]:text-start [&_input]:tabular-nums"
              />

              <SelectField
                id="ic-balance-type"
                label="نوع مانده"
                value={balanceType}
                onChange={(e) =>
                  setBalanceType(e.target.value as InStoreBalanceType)
                }
              >
                <option value="debtor">بدهکار</option>
                <option value="creditor">بستانکار</option>
              </SelectField>

              <TextAreaField
                id="ic-note"
                label="یادداشت مشتری"
                rows={3}
                placeholder="توضیحات دلخواه درباره سابقه یا شرایط حساب مشتری…"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="sm:col-span-2"
              />

              <div className="sm:col-span-2 rounded-2xl border border-border-subtle bg-background/60 px-4 py-3">
                <CheckboxField
                  id="ic-active"
                  label="حساب مشتری فعال باشد"
                  checked={isActive}
                  onChange={setIsActive}
                />
              </div>
            </div>
          </AdminCard>
        </>
      }
      sideContent={
        <>
          <AdminCard title="خلاصه مشتری">
            <div className="flex flex-col gap-4">
              <p className="text-xs leading-6 text-text-muted">
                پس از ثبت مشتری، سوابق فاکتورها، چک‌ها و پرداخت‌ها در حساب او نمایش داده می‌شوند.
              </p>

              <SelectField
                id="ic-group"
                label="گروه مشتری"
                value={group}
                onChange={(e) => setGroup(e.target.value)}
              >
                <option value="مشتری حضوری">مشتری حضوری</option>
                <option value="خریدار عمده">خریدار عمده</option>
                <option value="رستوران و کترینگ">رستوران و کترینگ</option>
              </SelectField>
            </div>
          </AdminCard>

          <AdminCard title="نکته">
            <div className="flex items-start gap-2.5 rounded-2xl bg-surface-light p-3.5 text-xs leading-6 text-brand-dark">
              <InfoIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary" />
              <p>
                شماره همراه برای یافتن سریع مشتری در هنگام ثبت فروش استفاده می‌شود.
              </p>
            </div>
          </AdminCard>
        </>
      }
    />
  );
}
