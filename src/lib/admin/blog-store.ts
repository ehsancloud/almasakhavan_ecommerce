"use client";

import { useEffect, useSyncExternalStore } from "react";
import { IS_LIVE_API } from "@/config/env";
import {
  fetchLiveAdminBlogPosts,
  fireLive,
  isBackendId,
  liveCreateBlogPost,
  liveDeleteBlogPost,
  liveEnabled,
  liveUpdateBlogPost,
} from "@/lib/live-mutations";
import type {
  AdminBlogCategory,
  AdminBlogPost,
  AdminBlogPostInput,
  AdminBlogStatus,
} from "@/lib/admin/stage4-types";

/**
 * BLOG MOCK ADAPTER — single seam to replace with `/api/admin/blog`.
 */

const STORAGE_KEY = "almasakhavan_admin_blog_v1";
const CHANGE_EVENT = "almasakhavan:admin-blog";

/**
 * Baseline KPIs matching Stage 4 spec:
 * همه نوشته‌ها: ۴۸ | منتشر شده: ۳۸ | پیش‌نویس: ۷ | بازدید ماه: ۱۲,۴۰۰
 */
export const BLOG_BASELINE = {
  total: 48,
  published: 38,
  draft: 7,
  monthlyViews: 12400,
} as const;

export const BLOG_CATEGORY_LABELS: Record<AdminBlogCategory, string> = {
  buying_guide: "راهنمای خرید",
  tutorial: "آموزشی",
  knowledge: "دانستنی‌ها",
};

export const BLOG_CATEGORY_OPTIONS: { value: AdminBlogCategory; label: string }[] = [
  { value: "buying_guide", label: "راهنمای خرید" },
  { value: "tutorial", label: "آموزشی" },
  { value: "knowledge", label: "دانستنی‌ها" },
];

