import type { Metadata } from "next";
import { AccountProfileContent } from "@/components/account/account-profile-content";

export const metadata: Metadata = {
  title: "اطلاعات حساب کاربری",
  description: "مشاهده و ویرایش اطلاعات حساب کاربری الماس اخوان",
  robots: { index: false, follow: false },
};

export default function AccountProfilePage() {
  return <AccountProfileContent />;
}
