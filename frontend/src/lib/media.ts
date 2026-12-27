import { ENV } from "@/lib/env";

/**
 * Canonical media URL normalization (single source — live-api,
 * blog-live and product-live delegate here).
 *
 * Uploaded files are stored in the DB as absolute URLs built from the
 * backend's S3_PUBLIC_URL, locally `http://localhost:9000/almas-akhavan/<key>`.
 * That host only exists on Rubik's PC, so a teammate opening the site
 * over Tailscale would request *their own* localhost and every product
 * image would break. Local-storage URLs are therefore rewritten to
 * same-origin `/media/<key>`, which both entry points route to MinIO:
 * Next rewrites on direct :3000 and share-proxy.mjs on :8080.
 * Genuinely external absolute URLs (production media domain, CDN)
 * pass through untouched, as do `data:`/`blob:` previews.
 */
const LOCAL_STORAGE_URL =
  /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?\/almas-akhavan\/(.+)$/i;
const LOCAL_UPLOADS_URL =
  /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?(\/uploads\/.+)$/i;

export function normalizeMediaUrl(raw: unknown): string | null {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value) return null;
  if (value.startsWith("data:") || value.startsWith("blob:")) return value;

  const storage = value.match(LOCAL_STORAGE_URL);
  if (storage) return `/media/${storage[1]}`;
  const uploads = value.match(LOCAL_UPLOADS_URL);
  if (uploads) return uploads[1];

  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith("/media/") || value.startsWith("/uploads/")) {
    return value;
  }

  const normalizedPath = value.startsWith("/") ? value : `/${value}`;
  if (!ENV.mediaBaseUrl) return normalizedPath;
  return `${ENV.mediaBaseUrl}${normalizedPath}`;
}

/**
 * Resolves any relative media path against `NEXT_PUBLIC_MEDIA_BASE_URL` (A09).
 * Leaves absolute URLs, `data:`, `blob:`, and empty strings unchanged,
 * except local-storage URLs, which become same-origin `/media/...`.
 */
export function resolveMediaUrl(input: string | null | undefined): string {
  return normalizeMediaUrl(input) ?? "";
}
