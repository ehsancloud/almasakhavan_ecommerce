import type { Metadata } from "next";
import { AdminBlogForm } from "@/components/admin/blog/blog-form";

export const metadata: Metadata = { title: "نوشته جدید" };

export default function AdminNewBlogPostPage() {
  return <AdminBlogForm mode="create" />;
}
