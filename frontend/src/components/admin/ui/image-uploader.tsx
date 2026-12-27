"use client";

import { SafeImage as Image } from "@/components/ui/safe-image";
import { useRef, useState, type ChangeEvent } from "react";
import {
  ChevronDownIcon,
  ImageIcon,
  PlusIcon,
  StarIcon,
  TrashIcon,
} from "@/components/icons";
import { useToast } from "@/components/admin/ui/toast";
import { Button } from "@/components/ui/button";
import { formatAdminNumber } from "@/lib/admin/format";
import { resolveMediaUrl } from "@/lib/media";
import {
  DEFAULT_IMAGE_MAX_BYTES,
  DEFAULT_IMAGE_TYPES,
  uploadFileMock,
} from "@/lib/uploads/service";
import { cn } from "@/lib/cn";

export interface AdminImageUploaderProps {
  value: string;
  onChange: (nextValue: string) => void;
  alt: string;
  addLabel?: string;
  changeLabel?: string;
  hint?: string;
  aspectClassName?: string;
  objectFit?: "cover" | "contain";
  allowClear?: boolean;
  className?: string;
}

/**
 * Shared client-side mock image uploader with PNG/JPG + 5MB validation, preview,
 * replace button, and optional clear button.
 */
export function AdminImageUploader({
  value,
  onChange,
  alt,
  addLabel = "+ افزودن تصویر",
  changeLabel = "تغییر تصویر",
  hint = "حداکثر ۵ مگابایت · PNG یا JPG",
  aspectClassName = "aspect-[16/10]",
  objectFit = "cover",
  allowClear = false,
  className,
}: AdminImageUploaderProps) {
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFilePick = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setError(null);
    try {
      const uploaded = await uploadFileMock(file, {
        maxSizeBytes: DEFAULT_IMAGE_MAX_BYTES,
        allowedTypes: DEFAULT_IMAGE_TYPES,
      });
      onChange(uploaded.url);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "بارگذاری تصویر با خطا مواجه شد.";
      setError(msg);
      toast.error(msg);
    }
  };

  const resolvedValue = resolveMediaUrl(value);
  const isSpecial =
    resolvedValue.toLowerCase().endsWith(".svg") ||
    resolvedValue.startsWith("data:") ||
    resolvedValue.startsWith("blob:");

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg"
        onChange={handleFilePick}
        className="hidden"
      />

      {value ? (
        <>
          <div
            className={cn(
              "relative w-full overflow-hidden rounded-2xl border border-border-subtle bg-surface-light",
              aspectClassName,
            )}
          >
            <Image
              src={resolvedValue}
              alt={alt}
              fill
              sizes="340px"
              unoptimized={isSpecial}
              className={
                objectFit === "contain"
                  ? "object-contain p-3 mix-blend-multiply"
                  : "object-cover"
              }
            />
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              fullWidth
              onClick={() => fileRef.current?.click()}
              startIcon={<ImageIcon className="h-4 w-4" />}
            >
              {changeLabel}
            </Button>
            {allowClear && (
              <button
                type="button"
                onClick={() => onChange("")}
                aria-label="حذف تصویر"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border-subtle text-rose-text transition-colors hover:bg-rose-soft cursor-pointer"
              >
                <TrashIcon className="h-4 w-4" />
              </button>
            )}
          </div>
          <p className="text-center text-[11px] text-text-muted">{hint}</p>
        </>
      ) : (
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="flex w-full flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed border-brand-primary/25 bg-background/60 px-4 py-7 text-center transition-colors hover:border-brand-primary/50 hover:bg-surface-light/60 cursor-pointer"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-light text-brand-dark">
            <PlusIcon className="h-5 w-5" />
          </span>
          <span className="text-xs font-bold text-brand-dark">{addLabel}</span>
          <span className="text-[11px] text-text-muted">{hint}</span>
        </button>
      )}

      {error && (
        <p role="alert" className="text-[11px] font-bold text-rose-text">
          {error}
        </p>
      )}
    </div>
  );
}

/** Max gallery images per product (matches the admin/backend limit). */
export const MAX_PRODUCT_IMAGES = 10;

export interface AdminGalleryImage {
  /** Backend ProductImage id when the image is already saved. */
  id?: string;
  url: string;
  thumbUrl?: string;
  alt?: string;
}

