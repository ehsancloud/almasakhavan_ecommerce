import Image from "next/image";
import Link from "next/link";
import { ArrowLeftIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

export interface WholesaleBannerSectionProps {
  imageSrc?: string;
  title?: string;
  subtitle?: string;
  ctaLabel?: string;
  href?: string;
  className?: string;
}

/**
 * Full-width wholesale rice banner matching desktop artwork and a crisp 3-panel mobile composition.
 */
export function WholesaleBannerSection({
  imageSrc = "/21.jpeg",
  title = "فروش عمده برنج",
  subtitle = "همکاری مطمئن برای کسب‌وکار شما",
  ctaLabel = "تماس با ما",
  href = "/wholesale",
  className,
}: WholesaleBannerSectionProps) {
  return (
    <section
      aria-label={title}
      className={cn("mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-10", className)}
    >
      {/* Desktop / Tablet: Full-bleed wide banner artwork */}
      <Link
        href={href}
        className="group relative hidden md:block aspect-[5/1] w-full overflow-hidden rounded-[26px] bg-[#E5EECA] shadow-card transition-shadow duration-300 hover:shadow-card-hover focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-primary/30"
      >
        <Image
          src={imageSrc}
          alt={`${title} - ${subtitle}`}
          fill
          sizes="(max-width: 1280px) 100vw, 1200px"
          className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.015]"
        />
      </Link>

      {/* Mobile: 3-panel banner reusing exact rice sack & tractor crops from /21.jpeg */}
      <div className="flex md:hidden items-stretch overflow-hidden rounded-[20px] bg-[#DDE9BD] shadow-card h-[116px] sm:h-[132px]">
        {/* Right (RTL Start): Rice sack photo slice */}
        <div className="relative w-[22%] shrink-0 overflow-hidden">
          <Image
            src={imageSrc}
            alt=""
            fill
            sizes="100px"
            aria-hidden="true"
            className="object-cover object-[99%_center]"
          />
        </div>

        {/* Center: Crisp text & CTA */}
        <div className="flex flex-1 flex-col items-center justify-center gap-1 px-2.5 text-center">
          <h2 className="text-base font-bold text-brand-dark leading-tight">
            {title}
          </h2>
          <p className="text-[10px] font-normal text-brand-dark/80 leading-tight">
            {subtitle}
          </p>
          <Button
            href={href}
            variant="primary"
            size="xs"
            className="mt-1 h-7 px-4 text-[11px]"
            endIcon={<ArrowLeftIcon className="h-3 w-3" />}
          >
            {ctaLabel}
          </Button>
        </div>

        {/* Left (RTL End): Tractor photo slice */}
        <div className="relative w-[25%] shrink-0 overflow-hidden">
          <Image
            src={imageSrc}
            alt=""
            fill
            sizes="110px"
            aria-hidden="true"
            className="object-cover object-[20%_center]"
          />
        </div>
      </div>
    </section>
  );
}
