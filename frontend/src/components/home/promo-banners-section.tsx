import { SafeImage as Image } from "@/components/ui/safe-image";
import Link from "next/link";
import { PROMO_BANNERS, type PromoBannerItem } from "@/data/home";
import { cn } from "@/lib/cn";

export interface PromoBannersSectionProps {
  banners?: PromoBannerItem[];
  className?: string;
}

/**
 * Promo cards (تخفیف ویژه / فروش عمده) below Bestsellers — their
 * original spot. The 2x2 grid below the hero is the four hardcoded
 * categories (category-grid-section.tsx), same card size.
 */
export function PromoBannersSection({
  banners = PROMO_BANNERS,
  className,
}: PromoBannersSectionProps) {
  return (
    <section
      aria-label="پیشنهادها و فروش عمده"
      className={cn("mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-10", className)}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
        {banners.map((banner) => (
          <Link
            key={banner.id}
            href={banner.href}
            className={cn(
              "group relative block aspect-[1493/640] w-full overflow-hidden rounded-[22px] sm:rounded-[26px] shadow-card transition-shadow duration-300 hover:shadow-card-hover focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-primary/30",
              banner.id === "wholesale" ? "bg-[#EFEFE7]" : "bg-[#FCE598]",
              banner.orderClass,
            )}
          >
            <Image
              src={banner.image}
              alt={banner.alt}
              fill
              sizes="(max-width: 640px) 100vw, 50vw"
              className={cn(
                "object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]",
                banner.id === "wholesale" && "scale-[1.025]",
              )}
            />
          </Link>
        ))}
      </div>
    </section>
  );
}
