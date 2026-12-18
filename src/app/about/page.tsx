import type { Metadata } from "next";
import { SITE_URL } from "@/app/layout";
import { AboutPageContent } from "@/components/about/about-page-content";
import { Footer } from "@/components/layout/footer";
import { ABOUT_PAGE } from "@/data/about";

export const metadata: Metadata = {
  title: "درباره ما",
  description:
    "آشنایی با داستان مجموعه الماس اخوان، فرآیند تامین مستقیم برنج اصیل ایرانی از شالیزارهای شمال تا سفره شما و ارزش‌های کیفیت و اعتماد.",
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
      "سال‌ها تجربه در تولید، بوجاری و عرضه مستقیم برنج اصیل شمال ایران بدون واسطه.",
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
      logo: `${SITE_URL}/Logo.png`,
      foundingDate: ABOUT_PAGE.organization.foundingDate,
      slogan: ABOUT_PAGE.organization.slogan,
      description:
        "تامین و عرضه مستقیم برنج اصیل ایرانی طارم، هاشمی، صدری، فجر و دودی از شالیزارهای شمال کشور.",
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
