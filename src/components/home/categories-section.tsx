"use client";

import Image from "next/image";
import Link from "next/link";
import { GridIcon } from "@/components/icons";
import { SectionHeading } from "@/components/ui/section-heading";
import { PRODUCT_CATEGORIES, type CategoryItem } from "@/data/home";
import { cn } from "@/lib/cn";

export interface CategoriesSectionProps {
  title?: string;
  categories?: CategoryItem[];
  allCategoriesHref?: string;
  allCategoriesLabel?: string;
  /** Currently selected category id when controlled from the homepage. */
  activeCategoryId?: string;
  /** When provided, tiles act as buttons that select a category instead of navigating. */
  onSelectCategory?: (categoryId: string) => void;
  className?: string;
}

/**
 * Product categories grid. Acts as links by default, or as a controlled category
 * selector (with an "all" tile) when `onSelectCategory` is provided.
 */
export function CategoriesSection({
  title = "دسته‌بندی محصولات",
  categories = PRODUCT_CATEGORIES,
  allCategoriesHref = "/products",
  allCategoriesLabel = "مشاهده همه دسته‌ها",
  activeCategoryId,
  onSelectCategory,
  className,
}: CategoriesSectionProps) {
  const isSelectable = Boolean(onSelectCategory);
  const allLabel = isSelectable ? "همه محصولات" : allCategoriesLabel;

  return (
    <section className={cn("mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-10", className)}>
      <SectionHeading title={title} />

      <div className="mt-6 grid grid-cols-3 gap-2.5 sm:mt-8 sm:grid-cols-4 sm:gap-3 lg:grid-cols-8 lg:gap-4">
        {categories.map((category) => {
          const isActive = isSelectable && activeCategoryId === category.id;
          const tileClassName = cn(
            "group flex flex-col items-center justify-between gap-2 rounded-[20px] border p-2.5 transition-all duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-primary/25 sm:rounded-[24px] sm:p-3",
            isActive
              ? "border-brand-primary/40 bg-surface-light shadow-[0_10px_24px_-10px_rgba(23,70,21,0.35)]"
              : "border-transparent bg-[#F2F3EE] hover:border-brand-primary/15 hover:bg-surface-light",
          );
          const tileContent = (
            <>
              <div className="flex h-16 w-full items-center justify-center sm:h-20">
                <Image
                  src={category.image}
                  alt={category.title}
                  width={160}
                  height={160}
                  className="h-full w-auto object-contain mix-blend-multiply transition-transform duration-300 ease-out group-hover:scale-105"
                />
              </div>

              <span
                className={cn(
                  "text-center text-xs font-bold leading-snug sm:text-sm",
                  isActive ? "text-brand-dark" : "text-text-primary",
                )}
              >
                {category.title}
              </span>
            </>
          );

          return isSelectable ? (
            <button
              key={category.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => onSelectCategory?.(category.id)}
              className={cn(tileClassName, "cursor-pointer")}
            >
              {tileContent}
            </button>
          ) : (
            <Link key={category.id} href={category.href} className={tileClassName}>
              {tileContent}
            </Link>
          );
        })}

        {isSelectable ? (
          <button
            type="button"
            aria-pressed={activeCategoryId === "all"}
            onClick={() => onSelectCategory?.("all")}
            className={cn(
              "group flex cursor-pointer flex-col items-center justify-center gap-2 rounded-[20px] border p-2.5 text-brand-dark transition-all duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-primary/25 sm:rounded-[24px] sm:p-3",
              activeCategoryId === "all"
                ? "border-brand-primary/40 bg-[#DFECDA] shadow-[0_10px_24px_-10px_rgba(23,70,21,0.35)]"
                : "border-transparent bg-[#DFECDA] hover:bg-brand-light",
            )}
          >
            <GridIcon className="h-8 w-8 text-brand-primary transition-transform duration-300 ease-out group-hover:scale-105 sm:h-10 sm:w-10" />
            <span className="text-center text-[11px] font-bold leading-snug text-brand-dark sm:text-sm">
              {allLabel}
            </span>
          </button>
        ) : (
          <Link
            href={allCategoriesHref}
            className="group flex flex-col items-center justify-center gap-3 rounded-[20px] bg-[#DFECDA] p-2.5 text-brand-dark transition-colors duration-200 hover:bg-brand-light focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-primary/25 sm:rounded-[24px] sm:p-3"
          >
            <GridIcon className="h-8 w-8 text-brand-primary transition-transform duration-300 ease-out group-hover:scale-105 sm:h-10 sm:w-10" />
            <span className="text-center text-[11px] font-bold leading-snug text-brand-dark sm:text-sm">
              {allLabel}
            </span>
          </Link>
        )}
      </div>
    </section>
  );
}

