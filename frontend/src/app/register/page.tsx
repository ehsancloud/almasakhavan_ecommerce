import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthFlow } from "@/components/auth/auth-flow";
import { AuthShell } from "@/components/auth/auth-shell";
import { AuthFormSkeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: "ساخت حساب کاربری",
  description: "ثبت‌نام سریع با شماره موبایل و کد تأیید در فروشگاه برنج الماس اخوان",
  robots: { index: false, follow: false },
};

function AuthFlowFallback() {
  return <AuthFormSkeleton fields={3} />;
}

export default function RegisterPage() {
  return (
    <AuthShell>
      <Suspense fallback={<AuthFlowFallback />}>
        <AuthFlow mode="register" />
      </Suspense>
    </AuthShell>
  );
}
