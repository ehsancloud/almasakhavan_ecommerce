import type { Metadata } from "next";
import { Suspense } from "react";
import { CheckoutPageContent } from "@/components/checkout/checkout-page-content";
import { Footer } from "@/components/layout/footer";

export const metadata: Metadata = {
  title: "تکمیل خرید",
  description: "ثبت مشخصات، آدرس، نوع ارسال و پرداخت سفارش در فروشگاه برنج الماس اخوان",
  robots: { index: false, follow: false },
};

export default function CheckoutPage() {
  return (
    <div className="flex flex-1 flex-col">
      <Suspense fallback={<div className="min-h-dvh bg-background" />}>
        <CheckoutPageContent />
      </Suspense>
      <Footer />
    </div>
  );
}
