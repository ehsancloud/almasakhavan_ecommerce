import Image from "next/image";
import {
  ArrowLeftIcon,
  DiamondIcon,
  HandshakeIcon,
  SproutIcon,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

export interface AboutSectionProps {
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  description?: string;
  ctaLabel?: string;
  ctaHref?: string;
  imageSrc?: string;
  className?: string;
}

const ABOUT_FEATURES = [
  {
    id: "natural",
    label: "محصولات طبیعی",
    icon: <SproutIcon className="h-6 w-6 text-brand-primary" />,
  },
  {
    id: "trust",
    label: "اعتماد مشتریان",
    icon: <HandshakeIcon className="h-6 w-6 text-brand-primary" />,
  },
  {
    id: "quality",
    label: "کیفیت تضمینی",
    icon: <DiamondIcon className="h-6 w-6 text-brand-primary" />,
  },
];

/**
 * Brand story and trust pillars section matching desktop split and mobile stacked layouts.
 */
export function AboutSection({
  eyebrow = "درباره ما",
  title = "الماس اخوان",
  subtitle = "انتخابی مطمئن برای سفره‌های ایرانی",
  description = "مجموعه الماس اخوان با سال‌ها تجربه در زمینه تولید و عرضه برنج ایرانی، همواره در تلاش است تا با ارائه بهترین کیفیت، قیمت مناسب و خدمات مطلوب، رضایت مشتریان عزیز را جلب کند.",
  ctaLabel = "بیشتر بدانید",
  ctaHref = "/about",
  imageSrc = "/درباره ما.png",
  className,
}: AboutSectionProps) {
  return (
    <section
      className={cn(
        "w-full border-y border-border-subtle bg-white py-10 sm:py-16",
        className,
      )}
    >
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 sm:px-6 lg:grid lg:grid-cols-12 lg:items-center lg:gap-12 lg:px-10">
        {/* Mobile Heading */}
        <h2 className="text-center text-lg font-bold text-brand-dark lg:hidden">
          {eyebrow}
        </h2>

        {/* Right Column (RTL Start on desktop, below image on mobile): Content & Value Pillars */}
        <div className="order-2 flex flex-col items-start text-start lg:order-1 lg:col-span-6 lg:self-center lg:items-center lg:text-center">
          <div className="hidden lg:flex items-center gap-3.5">
            <span
              aria-hidden="true"
              className="h-px w-14 bg-brand-primary/35"
            />
            <span className="text-base font-bold text-brand-dark">
              {eyebrow}
            </span>
            <span
              aria-hidden="true"
              className="h-px w-14 bg-brand-primary/35"
            />
          </div>

          <h2 className="text-3xl sm:text-4xl lg:mt-2.5 lg:text-[46px] font-bold text-brand-dark leading-tight">
            {title}
          </h2>

          <p className="mt-1.5 text-base sm:text-xl font-bold text-text-primary lg:mt-2">
            {subtitle}
          </p>

          <p className="mt-3 max-w-xl text-xs sm:text-[15px] text-text-muted leading-loose lg:mt-4">
            {description}
          </p>

          <div className="mt-5 grid w-full max-w-lg grid-cols-3 gap-2.5 sm:gap-3.5 lg:mt-6">
            {ABOUT_FEATURES.map((feature) => (
              <div
                key={feature.id}
                className="flex flex-col items-center justify-center gap-2 rounded-2xl bg-surface-light px-2 sm:px-3 py-3.5 sm:py-4 text-center"
              >
                <span className="inline-flex shrink-0">{feature.icon}</span>
                <span className="text-[11px] sm:text-xs font-bold text-text-primary whitespace-nowrap">
                  {feature.label}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-6 lg:mt-7 self-start lg:self-center">
            <Button
              href={ctaHref}
              variant="primary"
              size="md"
              className="px-7"
              endIcon={<ArrowLeftIcon className="h-4 w-4" />}
            >
              {ctaLabel}
            </Button>
          </div>
        </div>

        {/* Left Column (RTL End on desktop, above copy on mobile): Organic Rice Image */}
        <div className="order-1 flex items-center justify-center lg:order-2 lg:col-span-6 lg:self-center">
          <Image
            src={imageSrc}
            alt={`${title} - ${subtitle}`}
            width={1024}
            height={1024}
            sizes="(max-width: 1024px) 90vw, 500px"
            className="h-auto w-full max-w-[360px] sm:max-w-[440px] lg:max-w-[460px] object-contain"
          />
        </div>
      </div>
    </section>
  );
}
