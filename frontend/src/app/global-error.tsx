"use client";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="fa" dir="rtl">
      <body className="flex min-h-dvh items-center justify-center bg-background p-4 text-text-primary font-sans">
        <div className="flex w-full max-w-md flex-col items-center gap-4 rounded-[28px] border border-border-subtle bg-surface-card p-8 text-center shadow-card">
          <h1 className="text-xl font-bold text-brand-dark">خطای غیرمنتظره (۵۰۰)</h1>
          <p className="text-xs leading-7 text-text-muted sm:text-sm">
            سامانه موقتاً با مشکل مواجه شده است. لطفاً صفحه‌ را بازآوری کنید.
          </p>
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex h-11 items-center justify-center rounded-full bg-brand-primary px-6 text-xs font-bold text-white transition-opacity hover:opacity-90 cursor-pointer"
          >
            تلاش مجدد
          </button>
        </div>
      </body>
    </html>
  );
}
