import type { Metadata } from "next";
import { Footer } from "@/components/layout/footer";
import { NotFoundContent } from "@/components/not-found/not-found-content";

export const metadata: Metadata = {
  title: "صفحه یافت نشد",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <div className="flex flex-1 flex-col">
      <NotFoundContent />
      <Footer />
    </div>
  );
}
