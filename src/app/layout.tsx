import type { Metadata } from "next";
import localFont from "next/font/local";
import { CartProvider } from "@/context/cart-context";
import { OfflineBanner } from "@/components/layout/offline-banner";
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
  title: {
    default: "الماس اخوان | طعم اصیل برنج ایرانی",
    template: "%s | الماس اخوان",
  },
  description: "فروشگاه تخصصی برنج اصیل و باکیفیت ایرانی الماس اخوان",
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
          {children}
          <OfflineBanner />
        </CartProvider>
      </body>
    </html>
  );
}
