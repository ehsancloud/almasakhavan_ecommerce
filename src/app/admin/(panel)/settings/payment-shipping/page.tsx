import type { Metadata } from "next";
import { AdminPaymentShippingView } from "@/components/admin/settings/payment-shipping-view";

export const metadata: Metadata = { title: "پرداخت و ارسال" };

export default function AdminSettingsPaymentShippingPage() {
  return <AdminPaymentShippingView />;
}
