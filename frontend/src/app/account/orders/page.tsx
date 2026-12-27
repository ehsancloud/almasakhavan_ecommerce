import type { Metadata } from "next";
import { AccountOrdersContent } from "@/components/account/account-orders-content";

export const metadata: Metadata = {
  title: "سفارش‌های من",
  description: "تاریخچه سفارش‌های حساب کاربری الماس اخوان",
  robots: { index: false, follow: false },
};

export default function AccountOrdersPage() {
  return <AccountOrdersContent />;
}

