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
import type { AdminCategory, AdminCategoryStatus } from "@/lib/admin/catalog-types";
import {
  createAdminCategory,
  updateAdminCategory,
  useAdminCategories,
} from "@/lib/admin/categories-store";
import { useCan } from "@/lib/admin/use-permissions";

export interface AdminCategoryFormProps {
  mode: "create" | "edit";
  categoryId?: string;
}

/**
 * Shared create/edit category form built on Stage 1 `AdminFormPage`.
 */
export function AdminCategoryForm({ mode, categoryId }: AdminCategoryFormProps) {
  const router = useRouter();
  const { categories, ready } = useAdminCategories();
  const canSave = useCan(mode === "create" ? "categories.create" : "categories.edit");

  const existing =
    mode === "edit" && categoryId
      ? categories.find((item) => item.id === categoryId) ?? null
      : null;

  if (mode === "edit" && ready && !existing) {
    return (
      <div className="rounded-[24px] border border-border-subtle bg-surface-card p-6 shadow-card">
        <AdminEmptyState
          title="دسته‌بندی مورد نظر پیدا نشد"
          description="ممکن است این دسته‌بندی حذف شده باشد یا شناسه آن معتبر نباشد."
          action={
            <Button
              href="/admin/categories"
              size="sm"
              endIcon={<ArrowLeftIcon className="h-3.5 w-3.5" />}
            >
              بازگشت به دسته‌بندی‌ها
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <CategoryFormInner
      key={existing?.id ?? "new-category"}
      mode={mode}
      existingCategory={existing}
      categories={categories}
      canSave={canSave}
      onDone={() => router.push("/admin/categories")}
    />
  );
}

function CategoryFormInner({
  mode,
  existingCategory,
  categories,
  canSave,
  onDone,
}: {
  mode: "create" | "edit";
  existingCategory: AdminCategory | null;
  categories: AdminCategory[];
  canSave: boolean;
  onDone: () => void;
}) {
  const isEdit = mode === "edit" && Boolean(existingCategory);

  const [name, setName] = useState(existingCategory?.name ?? "");
  const [slug, setSlug] = useState(existingCategory?.slug ?? "");
  const [status, setStatus] = useState<AdminCategoryStatus>(
    existingCategory?.status ?? "active",
  );
  const [parentId, setParentId] = useState<string>(existingCategory?.parentId ?? "");
  const [description, setDescription] = useState(existingCategory?.description ?? "");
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

  const parentOptions = categories.filter(
    (item) => item.id !== existingCategory?.id,
  );

  const handleSubmit = async () => {
    const nextErrors = validateRequiredFields([
      { field: "name", label: "نام دسته", value: name },
      { field: "slug", label: "نامک", value: slug },
    ]);

    const normalizedSlug = slug.trim().toLowerCase();
    if (slug.trim() && !/^[a-z0-9-]+$/.test(normalizedSlug)) {
      nextErrors.slug = "نامک فقط می‌تواند شامل حروف کوچک انگلیسی، عدد و خط تیره باشد.";
    }

    const duplicate = categories.find(
      (item) =>
        item.slug.toLowerCase() === normalizedSlug &&
        item.id !== existingCategory?.id,
    );
    if (!nextErrors.slug && duplicate) {
      nextErrors.slug = "این نامک قبلاً برای دسته‌بندی دیگری ثبت شده است.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setErrorSummary("لطفاً خطاهای فرم را بررسی و اصلاح کنید.");
      return false;
    }

    setIsSaving(true);
    setErrorSummary(null);

    await new Promise((resolve) => window.setTimeout(resolve, 350));

    const payload = {
      name,
      slug: normalizedSlug,
      status,
      parentId: parentId || null,
      description,
    };

    if (isEdit && existingCategory) {
      updateAdminCategory(existingCategory.id, payload);
      setIsSaving(false);
      onDone();
      return `دسته‌بندی «${name.trim()}» با موفقیت ویرایش شد.`;
    }

    createAdminCategory(payload);
    setIsSaving(false);
    onDone();
    return `دسته‌بندی «${name.trim()}» با موفقیت ایجاد شد.`;
  };

  const breadcrumbItems = isEdit && existingCategory
    ? [
        { label: "داشبورد", href: "/admin" },
        { label: "دسته‌بندی‌ها", href: "/admin/categories" },
        { label: existingCategory.name },
        { label: "ویرایش" },
      ]
    : [
        { label: "داشبورد", href: "/admin" },
        { label: "دسته‌بندی‌ها", href: "/admin/categories" },
        { label: "دسته‌بندی جدید" },
      ];

  return (
    <AdminFormPage
      formId="admin-category-form"
      title={isEdit ? "ویرایش دسته‌بندی" : "دسته‌بندی جدید"}
      subtitle={
        isEdit
          ? "نام، نامک، دسته‌ی والد و وضعیت انتشار دسته‌بندی را به‌روزرسانی کنید."
          : "اطلاعات دسته‌بندی جدید را وارد کنید تا در ساختار فروشگاه قرار گیرد."
      }
      breadcrumbItems={breadcrumbItems}
      saveLabel={isEdit ? "ذخیره تغییرات" : "ذخیره دسته‌بندی"}
      isSaving={isSaving}
      canSave={canSave}
      errorSummary={errorSummary}
      onSubmit={handleSubmit}
      secondaryAction={
        <Button
          href="/admin/categories"
          variant="outline"
          size="md"
          endIcon={<ArrowLeftIcon className="h-4 w-4" />}
        >
          انصراف
        </Button>
      }
      mainContent={
        <AdminFormSection
          title="اطلاعات دسته‌بندی"
          subtitle="نام فارسی، نامک انگلیسی و توضیحات کوتاه دسته"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField
              id="category-name"
              label="نام دسته"
              required
              placeholder="مثال: برنج طارم"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                clearFieldError("name");
              }}
              error={errors.name}
            />

            <TextField
              id="category-slug"
              label="نامک"
              required
              dir="ltr"
              placeholder="tarom"
              hint="مثال: tarom, hashemi, sadri, fajr, smoked"
              value={slug}
              onChange={(event) => {
                setSlug(event.target.value);
                clearFieldError("slug");
              }}
              error={errors.slug}
              className="[&_input]:text-start [&_input]:font-mono"
            />

            <TextAreaField
              id="category-description"
              label="توضیحات کوتاه"
              rows={4}
              placeholder="توضیح مختصر درباره محصولات این دسته (اختیاری)…"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className="sm:col-span-2"
            />
          </div>
        </AdminFormSection>
      }
      sideContent={
        <AdminFormSection
          title="وضعیت و سلسله‌مراتب"
          action={<StatusBadge status={status} size="xs" />}
        >
          <div className="flex flex-col gap-4">
            <SelectField
              id="category-status"
              label="وضعیت"
              value={status}
              onChange={(event) => setStatus(event.target.value as AdminCategoryStatus)}
            >
              <option value="active">فعال</option>
              <option value="inactive">غیرفعال</option>
            </SelectField>

            <SelectField
              id="category-parent"
              label="دسته‌ی والد (اختیاری)"
              value={parentId}
              onChange={(event) => setParentId(event.target.value)}
              hint="در صورت انتخاب، این مورد به‌عنوان زیردسته نمایش داده می‌شود."
            >
              <option value="">بدون والد (دسته‌ی اصلی)</option>
              {parentOptions.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </SelectField>
          </div>
        </AdminFormSection>
      }
    />
  );
}
