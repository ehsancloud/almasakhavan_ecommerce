"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeftIcon } from "@/components/icons";
import {
  CheckboxField,
  SelectField,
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
import {
  createAdminDiscount,
  DISCOUNT_TYPE_OPTIONS,
  updateAdminDiscount,
  useAdminDiscounts,
} from "@/lib/admin/discounts-store";
import { toEnglishDigits, toPersianDigits } from "@/lib/admin/format";
import type {
  AdminDiscount,
  AdminDiscountStatus,
  AdminDiscountType,
} from "@/lib/admin/stage4-types";
import { useCan } from "@/lib/admin/use-permissions";

function parseDigits(value: string): number {
  const cleaned = toEnglishDigits(value).replace(/[^\d]/g, "");
  return cleaned ? Number.parseInt(cleaned, 10) : 0;
}

export interface AdminDiscountFormProps {
  mode: "create" | "edit";
  discountId?: string;
}

/**
 * Shared create/edit discount form built on Stage 1 `AdminFormPage`.
 */
export function AdminDiscountForm({ mode, discountId }: AdminDiscountFormProps) {
  const router = useRouter();
  const { discounts, ready } = useAdminDiscounts();
  const canSave = useCan(mode === "create" ? "discounts.create" : "discounts.edit");

  const existing =
    mode === "edit" && discountId
      ? discounts.find((item) => item.id === discountId) ?? null
      : null;

  if (mode === "edit" && ready && !existing) {
    return (
      <div className="rounded-[24px] border border-border-subtle bg-surface-card p-6 shadow-card">
        <AdminEmptyState
          title="کد تخفیف مورد نظر پیدا نشد"
          description="ممکن است این کد حذف شده باشد یا شناسه آن معتبر نباشد."
          action={
            <Button
              href="/admin/discounts"
              size="sm"
              endIcon={<ArrowLeftIcon className="h-3.5 w-3.5" />}
            >
              بازگشت به تخفیف‌ها
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <DiscountFormInner
      key={existing?.id ?? "new-discount"}
      mode={mode}
      existingDiscount={existing}
      discounts={discounts}
      canSave={canSave}
      onDone={() => router.push("/admin/discounts")}
    />
  );
}

function DiscountFormInner({
  mode,
  existingDiscount,
  discounts,
  canSave,
  onDone,
}: {
  mode: "create" | "edit";
  existingDiscount: AdminDiscount | null;
  discounts: AdminDiscount[];
  canSave: boolean;
  onDone: () => void;
}) {
  const isEdit = mode === "edit" && Boolean(existingDiscount);

  const [title, setTitle] = useState(existingDiscount?.title ?? "");
  const [code, setCode] = useState(existingDiscount?.code ?? "");
  const [type, setType] = useState<AdminDiscountType>(
    existingDiscount?.type ?? "percentage",
  );
  const [value, setValue] = useState(
    existingDiscount ? String(existingDiscount.value) : "10",
  );
  const [minOrderAmount, setMinOrderAmount] = useState(
    existingDiscount ? String(existingDiscount.minOrderAmount) : "0",
  );
  const [usageLimit, setUsageLimit] = useState(
    existingDiscount?.usageLimit ? String(existingDiscount.usageLimit) : "",
  );
  const [startDate, setStartDate] = useState(
    existingDiscount?.startDate ?? "۱۴۰۴/۰۹/۲۵",
  );
  const [endDate, setEndDate] = useState(
    existingDiscount?.endDate ?? "۱۴۰۴/۱۲/۲۹",
  );
  const [oncePerCustomer, setOncePerCustomer] = useState(
    existingDiscount?.oncePerCustomer ?? true,
  );
  const [status, setStatus] = useState<AdminDiscountStatus>(
    existingDiscount?.status ?? "active",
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

  const handleSubmit = async () => {
    const rules = [
      { field: "title", label: "عنوان تخفیف", value: title },
      { field: "code", label: "کد تخفیف", value: code },
      { field: "startDate", label: "تاریخ شروع", value: startDate },
      { field: "endDate", label: "تاریخ پایان", value: endDate },
    ];
    if (type !== "free_shipping") {
      rules.push({ field: "value", label: "مقدار تخفیف", value });
    }
    const nextErrors = validateRequiredFields(rules);

    const normalizedCode = code.trim().toUpperCase();
    if (code.trim() && !/^[A-Z0-9_-]{3,20}$/.test(normalizedCode)) {
      nextErrors.code = "کد باید بین ۳ تا ۲۰ کاراکتر انگلیسی/عدد باشد.";
    }
    const duplicate = discounts.find(
      (item) =>
        item.code.toUpperCase() === normalizedCode &&
        item.id !== existingDiscount?.id,
    );
    if (!nextErrors.code && duplicate) {
      nextErrors.code = "این کد تخفیف قبلاً ثبت شده است.";
    }

    const numericValue = parseDigits(value);
    if (type === "percentage" && (numericValue < 1 || numericValue > 100)) {
      nextErrors.value = "درصد تخفیف باید بین ۱ تا ۱۰۰ باشد.";
    }
    if (type === "fixed" && numericValue <= 0) {
      nextErrors.value = "مبلغ تخفیف باید عدد مثبت باشد.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setErrorSummary("لطفاً فیلدهای اجباری و خطاهای فرم تخفیف را اصلاح کنید.");
      return false;
    }

    setIsSaving(true);
    setErrorSummary(null);
    await new Promise((resolve) => window.setTimeout(resolve, 350));

    const payload = {
      title,
      code: normalizedCode,
      type,
      value: type === "free_shipping" ? 0 : numericValue,
      minOrderAmount: parseDigits(minOrderAmount),
      usageLimit: usageLimit.trim() ? parseDigits(usageLimit) || null : null,
      startDate: toPersianDigits(startDate.trim()),
      endDate: toPersianDigits(endDate.trim()),
      oncePerCustomer,
      status,
    };

    if (isEdit && existingDiscount) {
      updateAdminDiscount(existingDiscount.id, payload);
      setIsSaving(false);
      onDone();
      return `کد تخفیف «${normalizedCode}» با موفقیت ویرایش شد.`;
    }

    createAdminDiscount(payload);
    setIsSaving(false);
    onDone();
    return `کد تخفیف «${normalizedCode}» با موفقیت ایجاد شد.`;
  };

  const breadcrumbItems = isEdit && existingDiscount
    ? [
        { label: "داشبورد", href: "/admin" },
        { label: "تخفیف‌ها", href: "/admin/discounts" },
        { label: existingDiscount.code },
        { label: "ویرایش" },
      ]
    : [
        { label: "داشبورد", href: "/admin" },
        { label: "تخفیف‌ها", href: "/admin/discounts" },
        { label: "ایجاد کد تخفیف" },
      ];

  return (
    <AdminFormPage
      formId="admin-discount-form"
      title={isEdit ? "ویرایش کد تخفیف" : "ایجاد کد تخفیف"}
      subtitle={
        isEdit
          ? "مشخصات، بازه‌ی اعتبار و محدودیت‌های کد تخفیف را ویرایش کنید."
          : "یک کد تخفیف جدید یا پیشنهاد ارسال رایگان برای مشتریان تعریف کنید."
      }
      breadcrumbItems={breadcrumbItems}
      saveLabel={isEdit ? "ذخیره تغییرات" : "ذخیره کد تخفیف"}
      isSaving={isSaving}
      canSave={canSave}
      errorSummary={errorSummary}
      onSubmit={handleSubmit}
      secondaryAction={
        <Button
          href="/admin/discounts"
          variant="outline"
          size="md"
          endIcon={<ArrowLeftIcon className="h-4 w-4" />}
        >
          انصراف
        </Button>
      }
      mainContent={
        <>
          <AdminFormSection
            title="مشخصات تخفیف"
            subtitle="عنوان نمایشی، کد، نوع محاسبه و سقف استفاده"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField
                id="discount-title"
                label="عنوان"
                required
                placeholder="مثال: خرید اول"
                value={title}
                onChange={(event) => {
                  setTitle(event.target.value);
                  clearFieldError("title");
                }}
                error={errors.title}
              />

              <TextField
                id="discount-code"
                label="کد"
                required
                dir="ltr"
                placeholder="FIRST10"
                value={code}
                onChange={(event) => {
                  setCode(event.target.value.toUpperCase());
                  clearFieldError("code");
                }}
                error={errors.code}
                className="[&_input]:text-start [&_input]:font-mono"
              />

              <SelectField
                id="discount-type"
                label="نوع تخفیف"
                value={type}
                onChange={(event) => {
                  setType(event.target.value as AdminDiscountType);
                  clearFieldError("value");
                }}
              >
                {DISCOUNT_TYPE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </SelectField>

              <TextField
                id="discount-value"
                label={type === "percentage" ? "مقدار (درصد)" : "مقدار (تومان)"}
                required={type !== "free_shipping"}
                disabled={type === "free_shipping"}
                dir="ltr"
                inputMode="numeric"
                placeholder={type === "percentage" ? "10" : "100000"}
                value={type === "free_shipping" ? "0" : value}
                onChange={(event) => {
                  setValue(event.target.value);
                  clearFieldError("value");
                }}
                error={errors.value}
                className="[&_input]:text-start [&_input]:tabular-nums"
              />

              <TextField
                id="discount-min-order"
                label="حداقل مبلغ سفارش (تومان)"
                dir="ltr"
                inputMode="numeric"
                placeholder="300000"
                value={minOrderAmount}
                onChange={(event) => setMinOrderAmount(event.target.value)}
                className="[&_input]:text-start [&_input]:tabular-nums"
              />

              <TextField
                id="discount-limit"
                label="سقف استفاده"
                dir="ltr"
                inputMode="numeric"
                placeholder="500"
                hint="در صورت خالی بودن، نامحدود در نظر گرفته می‌شود."
                value={usageLimit}
                onChange={(event) => setUsageLimit(event.target.value)}
                className="[&_input]:text-start [&_input]:tabular-nums"
              />
            </div>
          </AdminFormSection>

          <AdminFormSection
            title="زمان‌بندی و محدودیت‌ها"
            subtitle="بازه زمانی اعتبار به تاریخ شمسی و قانون استفاده برای هر مشتری"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField
                id="discount-start"
                label="تاریخ شروع"
                required
                placeholder="۱۴۰۴/۰۹/۰۱"
                value={startDate}
                onChange={(event) => {
                  setStartDate(event.target.value);
                  clearFieldError("startDate");
                }}
                error={errors.startDate}
                className="[&_input]:tabular-nums"
              />

              <TextField
                id="discount-end"
                label="تاریخ پایان"
                required
                placeholder="۱۴۰۴/۱۲/۲۹"
                value={endDate}
                onChange={(event) => {
                  setEndDate(event.target.value);
                  clearFieldError("endDate");
                }}
                error={errors.endDate}
                className="[&_input]:tabular-nums"
              />

              <div className="sm:col-span-2 rounded-2xl border border-border-subtle bg-background/60 px-4 py-3">
                <CheckboxField
                  id="discount-once"
                  label="تخفیف فقط یک بار برای هر مشتری قابل استفاده باشد"
                  checked={oncePerCustomer}
                  onChange={setOncePerCustomer}
                />
              </div>
            </div>
          </AdminFormSection>
        </>
      }
      sideContent={
        <AdminFormSection
          title="وضعیت تخفیف"
          action={<StatusBadge status={status} size="xs" />}
        >
          <SelectField
            id="discount-status"
            label="وضعیت فعلی"
            value={status}
            onChange={(event) =>
              setStatus(event.target.value as AdminDiscountStatus)
            }
          >
            <option value="active">فعال</option>
            <option value="inactive">غیرفعال</option>
            <option value="expired">منقضی شده</option>
          </SelectField>
        </AdminFormSection>
      }
    />
  );
}
