import Image from "next/image";
import { cn } from "@/lib/cn";

/**
 * Brand artwork panel used on the auth pages (login / register / track).
 * Tall rounded image on desktop; a shorter banner on mobile.
 */
export function AuthBrandPanel({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-[26px] sm:rounded-[30px]",
        "aspect-[16/10] w-full sm:aspect-[16/9] lg:aspect-auto lg:h-full lg:min-h-[560px]",
        className,
      )}
    >
      <Image
        src="/77.jpeg"
        alt="شالیزار سرسبز شمال ایران و کیسه برنج — الماس اخوان"
        fill
        sizes="(max-width: 1024px) 100vw, 46vw"
        preload
        className="object-cover"
      />

      {/* Legibility gradient for the caption */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#0f2a10]/85 via-[#0f2a10]/45 to-transparent"
      />

      <div className="absolute inset-x-0 bottom-0 flex flex-col gap-1.5 p-5 text-white sm:gap-2 sm:p-7 lg:p-8">
        <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-bold backdrop-blur-sm sm:text-[11px]">
          <span className="h-1.5 w-1.5 rounded-full bg-brand-light" aria-hidden="true" />
          الماس اخوان • برنج ایرانی
        </span>
        <p className="text-lg font-bold leading-snug sm:text-xl lg:text-[22px]">
          از شالیزار تا سفره شما
        </p>
        <p className="max-w-[34ch] text-[11px] leading-6 text-white/85 sm:text-xs">
          سفارش‌ها و محصولات دلخواهتان، همه در یک حساب.
        </p>
      </div>
    </div>
  );
}
