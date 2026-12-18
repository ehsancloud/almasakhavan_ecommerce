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
import { AdminImageUploader } from "@/components/admin/ui/image-uploader";
import { AdminEmptyState } from "@/components/admin/ui/states";
import { StatusBadge } from "@/components/admin/ui/status-badge";
import { Button } from "@/components/ui/button";
import { useAdminAuth } from "@/lib/admin/auth";
import {
  BLOG_CATEGORY_OPTIONS,
  createAdminBlogPost,
  updateAdminBlogPost,
  useAdminBlogPosts,
} from "@/lib/admin/blog-store";
import { toPersianDigits } from "@/lib/admin/format";
import type {
  AdminBlogCategory,
  AdminBlogPost,
  AdminBlogStatus,
} from "@/lib/admin/stage4-types";
import { useCan } from "@/lib/admin/use-permissions";

export interface AdminBlogFormProps {
  mode: "create" | "edit";
  postId?: string;
}

/**
 * Shared create/edit blog post form built on Stage 1 `AdminFormPage`.
 */
export function AdminBlogForm({ mode, postId }: AdminBlogFormProps) {
  const router = useRouter();
  const { user } = useAdminAuth();
  const { posts, ready } = useAdminBlogPosts();
  const canSave = useCan(mode === "create" ? "blog.create" : "blog.edit");

  const existing =
    mode === "edit" && postId
      ? posts.find((item) => item.id === postId) ?? null
      : null;

  if (mode === "edit" && ready && !existing) {
    return (
      <div className="rounded-[24px] border border-border-subtle bg-surface-card p-6 shadow-card">
        <AdminEmptyState
          title="نوشته مورد نظر پیدا نشد"
          description="ممکن است این مقاله حذف شده باشد یا شناسه آن معتبر نباشد."
          action={
            <Button
              href="/admin/blog"
              size="sm"
              endIcon={<ArrowLeftIcon className="h-3.5 w-3.5" />}
            >
              بازگشت به وبلاگ
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <BlogFormInner
      key={existing?.id ?? "new-post"}
      mode={mode}
      existingPost={existing}
      authorName={user?.displayName ?? "مدیر محتوا"}
      canSave={canSave}
      onDone={() => router.push("/admin/blog")}
    />
  );
}

function BlogFormInner({
  mode,
  existingPost,
  authorName,
  canSave,
  onDone,
}: {
  mode: "create" | "edit";
  existingPost: AdminBlogPost | null;
  authorName: string;
  canSave: boolean;
  onDone: () => void;
}) {
  const isEdit = mode === "edit" && Boolean(existingPost);

  const [title, setTitle] = useState(existingPost?.title ?? "");
  const [slug, setSlug] = useState(existingPost?.slug ?? "");
  const [content, setContent] = useState(existingPost?.content ?? "");
  const [category, setCategory] = useState<AdminBlogCategory>(
    existingPost?.category ?? "buying_guide",
  );
  const [status, setStatus] = useState<AdminBlogStatus>(
    existingPost?.status ?? "draft",
  );
  const [image, setImage] = useState(existingPost?.image ?? "");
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
    const nextErrors = validateRequiredFields([
      { field: "title", label: "عنوان نوشته", value: title },
      { field: "slug", label: "نامک", value: slug },
      { field: "content", label: "متن مقاله", value: content },
    ]);

    const normalizedSlug = slug.trim().toLowerCase();
    if (slug.trim() && !/^[a-z0-9-]+$/.test(normalizedSlug)) {
      nextErrors.slug = "نامک فقط می‌تواند شامل حروف کوچک انگلیسی، عدد و خط تیره باشد.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setErrorSummary("لطفاً فیلدهای اجباری محتوای نوشته را تکمیل کنید.");
      return false;
    }

    setIsSaving(true);
    setErrorSummary(null);
    await new Promise((resolve) => window.setTimeout(resolve, 350));

    const payload = {
      title,
      slug: normalizedSlug,
      category,
      content,
      image,
      status,
    };

    if (isEdit && existingPost) {
      updateAdminBlogPost(existingPost.id, payload);
      setIsSaving(false);
      onDone();
      return status === "published"
        ? `نوشته «${title.trim()}» با موفقیت منتشر شد.`
        : `پیش‌نویس «${title.trim()}» ذخیره شد.`;
    }

    createAdminBlogPost(payload, authorName);
    setIsSaving(false);
    onDone();
    return status === "published"
      ? `نوشته جدید «${title.trim()}» منتشر شد.`
      : `پیش‌نویس جدید «${title.trim()}» ذخیره شد.`;
  };

  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;

  return (
    <AdminFormPage
      formId="admin-blog-form"
      title={isEdit ? "ویرایش نوشته" : "نوشته جدید"}
      subtitle={
        isEdit
          ? "عنوان، متن مقاله، دسته‌بندی و تصویر شاخص نوشته را ویرایش کنید."
          : "مقاله‌ی جدید را تدوین کرده و به‌صورت پیش‌نویس ذخیره یا منتشر کنید."
      }
      breadcrumbItems={[
        { label: "داشبورد", href: "/admin" },
        { label: "وبلاگ", href: "/admin/blog" },
        { label: "نوشته‌ها", href: "/admin/blog" },
        { label: isEdit ? "ویرایش نوشته" : "نوشته جدید" },
      ]}
      saveLabel="انتشار نوشته"
      isSaving={isSaving}
      canSave={canSave}
      errorSummary={errorSummary}
      onSubmit={handleSubmit}
      secondaryAction={
        <Button
          href="/admin/blog"
          variant="outline"
          size="md"
          endIcon={<ArrowLeftIcon className="h-4 w-4" />}
        >
          انصراف
        </Button>
      }
      mainContent={
        <AdminFormSection
          title="محتوای نوشته"
          subtitle="عنوان، نامک انگلیسی و متن اصلی مقاله"
          action={
            <span className="rounded-full bg-surface-light px-2.5 py-1 text-[11px] font-bold tabular-nums text-brand-dark">
              {toPersianDigits(wordCount)} کلمه
            </span>
          }
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField
              id="blog-title"
              label="عنوان نوشته"
              required
              placeholder="مثال: راهنمای انتخاب برنج ایرانی"
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
                clearFieldError("title");
              }}
              error={errors.title}
              className="sm:col-span-2"
            />

            <TextField
              id="blog-slug"
              label="نامک"
              required
              dir="ltr"
              placeholder="guide-choosing-iranian-rice"
              hint="در نشانی اینترنتی مقاله استفاده می‌شود."
              value={slug}
              onChange={(event) => {
                setSlug(event.target.value);
                clearFieldError("slug");
              }}
              error={errors.slug}
              className="sm:col-span-2 [&_input]:text-start [&_input]:font-mono"
            />

            <TextAreaField
              id="blog-content"
              label="متن مقاله"
              required
              rows={12}
              placeholder="متن کامل مقاله را اینجا بنویسید…"
              value={content}
              onChange={(event) => {
                setContent(event.target.value);
                clearFieldError("content");
              }}
              error={errors.content}
              className="sm:col-span-2 [&_textarea]:resize-y [&_textarea]:leading-7"
            />
          </div>
        </AdminFormSection>
      }
      sideContent={
        <>
          <AdminFormSection
            title="انتشار"
            action={<StatusBadge status={status} size="xs" />}
          >
            <SelectField
              id="blog-status"
              label="وضعیت انتشار"
              value={status}
              onChange={(event) => setStatus(event.target.value as AdminBlogStatus)}
            >
              <option value="draft">پیش‌نویس</option>
              <option value="published">منتشر شده</option>
            </SelectField>
          </AdminFormSection>

          <AdminFormSection title="دسته‌بندی و تصویر">
            <div className="flex flex-col gap-4">
              <SelectField
                id="blog-category"
                label="دسته‌بندی"
                value={category}
                onChange={(event) =>
                  setCategory(event.target.value as AdminBlogCategory)
                }
              >
                {BLOG_CATEGORY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </SelectField>

              <AdminImageUploader
                value={image}
                onChange={setImage}
                alt={title || "تصویر شاخص نوشته"}
                addLabel="+ افزودن تصویر شاخص"
                changeLabel="تغییر تصویر شاخص"
                aspectClassName="aspect-[16/10]"
                allowClear
              />
            </div>
          </AdminFormSection>
        </>
      }
    />
  );
}