export const INITIAL_ADMIN_BLOG_POSTS: AdminBlogPost[] = [
  {
    id: "blog-1",
    title: "راهنمای انتخاب برنج ایرانی",
    slug: "guide-choosing-iranian-rice",
    category: "buying_guide",
    author: "مدیر محتوا",
    content:
      "انتخاب برنج ایرانی مرغوب نیازمند توجه به عطر، شکل دانه، رطوبت و محل کشت است. برنج‌های کشت اول شمال مانند طارم و هاشمی به‌دلیل دوره رشد مناسب، پس از پخت قد می‌کشند و عطر ماندگاری دارند.\n\nبرای تشخیص برنج تازه از کهنه، چند دانه را زیر دندان امتحان کنید؛ برنج تازه کمی نرم‌تر است اما برنج کهنه سخت‌تر بوده و هنگام پخت آب بیشتری جذب می‌کند.",
    image: "/وبلاگ.jpeg",
    views: 3420,
    status: "published",
    publishedAt: "2025-12-16T10:30:00+03:30",
  },
  {
    id: "blog-2",
    title: "روش نگهداری برنج در خانه",
    slug: "how-to-store-rice-at-home",
    category: "tutorial",
    author: "مدیر محتوا",
    content:
      "بهترین محیط برای نگهداری برنج، فضایی خنک، خشک و دارای جریان هوا است. استفاده از کیسه‌های پارچه‌ای نخی و قراردادن آن‌ها روی پالت چوبی با فاصله از زمین و دیوار، از نفوذ رطوبت و ایجاد شپشک جلوگیری می‌کند.\n\nافزودن چند حبه سیر خشک یا نمک درشت در کیسه برنج از روش‌های سنتی و مؤثر برای حفظ سلامت دانه‌ها در ماه‌های گرم سال است.",
    image: "/دسته بندی (1).png",
    views: 2890,
    status: "published",
    publishedAt: "2025-12-12T14:15:00+03:30",
  },
  {
    id: "blog-3",
    title: "تفاوت برنج طارم و هاشمی",
    slug: "difference-between-tarom-and-hashemi",
    category: "knowledge",
    author: "مدیر ارشد",
    content:
      "برنج طارم و برنج هاشمی هر دو از محبوب‌ترین ارقام شمال کشور هستند. طارم معمولاً عطر تندتر و بافت لطیف‌تری دارد، در حالی که هاشمی به‌دلیل دانه کشیده‌تر و استقامت بیشتر در پخت، انتخاب اول مجالس و رستوران‌های حرفه‌ای محسوب می‌شود.\n\nاگر به دنبال برنجی برای مصرف روزانه‌ی بسیار خوش‌عطر هستید طارم عالی است و اگر ری و ماندگاری بعد از پخت برایتان مهم‌تر است، هاشمی گزینه‌ی برتر خواهد بود.",
    image: "/دسته بندی (2).png",
    views: 2450,
    status: "published",
    publishedAt: "2025-12-08T11:20:00+03:30",
  },
  {
    id: "blog-4",
    title: "ترفندهای پخت برنج مجلسی و دان",
    slug: "party-rice-cooking-tricks",
    category: "tutorial",
    author: "مدیر محتوا",
    content:
      "خیساندن برنج با نمک به‌مدت ۲ تا ۴ ساعت، استفاده از آب ولرم و اضافه‌کردن یک قاشق روغن یا آب‌لیمو هنگام جوش، کمک می‌کند دانه‌های برنج کشیده و جدا از هم باقی بمانند.",
    image: "/دسته بندی (3).png",
    views: 1980,
    status: "published",
    publishedAt: "2025-12-03T09:40:00+03:30",
  },
  {
    id: "blog-5",
    title: "خواص سبوس برنج قهوه‌ای و تغذیه سالم",
    slug: "benefits-of-rice-bran",
    category: "knowledge",
    author: "مدیر محتوا",
    content:
      "سبوس برنج سرشار از ویتامین‌های گروه B و فیبر غذایی است و می‌تواند به بهبود گوارش و تأمین انرژی پایدار روزانه کمک کند.",
    image: "/دسته بندی (4).png",
    views: 1660,
    status: "published",
    publishedAt: "2025-11-26T16:10:00+03:30",
  },
  {
    id: "blog-6",
    title: "بررسی کیفیت برداشت پاییزه مازندران",
    slug: "autumn-harvest-review",
    category: "knowledge",
    author: "مدیر محتوا",
    content:
      "این یادداشت در حال تکمیل داده‌های میدانی از شالیزارهای منتخب استان مازندران است و پس از بازبینی نهایی منتشر خواهد شد.",
    image: "/77.jpeg",
    views: 0,
    status: "draft",
    publishedAt: "2025-12-15T15:00:00+03:30",
  },
  {
    id: "blog-7",
    title: "چک‌لیست خرید عمده برنج برای رستوران‌ها",
    slug: "wholesale-rice-buying-checklist",
    category: "buying_guide",
    author: "مدیر ارشد",
    content:
      "پیش‌نویس راهنمای عقد قرارداد تأمین برنج عمده برای رستوران‌ها، هتل‌ها و کترینگ‌های سراسر کشور.",
    image: "/دسته بندی (5).png",
    views: 0,
    status: "draft",
    publishedAt: "2025-12-10T12:30:00+03:30",
  },
];

function readPosts(): AdminBlogPost[] {
  if (typeof window === "undefined") return INITIAL_ADMIN_BLOG_POSTS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_ADMIN_BLOG_POSTS;
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? (parsed as AdminBlogPost[])
      : INITIAL_ADMIN_BLOG_POSTS;
  } catch {
    return INITIAL_ADMIN_BLOG_POSTS;
  }
}

