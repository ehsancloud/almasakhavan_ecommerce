/**
 * File upload service. Live mode posts multipart to
 * `POST /api/v1/uploads?folder=products` (backend validates magic bytes,
 * 5MB cap, returns stored url + thumbUrl); mock mode keeps data: URLs.
 */
import { apiRequest } from "@/api/client";
import { IS_LIVE_API } from "@/config/env";

export interface UploadResult {
  url: string;
  thumbUrl?: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}

export interface UploadOptions {
  maxSizeBytes?: number;
  allowedTypes?: readonly string[];
}

export const DEFAULT_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const DEFAULT_IMAGE_TYPES = ["image/png", "image/jpeg", "image/jpg", "image/webp"] as const;
export const DEFAULT_ATTACHMENT_TYPES = [
  "image/png",
  "image/jpeg",
  "image/jpg",
  "application/pdf",
] as const;

export async function uploadFileMock(
  file: File,
  options?: UploadOptions,
): Promise<UploadResult> {
  const maxSize = options?.maxSizeBytes ?? DEFAULT_IMAGE_MAX_BYTES;
  const allowed = options?.allowedTypes ?? DEFAULT_IMAGE_TYPES;

  if (allowed.length > 0 && !allowed.includes(file.type)) {
    throw new Error("فرمت فایل انتخاب‌شده مجاز نیست.");
  }
  if (file.size > maxSize) {
    const mb = Math.round(maxSize / (1024 * 1024));
    throw new Error(`حجم فایل نباید بیشتر از ${mb} مگابایت باشد.`);
  }

  if (IS_LIVE_API) {
    const form = new FormData();
    form.append("file", file);
    // apiRequest unwraps the backend envelope ({success,data,message}),
    // so the result is the data object itself — reading res.data.url here
    // was the bug that reported failure after a successful 201 upload.
    // Accept both shapes defensively.
    const res = await apiRequest<
      | { url?: string; thumbUrl?: string }
      | { data?: { url?: string; thumbUrl?: string } }
    >("/api/v1/uploads", {
      method: "POST",
      body: form,
      query: { folder: "products" },
    });
    const payload =
      res && typeof res === "object" && "data" in res && res.data
        ? res.data
        : (res as { url?: string; thumbUrl?: string });
    const uploadedUrl = payload?.url;
    if (!uploadedUrl) throw new Error("بارگذاری تصویر ناموفق بود.");
    return { url: uploadedUrl, thumbUrl: payload?.thumbUrl, fileName: file.name, mimeType: file.type, sizeBytes: file.size };
  }

  const url = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("خواندن فایل با خطا مواجه شد."));
      }
    };
    reader.onerror = () => reject(new Error("خواندن فایل با خطا مواجه شد."));
    reader.readAsDataURL(file);
  });

  return {
    url,
    fileName: file.name,
    mimeType: file.type,
    sizeBytes: file.size,
  };
}
