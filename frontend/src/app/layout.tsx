import type { Metadata } from "next";
import localFont from "next/font/local";
import { CartProvider } from "@/context/cart-context";
import { OfflineBanner } from "@/components/layout/offline-banner";
import { SiteLoader } from "@/components/layout/site-loader";
import { FlyToCartOverlay } from "@/components/cart/fly-to-cart-overlay";
import { ToastProvider } from "@/components/admin/ui/toast";
import { SITE_URL } from "@/data/site";
import "./globals.css";

export { SITE_URL };

const modam = localFont({
  src: [
    {
      path: "../../public/Modam-Regular.ttf",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../public/Modam-Bold.ttf",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-modam",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  icons: { icon: [{ url: "/favicon.ico", sizes: "any" }, { url: "/icon.png", type: "image/png", sizes: "512x512" }], apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }] },
  title: {
    default: "الماس اخوان | طعم اصیل برنج ایرانی",
    template: "%s | الماس اخوان",
  },
  description: "فروشگاه تخصصی برنج اصیل و باکیفیت ایرانی الماس اخوان",
  openGraph: {
    type: "website",
    locale: "fa_IR",
    url: SITE_URL,
    siteName: "الماس اخوان",
    title: "الماس اخوان | طعم اصیل برنج ایرانی",
    description: "فروشگاه تخصصی برنج اصیل و باکیفیت ایرانی الماس اخوان",
    images: [{ url: "/og-image.jpg", width: 1200, height: 630, type: "image/jpeg", alt: "الماس اخوان — سه نسل در مسیر اصالت و اعتماد" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "الماس اخوان | طعم اصیل برنج ایرانی",
    description: "فروشگاه تخصصی برنج اصیل و باکیفیت ایرانی الماس اخوان",
    images: ["/og-image.jpg"],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="fa"
      dir="rtl"
      className={`${modam.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-text-primary font-sans selection:bg-brand-light selection:text-brand-dark">
        <CartProvider>
          <ToastProvider>
            <SiteLoader />
            {children}
            <OfflineBanner />
            <FlyToCartOverlay />
          </ToastProvider>
        </CartProvider>
      </body>
    </html>
  );
}
