/**
 * Server-safe live product lookup for metadata (title/description/OG).
 * The product page body renders live products through the client
 * DynamicProductDetailLoader, but `generateMetadata` runs on the server
 * and previously only consulted the static mock catalog — so every real
 * (admin-created) product got the «محصول یافت نشد» tab title while the
 * page itself rendered fine. Mirrors `fetchLiveBlogPostServer`.
 */
import { cacheLife } from "next/cache";
import { ENV } from "@/config/env";
import { normalizeMediaUrl } from "@/lib/media";

export interface LiveProductMeta {
  slug: string;
  title: string;
  description: string;
  /** Absolute primary-image URL when the product has one. */
  image: string | null;
}

type Json = Record<string, unknown>;

function str(value: unknown, fallback = ""): string {
  return typeof value === "string" && value.trim() ? value : fallback;
}

function resolveMediaUrl(raw: unknown): string | null {
  return normalizeMediaUrl(raw);
}

/**
 * Cached 60s: cacheComponents forbids uncached runtime data in
 * generateMetadata during prerender. Returns null on 404 AND on backend/network failure; callers fall back
 * to the static catalog, then to the not-found title.
 */
export async function fetchLiveProductMetaServer(
  slug: string,
): Promise<LiveProductMeta | null> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 60, expire: 300 });
  if (!ENV.internalApiBaseUrl) return null;
  try {
    const res = await fetch(
      `${ENV.internalApiBaseUrl}/api/v1/products/${encodeURIComponent(slug)}`,
      { cache: "force-cache" },
    );
    if (!res.ok) return null;
    const payload = (await res.json()) as Json;
    const data = (payload.data as Json) ?? payload;
    if (!data || typeof data !== "object") return null;
    const title = str(data.title, str(data.name));
    if (!title) return null;
    const images = Array.isArray(data.images) ? (data.images as Json[]) : [];
    const primary =
      [...images].sort(
        (a, b) =>
          (typeof a.sortOrder === "number" ? a.sortOrder : 0) -
          (typeof b.sortOrder === "number" ? b.sortOrder : 0),
      )[0]?.url ?? data.image;
    return {
      slug: str(data.slug, slug),
      title,
      description: str(data.description),
      image: resolveMediaUrl(primary),
    };
  } catch {
    return null;
  }
}
