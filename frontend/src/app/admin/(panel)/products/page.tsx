import type { Metadata } from "next";
import { AdminProductsListView } from "@/components/admin/products/products-list-view";

export const metadata: Metadata = { title: "محصولات" };

export default function AdminProductsPage() {
  return <AdminProductsListView />;
}
