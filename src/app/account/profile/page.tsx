import type { Metadata } from "next";
import { AccountProfileContent } from "@/components/account/account-profile-content";

export const metadata: Metadata = {
  title: "اطلاعات حساب",
  description: "ویرایش اطلاعات شخصی حساب کاربری الماس اخوان",
  robots: { index: false, follow: false },
};

export default function AccountProfilePage() {
  return <AccountProfileContent />;
}
