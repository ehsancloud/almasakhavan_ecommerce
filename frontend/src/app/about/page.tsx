import type { Metadata } from "next";
import { SITE_URL } from "@/app/layout";
import { AboutPageContent } from "@/components/about/about-page-content";
import { Footer } from "@/components/layout/footer";
import { ABOUT_PAGE } from "@/data/about";
import { LOGO_SRC } from "@/config/brand";

export const metadata: Metadata = {
  title: "درباره ما",
  description:
    "تجارتخانه اخوان سیگاری، بنیان‌گذاری‌شده در سال ۱۳۰۵؛ سه نسل در مسیر اصالت و اعتماد و خلق برندهای الماس اخوان و گرانمایه.",
  alternates: {
    canonical: "/about",
  },
  openGraph: {
    type: "website",
    locale: "fa_IR",
    url: "/about",
    siteName: "الماس اخوان",
    title: "درباره الماس اخوان | انتخابی مطمئن برای سفره‌های ایرانی",
    description:
      "یک قرن اصالت، اعتبار، کیفیت و اعتماد — از حاج غلامحسین تا نسل سوم.",
    images: [
      {
        url: "/درباره ما.png",
        width: 1024,
        height: 1024,
        alt: "درباره الماس اخوان",
      },
    ],
  },
};

export default function AboutPage() {
  const aboutJsonLd = {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    name: "درباره الماس اخوان",
    url: `${SITE_URL}/about`,
    mainEntity: {
      "@type": "Organization",
      name: "الماس اخوان",
      url: SITE_URL,
      logo: `${SITE_URL}${LOGO_SRC}`,
      foundingDate: ABOUT_PAGE.organization.foundingDate,
      slogan: ABOUT_PAGE.organization.slogan,
      description:
        "تجارتخانه اخوان سیگاری، بنیان‌گذاری‌شده در سال ۱۳۰۵؛ سه نسل در مسیر اصالت و اعتماد.",
    },
  };

  return (
    <div className="flex flex-1 flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(aboutJsonLd).replace(/</g, "\\u003c") }}
      />
      <AboutPageContent />
      <Footer />
    </div>
  );
}
