import type { Metadata } from "next";
import { AdminCategoriesListView } from "@/components/admin/categories/categories-list-view";

export const metadata: Metadata = { title: "دسته‌بندی‌ها" };

export default function AdminCategoriesPage() {
  return <AdminCategoriesListView />;
}
