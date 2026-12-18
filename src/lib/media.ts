import { ENV } from "@/lib/env";

/**
 * Resolves any relative media path against `NEXT_PUBLIC_MEDIA_BASE_URL` (A09).
 * Leaves absolute URLs, `data:`, `blob:`, and empty strings unchanged.
 */
export function resolveMediaUrl(input: string | null | undefined): string {
  const raw = input?.trim() ?? "";
  if (!raw) return "";
  if (
    raw.startsWith("data:") ||
    raw.startsWith("blob:") ||
    raw.startsWith("http://") ||
    raw.startsWith("https://")
  ) {
    return raw;
  }

  const normalizedPath = raw.startsWith("/") ? raw : `/${raw}`;
  if (!ENV.mediaBaseUrl) return normalizedPath;
  return `${ENV.mediaBaseUrl}${normalizedPath}`;
}
