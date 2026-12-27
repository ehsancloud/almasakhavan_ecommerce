import type { Metadata } from "next";
import { InStoreSettingsView } from "@/components/in-store";

export const metadata: Metadata = { title: "تنظیمات پنل حضوری" };

export default function InStoreSettingsPage() {
  return <InStoreSettingsView />;
}
