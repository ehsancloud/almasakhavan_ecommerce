import type { Metadata } from "next";
import { AccountSupportNewContent } from "@/components/account/account-support-new";

export const metadata: Metadata = {
  title: "تیکت جدید پشتیبانی",
  robots: { index: false, follow: false },
};

export default function AccountSupportNewPage() {
  return <AccountSupportNewContent />;
}
