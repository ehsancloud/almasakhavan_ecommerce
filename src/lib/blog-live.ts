/**
 * Server-safe mapping of backend blog payloads onto the storefront
 * `BlogPost` shape. Used by the blog article page (metadata + body +
 * related, fetched server-side in live mode) and by the client live
 * fetchers in `live-mutations.ts`.
 */
import { ENV } from "@/config/env";
import type { BlogCategorySlug, BlogPost, BlogSectionBlock } from "@/data/blog";

type Json = Record<string, unknown>;

function str(value: unknown, fallback = ""): string {
  return typeof value === "string" && value.trim() ? value : fallback;
}

function num(value: unknown, fallback = 0): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function resolveMediaUrl(raw: unknown): string | null {
  const value = str(raw);
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;
  const base = ENV.mediaBaseUrl || ENV.apiBaseUrl;
  return `${base}${value.startsWith("/") ? "" : "/"}${value}`;
}

const PUBLIC_CATEGORY_MAP: Record<string, BlogCategorySlug> = {
  buying_guide: "buying-guide",
  "buying-guide": "buying-guide",
  tutorial: "storage",
  storage: "storage",
  knowledge: "health",
  health: "health",
  cooking: "cooking",
  news: "news",
};

function stripTags(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Parses backend `bodyHtml` into article sections: `<h2>/<h3>` start a new
 * section, `<p>` become paragraphs and `<li>` become bullets. Content
 * before the first heading lands in an intro section (no duplicated title
 * heading).
 */
export function parseBlogBodyHtml(html: string): BlogSectionBlock[] {
  const sections: BlogSectionBlock[] = [];
  let current: BlogSectionBlock = {
    id: "intro",
    heading: "مقدمه",
    paragraphs: [],
    bullets: [],
  };
  const pushCurrent = () => {
    if (current.paragraphs.length > 0 || (current.bullets?.length ?? 0) > 0) {
      sections.push({
        ...current,
        bullets: current.bullets?.length ? current.bullets : undefined,
      });
    }
  };

  const tokenPattern =
    /<h([23])[^>]*>([\s\S]*?)<\/h\1>|<p[^>]*>([\s\S]*?)<\/p>|<li[^>]*>([\s\S]*?)<\/li>/gi;
  let match: RegExpExecArray | null;
  let sectionIndex = 0;
  while ((match = tokenPattern.exec(html)) !== null) {
    if (match[2] !== undefined) {
      pushCurrent();
      sectionIndex += 1;
      current = {
        id: `section-${sectionIndex}`,
        heading: stripTags(match[2]) || `بخش ${sectionIndex}`,
        paragraphs: [],
        bullets: [],
      };
    } else if (match[3] !== undefined) {
      const text = stripTags(match[3]);
      if (text) current.paragraphs.push(text);
    } else if (match[4] !== undefined) {
      const text = stripTags(match[4]);
      if (text) current.bullets?.push(text);
    }
  }
  pushCurrent();

  if (sections.length === 0) {
    const text = stripTags(html);
    if (text) {
      sections.push({ id: "body", heading: "متن مقاله", paragraphs: [text] });
    }
  }
  // A lone intro section does not need the generic "مقدمه" heading repeated
  // in the table of contents when it is the whole article.
  return sections;
}

function jalaliDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("fa-IR", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(date);
}

export function mapBackendPublicBlogPost(raw: Json): BlogPost {
  const category = (raw.category as Json) ?? {};
  const slug = str(raw.slug, str(raw.id));
  const html = str(raw.bodyHtml, str(raw.content));
  const sections = parseBlogBodyHtml(html);
  const published = str(raw.publishedAt, str(raw.createdAt));
  const excerpt =
    str(raw.excerpt) || sections[0]?.paragraphs[0]?.slice(0, 200) || "";
  const relatedRaw = Array.isArray(raw.relatedProductIds)
    ? raw.relatedProductIds
    : Array.isArray(raw.relatedProducts)
      ? (raw.relatedProducts as Json[]).map((p) => str(p.slug, str(p.id)))
      : [];
  return {
    slug,
    title: str(raw.title),
    seoTitle: str(raw.seoTitle, str(raw.title)),
    metaDescription: str(raw.metaDescription, excerpt),
    excerpt,
    category:
      PUBLIC_CATEGORY_MAP[str(raw.categorySlug, str(category.slug))] ??
      "buying-guide",
    image: resolveMediaUrl(raw.featuredImage ?? raw.image) ?? "/وبلاگ.jpeg",
    imageAlt: str(raw.imageAlt, str(raw.title)),
    publishedAtPersian: jalaliDate(published),
    publishedAtISO: published.slice(0, 10),
    updatedAtISO: str(raw.updatedAt, published).slice(0, 10),
    readingMinutes: Math.max(1, num(raw.readingMinutes, 3)),
    views: num(raw.viewCount ?? raw.views),
    author: str(raw.authorName, str(raw.author, "تحریریه الماس اخوان")),
    keywords: Array.isArray(raw.keywords)
      ? raw.keywords.filter((k): k is string => typeof k === "string")
      : [],
    relatedProductIds: relatedRaw.filter(Boolean),
    sections,
    faqs: [],
  };
}

/**
 * Server-side live blog list for the listing page + sitemap. Returns null
 * on backend/network failure so callers render empty (never sample posts)
 * in live mode.
 */
export async function fetchLiveBlogPostsServer(): Promise<BlogPost[] | null> {
  if (!ENV.apiBaseUrl) return null;
  try {
    const res = await fetch(`${ENV.apiBaseUrl}/api/v1/blog?limit=100`, {
      cache: "no-store",
    });
    if (!res.ok) return null;
    const payload = (await res.json()) as Json;
    const rows = Array.isArray(payload.data) ? (payload.data as Json[]) : null;
    if (!rows) return null;
    return rows
      .filter((row) => str(row.title) && str(row.slug, str(row.id)))
      .map(mapBackendPublicBlogPost);
  } catch {
    return null;
  }
}

export type LiveBlogFetchResult =
  | { status: "ok"; post: BlogPost; related: BlogPost[] }
  | { status: "not-found" }
  | { status: "error" };

/**
 * Server-side live blog fetch for the article page. Distinguishes a real
 * 404 (unknown slug → proper not-found) from a backend/network failure
 * (fall back to the client loader instead of hard-failing the page).
 */
export async function fetchLiveBlogPostServer(
  slug: string,
): Promise<LiveBlogFetchResult> {
  if (!ENV.apiBaseUrl) return { status: "error" };
  try {
    const res = await fetch(
      `${ENV.apiBaseUrl}/api/v1/blog/${encodeURIComponent(slug)}`,
      { cache: "no-store" },
    );
    if (res.status === 404) return { status: "not-found" };
    if (!res.ok) return { status: "error" };
    const payload = (await res.json()) as Json;
    const data = (payload.data as Json) ?? payload;
    if (!data || typeof data !== "object" || !str(data.title)) {
      return { status: "error" };
    }
    const post = mapBackendPublicBlogPost(data);

    let related: BlogPost[] = [];
    try {
      const listRes = await fetch(`${ENV.apiBaseUrl}/api/v1/blog?limit=20`, {
        cache: "no-store",
      });
      if (listRes.ok) {
        const listPayload = (await listRes.json()) as Json;
        const rows = Array.isArray(listPayload.data)
          ? (listPayload.data as Json[])
          : [];
        const mapped = rows.map(mapBackendPublicBlogPost);
        related = [
          ...mapped.filter(
            (item) => item.slug !== post.slug && item.category === post.category,
          ),
          ...mapped.filter(
            (item) => item.slug !== post.slug && item.category !== post.category,
          ),
        ].slice(0, 2);
      }
    } catch {
      related = [];
    }
    return { status: "ok", post, related };
  } catch {
    return { status: "error" };
  }
}
