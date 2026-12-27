import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountWalletContent } from "@/components/account/account-wallet";

export const metadata: Metadata = {
  title: "کیف پول",
  description: "موجودی، شارژ و گردش کیف پول حساب کاربری الماس اخوان",
  robots: { index: false, follow: false },
};

export default function AccountWalletPage() {
  return (
    <Suspense fallback={null}>
      <AccountWalletContent />
    </Suspense>
  );
}
