"use client";

import { SafeImage as Image } from "@/components/ui/safe-image";
import { useRef, useState, type ChangeEvent } from "react";
import { ImageIcon, PlusIcon, TrashIcon } from "@/components/icons";
import { useToast } from "@/components/admin/ui/toast";
import { Button } from "@/components/ui/button";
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
