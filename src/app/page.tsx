import { AboutSection } from "@/components/home/about-section";
import { HomePageContent } from "@/components/home/home-page-content";
import { PromoBannersSection } from "@/components/home/promo-banners-section";
import { WholesaleBannerSection } from "@/components/home/wholesale-banner-section";
import { Footer } from "@/components/layout/footer";

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <main className="flex flex-1 flex-col gap-12 sm:gap-16">
        <HomePageContent
          promoBannersSlot={<PromoBannersSection />}
          wholesaleBannerSlot={<WholesaleBannerSection />}
          aboutSlot={<AboutSection />}
        />
      </main>
      <Footer />
    </div>
  );
}
