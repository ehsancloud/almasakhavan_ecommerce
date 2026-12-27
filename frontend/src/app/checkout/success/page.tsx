import type { Metadata } from "next";
import { Suspense } from "react";
import { PaymentResultPageSkeleton } from "@/components/skeletons/page-skeletons";
import { PaymentSuccessContent } from "@/components/checkout/payment-result-content";
import { Footer } from "@/components/layout/footer";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}): Promise<Metadata> {
  const { status } = await searchParams;
  return {
    title:
      status === "failed" || status === "canceled" || status === "cancelled"
        ? "پرداخت ناموفق"
        : "پرداخت موفق",
    robots: { index: false, follow: false },
  };
}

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