export interface AdminMultiImageUploaderProps {
  value: AdminGalleryImage[];
  onChange: (nextValue: AdminGalleryImage[]) => void;
  /** Product name, used as the default alt/aria context. */
  alt: string;
  maxCount?: number;
  className?: string;
}

/**
 * Multi-image gallery editor for the product form: multi-file upload
 * (same PNG/JPG + 5MB rules as the single uploader), thumbnail list with
 * alt text, up/down + drag reorder, delete, and set-as-primary
 * (moves the image to index 0 — the primary image everywhere).
 */
export function AdminMultiImageUploader({
  value,
  onChange,
  alt,
  maxCount = MAX_PRODUCT_IMAGES,
  className,
}: AdminMultiImageUploaderProps) {
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);

  const remaining = Math.max(0, maxCount - value.length);

  const handleFilePick = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) return;

    setError(null);
    const accepted = files.slice(0, remaining);
    if (files.length > remaining) {
      const msg = `حداکثر ${formatAdminNumber(maxCount)} تصویر برای هر محصول مجاز است؛ ${formatAdminNumber(files.length - remaining)} فایل اضافه انتخاب نشد.`;
      setError(msg);
      toast.error(msg);
    }
    if (accepted.length === 0) return;

    setIsUploading(true);
    const uploaded: AdminGalleryImage[] = [];
    const failures: string[] = [];
    for (const file of accepted) {
      try {
        const result = await uploadFileMock(file, {
          maxSizeBytes: DEFAULT_IMAGE_MAX_BYTES,
          allowedTypes: DEFAULT_IMAGE_TYPES,
        });
        uploaded.push({ url: result.url, thumbUrl: result.thumbUrl, alt: alt || undefined });
      } catch (err) {
        failures.push(
          err instanceof Error ? err.message : "بارگذاری تصویر با خطا مواجه شد.",
        );
      }
    }
    setIsUploading(false);
    if (uploaded.length > 0) onChange([...value, ...uploaded]);
    if (failures.length > 0) {
      const msg = failures[0];
      setError(msg);
      toast.error(msg);
    }
  };

  const move = (from: number, to: number) => {
    if (to < 0 || to >= value.length || from === to) return;
    const next = [...value];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
  };

  const updateAlt = (index: number, nextAlt: string) => {
    onChange(
      value.map((item, i) => (i === index ? { ...item, alt: nextAlt } : item)),
    );
  };

  const remove = (index: number) => {
    onChange(value.filter((_, i) => i !== index));
  };

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg"
        multiple
        onChange={handleFilePick}
        className="hidden"
      />

      <p className="text-[11px] leading-relaxed text-text-muted">
        اولین تصویر، تصویر اصلی محصول است. با دکمه‌های جابه‌جایی یا کشیدن
        ردیف‌ها ترتیب نمایش در گالری را تغییر دهید. حداکثر{" "}
        {formatAdminNumber(maxCount)} تصویر · هر تصویر حداکثر ۵ مگابایت ·
        PNG یا JPG
      </p>

      {value.length > 0 && (
        <ul className="flex flex-col gap-2">
          {value.map((item, index) => {
            const resolved = resolveMediaUrl(item.thumbUrl || item.url);
            const isSpecial =
              resolved.toLowerCase().endsWith(".svg") ||
              resolved.startsWith("data:") ||
              resolved.startsWith("blob:");
            const isPrimary = index === 0;
            return (
              <li
                key={item.id ?? `${item.url}-${index}`}
                draggable
                onDragStart={() => setDragIndex(index)}
                onDragEnd={() => {
                  setDragIndex(null);
                  setDropIndex(null);
                }}
                onDragOver={(event) => {
                  event.preventDefault();
                  setDropIndex(index);
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  if (dragIndex !== null) move(dragIndex, index);
                  setDragIndex(null);
                  setDropIndex(null);
                }}
                className={cn(
                  "flex items-center gap-2.5 rounded-2xl border bg-background/60 p-2 transition-colors",
                  isPrimary
                    ? "border-brand-primary/40"
                    : "border-border-subtle",
                  dropIndex === index &&
                    dragIndex !== null &&
                    dragIndex !== index &&
                    "border-brand-primary bg-surface-light",
                  dragIndex === index && "opacity-50",
                )}
              >
                <span
                  aria-hidden="true"
                  title="برای جابه‌جایی بکشید"
                  className="flex shrink-0 cursor-grab flex-col gap-[3px] px-0.5 active:cursor-grabbing"
                >
                  {[0, 1, 2].map((row) => (
                    <span key={row} className="flex gap-[3px]">
                      <span className="h-1 w-1 rounded-full bg-text-muted/60" />
                      <span className="h-1 w-1 rounded-full bg-text-muted/60" />
                    </span>
                  ))}
                </span>

                <span className="relative h-14 w-16 shrink-0 overflow-hidden rounded-xl bg-surface-light">
                  <Image
                    src={resolved}
                    alt={item.alt || alt}
                    fill
                    sizes="64px"
                    unoptimized={isSpecial}
                    draggable={false}
                    className="object-contain p-1 mix-blend-multiply"
                  />
                </span>

                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  {isPrimary ? (
                    <span className="inline-flex w-fit items-center gap-1 rounded-full bg-brand-light px-2 py-0.5 text-[10px] font-bold text-brand-dark">
                      <StarIcon className="h-3 w-3" />
                      تصویر اصلی
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => move(index, 0)}
                      className="inline-flex w-fit items-center gap-1 rounded-full border border-border-subtle px-2 py-0.5 text-[10px] font-bold text-text-muted transition-colors hover:border-brand-primary/40 hover:text-brand-dark cursor-pointer"
                    >
                      <StarIcon className="h-3 w-3" />
                      انتخاب به‌عنوان اصلی
                    </button>
                  )}
                  <input
                    type="text"
                    value={item.alt ?? ""}
                    onChange={(event) => updateAlt(index, event.target.value)}
                    placeholder="متن جایگزین (alt)"
                    aria-label={`متن جایگزین تصویر ${formatAdminNumber(index + 1)}`}
                    className="h-7 w-full min-w-0 rounded-lg border border-border-subtle bg-white px-2 text-[11px] text-text-primary focus:border-brand-primary focus:outline-none"
                  />
                </span>

                <span className="flex shrink-0 flex-col gap-1">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => move(index, index - 1)}
                    aria-label="انتقال تصویر به بالا"
                    className="flex h-6 w-6 items-center justify-center rounded-md border border-border-subtle bg-white text-text-muted transition-colors hover:text-brand-dark disabled:opacity-35 cursor-pointer"
                  >
                    <ChevronDownIcon className="h-3.5 w-3.5 rotate-180" />
                  </button>
                  <button
                    type="button"
                    disabled={index === value.length - 1}
                    onClick={() => move(index, index + 1)}
                    aria-label="انتقال تصویر به پایین"
                    className="flex h-6 w-6 items-center justify-center rounded-md border border-border-subtle bg-white text-text-muted transition-colors hover:text-brand-dark disabled:opacity-35 cursor-pointer"
                  >
                    <ChevronDownIcon className="h-3.5 w-3.5" />
                  </button>
                </span>

                <button
                  type="button"
                  onClick={() => remove(index)}
                  aria-label={`حذف تصویر ${formatAdminNumber(index + 1)}`}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-rose-text transition-colors hover:bg-rose-soft cursor-pointer"
                >
                  <TrashIcon className="h-3.5 w-3.5" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <button
        type="button"
        disabled={remaining === 0 || isUploading}
        onClick={() => fileRef.current?.click()}
        className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-brand-primary/25 bg-background/60 px-4 py-5 text-center transition-colors hover:border-brand-primary/50 hover:bg-surface-light/60 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
      >
        <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-light text-brand-dark">
          <PlusIcon className="h-5 w-5" />
        </span>
        <span className="text-xs font-bold text-brand-dark">
          {isUploading
            ? "در حال بارگذاری…"
            : remaining === 0
              ? `به سقف ${formatAdminNumber(maxCount)} تصویر رسیده‌اید`
              : value.length === 0
                ? "+ افزودن تصاویر محصول"
                : "+ افزودن تصویر دیگر"}
        </span>
        <span className="text-[11px] text-text-muted">
          {formatAdminNumber(value.length)} از {formatAdminNumber(maxCount)}{" "}
          تصویر · انتخاب چند فایل هم‌زمان ممکن است
        </span>
      </button>

      {error && (
        <p role="alert" className="text-[11px] font-bold text-rose-text">
          {error}
        </p>
      )}
    </div>
  );
}
