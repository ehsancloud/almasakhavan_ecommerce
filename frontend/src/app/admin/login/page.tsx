import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminLoginForm } from "@/components/admin/auth/admin-login-form";
import { Skeleton, SkeletonCircle } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: "ورود به پنل مدیریت",
};

function LoginFallback() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-4 py-10">
      <div className="flex w-full max-w-[440px] flex-col gap-5 rounded-[28px] border border-border-subtle bg-surface-card p-8 shadow-card">
        <div className="flex flex-col items-center gap-3">
          <Skeleton className="h-12 w-40 rounded-2xl" />
          <SkeletonCircle className="h-6 w-28" />
          <Skeleton className="h-6 w-44 rounded-full" />
        </div>
        <Skeleton className="h-11 w-full rounded-2xl" />
        <Skeleton className="h-11 w-full rounded-2xl" />
        <Skeleton className="h-12 w-full rounded-full bg-brand-primary/20" />
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense fallback={<LoginFallback />}>
      <AdminLoginForm />
    </Suspense>
  );
}
