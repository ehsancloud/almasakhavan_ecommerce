import { CheckIcon } from "@/components/icons";
import { cn } from "@/lib/cn";
import { toPersianDigits } from "@/lib/format";

const STEPS = ["سبد خرید", "اطلاعات، ارسال و پرداخت", "نتیجه‌ی سفارش"] as const;

export interface CheckoutStepsProps {
  /** 1-based current step */
  current: 1 | 2 | 3;
  className?: string;
}

/** Three-step progress indicator shared by cart → checkout → result pages. */
export function CheckoutSteps({ current, className }: CheckoutStepsProps) {
  return (
    <ol
      aria-label="مراحل خرید"
      className={cn(
        "flex items-center justify-center gap-2 rounded-[22px] border border-border-subtle bg-white px-3 py-3 shadow-card sm:gap-4 sm:px-6",
        className,
      )}
    >
      {STEPS.map((label, index) => {
        const step = index + 1;
        const done = step < current;
        const active = step === current;
        return (
          <li key={label} className="flex items-center gap-2 sm:gap-4" aria-current={active ? "step" : undefined}>
            <span className="flex items-center gap-2">
              <span
                className={cn(
                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                  done && "bg-brand-primary text-white",
                  active && "bg-brand-dark text-white",
                  !done && !active && "bg-disabled-bg text-disabled-text",
                )}
              >
                {done ? <CheckIcon className="h-3.5 w-3.5" /> : toPersianDigits(step)}
              </span>
              <span className={cn("hidden text-xs font-bold sm:inline", active ? "text-brand-dark" : "text-text-muted")}>
                {label}
              </span>
            </span>
            {step < STEPS.length && <span aria-hidden="true" className="h-px w-6 bg-brand-primary/20 sm:w-14" />}
          </li>
        );
      })}
    </ol>
  );
}
