export default function Loading() {
  return (
    <div
      role="status"
      aria-label="در حال بارگذاری"
      className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 pt-[100px] pb-16 sm:px-6"
    >
      <div className="h-24 w-full animate-pulse rounded-[24px] bg-surface-light" />
      <div className="h-72 w-full animate-pulse rounded-[24px] bg-surface-light" />
    </div>
  );
}
