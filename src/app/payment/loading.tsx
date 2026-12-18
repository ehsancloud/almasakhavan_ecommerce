export default function Loading() {
  return (
    <div
      role="status"
      aria-label="در حال بارگذاری"
      className="flex min-h-dvh items-center justify-center p-4"
    >
      <div className="h-64 w-full max-w-md animate-pulse rounded-[28px] bg-surface-light" />
    </div>
  );
}
