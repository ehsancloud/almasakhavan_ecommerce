// Product gallery rules, shared by the image endpoints and product create.
// Primary image = sortOrder 0; every mutation reindexes to a dense
// 0..n-1 sequence so `image` (first by sortOrder) is always unambiguous.
import { err } from '../../common/errors';

export const MAX_PRODUCT_IMAGES = 10;
export const MAX_IMAGE_ALT_LENGTH = 200;
export const MAX_IMAGE_URL_LENGTH = 2048;

export interface ProductImageInput {
  url: string;
  thumbUrl?: string | null;
  alt?: string | null;
  sortOrder?: number;
}

export interface NormalizedProductImage {
  url: string;
  thumbUrl: string | null;
  alt: string | null;
  sortOrder: number;
}

/**
 * Accept only media URLs this system actually produces or already stores:
 * local uploads (`/uploads/...`), bundled assets (`/images/...`, as seeded
 * for banners), and absolute http(s) URLs (S3/MinIO public base). Rejects
 * empty/whitespace, protocol-relative, data:/javascript:/blob: and other
 * schemes, embedded credentials, and control/space characters.
 */
export function validateProductImageUrl(raw: unknown, field = 'url'): string {
  if (typeof raw !== 'string') throw err.validation(`نشانی تصویر (${field}) الزامی است`);
  const url = raw.trim();
  if (!url) throw err.validation(`نشانی تصویر (${field}) الزامی است`);
  if (url.length > MAX_IMAGE_URL_LENGTH) throw err.validation('نشانی تصویر بیش از حد طولانی است');
  if (/[\s\\]/.test(url) || [...url].some((c) => c.charCodeAt(0) < 0x20 || c.charCodeAt(0) === 0x7f)) throw err.validation('نشانی تصویر معتبر نیست');
  if (url.startsWith('/uploads/') || url.startsWith('/images/')) {
    if (url.includes('..')) throw err.validation('نشانی تصویر معتبر نیست');
    return url;
  }
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw err.validation('نشانی تصویر معتبر نیست');
  }
  if ((parsed.protocol !== 'http:' && parsed.protocol !== 'https:') || !parsed.hostname
    || parsed.username || parsed.password) {
    throw err.validation('نشانی تصویر معتبر نیست');
  }
  return url;
}

function normalizeAlt(raw: unknown): string | null {
  if (raw === undefined || raw === null) return null;
  if (typeof raw !== 'string') throw err.validation('متن جایگزین تصویر معتبر نیست');
  const alt = raw.trim();
  if (alt.length > MAX_IMAGE_ALT_LENGTH) {
    throw err.validation(`متن جایگزین تصویر نباید بیشتر از ${MAX_IMAGE_ALT_LENGTH} نویسه باشد`);
  }
  return alt || null;
}

function normalizeThumbUrl(raw: unknown): string | null {
  if (raw === undefined || raw === null || (typeof raw === 'string' && !raw.trim())) return null;
  return validateProductImageUrl(raw, 'thumbUrl');
}

/** Validate one image payload (without assigning its final position). */
export function normalizeProductImageInput(input: ProductImageInput): Omit<NormalizedProductImage, 'sortOrder'> & { sortOrder?: number } {
  if (!input || typeof input !== 'object') throw err.validation('اطلاعات تصویر معتبر نیست');
  let sortOrder: number | undefined;
  if (input.sortOrder !== undefined && input.sortOrder !== null) {
    if (!Number.isInteger(input.sortOrder) || (input.sortOrder as number) < 0) {
      throw err.validation('ترتیب تصویر معتبر نیست');
    }
    sortOrder = input.sortOrder;
  }
  return {
    url: validateProductImageUrl(input.url),
    thumbUrl: normalizeThumbUrl(input.thumbUrl),
    alt: normalizeAlt(input.alt),
    sortOrder,
  };
}

/**
 * Validate the `images` array on product create. Array order is the gallery
 * order unless explicit sortOrder values are given, in which case they win
 * (stable for ties); the result is always dense 0..n-1, first = primary.
 * Plain string entries are accepted as `{ url }` for convenience.
 */
export function normalizeCreateImages(raw: unknown): NormalizedProductImage[] {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) throw err.validation('فهرست تصاویر محصول معتبر نیست');
  if (raw.length > MAX_PRODUCT_IMAGES) {
    throw err.validation(`هر محصول حداکثر ${MAX_PRODUCT_IMAGES} تصویر می‌تواند داشته باشد`);
  }
  const normalized = raw.map((entry, i) => {
    const input = (typeof entry === 'string' ? { url: entry } : entry) as ProductImageInput;
    return { ...normalizeProductImageInput(input), index: i };
  });
  const ordered = normalized.some((img) => img.sortOrder !== undefined)
    ? [...normalized].sort((a, b) => (a.sortOrder ?? a.index) - (b.sortOrder ?? b.index) || a.index - b.index)
    : normalized;
  return ordered.map((img, i) => ({ url: img.url, thumbUrl: img.thumbUrl, alt: img.alt, sortOrder: i }));
}

/** Canonical gallery order; createdAt/id break legacy sortOrder ties. */
export function compareProductImages(
  a: { sortOrder: number; createdAt?: Date | string | null; id?: string },
  b: { sortOrder: number; createdAt?: Date | string | null; id?: string },
): number {
  if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
  const at = a.createdAt ? new Date(a.createdAt).getTime() : 0;
  const bt = b.createdAt ? new Date(b.createdAt).getTime() : 0;
  if (at !== bt) return at - bt;
  return String(a.id ?? '').localeCompare(String(b.id ?? ''));
}
