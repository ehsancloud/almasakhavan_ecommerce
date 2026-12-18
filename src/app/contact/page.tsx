import type { Metadata } from "next";
import { Suspense } from "react";
import { SITE_URL } from "@/app/layout";
import { ContactPageContent } from "@/components/contact/contact-page-content";
import { Footer } from "@/components/layout/footer";
import { ContactPageSkeleton } from "@/components/skeletons/page-skeletons";
import { SITE_CONTACT } from "@/data/site";

export const metadata: Metadata = {
  title: "تماس با ما",
  description:
    "راه‌های ارتباطی، شماره پشتیبانی، نقشه دفتر مرکزی و فرم ارسال پیام مستقیم به فروشگاه برنج الماس اخوان.",
  alternates: {
    canonical: "/contact",
  },
  openGraph: {
    type: "website",
    locale: "fa_IR",
    url: "/contact",
    siteName: "الماس اخوان",
    title: "تماس با ما | الماس اخوان",
    description:
      "همیشه در کنار شما هستیم — ارتباط با پشتیبانی تلفنی، ارسال پیام و درخواست فروش عمده برنج الماس اخوان.",
    images: [
      {
        url: "/تماس باما.jpeg",
        width: 1846,
        height: 512,
        alt: "تماس با الماس اخوان",
      },
    ],
  },
};

function ContactPageFallback() {
  return <ContactPageSkeleton />;
}

export default function ContactPage() {
  const contactJsonLd = {
    "@context": "https://schema.org",
    "@type": "ContactPage",
    name: "تماس با الماس اخوان",
    url: `${SITE_URL}/contact`,
    mainEntity: {
      "@type": "Organization",
      name: "الماس اخوان",
      email: SITE_CONTACT.email,
      telephone: "+98-21-12345678",
      address: {
        "@type": "PostalAddress",
        streetAddress: SITE_CONTACT.address,
        addressLocality: SITE_CONTACT.cityLabel,
        addressCountry: "IR",
      },
    },
  };

  return (
    <div className="flex flex-1 flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(contactJsonLd).replace(/</g, "\\u003c") }}
      />
      <Suspense fallback={<ContactPageFallback />}>
        <ContactPageContent />
      </Suspense>
      <Footer />
    </div>
  );
}