function writePosts(items: AdminBlogPost[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage errors.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function createAdminBlogPost(
  input: AdminBlogPostInput,
  authorName: string,
): AdminBlogPost {
  const current = readPosts();
  const next: AdminBlogPost = {
    id: `blog-${Date.now().toString(36)}`,
    title: input.title.trim(),
    slug: input.slug.trim().toLowerCase() || `post-${Date.now()}`,
    category: input.category,
    author: authorName,
    content: input.content.trim(),
    image: input.image || "/وبلاگ.jpeg",
    views: 0,
    status: input.status,
    publishedAt: new Date().toISOString(),
  };
  writePosts([next, ...current]);
  if (liveEnabled()) {
    fireLive(
      "blog create",
      liveCreateBlogPost(input, authorName).then((created) => {
        writePosts(
          readPosts().map((item) => (item.id === next.id ? created : item)),
        );
      }),
    );
  }
  return next;
}

export function updateAdminBlogPost(
  id: string,
  input: AdminBlogPostInput,
): AdminBlogPost | null {
  const current = readPosts();
  const index = current.findIndex((item) => item.id === id);
  if (index === -1) return null;

  const updated: AdminBlogPost = {
    ...current[index],
    title: input.title.trim(),
    slug: input.slug.trim().toLowerCase() || current[index].slug,
    category: input.category,
    content: input.content.trim(),
    image: input.image || current[index].image,
    status: input.status,
  };
  const next = [...current];
  next[index] = updated;
  writePosts(next);
  if (liveEnabled()) {
    const work = isBackendId(id)
      ? liveUpdateBlogPost(id, input)
      : liveCreateBlogPost(input, updated.author);
    fireLive(
      "blog update",
      work.then((saved) => {
        writePosts(readPosts().map((item) => (item.id === id ? saved : item)));
      }),
    );
  }
  return updated;
}

export function deleteAdminBlogPost(id: string): boolean {
  const current = readPosts();
  const next = current.filter((item) => item.id !== id);
  if (next.length === current.length) return false;
  writePosts(next);
  if (liveEnabled() && isBackendId(id)) {
    fireLive("blog delete", liveDeleteBlogPost(id));
  }
  return true;
}

export function getBlogStats(items: readonly AdminBlogPost[]) {
  const count = (list: readonly AdminBlogPost[], status: AdminBlogStatus) =>
    list.filter((post) => post.status === status).length;

  if (IS_LIVE_API) {
    return {
      total: items.length,
      published: count(items, "published"),
      draft: count(items, "draft"),
      monthlyViews: items.reduce((sum, post) => sum + post.views, 0),
    };
  }

  return {
    total: BLOG_BASELINE.total + (items.length - INITIAL_ADMIN_BLOG_POSTS.length),
    published:
      BLOG_BASELINE.published +
      (count(items, "published") - count(INITIAL_ADMIN_BLOG_POSTS, "published")),
    draft:
      BLOG_BASELINE.draft +
      (count(items, "draft") - count(INITIAL_ADMIN_BLOG_POSTS, "draft")),
    monthlyViews: BLOG_BASELINE.monthlyViews,
  };
}

function subscribe(listener: () => void) {
  if (typeof window === "undefined") return () => {};
  const handleStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) listener();
  };
  window.addEventListener(CHANGE_EVENT, listener);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, listener);
    window.removeEventListener("storage", handleStorage);
  };
}

const SERVER_SNAPSHOT = JSON.stringify(INITIAL_ADMIN_BLOG_POSTS);

function getSnapshot(): string {
  if (typeof window === "undefined") return SERVER_SNAPSHOT;
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? SERVER_SNAPSHOT;
  } catch {
    return SERVER_SNAPSHOT;
  }
}

let lastLiveBlogSync = 0;
function syncLiveBlog() {
  if (!IS_LIVE_API || Date.now() - lastLiveBlogSync < 30_000) return;
  lastLiveBlogSync = Date.now();
  fetchLiveAdminBlogPosts()
    .then((posts) => writePosts(posts))
    .catch(() => {
      lastLiveBlogSync = 0;
    });
}

export function useAdminBlogPosts(): { posts: AdminBlogPost[]; ready: boolean } {
  useEffect(syncLiveBlog, []);
  const raw = useSyncExternalStore(subscribe, getSnapshot, () => SERVER_SNAPSHOT);
  try {
    const parsed = JSON.parse(raw) as AdminBlogPost[];
    return {
      posts: Array.isArray(parsed) ? parsed : INITIAL_ADMIN_BLOG_POSTS,
      ready: true,
    };
  } catch {
    return { posts: INITIAL_ADMIN_BLOG_POSTS, ready: true };
  }
}
