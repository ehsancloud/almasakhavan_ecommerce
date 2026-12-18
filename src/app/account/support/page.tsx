import type { Metadata } from "next";
import { AccountSupportListContent } from "@/components/account/account-support-list";

export const metadata: Metadata = {
  title: "پشتیبانی حساب کاربری",
  robots: { index: false, follow: false },
};

export default function AccountSupportPage() {
  return <AccountSupportListContent />;
}
