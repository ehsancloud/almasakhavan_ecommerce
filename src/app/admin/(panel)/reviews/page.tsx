import type { Metadata } from "next";
import { AdminReviewsListView } from "@/components/admin/reviews/reviews-list-view";

export const metadata: Metadata = { title: "نظرات خریداران" };

export default function AdminReviewsPage() {
  return <AdminReviewsListView />;
}
