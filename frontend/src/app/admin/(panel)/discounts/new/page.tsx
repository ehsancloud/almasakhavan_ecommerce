import type { Metadata } from "next";
import { AdminDiscountForm } from "@/components/admin/discounts/discount-form";

export const metadata: Metadata = { title: "ایجاد کد تخفیف" };

export default function AdminNewDiscountPage() {
  return <AdminDiscountForm mode="create" />;
}
