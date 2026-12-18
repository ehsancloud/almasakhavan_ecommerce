import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountSupportDetailContent } from "@/components/account/account-support-detail";

export const metadata: Metadata = {
  title: "جزئیات تیکت پشتیبانی",
  robots: { index: false, follow: false },
};

export default async function AccountSupportDetailPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  return (
    <Suspense>
      <AccountSupportDetailContent code={code} />
    </Suspense>
  );
}
