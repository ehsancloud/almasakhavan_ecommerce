import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthFlow } from "@/components/auth/auth-flow";
import { AuthShell } from "@/components/auth/auth-shell";
import { AuthFormSkeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: "ورود به حساب کاربری",
  description: "ورود یا ثبت‌نام با شماره موبایل و رمز یک‌بارمصرف در فروشگاه برنج الماس اخوان",
  robots: { index: false, follow: false },
};

function AuthFlowFallback() {
  return <AuthFormSkeleton fields={2} />;
}

export default function LoginPage() {
  return (
    <AuthShell>
      <Suspense fallback={<AuthFlowFallback />}>
        <AuthFlow mode="login" />
      </Suspense>
    </AuthShell>
  );
}
