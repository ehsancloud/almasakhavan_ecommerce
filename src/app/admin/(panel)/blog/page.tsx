import type { Metadata } from "next";
import { AdminBlogListView } from "@/components/admin/blog/blog-list-view";

export const metadata: Metadata = { title: "وبلاگ" };

export default function AdminBlogPage() {
  return <AdminBlogListView />;
}
