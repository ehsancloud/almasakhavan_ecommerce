import { SafeImage as Image } from "@/components/ui/safe-image";
import Link from "next/link";
import { PRODUCT_CATEGORIES, type CategoryItem } from "@/data/home";
import { cn } from "@/lib/cn";

export interface CategoryGridSectionProps {
  categories?: CategoryItem[];
  className?: string;
}

/**
 * Four hardcoded categories (برنج، زعفران، چای، هل) as a 2×2 grid below
 * the hero. Each card IS Rubik's designed banner (title, slogan and
 * «مشاهده محصولات» button baked into the artwork), so there is no
 * overlaid text — the whole banner links to the products listing
 * filtered by that category. Banner aspect ≈ 12/5, close to the promo
 * cards below Bestsellers.
 */
export function CategoryGridSection({
  categories = PRODUCT_CATEGORIES,
  className,
}: CategoryGridSectionProps) {
  return (
    <section
      aria-label="دسته‌بندی محصولات"
      className={cn("mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-10", className)}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
        {categories.map((category) => (
          <Link
            key={category.id}
            href={category.href}
            aria-label={`دسته‌بندی ${category.title} — ${category.slogan}`}
            className="group relative block aspect-[12/5] w-full overflow-hidden rounded-[22px] bg-surface-light shadow-card transition-all duration-300 hover:-translate-y-0.5 hover:shadow-card-hover focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-primary/30 sm:rounded-[26px]"
          >
            <Image
              src={category.image}
              alt={category.alt}
              fill
              sizes="(max-width: 640px) 92vw, (max-width: 1280px) 46vw, 600px"
              className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]"
            />
          </Link>
        ))}
      </div>
    </section>
  );
}
