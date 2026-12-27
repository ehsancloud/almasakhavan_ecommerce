import type { Metadata } from "next";
import { AdminCustomerForm } from "@/components/admin/customers/customer-form";

export const metadata: Metadata = { title: "مشتری جدید" };

export default function AdminNewCustomerPage() {
  return <AdminCustomerForm mode="create" />;
}
