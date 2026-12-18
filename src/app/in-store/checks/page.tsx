import type { Metadata } from "next";
import { InStoreChecksListView } from "@/components/in-store";

export const metadata: Metadata = { title: "مدیریت چک‌ها" };

export default function InStoreChecksPage() {
  return <InStoreChecksListView />;
}
