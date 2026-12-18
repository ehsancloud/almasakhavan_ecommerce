import type { Metadata } from "next";
import { CartPageContent } from "@/components/cart/cart-page-content";
import { Footer } from "@/components/layout/footer";

export const metadata: Metadata = {
  title: "سبد خرید | الماس اخوان",
  description: "مشاهده و مدیریت محصولات انتخاب‌شده در سبد خرید فروشگاه برنج الماس اخوان",
};

export default function CartPage() {
  return (
    <div className="flex flex-1 flex-col">
      <CartPageContent />
      <Footer />
    </div>
  );
}
