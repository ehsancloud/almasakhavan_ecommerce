import type { Metadata } from "next";
import { InStoreCustomerForm } from "@/components/in-store";

export const metadata: Metadata = { title: "ثبت مشتری حضوری" };

export default function InStoreNewCustomerPage() {
  return <InStoreCustomerForm mode="create" />;
}
