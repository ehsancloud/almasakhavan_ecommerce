export default function Loading() {
  return (
    <div
      role="status"
      aria-label="در حال بارگذاری"
      className="mx-auto flex min-h-[50dvh] w-full max-w-5xl flex-col gap-5 px-4 pt-[100px] pb-16 sm:px-6"
    >
      <div className="h-36 w-full animate-pulse rounded-[28px] bg-surface-light" />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="h-96 animate-pulse rounded-[24px] bg-surface-light" />
        <div className="h-56 animate-pulse rounded-[24px] bg-surface-light" />
      </div>
    </div>
  );
}
