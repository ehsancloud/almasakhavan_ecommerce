import type { Metadata } from "next";
import { AccountFavoritesContent } from "@/components/account/account-favorites-content";

export const metadata: Metadata = {
  title: "علاقه‌مندی‌ها",
  description: "محصولات علاقه‌مندی حساب کاربری الماس اخوان",
  robots: { index: false, follow: false },
};

export default function AccountFavoritesPage() {
  return <AccountFavoritesContent />;
}
