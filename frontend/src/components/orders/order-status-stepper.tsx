import { CheckIcon, CloseIcon } from "@/components/icons";
import {
  ORDER_STATUS_TONES,
  orderStatusLabel,
  buildOrderTimeline,
  formatOrderDate,
  type DemoOrder,
} from "@/lib/orders";
import { cn } from "@/lib/cn";

export interface OrderStatusProps {
  order: DemoOrder;
  className?: string;
}

/** Colored status pill shown in order lists and detail views. */
export function OrderStatusBadge({ order, className }: OrderStatusProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-bold leading-none sm:text-[11px]",
        ORDER_STATUS_TONES[order.status],
        className,
      )}
    >
      {orderStatusLabel(order, order.status)}
    </span>
  );
}

/**
 * Horizontal (desktop) / vertical (mobile) progress stepper for an order's status history.
 */
export function OrderStatusStepper({ order, className }: OrderStatusProps) {
  const timeline = buildOrderTimeline(order);

  return (
    <ol
      aria-label="مراحل وضعیت سفارش"
      className={cn(
        "flex flex-col gap-0 sm:flex-row sm:items-start sm:justify-between sm:gap-2",
        className,
      )}
    >
      {timeline.map((step, index) => {
        const isCancelled = step.status === "cancelled";
        const isLast = index === timeline.length - 1;
        return (
          <li
            key={step.status}
            aria-current={step.current ? "step" : undefined}
            className="relative flex flex-1 gap-3 sm:flex-col sm:items-center sm:gap-2 sm:text-center"
          >
            {/* Connector */}
            {!isLast && (
              <span
                aria-hidden="true"
                className={cn(
                  "absolute start-[15px] top-8 bottom-[-4px] w-0.5 rounded-full sm:hidden",
                  step.done && !isCancelled ? "bg-brand-primary" : "bg-border-subtle",
                )}
              />
            )}
            {!isLast && (
              <span
                aria-hidden="true"
                className={cn(
                  "hidden sm:block absolute top-[15px] start-[calc(50%+22px)] end-[calc(-50%+22px)] h-0.5 rounded-full",
                  step.done && !isCancelled ? "bg-brand-primary" : "bg-border-subtle",
                )}
              />
            )}

            <span
              className={cn(
                "relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-[11px] font-bold transition-colors",
                step.done && !isCancelled && "border-brand-primary bg-brand-primary text-white",
                step.done && isCancelled && "border-rose-text bg-rose-text text-white",
                !step.done && "border-border-subtle bg-white text-text-muted",
              )}
            >
              {step.done ? (
                isCancelled ? (
                  <CloseIcon className="h-3.5 w-3.5" />
                ) : (
                  <CheckIcon className="h-3.5 w-3.5" />
                )
              ) : (
                <span className="h-2 w-2 rounded-full bg-disabled-bg" />
              )}
            </span>

            <span className="flex flex-col gap-0.5 pt-0.5 sm:items-center sm:pt-0">
              <span
                className={cn(
                  "text-[11px] font-bold leading-5 sm:text-xs",
                  step.current
                    ? isCancelled
                      ? "text-rose-text"
                      : "text-brand-dark"
                    : step.done
                      ? "text-text-primary"
                      : "text-text-muted",
                )}
              >
                {step.label}
              </span>
              {step.at && (
                <span className="text-[10px] text-text-muted">
                  {formatOrderDate(step.at)}
                </span>
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
