import { AboutSection } from "@/components/home/about-section";
import { BlogScrollerSection } from "@/components/home/blog-scroller-section";
import { HomePageContent } from "@/components/home/home-page-content";
import { CategoryGridSection } from "@/components/home/category-grid-section";
import { PromoBannersSection } from "@/components/home/promo-banners-section";
import { WholesaleBannerSection } from "@/components/home/wholesale-banner-section";
import { Footer } from "@/components/layout/footer";
import { IS_LIVE_API } from "@/config/env";
import { fetchLiveBlogPostsServer } from "@/lib/blog-live";

export default async function Home() {
  // Live mode: blog scroller uses real API articles (empty on backend
  // failure, section hides itself) — same source as the /blog listing.
  // Mock mode: BlogScrollerSection defaults to the static BLOG_POSTS.
  const blogPosts = IS_LIVE_API
    ? ((await fetchLiveBlogPostsServer()) ?? [])
    : undefined;

  return (
    <div className="flex flex-1 flex-col">
      <main className="flex flex-1 flex-col gap-12 sm:gap-16">
        <HomePageContent
          categoryGridSlot={<CategoryGridSection />}
          promoBannersSlot={<PromoBannersSection />}
          wholesaleBannerSlot={<WholesaleBannerSection />}
          aboutSlot={<AboutSection />}
          blogSlot={<BlogScrollerSection posts={blogPosts} />}
        />
      </main>
      <Footer />
    </div>
  );
}
