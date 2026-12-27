import type { Metadata } from "next";
import { InStorePaymentForm } from "@/components/in-store";

export const metadata: Metadata = { title: "ثبت پرداخت" };

export default function InStoreNewPaymentPage() {
  return <InStorePaymentForm mode="create" />;
}
