/**
 * Abstract file upload service (A09).
 * Currently converts valid files to local mock URLs (`data:`), ready to swap for
 * `POST ${ENV.apiBaseUrl}/uploads` without modifying UI components.
 */

export interface UploadResult {
  url: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}

export interface UploadOptions {
  maxSizeBytes?: number;
  allowedTypes?: readonly string[];
}

export const DEFAULT_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const DEFAULT_IMAGE_TYPES = ["image/png", "image/jpeg", "image/jpg"] as const;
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
