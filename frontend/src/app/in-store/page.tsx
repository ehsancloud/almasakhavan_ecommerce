import type { Metadata } from "next";
import { InStoreDashboardView } from "@/components/in-store";

export const metadata: Metadata = { title: "داشبورد" };

export default function InStoreDashboardPage() {
  return <InStoreDashboardView />;
}
