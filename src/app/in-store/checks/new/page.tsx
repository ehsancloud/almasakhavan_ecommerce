import type { Metadata } from "next";
import { InStoreCheckForm } from "@/components/in-store";

export const metadata: Metadata = { title: "ثبت چک جدید" };

export default function InStoreNewCheckPage() {
  return <InStoreCheckForm mode="create" />;
}
