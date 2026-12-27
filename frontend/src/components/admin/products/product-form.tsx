"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import {
  ArrowLeftIcon,
  ChevronDownIcon,
  PlusIcon,
  TrashIcon,
} from "@/components/icons";
import {
  CheckboxField,
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/admin/ui/fields";
import {
  AdminFormPage,
  AdminFormSection,
  validateRequiredFields,
} from "@/components/admin/ui/form-page";
import {
  AdminImageUploader,
  AdminMultiImageUploader,
  type AdminGalleryImage,
} from "@/components/admin/ui/image-uploader";
import { AdminEmptyState } from "@/components/admin/ui/states";
import { StatusBadge } from "@/components/admin/ui/status-badge";
import { useToast } from "@/components/admin/ui/toast";
import { Button } from "@/components/ui/button";
import type { ProductVariant } from "@/lib/admin/catalog-types";
import { useAdminCategories } from "@/lib/admin/categories-store";
import { normalizeCategorySlug } from "@/config/categories";
import { IS_LIVE_API } from "@/config/env";
import { isBackendId, syncLiveProductImages } from "@/lib/live-mutations";
import { formatAdminNumber, toEnglishDigits } from "@/lib/admin/format";
import {
  createAdminProduct,
  DEFAULT_LOW_STOCK_THRESHOLD,
  PRODUCT_QUALITY_OPTIONS,
  PRODUCT_UNIT_OPTIONS,
  updateAdminProduct,
  useAdminProducts,
} from "@/lib/admin/products-store";
import { useCan } from "@/lib/admin/use-permissions";
import { isVariantReferenced } from "@/lib/inventory/store";
import { cn } from "@/lib/cn";

/** «۵ کیلوگرم» -> 5000, «۵۰۰ گرم» -> 500; null when the title has no weight. */
function gramsFromVariantLabel(label: string): number | null {
  const text = toEnglishDigits(label).trim();
  const kg = text.match(/^(\d+(?:\.\d+)?)\s*(?:کیلوگرم|کیلو|kg)$/i);
  if (kg) return Math.round(Number(kg[1]) * 1000);
  const g = text.match(/^(\d+(?:\.\d+)?)\s*(?:گرم|g)$/i);
  if (g) return Math.round(Number(g[1]));
  return null;
}

function parseIntDigits(value: string): number {
  const cleaned = toEnglishDigits(value).replace(/[^\d]/g, "");
  return cleaned ? Number.parseInt(cleaned, 10) : 0;
}

interface VariantDraft {
  id: string;
  isNew: boolean;
  sku: string;
  weightLabel: string;
  weightValue: string;
  /** Grams edited by hand: stop auto-syncing them from the title. */
  weightTouched?: boolean;
  price: string;
  originalPrice: string;
  stock: string;
  lowStockThreshold: string;
  active: boolean;
}

function toDraft(variant: ProductVariant): VariantDraft {
  return {
    id: variant.id,
    isNew: false,
    sku: variant.sku,
    weightLabel: variant.weightLabel,
    weightValue: String(variant.weightValue),
    price: String(variant.price),
    originalPrice: variant.originalPrice ? String(variant.originalPrice) : "",
    stock: String(variant.stock),
    lowStockThreshold: String(variant.lowStockThreshold),
    active: variant.active,
  };
}

function createEmptyVariantDraft(index: number): VariantDraft {
  return {
    id: `var-${Date.now().toString(36)}-${index}`,
    isNew: true,
    sku: "",
    weightLabel: "",
    weightValue: "1000",
    price: "",
    originalPrice: "",
    stock: "0",
    lowStockThreshold: String(DEFAULT_LOW_STOCK_THRESHOLD),
    active: true,
  };
}

export interface AdminProductFormProps {
  mode: "create" | "edit";
  productId?: string;
}

/**
 * Shared create/edit variable product form (`D12`, `A05`).
 * Manages `variants[]` inline with read-only stock on existing variants (linking to `/in-store/inventory`)
 * and initial stock entry only for newly added variants.
 */
export function AdminProductForm({ mode, productId }: AdminProductFormProps) {
  const router = useRouter();
  const { products, ready } = useAdminProducts();
  const { categories } = useAdminCategories();
  const canSave = useCan(mode === "create" ? "products.create" : "products.edit");

  const existing =
    mode === "edit" && productId
      ? products.find((item) => item.id === productId) ?? null
      : null;

  if (mode === "edit" && ready && !existing) {
    return (
      <div className="rounded-[24px] border border-border-subtle bg-surface-card p-6 shadow-card">
        <AdminEmptyState
          title="محصول مورد نظر پیدا نشد"
          description="ممکن است این محصول حذف شده باشد یا شناسه آن معتبر نباشد."
          action={
            <Button
              href="/admin/products"
              size="sm"
              endIcon={<ArrowLeftIcon className="h-3.5 w-3.5" />}
            >
              بازگشت به محصولات
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <ProductFormInner
      key={existing?.id ?? "new-product"}
      mode={mode}
      existingProduct={existing}
      categories={categories}
      canSave={canSave}
      onDone={() => router.push("/admin/products")}
    />
  );
}

function ProductFormInner({
  mode,
  existingProduct,
  categories,
  canSave,
  onDone,
}: {
  mode: "create" | "edit";
  existingProduct: ReturnType<typeof useAdminProducts>["products"][number] | null;
  categories: ReturnType<typeof useAdminCategories>["categories"];
  canSave: boolean;
  onDone: () => void;
}) {
  const toast = useToast();
  const isEdit = mode === "edit" && Boolean(existingProduct);

  const [name, setName] = useState(existingProduct?.name ?? "");
  const [categorySlug, setCategorySlug] = useState(
    existingProduct ? normalizeCategorySlug(existingProduct.categorySlug) : "",
  );
  const [slug, setSlug] = useState(existingProduct?.slug ?? "");
  const [description, setDescription] = useState(existingProduct?.description ?? "");
  const [longDescription, setLongDescription] = useState(
    existingProduct?.longDescription ?? "",
  );
  const [descriptionImage, setDescriptionImage] = useState(
    existingProduct?.descriptionImage ?? "",
  );
  const [specRows, setSpecRows] = useState<
    { id: string; key: string; value: string }[]
  >(() =>
    (existingProduct?.specs ?? []).map((row, index) => ({
      id: `spec-${index}`,
      key: row.key,
      value: row.value,
    })),
  );
  const [faqRows, setFaqRows] = useState<
    { id: string; question: string; answer: string }[]
  >(() =>
    (existingProduct?.faqs ?? []).map((row, index) => ({
      id: `faq-${index}`,
      question: row.question,
      answer: row.answer,
    })),
  );
  const [unit, setUnit] = useState(existingProduct?.unit ?? "کیسه");
  const [manageStock, setManageStock] = useState(
    existingProduct ? existingProduct.manageStock : true,
  );
  const [publishStatus, setPublishStatus] = useState<"active" | "draft">(
    existingProduct?.status === "draft" ? "draft" : "active",
  );
  // Ordered gallery; index 0 is the primary image. Existing images are
  // loaded as-is so an edit that doesn't touch them preserves them.
  const [images, setImages] = useState<AdminGalleryImage[]>(() =>
    existingProduct?.images && existingProduct.images.length > 0
      ? existingProduct.images.map((item) => ({ ...item }))
      : existingProduct?.image
        ? [{ url: existingProduct.image, alt: existingProduct.name }]
        : [],
  );
  // Existing product in live mode: image changes persist IMMEDIATELY via
  // the image endpoints (upload/delete/reorder/set-primary), matching the
  // expectation that an attached thumbnail is already saved. Previously
  // they only synced on product Save, so switching tabs lost the upload
  // silently. New products still attach images on create.
  const autoSaveImages =
    isEdit && IS_LIVE_API && Boolean(existingProduct && isBackendId(existingProduct.id));
  const [imageSyncState, setImageSyncState] = useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");
  const syncedImagesRef = useRef<AdminGalleryImage[]>(
    existingProduct?.images?.map((item) => ({ ...item })) ?? [],
  );
  const imageSyncQueueRef = useRef<Promise<void>>(Promise.resolve());
  const handleImagesChange = (next: AdminGalleryImage[]) => {
    setImages(next);
    if (!autoSaveImages || !existingProduct) return;
    // Alt-text-only edits have no backend endpoint; skip no-op syncs.
    const signature = (list: AdminGalleryImage[]) =>
      list.map((item) => `${item.id ?? ""}|${item.url}`).join("\n");
    if (signature(next) === signature(syncedImagesRef.current)) return;
    setImageSyncState("saving");
    imageSyncQueueRef.current = imageSyncQueueRef.current.then(async () => {
      try {
        const saved = await syncLiveProductImages(
          existingProduct.id,
          next,
          syncedImagesRef.current,
          { strict: true },
        );
        syncedImagesRef.current = saved.map((item) => ({ ...item }));
        // Fill in backend ids without clobbering newer local edits.
        setImages((current) =>
          signature(current) === signature(next)
            ? saved.map((item) => ({ ...item }))
            : current.map((item) => {
                const match = saved.find((row) => row.url === item.url);
                return match?.id && !item.id ? { ...item, id: match.id } : item;
              }),
        );
        setImageSyncState("saved");
        toast.success("تصاویر محصول ذخیره شد.");
      } catch {
        setImageSyncState("error");
        toast.error(
          "ذخیره تصاویر ناموفق بود؛ اتصال را بررسی و دوباره تلاش کنید.",
        );
      }
    });
  };
  const [qualityGrade, setQualityGrade] = useState(
    existingProduct?.qualityGrade ?? "درجه یک",
  );
  const [variants, setVariants] = useState<VariantDraft[]>(() =>
    existingProduct && existingProduct.variants.length > 0
      ? existingProduct.variants.map(toDraft)
      : [
          {
            ...createEmptyVariantDraft(1),
            weightLabel: "۱ کیلوگرم",
            weightValue: "1000",
          },
        ],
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

  const updateVariant = (id: string, patch: Partial<VariantDraft>) => {
    setVariants((prev) =>
      prev.map((row) => (row.id === id ? { ...row, ...patch } : row)),
    );
    if (errorSummary) setErrorSummary(null);
  };

  const moveVariant = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= variants.length) return;
    setVariants((prev) => {
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[target];
      copy[target] = temp;
      return copy;
    });
  };

  const removeVariant = (row: VariantDraft) => {
    if (variants.length <= 1) {
      toast.error("حداقل یک واریانت برای محصول الزامی است.");
      return;
    }

    if (
      isEdit &&
      existingProduct &&
      !row.isNew &&
      isVariantReferenced(existingProduct.id, row.id, row.weightLabel)
    ) {
      updateVariant(row.id, { active: false });
      toast.info(
        `واریانت «${row.weightLabel}» در سفارش‌ها یا فاکتورها استفاده شده است و به‌جای حذف، غیرفعال شد.`,
      );
      return;
    }

    setVariants((prev) => prev.filter((item) => item.id !== row.id));
  };

  const handleSubmit = async () => {
    const nextErrors = validateRequiredFields([
      { field: "name", label: "نام محصول", value: name },
      { field: "categorySlug", label: "دسته‌بندی", value: categorySlug },
    ]);

    const activeCount = variants.filter((v) => v.active).length;
    if (activeCount === 0) {
      setErrorSummary("حداقل یک واریانت فعال برای محصول الزامی است.");
      return false;
    }

    const seenSkus = new Set<string>();
    const cleanVariants: ProductVariant[] = [];

    for (let i = 0; i < variants.length; i += 1) {
      const row = variants[i];
      const rowLabel = `واریانت ردیف ${formatAdminNumber(i + 1)}`;
      const weightVal = parseIntDigits(row.weightValue);
      const priceVal = parseIntDigits(row.price);
      const origVal = row.originalPrice.trim() ? parseIntDigits(row.originalPrice) : undefined;
      const skuClean = row.sku.trim().toUpperCase();

      if (!row.weightLabel.trim()) {
        setErrorSummary(`برچسب وزن برای ${rowLabel} الزامی است.`);
        return false;
      }
      if (weightVal <= 0) {
        setErrorSummary(`مقدار عددی وزن برای ${rowLabel} باید مثبت باشد.`);
        return false;
      }
      if (!skuClean) {
        setErrorSummary(`کد SKU برای ${rowLabel} الزامی است.`);
        return false;
      }
      if (seenSkus.has(skuClean)) {
        setErrorSummary(`کد SKU «${skuClean}» تکراری است؛ هر واریانت باید SKU یکتا داشته باشد.`);
        return false;
      }
      seenSkus.add(skuClean);

      if (priceVal <= 0) {
        setErrorSummary(`قیمت فروش برای ${rowLabel} باید عدد مثبت باشد.`);
        return false;
      }
      if (origVal !== undefined && origVal > 0 && origVal < priceVal) {
        setErrorSummary(
          `قیمت قبل از تخفیف برای ${rowLabel} نمی‌تواند کمتر از قیمت فروش باشد.`,
        );
        return false;
      }

      cleanVariants.push({
        id: row.id,
        sku: skuClean,
        weightLabel: row.weightLabel.trim(),
        weightValue: weightVal,
        price: priceVal,
        originalPrice: origVal && origVal > 0 ? origVal : undefined,
        active: row.active,
        stock: parseIntDigits(row.stock),
        lowStockThreshold: Math.max(0, parseIntDigits(row.lowStockThreshold)),
        sortOrder: i,
      });
    }

    const cleanSpecs = specRows
      .map((row) => ({ key: row.key.trim(), value: row.value.trim() }))
      .filter((row) => row.key || row.value);
    if (cleanSpecs.some((row) => !row.key || !row.value)) {
      setErrorSummary("هر ویژگی باید عنوان و مقدار داشته باشد؛ ردیف ناقص را کامل یا حذف کنید.");
      return false;
    }

    const cleanFaqs = faqRows
      .map((row) => ({ question: row.question.trim(), answer: row.answer.trim() }))
      .filter((row) => row.question || row.answer);
    if (cleanFaqs.some((row) => !row.question || !row.answer)) {
      setErrorSummary("هر سوال متداول باید پرسش و پاسخ داشته باشد؛ ردیف ناقص را کامل یا حذف کنید.");
      return false;
    }
    if (cleanFaqs.length > 20) {
      setErrorSummary("حداکثر ۲۰ سوال متداول برای هر محصول مجاز است.");
      return false;
    }
    if (cleanFaqs.some((row) => row.question.length > 300 || row.answer.length > 2000)) {
      setErrorSummary("سوال متداول بیش از حد طولانی است؛ پرسش حداکثر ۳۰۰ و پاسخ حداکثر ۲۰۰۰ نویسه.");
      return false;
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setErrorSummary("لطفاً فیلدهای اجباری مشخص‌شده را به‌درستی تکمیل کنید.");
      return false;
    }

    setIsSaving(true);
    setErrorSummary(null);

    const selectedCategory = categories.find((cat) => cat.slug === categorySlug);
    const payload = {
      name,
      slug,
      categorySlug,
      description,
      longDescription,
      descriptionImage,
      specs: cleanSpecs,
      faqs: cleanFaqs,
      unit,
      manageStock,
      status: publishStatus,
      image: images[0]?.url ?? "",
      images: images.map((item, index) => ({
        ...item,
        alt: item.alt?.trim() || undefined,
        sortOrder: index,
      })),
      qualityGrade,
      variants: cleanVariants,
    };

    try {
      // Live mode awaits the backend: success toast + navigation only
      // after the server confirms. A failed save (duplicate SKU, network)
      // stays on the form with the server's message instead of showing
      // success and the product vanishing from the list.
      if (isEdit && existingProduct) {
        await updateAdminProduct(existingProduct.id, payload, selectedCategory?.name);
        setIsSaving(false);
        onDone();
        return `محصول «${name.trim()}» و واریانت‌های آن با موفقیت ویرایش شد.`;
      }

      await createAdminProduct(payload, selectedCategory?.name);
      setIsSaving(false);
      onDone();
      return `محصول «${name.trim()}» با ${formatAdminNumber(cleanVariants.length)} واریانت ذخیره شد.`;
    } catch (error) {
      setIsSaving(false);
      const message =
        error instanceof Error && error.message
          ? error.message
          : "ذخیره محصول ناموفق بود؛ اتصال را بررسی و دوباره تلاش کنید.";
      setErrorSummary(message);
      toast.error(message);
      return false;
    }
  };

  const breadcrumbItems =
    isEdit && existingProduct
      ? [
          { label: "داشبورد", href: "/admin" },
          { label: "محصولات", href: "/admin/products" },
          { label: existingProduct.name },
          { label: "ویرایش" },
        ]
      : [
          { label: "داشبورد", href: "/admin" },
          { label: "محصولات", href: "/admin/products" },
          { label: "افزودن محصول" },
        ];

  return (
    <AdminFormPage
      formId="admin-product-form"
      title={isEdit ? "ویرایش محصول" : "افزودن محصول"}
      subtitle={
        isEdit
          ? "اطلاعات پایه و جدول واریانت‌های محصول را مدیریت کنید. موجودی واریانت‌های ثبت‌شده فقط از صفحه‌ی انبار تعدیل می‌شود."
          : "مشخصات محصول جدید را وارد کرده و حداقل یک واریانت فعال تعریف کنید."
      }
      breadcrumbItems={breadcrumbItems}
      saveLabel={isEdit ? "ذخیره تغییرات" : "ذخیره محصول"}
      isSaving={isSaving}
      canSave={canSave}
      errorSummary={errorSummary}
      onSubmit={handleSubmit}
      secondaryAction={
        <Button
          href="/admin/products"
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
            title="اطلاعات اصلی محصول"
            subtitle="عنوان، دسته‌بندی، نامک انگلیسی و توضیحات معرفی محصول"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField
                id="product-name"
                label="نام محصول"
                required
                placeholder="مثال: برنج طارم هاشمی"
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  clearFieldError("name");
                }}
                error={errors.name}
                className="sm:col-span-2"
              />

              <SelectField
                id="product-category"
                label="دسته‌بندی"
                required
                value={categorySlug}
                onChange={(event) => {
                  setCategorySlug(event.target.value);
                  clearFieldError("categorySlug");
                }}
                error={errors.categorySlug}
              >
                <option value="">انتخاب دسته‌بندی…</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.slug}>
                    {category.name}
                  </option>
                ))}
              </SelectField>

              <TextField
                id="product-slug"
                label="نامک"
                dir="ltr"
                placeholder="tarom-hashemi"
                hint="در نشانی صفحه‌ی محصول استفاده می‌شود (حروف انگلیسی و خط تیره)."
                value={slug}
                onChange={(event) => setSlug(event.target.value)}
                className="[&_input]:text-start [&_input]:font-mono"
              />

              <TextAreaField
                id="product-description"
                label="توضیحات"
                rows={4}
                placeholder="ویژگی‌های پخت، عطر، محل برداشت و توضیحات کامل محصول را بنویسید…"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                className="sm:col-span-2"
              />
            </div>
          </AdminFormSection>

          <AdminFormSection
            title="توضیحات کامل محصول"
            subtitle="متن، تصویر و ویژگی‌های تب «توضیحات محصول» و «ویژگی‌ها» در صفحه محصول؛ کاملاً قابل تنظیم"
          >
            <div className="flex flex-col gap-5">
              <TextAreaField
                id="product-long-description"
                label="متن کامل توضیحات"
                rows={8}
                placeholder={"معرفی کامل محصول را بنویسید…\n\nبرای پاراگراف تازه، یک خط خالی بگذارید."}
                hint="هر خط خالی، پاراگراف تازه‌ای در صفحه محصول می‌سازد. خالی بماند، توضیح کوتاه بالا نمایش داده می‌شود."
                value={longDescription}
                onChange={(event) => setLongDescription(event.target.value)}
              />

              <div>
                <p className="mb-2 text-xs font-bold text-text-primary">
                  تصویر توضیحات
                </p>
                <AdminImageUploader
                  value={descriptionImage}
                  onChange={setDescriptionImage}
                  alt={name || "تصویر توضیحات محصول"}
                  addLabel="+ افزودن تصویر توضیحات"
                  changeLabel="تغییر تصویر توضیحات"
                  hint="خالی بماند، تصویر اصلی گالری نمایش داده می‌شود · حداکثر ۵ مگابایت"
                  allowClear
                />
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-text-primary">
                    ویژگی‌ها
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setSpecRows((prev) => [
                        ...prev,
                        { id: `spec-${Date.now().toString(36)}-${prev.length}`, key: "", value: "" },
                      ])
                    }
                    startIcon={<PlusIcon className="h-3.5 w-3.5" />}
                  >
                    افزودن ویژگی
                  </Button>
                </div>
                {specRows.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-border-subtle bg-background/60 px-3.5 py-3 text-[11px] leading-5 text-text-muted">
                    ویژگی‌ای ثبت نشده است؛ در تب «ویژگی‌ها» فقط دسته‌بندی، درجه کیفیت و اوزان بسته‌بندی نمایش داده می‌شود.
                  </p>
                ) : (
                  <div className="flex flex-col gap-2">
                    {specRows.map((row, index) => (
                      <div key={row.id} className="flex items-center gap-2">
                        <div className="flex flex-col gap-0.5">
                          <button
                            type="button"
                            disabled={index === 0}
                            aria-label="انتقال ویژگی به بالا"
                            onClick={() =>
                              setSpecRows((prev) => {
                                const copy = [...prev];
                                [copy[index - 1], copy[index]] = [copy[index], copy[index - 1]];
                                return copy;
                              })
                            }
                            className="flex h-5 w-6 items-center justify-center rounded-md border border-border-subtle bg-background text-text-muted hover:text-brand-dark disabled:opacity-35 cursor-pointer"
                          >
                            <ChevronDownIcon className="h-3 w-3 rotate-180" />
                          </button>
                          <button
                            type="button"
                            disabled={index === specRows.length - 1}
                            aria-label="انتقال ویژگی به پایین"
                            onClick={() =>
                              setSpecRows((prev) => {
                                const copy = [...prev];
                                [copy[index + 1], copy[index]] = [copy[index], copy[index + 1]];
                                return copy;
                              })
                            }
                            className="flex h-5 w-6 items-center justify-center rounded-md border border-border-subtle bg-background text-text-muted hover:text-brand-dark disabled:opacity-35 cursor-pointer"
                          >
                            <ChevronDownIcon className="h-3 w-3" />
                          </button>
                        </div>
                        <input
                          type="text"
                          placeholder="عنوان، مثال: نوع برنج"
                          value={row.key}
                          onChange={(e) =>
                            setSpecRows((prev) =>
                              prev.map((item) =>
                                item.id === row.id ? { ...item, key: e.target.value } : item,
                              ),
                            )
                          }
                          aria-label="عنوان ویژگی"
                          className="h-9 w-36 shrink-0 rounded-xl border border-border-subtle bg-background/60 px-2.5 text-xs font-bold text-text-primary focus:border-brand-primary focus:bg-white focus:outline-none"
                        />
                        <input
                          type="text"
                          placeholder="مقدار، مثال: طارم هاشمی درجه یک"
                          value={row.value}
                          onChange={(e) =>
                            setSpecRows((prev) =>
                              prev.map((item) =>
                                item.id === row.id ? { ...item, value: e.target.value } : item,
                              ),
                            )
                          }
                          aria-label="مقدار ویژگی"
                          className="h-9 min-w-0 flex-1 rounded-xl border border-border-subtle bg-background/60 px-2.5 text-xs text-text-primary focus:border-brand-primary focus:bg-white focus:outline-none"
                        />
                        <button
                          type="button"
                          aria-label="حذف ویژگی"
                          onClick={() =>
                            setSpecRows((prev) => prev.filter((item) => item.id !== row.id))
                          }
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-rose-text transition-colors hover:bg-rose-soft cursor-pointer"
                        >
                          <TrashIcon className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </AdminFormSection>

          <AdminFormSection
            title="سوالات متداول محصول"
            subtitle="پرسش و پاسخ‌های تب «سوالات متداول» صفحه محصول؛ دستی و به ترتیب نمایش. خالی بماند، این تب نمایش داده نمی‌شود"
            action={
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={faqRows.length >= 20}
                onClick={() =>
                  setFaqRows((prev) => [
                    ...prev,
                    { id: `faq-${Date.now().toString(36)}-${prev.length}`, question: "", answer: "" },
                  ])
                }
                startIcon={<PlusIcon className="h-3.5 w-3.5" />}
              >
                افزودن سوال
              </Button>
            }
          >
            {faqRows.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border-subtle bg-background/60 px-3.5 py-3 text-[11px] leading-5 text-text-muted">
                سوالی ثبت نشده است؛ تب «سوالات متداول» در صفحه این محصول نمایش داده نمی‌شود.
              </p>
            ) : (
              <div className="flex flex-col gap-3">
                {faqRows.map((row, index) => (
                  <div key={row.id} className="flex items-start gap-2">
                    <div className="flex flex-col gap-0.5 pt-1">
                      <button
                        type="button"
                        disabled={index === 0}
                        aria-label="انتقال سوال به بالا"
                        onClick={() =>
                          setFaqRows((prev) => {
                            const copy = [...prev];
                            [copy[index - 1], copy[index]] = [copy[index], copy[index - 1]];
                            return copy;
                          })
                        }
                        className="flex h-5 w-6 items-center justify-center rounded-md border border-border-subtle bg-background text-text-muted hover:text-brand-dark disabled:opacity-35 cursor-pointer"
                      >
                        <ChevronDownIcon className="h-3 w-3 rotate-180" />
                      </button>
                      <button
                        type="button"
                        disabled={index === faqRows.length - 1}
                        aria-label="انتقال سوال به پایین"
                        onClick={() =>
                          setFaqRows((prev) => {
                            const copy = [...prev];
                            [copy[index + 1], copy[index]] = [copy[index], copy[index + 1]];
                            return copy;
                          })
                        }
                        className="flex h-5 w-6 items-center justify-center rounded-md border border-border-subtle bg-background text-text-muted hover:text-brand-dark disabled:opacity-35 cursor-pointer"
                      >
                        <ChevronDownIcon className="h-3 w-3" />
                      </button>
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col gap-2">
                      <input
                        type="text"
                        placeholder="پرسش، مثال: شرایط نگهداری این محصول چیست؟"
                        value={row.question}
                        maxLength={300}
                        onChange={(e) =>
                          setFaqRows((prev) =>
                            prev.map((item) =>
                              item.id === row.id ? { ...item, question: e.target.value } : item,
                            ),
                          )
                        }
                        aria-label="پرسش سوال متداول"
                        className="h-9 w-full rounded-xl border border-border-subtle bg-background/60 px-2.5 text-xs font-bold text-text-primary focus:border-brand-primary focus:bg-white focus:outline-none"
                      />
                      <textarea
                        rows={2}
                        placeholder="پاسخ…"
                        value={row.answer}
                        maxLength={2000}
                        onChange={(e) =>
                          setFaqRows((prev) =>
                            prev.map((item) =>
                              item.id === row.id ? { ...item, answer: e.target.value } : item,
                            ),
                          )
                        }
                        aria-label="پاسخ سوال متداول"
                        className="w-full resize-none rounded-xl border border-border-subtle bg-background/60 px-2.5 py-2 text-xs leading-6 text-text-primary focus:border-brand-primary focus:bg-white focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      aria-label="حذف سوال متداول"
                      onClick={() =>
                        setFaqRows((prev) => prev.filter((item) => item.id !== row.id))
                      }
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-rose-text transition-colors hover:bg-rose-soft cursor-pointer"
                    >
                      <TrashIcon className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </AdminFormSection>

          <AdminFormSection
            title="واریانت‌ها (قیمت و موجودی مستقل)"
            subtitle="هر واریانت دارای وزن، کد SKU، قیمت و موجودی مستقل است. برای واریانت‌های قبلی، تغییر موجودی فقط از کاردکس انبار انجام می‌شود."
            action={
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setVariants((prev) => [
                    ...prev,
                    createEmptyVariantDraft(prev.length + 1),
                  ])
                }
                startIcon={<PlusIcon className="h-3.5 w-3.5" />}
              >
                افزودن واریانت
              </Button>
            }
            bodyClassName="p-0 sm:p-0"
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-start text-xs">
                <thead>
                  <tr className="border-b border-border-subtle bg-background/60 text-[11px] text-text-muted">
                    <th scope="col" className="px-3 py-3 text-center font-bold">ترتیب</th>
                    <th scope="col" className="px-3 py-3 text-start font-bold">وزن / مقدار (گرم)</th>
                    <th scope="col" className="px-3 py-3 text-start font-bold">SKU</th>
                    <th scope="col" className="px-3 py-3 text-start font-bold">قیمت (تومان)</th>
                    <th scope="col" className="px-3 py-3 text-start font-bold">قبل تخفیف</th>
                    <th scope="col" className="px-3 py-3 text-start font-bold">موجودی / آستانه</th>
                    <th scope="col" className="px-3 py-3 text-center font-bold">وضعیت</th>
                    <th scope="col" className="px-3 py-3 text-end font-bold">حذف</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {variants.map((row, idx) => (
                    <tr
                      key={row.id}
                      className={cn(
                        "align-top transition-colors",
                        row.active ? "bg-surface-card" : "bg-background/70 opacity-75",
                      )}
                    >
                      <td className="px-2 py-3 text-center">
                        <div className="inline-flex flex-col gap-0.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveVariant(idx, -1)}
                            aria-label="انتقال به بالا"
                            className="flex h-6 w-6 items-center justify-center rounded-md border border-border-subtle bg-background text-text-muted hover:text-brand-dark disabled:opacity-35 cursor-pointer"
                          >
                            <ChevronDownIcon className="h-3.5 w-3.5 rotate-180" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === variants.length - 1}
                            onClick={() => moveVariant(idx, 1)}
                            aria-label="انتقال به پایین"
                            className="flex h-6 w-6 items-center justify-center rounded-md border border-border-subtle bg-background text-text-muted hover:text-brand-dark disabled:opacity-35 cursor-pointer"
                          >
                            <ChevronDownIcon className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>

                      <td className="px-3 py-3">
                        <div className="flex flex-col gap-1.5 min-w-[126px]">
                          <input
                            type="text"
                            placeholder="۵ کیلوگرم"
                            value={row.weightLabel}
                            onChange={(e) => {
                              const weightLabel = e.target.value;
                              // Title is the display label; keep grams in
                              // sync («۵ کیلوگرم» -> 5000) unless the admin
                              // overrode grams by hand. Leaving grams at
                              // 1000 is what made both pills «۱ کیلوگرم».
                              const grams = gramsFromVariantLabel(weightLabel);
                              updateVariant(row.id, {
                                weightLabel,
                                ...(grams && !row.weightTouched
                                  ? { weightValue: String(grams) }
                                  : {}),
                              });
                            }}
                            aria-label="عنوان واریانت"
                            className="h-9 rounded-xl border border-border-subtle bg-background/60 px-2.5 text-xs font-bold text-text-primary focus:border-brand-primary focus:bg-white focus:outline-none"
                          />
                          <input
                            type="text"
                            dir="ltr"
                            inputMode="numeric"
                            placeholder="5000"
                            value={row.weightValue}
                            onChange={(e) =>
                              updateVariant(row.id, {
                                weightValue: e.target.value,
                                weightTouched: true,
                              })
                            }
                            aria-label="مقدار وزن به گرم"
                            className="h-8 rounded-xl border border-border-subtle bg-background/40 px-2.5 text-start text-[11px] tabular-nums text-text-muted focus:border-brand-primary focus:bg-white focus:outline-none"
                          />
                          {(() => {
                            const grams = gramsFromVariantLabel(row.weightLabel);
                            return grams && grams !== parseIntDigits(row.weightValue) ? (
                              <span className="text-[10px] font-bold leading-4 text-warning-text">
                                عنوان با وزن گرم هم‌خوان نیست؛ عنوان نمایش داده می‌شود.
                              </span>
                            ) : null;
                          })()}
                        </div>
                      </td>

                      <td className="px-3 py-3">
                        <input
                          type="text"
                          dir="ltr"
                          placeholder="TRM-5KG"
                          value={row.sku}
                          onChange={(e) =>
                            updateVariant(row.id, { sku: e.target.value })
                          }
                          aria-label="کد SKU"
                          className="h-9 w-[106px] rounded-xl border border-border-subtle bg-background/60 px-2.5 text-start font-mono text-xs uppercase text-text-primary focus:border-brand-primary focus:bg-white focus:outline-none"
                        />
                      </td>

                      <td className="px-3 py-3">
                        <input
                          type="text"
                          dir="ltr"
                          inputMode="numeric"
                          placeholder="331500"
                          value={row.price}
                          onChange={(e) =>
                            updateVariant(row.id, { price: e.target.value })
                          }
                          aria-label="قیمت فروش"
                          className="h-9 w-[108px] rounded-xl border border-border-subtle bg-background/60 px-2.5 text-start text-xs font-bold tabular-nums text-brand-dark focus:border-brand-primary focus:bg-white focus:outline-none"
                        />
                      </td>

                      <td className="px-3 py-3">
                        <input
                          type="text"
                          dir="ltr"
                          inputMode="numeric"
                          placeholder="اختیاری"
                          value={row.originalPrice}
                          onChange={(e) =>
                            updateVariant(row.id, { originalPrice: e.target.value })
                          }
                          aria-label="قیمت قبل از تخفیف"
                          className="h-9 w-[100px] rounded-xl border border-border-subtle bg-background/60 px-2.5 text-start text-xs tabular-nums text-text-muted focus:border-brand-primary focus:bg-white focus:outline-none"
                        />
                      </td>

                      <td className="px-3 py-3">
                        <div className="flex flex-col gap-1.5 min-w-[116px]">
                          {row.isNew ? (
                            <input
                              type="text"
                              dir="ltr"
                              inputMode="numeric"
                              placeholder="موجودی اولیه"
                              value={row.stock}
                              onChange={(e) =>
                                updateVariant(row.id, { stock: e.target.value })
                              }
                              aria-label="موجودی اولیه"
                              className="h-9 rounded-xl border border-border-subtle bg-background/60 px-2.5 text-start text-xs font-bold tabular-nums text-brand-dark focus:border-brand-primary focus:bg-white focus:outline-none"
                            />
                          ) : (
                            <div className="flex items-center justify-between gap-2 rounded-xl border border-border-subtle bg-background px-2.5 py-2">
                              <span className="font-bold tabular-nums text-brand-dark">
                                {formatAdminNumber(parseIntDigits(row.stock))}
                              </span>
                              <Link
                                href={`/in-store/inventory?variant=${encodeURIComponent(row.id)}`}
                                className="text-[10px] font-bold text-brand-primary hover:text-brand-dark whitespace-nowrap"
                              >
                                تعدیل موجودی
                              </Link>
                            </div>
                          )}
                          <input
                            type="text"
                            dir="ltr"
                            inputMode="numeric"
                            placeholder="آستانه: 10"
                            value={row.lowStockThreshold}
                            onChange={(e) =>
                              updateVariant(row.id, {
                                lowStockThreshold: e.target.value,
                              })
                            }
                            aria-label="آستانه موجودی کم"
                            className="h-8 rounded-xl border border-border-subtle bg-background/40 px-2.5 text-start text-[11px] tabular-nums text-text-muted focus:border-brand-primary focus:bg-white focus:outline-none"
                          />
                        </div>
                      </td>

                      <td className="px-3 py-3 text-center">
                        <button
                          type="button"
                          onClick={() =>
                            updateVariant(row.id, { active: !row.active })
                          }
                          className={cn(
                            "rounded-full px-2.5 py-1 text-[11px] font-bold cursor-pointer",
                            row.active
                              ? "bg-brand-light text-brand-dark"
                              : "bg-disabled-bg text-text-muted",
                          )}
                        >
                          {row.active ? "فعال" : "غیرفعال"}
                        </button>
                      </td>

                      <td className="px-3 py-3 text-end">
                        <button
                          type="button"
                          onClick={() => removeVariant(row)}
                          aria-label={`حذف واریانت ${row.weightLabel || idx + 1}`}
                          className="flex h-8 w-8 items-center justify-center rounded-full text-rose-text transition-colors hover:bg-rose-soft cursor-pointer ms-auto"
                        >
                          <TrashIcon className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="border-t border-border-subtle px-5 py-3.5 sm:px-6">
              <CheckboxField
                id="product-manage-stock"
                label="مدیریت موجودی انبار برای واریانت‌های این محصول فعال باشد"
                checked={manageStock}
                onChange={setManageStock}
              />
            </div>
          </AdminFormSection>
        </>
      }
      sideContent={
        <>
          <AdminFormSection
            title="انتشار محصول"
            action={
              <StatusBadge
                status={publishStatus === "draft" ? "draft" : "active"}
                size="xs"
              />
            }
          >
            <SelectField
              id="product-publish-status"
              label="وضعیت انتشار"
              value={publishStatus}
              onChange={(event) =>
                setPublishStatus(event.target.value as "active" | "draft")
              }
            >
              <option value="draft">پیش‌نویس</option>
              <option value="active">فعال</option>
            </SelectField>
          </AdminFormSection>

          <AdminFormSection title="تصاویر محصول">
            <AdminMultiImageUploader
              value={images}
              onChange={handleImagesChange}
              alt={name || "تصویر محصول"}
            />
            <p aria-live="polite" className="mt-2 text-[11px] font-bold text-text-muted">
              {autoSaveImages
                ? imageSyncState === "saving"
                  ? "در حال ذخیره تصاویر…"
                  : imageSyncState === "saved"
                    ? "تصاویر ذخیره شد؛ نیازی به ذخیره محصول نیست."
                    : imageSyncState === "error"
                      ? "ذخیره تصاویر ناموفق بود."
                      : "تغییرات تصاویر بلافاصله ذخیره می‌شود."
                : isEdit
                  ? "تصاویر با دکمه «ذخیره تغییرات» ثبت می‌شوند."
                  : "تصاویر هنگام ذخیره محصول ثبت می‌شوند."}
            </p>
          </AdminFormSection>

          <AdminFormSection title="ویژگی‌ها">
            <div className="flex flex-col gap-4">
              <SelectField
                id="product-unit"
                label="واحد فروش"
                value={unit}
                onChange={(event) => setUnit(event.target.value)}
              >
                {PRODUCT_UNIT_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </SelectField>

              <SelectField
                id="product-quality"
                label="درجه کیفیت"
                value={qualityGrade}
                onChange={(event) => setQualityGrade(event.target.value)}
              >
                {PRODUCT_QUALITY_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </SelectField>
            </div>
          </AdminFormSection>
        </>
      }
    />
  );
}
