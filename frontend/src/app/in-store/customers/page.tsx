import type { Metadata } from "next";
import { InStoreCustomersListView } from "@/components/in-store";

export const metadata: Metadata = { title: "مشتریان حضوری" };

export default function InStoreCustomersPage() {
  return <InStoreCustomersListView />;
}
