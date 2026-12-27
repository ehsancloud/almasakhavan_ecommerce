"use client";

import { useEffect } from "react";
import { AlertTriangleIcon, RefreshIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    void error;
  }, [error]);

  return (
    <main className="mx-auto flex min-h-[60dvh] w-full max-w-2xl flex-col items-center justify-center px-4 py-16 text-center">
      <div className="flex w-full flex-col items-center gap-4 rounded-[28px] border border-border-subtle bg-surface-card p-8 shadow-card sm:p-10">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-rose-soft text-rose-text">
          <AlertTriangleIcon className="h-7 w-7" />
        </span>
        <h1 className="text-xl font-bold text-brand-dark sm:text-2xl">
          خطایی در بارگذاری صفحه رخ داد
        </h1>
        <p className="max-w-md text-xs leading-7 text-text-muted sm:text-sm">
          متأسفانه پردازش این صفحه با مشکل مواجه شد. می‌توانید دوباره تلاش کنید یا به
          صفحه‌ی اصلی فروشگاه برگردید.
        </p>
        <div className="mt-2 flex flex-wrap justify-center gap-3">
          <Button
            type="button"
            size="md"
            onClick={() => reset()}
            startIcon={<RefreshIcon className="h-4 w-4" />}
          >
            تلاش مجدد
          </Button>
          <Button href="/" variant="outline" size="md">
            صفحه‌ی اصلی
          </Button>
        </div>
      </div>
    </main>
  );
}
