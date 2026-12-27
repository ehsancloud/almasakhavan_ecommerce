import type { Metadata } from "next";
import { AccountDashboardContent } from "@/components/account/account-dashboard-content";

export const metadata: Metadata = {
  title: "حساب کاربری",
  description: "پیشخوان حساب کاربری الماس اخوان — مشاهده سفارش‌ها و ویرایش اطلاعات شخصی",
  robots: { index: false, follow: false },
};

export default function AccountPage() {
  return <AccountDashboardContent />;
}
