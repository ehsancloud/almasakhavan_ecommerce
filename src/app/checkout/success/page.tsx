import type { Metadata } from "next";
import { Suspense } from "react";
import { PaymentResultPageSkeleton } from "@/components/skeletons/page-skeletons";
import { PaymentSuccessContent } from "@/components/checkout/payment-result-content";
import { Footer } from "@/components/layout/footer";

export const metadata: Metadata = {
  title: "پرداخت موفق",
  robots: { index: false, follow: false },
};

export default function CheckoutSuccessPage() {
  return (
    <div className="flex flex-1 flex-col">
      <Suspense fallback={<PaymentResultPageSkeleton />}>
        <PaymentSuccessContent />
      </Suspense>
      <Footer />
    </div>
  );
}
