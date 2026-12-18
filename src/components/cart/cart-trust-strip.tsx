import {
  CreditCardIcon,
  HeadsetIcon,
  ShieldCheckIcon,
  TruckIcon,
} from "@/components/icons";
import { cn } from "@/lib/cn";

const CART_TRUST_ITEMS = [
  {
    id: "payment",
    label: "پرداخت امن و آسان",
    icon: <CreditCardIcon className="h-6 w-6 text-brand-primary" />,
  },
  {
    id: "quality",
    label: "تضمین کیفیت کالا",
    icon: <ShieldCheckIcon className="h-6 w-6 text-brand-primary" />,
  },
  {
    id: "shipping",
    label: "ارسال سریع به سراسر کشور",
    icon: <TruckIcon className="h-6 w-6 text-brand-primary" />,
  },
  {
    id: "support",
    label: "پشتیبانی ۲۴ ساعته",
    icon: <HeadsetIcon className="h-6 w-6 text-brand-primary" />,
  },
];

export interface CartTrustStripProps {
  className?: string;
}

/**
 * Four-column trust assurance bar displayed beneath the cart table and summary.
 */
export function CartTrustStrip({ className }: CartTrustStripProps) {
  return (
    <section
      aria-label="مزایای خرید از الماس اخوان"
      className={cn(
        "rounded-[22px] sm:rounded-[24px] border border-brand-primary/10 bg-[#E8F2DA] px-4 py-4 sm:py-5",
        className,
      )}
    >
      <div className="grid grid-cols-2 gap-y-4 sm:grid-cols-4 sm:gap-0 sm:[&>*:not(:last-child)]:border-e sm:[&>*:not(:last-child)]:border-brand-primary/15">
        {CART_TRUST_ITEMS.map((item) => (
          <div
            key={item.id}
            className="flex flex-col items-center justify-center gap-1.5 px-2 text-center"
          >
            <span className="inline-flex shrink-0">{item.icon}</span>
            <span className="text-xs font-bold text-text-primary leading-snug">
              {item.label}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
