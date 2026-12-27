"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeftIcon } from "@/components/icons";
import {
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/admin/ui/fields";
import {
  AdminFormPage,
  AdminFormSection,
  validateRequiredFields,
} from "@/components/admin/ui/form-page";
import { AdminEmptyState } from "@/components/admin/ui/states";
import { StatusBadge } from "@/components/admin/ui/status-badge";
import { Button } from "@/components/ui/button";
import type { AdminCustomer, AdminCustomerStatus } from "@/lib/admin/crm-types";
import {
  createAdminCustomer,
  updateAdminCustomer,
  useAdminCustomers,
} from "@/lib/admin/customers-store";
import { toEnglishDigits } from "@/lib/admin/format";
import { useCan } from "@/lib/admin/use-permissions";
import { validateEmail } from "@/lib/auth";
import Link from "next/link";
import { findUnifiedCustomerById, findUnifiedCustomerByMobile, upsertUnifiedCustomerByMobile } from "@/lib/customers/unified-store";
import { toCanonicalMobile } from "@/lib/mobile";

export interface AdminCustomerFormProps {
  mode: "create" | "edit";
  customerId?: string;
}

/**
 * Shared create/edit customer form built on Stage 1 `AdminFormPage`.
 */
export function AdminCustomerForm({ mode, customerId }: AdminCustomerFormProps) {
  const router = useRouter();
  const { customers, ready } = useAdminCustomers();
  const canSave = useCan(mode === "create" ? "customers.create" : "customers.edit");

  const existing =
    mode === "edit" && customerId
      ? customers.find((item) => item.id === customerId) ??
        // Old links may carry the POS Party id of a shared customer;
        // resolve it through the unified record's mobile.
        (() => {
          const unified = findUnifiedCustomerById(customerId);
          return unified
            ? customers.find(
                (item) =>
                  (toCanonicalMobile(item.mobile) ?? item.mobile) ===
                  unified.mobile,
              ) ?? null
            : null;
        })()
      : null;

  if (mode === "edit" && ready && !existing) {
    return (
      <div className="rounded-[24px] border border-border-subtle bg-surface-card p-6 shadow-card">
        <AdminEmptyState
          title="مشتری مورد نظر پیدا نشد"
          description="ممکن است این حساب حذف شده باشد یا شناسه آن معتبر نباشد."
          action={
            <Button
              href="/admin/customers"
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
      key={existing?.id ?? "new-customer"}
      mode={mode}
      existingCustomer={existing}
      canSave={canSave}
      onDone={(targetId) =>
        router.push(targetId ? `/admin/customers/${targetId}` : "/admin/customers")
      }
    />
  );
}

function CustomerFormInner({
  mode,
  existingCustomer,
  canSave,
  onDone,
}: {
  mode: "create" | "edit";
  existingCustomer: AdminCustomer | null;
  canSave: boolean;
  onDone: (targetId?: string) => void;
}) {
  const isEdit = mode === "edit" && Boolean(existingCustomer);

  const [fullName, setFullName] = useState(existingCustomer?.fullName ?? "");
  const [mobile, setMobile] = useState(existingCustomer?.mobile ?? "");
  const [email, setEmail] = useState(existingCustomer?.email ?? "");
  const [status, setStatus] = useState<AdminCustomerStatus>(
    existingCustomer?.status ?? "active",
  );
  const [province, setProvince] = useState(existingCustomer?.address.province ?? "");
  const [city, setCity] = useState(existingCustomer?.address.city ?? "");
  const [street, setStreet] = useState(existingCustomer?.address.street ?? "");
  const [postalCode, setPostalCode] = useState(
    existingCustomer?.address.postalCode ?? "",
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [errorSummary, setErrorSummary] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const clearFieldError = (field: string) => {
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
      { field: "province", label: "استان", value: province },
      { field: "city", label: "شهر", value: city },
      { field: "street", label: "خیابان و نشانی", value: street },
    ]);

    const canonicalMobile = toCanonicalMobile(mobile);
    if (mobile.trim() && !canonicalMobile) {
      nextErrors.mobile = "شماره همراه معتبر نیست (مثال: ۰۹۱۲۱۲۳۴۵۶۷).";
    }

    const emailError = validateEmail(email);
    if (emailError) {
      nextErrors.email = emailError;
    }

    const normalizedPostal = toEnglishDigits(postalCode).replace(/\D/g, "");
    if (postalCode.trim() && normalizedPostal.length !== 10) {
      nextErrors.postalCode = "کد پستی باید دقیقاً ۱۰ رقم باشد.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setErrorSummary("لطفاً فیلدهای اجباری و فرمت اطلاعات را بررسی کنید.");
      return false;
    }

    if (!isEdit && duplicateCustomer) {
      setErrorSummary(
        `این مشتری با نام «${duplicateCustomer.fullName}» از قبل در سیستم یکتا ثبت شده است.`,
      );
      return false;
    }

    setIsSaving(true);
    setErrorSummary(null);

    await new Promise((resolve) => window.setTimeout(resolve, 350));

    const payload = {
      fullName,
      mobile: canonicalMobile ?? mobile,
      email,
      status,
      province,
      city,
      street,
      postalCode: normalizedPostal,
    };

    if (isEdit && existingCustomer) {
      updateAdminCustomer(existingCustomer.id, payload);
      upsertUnifiedCustomerByMobile({
        fullName: payload.fullName,
        mobile: payload.mobile,
        channel: "online",
        email: payload.email,
        province: payload.province,
        city: payload.city,
        address: payload.street,
        postalCode: payload.postalCode,
      });
      setIsSaving(false);
      onDone(existingCustomer.id);
      return `اطلاعات «${fullName.trim()}» با موفقیت ویرایش شد.`;
    }

    const created = createAdminCustomer(payload);
    upsertUnifiedCustomerByMobile({
      fullName: payload.fullName,
      mobile: payload.mobile,
      channel: "online",
      email: payload.email,
      province: payload.province,
      city: payload.city,
      address: payload.street,
      postalCode: payload.postalCode,
    });
    setIsSaving(false);
    onDone(created.id);
    return `مشتری «${fullName.trim()}» با موفقیت ثبت شد.`;
  };

  const breadcrumbItems = isEdit && existingCustomer
    ? [
        { label: "داشبورد", href: "/admin" },
        { label: "مشتریان", href: "/admin/customers" },
        { label: existingCustomer.fullName, href: `/admin/customers/${existingCustomer.id}` },
        { label: "ویرایش" },
      ]
    : [
        { label: "داشبورد", href: "/admin" },
        { label: "مشتریان", href: "/admin/customers" },
        { label: "مشتری جدید" },
      ];

  return (
    <AdminFormPage
      formId="admin-customer-form"
      title={isEdit ? "ویرایش اطلاعات مشتری" : "افزودن مشتری جدید"}
      subtitle={
        isEdit
          ? "اطلاعات تماس، وضعیت حساب و نشانی پیش‌فرض مشتری را به‌روزرسانی کنید."
          : "اطلاعات هویتی و نشانی ارسال مشتری جدید را ثبت کنید."
      }
      breadcrumbItems={breadcrumbItems}
      saveLabel={isEdit ? "ذخیره تغییرات" : "ذخیره مشتری"}
      isSaving={isSaving}
      canSave={canSave}
      errorSummary={errorSummary}
      onSubmit={handleSubmit}
      secondaryAction={
        <Button
          href={isEdit && existingCustomer ? `/admin/customers/${existingCustomer.id}` : "/admin/customers"}
          variant="outline"
          size="md"
          endIcon={<ArrowLeftIcon className="h-4 w-4" />}
        >
          انصراف
        </Button>
      }
      mainContent={
        <>
          {duplicateCustomer && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-warning-text/20 bg-warning-soft px-4 py-3 text-xs font-bold text-warning-text">
              <span>
                این مشتری از قبل در سیستم یکتا ثبت شده است ({duplicateCustomer.fullName}).
              </span>
              <Link
                href={`/admin/customers/${duplicateCustomer.id}`}
                className="underline hover:text-brand-dark"
              >
                مشاهده‌ی پرونده
              </Link>
            </div>
          )}
          <AdminFormSection
            title="اطلاعات هویتی و تماس"
            subtitle="نام کامل، شماره همراه و ایمیل مشتری"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField
                id="customer-fullname"
                label="نام و نام خانوادگی"
                required
                placeholder="مثال: سارا رضایی"
                value={fullName}
                onChange={(event) => {
                  setFullName(event.target.value);
                  clearFieldError("fullName");
                }}
                error={errors.fullName}
                className="sm:col-span-2"
              />

              <TextField
                id="customer-mobile"
                label="شماره همراه"
                required
                dir="ltr"
                inputMode="tel"
                placeholder="09123456789"
                value={mobile}
                onChange={(event) => {
                  setMobile(event.target.value);
                  clearFieldError("mobile");
                }}
                error={errors.mobile}
                className="[&_input]:text-start [&_input]:tabular-nums"
              />

              <TextField
                id="customer-email"
                label="ایمیل (اختیاری)"
                dir="ltr"
                type="email"
                inputMode="email"
                placeholder="name@example.com"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  clearFieldError("email");
                }}
                error={errors.email}
                className="[&_input]:text-start"
              />
            </div>
          </AdminFormSection>

          <AdminFormSection
            title="آدرس پیش‌فرض"
            subtitle="نشانی پیش‌فرض برای ارسال سفارش‌های مشتری"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField
                id="customer-province"
                label="استان"
                required
                placeholder="مثال: تهران"
                value={province}
                onChange={(event) => {
                  setProvince(event.target.value);
                  clearFieldError("province");
                }}
                error={errors.province}
              />

              <TextField
                id="customer-city"
                label="شهر"
                required
                placeholder="مثال: تهران"
                value={city}
                onChange={(event) => {
                  setCity(event.target.value);
                  clearFieldError("city");
                }}
                error={errors.city}
              />

              <TextAreaField
                id="customer-street"
                label="خیابان و نشانی کامل"
                required
                rows={3}
                placeholder="خیابان، کوچه، پلاک، واحد…"
                value={street}
                onChange={(event) => {
                  setStreet(event.target.value);
                  clearFieldError("street");
                }}
                error={errors.street}
                className="sm:col-span-2"
              />

              <TextField
                id="customer-postal"
                label="کد پستی (اختیاری)"
                dir="ltr"
                inputMode="numeric"
                maxLength={10}
                placeholder="1934512345"
                value={postalCode}
                onChange={(event) => {
                  setPostalCode(event.target.value);
                  clearFieldError("postalCode");
                }}
                error={errors.postalCode}
                className="[&_input]:text-start [&_input]:font-mono [&_input]:tabular-nums"
              />
            </div>
          </AdminFormSection>
        </>
      }
      sideContent={
        <AdminFormSection
          title="وضعیت حساب"
          action={<StatusBadge status={status} size="xs" />}
        >
          <SelectField
            id="customer-status"
            label="وضعیت فعلی"
            value={status}
            onChange={(event) => setStatus(event.target.value as AdminCustomerStatus)}
          >
            <option value="active">فعال</option>
            <option value="inactive">غیرفعال</option>
            <option value="blocked">مسدود شده</option>
          </SelectField>
        </AdminFormSection>
      }
    />
  );
}
