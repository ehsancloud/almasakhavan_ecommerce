import type { Metadata } from "next";
import { AdminProductForm } from "@/components/admin/products/product-form";

export const metadata: Metadata = { title: "افزودن محصول" };

export default function AdminNewProductPage() {
  return <AdminProductForm mode="create" />;
}
