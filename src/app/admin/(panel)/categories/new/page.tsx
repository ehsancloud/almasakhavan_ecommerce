import type { Metadata } from "next";
import { AdminCategoryForm } from "@/components/admin/categories/category-form";

export const metadata: Metadata = { title: "دسته‌بندی جدید" };

export default function AdminNewCategoryPage() {
  return <AdminCategoryForm mode="create" />;
}
