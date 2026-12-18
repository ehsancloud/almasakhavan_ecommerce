import type { Metadata } from "next";
import { Suspense } from "react";
import { PaymentFailedContent } from "@/components/checkout/payment-result-content";
import { Footer } from "@/components/layout/footer";
import { PaymentResultPageSkeleton } from "@/components/skeletons/page-skeletons";

export const metadata: Metadata = {
  title: "پرداخت ناموفق",
  robots: { index: false, follow: false },
};

export default function CheckoutFailedPage() {
  return (
    <div className="flex flex-1 flex-col">
      <Suspense fallback={<PaymentResultPageSkeleton />}>
        <PaymentFailedContent />
      </Suspense>
      <Footer />
    </div>
  );
}
