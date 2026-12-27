"use client";

import { normalizeCategorySlug } from "@/config/categories";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckIcon,
  CloseIcon,
  SlidersIcon,
} from "@/components/icons";
import { Header } from "@/components/layout/header";
import { ProductCard } from "@/components/product/product-card";
import { PriceRangeSlider } from "@/components/products/price-range-slider";
import { ProductsBanner } from "@/components/products/products-banner";
import {
  QuickBuySidebar,
  type GuideSelection,
} from "@/components/products/quick-buy-sidebar";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import {
  CATALOG_PRODUCTS,
  PRICE_MAX,
  PRICE_MIN,
  PRODUCT_CATEGORY_OPTIONS,
  QUALITY_OPTIONS,
  SORT_OPTIONS,
  WEIGHT_OPTIONS,
  formatWeight,
  getCheapestCardVariant,
  getCategoryDisplayName,
  type CatalogProduct,
  type ProductCategory,
  type ProductSortOption,
  type RiceQuality,
  type RiceWeight,
} from "@/data/products";
import {
  getActiveVariants,
  useAdminProducts,
} from "@/lib/admin/products-store";
import { adminProductToCatalogProduct } from "@/lib/inventory/store";
import { useCart } from "@/context/cart-context";
import { cn } from "@/lib/cn";
import { formatPrice, toPersianDigits } from "@/lib/format";
import { normalizeQuery } from "@/lib/search";
import { IS_LIVE_API } from "@/config/env";
import { fetchLiveProducts } from "@/lib/live-api";

/** Old links (?category=tarom) land on the hardcoded برنج category. */
function normalizeInitialCategory(
  value: string | null,
): ProductCategory | null {
  if (!value) return null;
  return normalizeCategorySlug(value);
}

const RICE_CATEGORIES: ProductCategory[] = ["rice"];

interface FilterCheckboxProps {
  label: string;
  checked: boolean;
  onToggle: () => void;
}

function FilterCheckbox({ label, checked, onToggle }: FilterCheckboxProps) {
  return (
    <label className="flex items-center gap-2.5 text-xs sm:text-sm text-text-primary cursor-pointer select-none transition-colors hover:text-brand-dark">
      <input
        type="checkbox"
        checked={checked}
        onChange={onToggle}
        className="sr-only"
      />
      <span
        aria-hidden="true"
        className={cn(
          "flex h-4 w-4 shrink-0 items-center justify-center rounded-[5px] border transition-colors",
          checked
            ? "border-brand-primary bg-brand-primary text-white"
            : "border-brand-primary/25 bg-white",
        )}
      >
        {checked && <CheckIcon className="h-3 w-3" />}
      </span>
      <span>{label}</span>
    </label>
  );
}

/**
 * Interactive Products catalog with banner slider, multi-facet filters, sorting, and quick-buy sidebar.
 */
export function ProductsCatalog() {
  const searchParams = useSearchParams();
  const paramsKey = searchParams.toString();

  return (
    <ProductsCatalogContent
      key={paramsKey}
      initialCategory={searchParams.get("category")}
      initialDiscount={searchParams.get("discount") === "true"}
      initialQuery={searchParams.get("q") ?? ""}
    />
  );
}

interface ProductsCatalogContentProps {
  initialCategory: string | null;
  initialDiscount: boolean;
  initialQuery: string;
}

function ProductsCatalogContent({
  initialCategory,
  initialDiscount,
  initialQuery,
}: ProductsCatalogContentProps) {

  const [selectedCategories, setSelectedCategories] = useState<ProductCategory[]>(
    normalizeInitialCategory(initialCategory) ? [normalizeInitialCategory(initialCategory) as ProductCategory] : [],
  );
  const [selectedQualities, setSelectedQualities] = useState<RiceQuality[]>([]);
  const [selectedWeights, setSelectedWeights] = useState<RiceWeight[]>([]);
  const [priceRange, setPriceRange] = useState<[number, number]>([
    PRICE_MIN,
    PRICE_MAX,
  ]);
  const [discountOnly, setDiscountOnly] = useState(initialDiscount);
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [sortBy, setSortBy] = useState<ProductSortOption>("best-selling");

  // Filters start collapsed on every breakpoint and expand only when the user opens them.
  const [desktopFiltersOpen, setDesktopFiltersOpen] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const { totalCount, quantitiesById, setItemQuantity } = useCart();
  const { products: adminProducts } = useAdminProducts();
  const filterAnchorRef = useRef<HTMLDivElement | null>(null);
  const gridAnchorRef = useRef<HTMLDivElement | null>(null);

  const [liveCatalog, setLiveCatalog] = useState<CatalogProduct[] | null>(null);
  const [liveLoadFailed, setLiveLoadFailed] = useState(false);
  useEffect(() => {
    if (!IS_LIVE_API) return;
    let cancelled = false;
    fetchLiveProducts()
      .then((products) => {
        if (!cancelled) setLiveCatalog(products);
      })
      .catch(() => {
        if (!cancelled) setLiveLoadFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Merge live admin-created products with static catalog & sync lowest active variant price (D12).
  const liveLoading = IS_LIVE_API && liveCatalog === null && !liveLoadFailed;
  const allCatalogProducts = useMemo(() => {
    // Live mode never flashes the sample catalog while loading (or when
    // the real catalog is empty); only a hard fetch failure falls back.
    if (IS_LIVE_API && !liveLoadFailed) return liveCatalog ?? [];
    if (liveCatalog) return liveCatalog;
    const byId = new Map<string, CatalogProduct>();
    for (const p of CATALOG_PRODUCTS) {
      const live = adminProducts.find((a) => a.slug === p.id || a.id === p.id);
      if (live && live.status === "draft") continue;
      if (live) {
        // Attach the real admin variants so card pricing picks the
        // cheapest variant directly. (Previously price was overwritten
        // with the lowest variant price while originalPrice/weights
        // stayed base-pack, so cheapest-card scaling divided twice.)
        byId.set(p.id, {
          ...p,
          variants: live.variants.map((v) => ({
            id: v.id,
            title: v.weightLabel,
            weightLabel: v.weightLabel,
            weight: v.weightValue,
            price: v.price,
            originalPrice: v.originalPrice,
            stock: v.stock,
            sku: v.sku,
            active: v.active,
          })),
        });
      } else {
        byId.set(p.id, p);
      }
    }
    for (const admin of adminProducts) {
      if (admin.status === "draft") continue;
      const key = admin.slug || admin.id;
      if (!byId.has(key) && !byId.has(admin.id)) {
        byId.set(key, adminProductToCatalogProduct(admin));
      }
    }
    return Array.from(byId.values());
  }, [adminProducts, liveCatalog, liveLoadFailed]);

  const isPriceFiltered = priceRange[0] > PRICE_MIN || priceRange[1] < PRICE_MAX;

  const activeFilterCount =
    selectedCategories.length +
    selectedQualities.length +
    selectedWeights.length +
    (isPriceFiltered ? 1 : 0) +
    (discountOnly ? 1 : 0) +
    (searchQuery.trim() ? 1 : 0);

  const toggleCategory = (value: ProductCategory) => {
    setSelectedCategories((prev) =>
      prev.includes(value) ? prev.filter((item) => item !== value) : [...prev, value],
    );
  };

  const toggleQuality = (value: RiceQuality) => {
    setSelectedQualities((prev) =>
      prev.includes(value) ? prev.filter((item) => item !== value) : [...prev, value],
    );
  };

  const toggleWeight = (value: RiceWeight) => {
    setSelectedWeights((prev) =>
      prev.includes(value) ? prev.filter((item) => item !== value) : [...prev, value],
    );
  };

  const resetAllFilters = () => {
    setSelectedCategories([]);
    setSelectedQualities([]);
    setSelectedWeights([]);
    setPriceRange([PRICE_MIN, PRICE_MAX]);
    setDiscountOnly(false);
    setSearchQuery("");
  };

  const filteredProducts = useMemo(() => {
    const query = normalizeQuery(searchQuery);

    const matches = allCatalogProducts.filter((product) => {
      if (
        selectedCategories.length > 0 &&
        !selectedCategories.includes(product.category)
      ) {
        return false;
      }

      if (
        selectedQualities.length > 0 &&
        !selectedQualities.includes(product.quality)
      ) {
        return false;
      }

      if (
        selectedWeights.length > 0 &&
        !selectedWeights.some((weight) => product.weights.includes(weight))
      ) {
        return false;
      }

      // The default slider bounds (۵۰هزار–۳میلیون) must not silently hide
      // real products priced outside them — محصول تست at ۱ تومان vanished
      // from /products while the quick-guide still recommended it. Only
      // filter by price once the user actually narrows the range.
      const cardPrice = getCheapestCardVariant(product).price;
      if (
        isPriceFiltered &&
        (cardPrice < priceRange[0] || cardPrice > priceRange[1])
      ) {
        return false;
      }

      if (discountOnly && !product.isDiscounted) {
        return false;
      }

      if (query) {
        const haystack = normalizeQuery(
          `${product.title} ${product.subtitle} ${product.description} ${product.origin} ${product.highlights.join(" ")} ${getCategoryDisplayName(product.category)}`,
        );
        const tokens = query.split(" ").filter(Boolean);
        if (!tokens.every((token) => haystack.includes(token))) return false;
      }

      return true;
    });

    const sorted = [...matches];
    switch (sortBy) {
      case "best-selling":
        sorted.sort((a, b) => a.salesRank - b.salesRank);
        break;
      case "newest":
        sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        break;
      case "cheapest":
        sorted.sort(
          (a, b) =>
            getCheapestCardVariant(a).price - getCheapestCardVariant(b).price,
        );
        break;
      case "expensive":
        sorted.sort(
          (a, b) =>
            getCheapestCardVariant(b).price - getCheapestCardVariant(a).price,
        );
        break;
    }

    // Out-of-stock products always sink below in-stock ones; the chosen
    // sort remains the order inside each group (Array.sort is stable).
    const stockRank = (product: CatalogProduct) => {
      if (product.variants && product.variants.length > 0) {
        return product.variants.some((v) => v.stock > 0) ? 0 : 1;
      }
      const live = adminProducts.find(
        (a) => a.slug === product.id || a.id === product.id,
      );
      if (!live || !live.manageStock) return 0;
      const activeVars = getActiveVariants(live);
      return activeVars.length === 0 || activeVars.some((v) => v.stock > 0)
        ? 0
        : 1;
    };
    sorted.sort((a, b) => stockRank(a) - stockRank(b));

    return sorted;
  }, [
    adminProducts,
    allCatalogProducts,
    selectedCategories,
    selectedQualities,
    selectedWeights,
    priceRange,
    discountOnly,
    searchQuery,
    sortBy,
    isPriceFiltered,
  ]);

  const recommendedProduct =
    filteredProducts[0] ??
    allCatalogProducts.find((p) => p.id === "tarom-hashemi") ??
    allCatalogProducts[0];

  const handleQuantityChange = (productId: string, nextQuantity: number) => {
    const product = allCatalogProducts.find((item) => item.id === productId);
    if (!product) return;
    const live = adminProducts.find((a) => a.slug === product.id || a.id === product.id);
    const activeVars = live ? getActiveVariants(live) : [];
    // Add-to-cart adds the cheapest variant the card displays.
    const card = getCheapestCardVariant(product);
    const chosenVar =
      activeVars.find((v) => v.id === card.variantId) ??
      activeVars
        .filter((v) => v.stock > 0)
        .sort((a, b) => a.price - b.price)[0] ??
      [...activeVars].sort((a, b) => a.price - b.price)[0] ??
      null;
    if (chosenVar && live?.manageStock && chosenVar.stock <= 0) return;

    setItemQuantity(
      {
        id: chosenVar ? chosenVar.id : product.id,
        productId: live?.id ?? product.id,
        variantId: chosenVar?.id,
        sku: chosenVar?.sku,
        maxStock: chosenVar && live?.manageStock ? chosenVar.stock : undefined,
        title: product.title,
        weightLabel: chosenVar ? chosenVar.weightLabel : card.weightLabel,
        unitPrice: chosenVar ? chosenVar.price : card.price,
        image: product.image,
        href: product.href,
      },
      nextQuantity,
    );
  };

  const handleGuideSelect = (selection: GuideSelection) => {
    switch (selection.step) {
      case "type":
        setSelectedCategories(
          selection.value === "rice"
            ? RICE_CATEGORIES
            : selection.value === "all"
              ? []
              : [selection.value as ProductCategory],
        );
        break;
      case "quality":
        setSelectedQualities(
          selection.value === "all"
            ? []
            : [selection.value as RiceQuality],
        );
        break;
      case "weight":
        setSelectedWeights(
          selection.value === "all" ? [] : [Number(selection.value)],
        );
        break;
      case "budget":
        setPriceRange(
          selection.value === "economy"
            ? [PRICE_MIN, 350000]
            : selection.value === "mid"
              ? [350000, 550000]
              : selection.value === "premium"
                ? [550000, PRICE_MAX]
                : [PRICE_MIN, PRICE_MAX],
        );
        break;
    }
    gridAnchorRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  const handleApplyFilters = () => {
    setMobileFiltersOpen(false);
    gridAnchorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <>
      <Header
        activePath="/products"
        cartCount={totalCount}
        sticky
        onSearchSubmit={(query) => {
          setSearchQuery(query);
          gridAnchorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        }}
      />

      <main className="mx-auto flex w-full max-w-[1360px] flex-1 flex-col gap-6 sm:gap-8 px-4 pt-[92px] pb-14 sm:px-6 sm:pt-[110px] sm:pb-20 lg:px-10">
        {/* Breadcrumb */}
        <Breadcrumb
          items={[
            { label: "صفحه اصلی", href: "/" },
            { label: "محصولات" },
          ]}
          currentHref="/products"
        />

        {/* Top Hero Banner Slider */}
        <ProductsBanner />

        {/* Two-Column Catalog Layout (RTL: Main on Right, Quick-Buy Sidebar on Left) */}
        <div
          id="catalog-grid"
          ref={filterAnchorRef}
          className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_272px] scroll-mt-24"
        >
          {/* Main Column */}
          <div className="flex min-w-0 flex-col gap-5">
            {/* Sort & Filter Trigger Bar */}
            <div className="rounded-[24px] lg:rounded-full border border-border-subtle bg-white px-3.5 py-2.5 sm:px-5 shadow-card">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2 sm:gap-3 overflow-x-auto pb-0.5 sm:pb-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  <span className="text-xs sm:text-sm font-bold text-text-primary whitespace-nowrap shrink-0">
                    مرتب‌سازی بر اساس:
                  </span>

                  <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                    {SORT_OPTIONS.map((option) => {
                      const isActive = sortBy === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => setSortBy(option.value)}
                          className={cn(
                            "rounded-full px-3.5 py-1.5 text-xs sm:text-[13px] whitespace-nowrap transition-colors cursor-pointer",
                            isActive
                              ? "bg-brand-dark font-bold text-white"
                              : "text-text-primary hover:bg-surface-light hover:text-brand-dark",
                          )}
                        >
                          {option.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Filter Toggle Buttons (separate responsive toggles avoid hydration mismatch) */}
                <button
                  type="button"
                  aria-expanded={desktopFiltersOpen}
                  aria-controls="catalog-filters-panel"
                  onClick={() => setDesktopFiltersOpen((prev) => !prev)}
                  className={cn(
                    "hidden lg:inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-full border px-4 text-xs font-bold transition-colors cursor-pointer",
                    desktopFiltersOpen || activeFilterCount > 0
                      ? "border-brand-primary/25 bg-surface-light text-brand-dark"
                      : "border-border-subtle bg-background text-text-primary hover:bg-surface-light",
                  )}
                >
                  <SlidersIcon className="h-4 w-4 text-brand-primary" />
                  <span>{desktopFiltersOpen ? "بستن فیلترها" : "فیلترها"}</span>
                  {activeFilterCount > 0 && (
                    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-primary px-1.5 text-[11px] text-white tabular-nums">
                      {toPersianDigits(activeFilterCount)}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  aria-expanded={mobileFiltersOpen}
                  aria-controls="catalog-filters-panel"
                  onClick={() => setMobileFiltersOpen((prev) => !prev)}
                  className={cn(
                    "inline-flex lg:hidden h-9 w-full sm:w-auto shrink-0 items-center justify-center gap-2 rounded-full border px-4 text-xs font-bold transition-colors cursor-pointer",
                    mobileFiltersOpen || activeFilterCount > 0
                      ? "border-brand-primary/25 bg-surface-light text-brand-dark"
                      : "border-border-subtle bg-background text-text-primary hover:bg-surface-light",
                  )}
                >
                  <SlidersIcon className="h-4 w-4 text-brand-primary" />
                  <span>{mobileFiltersOpen ? "بستن فیلترها" : "فیلترها"}</span>
                  {activeFilterCount > 0 && (
                    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-primary px-1.5 text-[11px] text-white tabular-nums">
                      {toPersianDigits(activeFilterCount)}
                    </span>
                  )}
                </button>
              </div>
            </div>

            {/* Collapsible Filter Panel (Accordion — collapsed by default on all breakpoints) */}
            <div
              id="catalog-filters-panel"
              className={cn(
                "grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] -mt-1",
                mobileFiltersOpen
                  ? "grid-rows-[1fr] opacity-100"
                  : "grid-rows-[0fr] opacity-0 pointer-events-none",
                desktopFiltersOpen
                  ? "lg:grid-rows-[1fr] lg:opacity-100 lg:pointer-events-auto"
                  : "lg:grid-rows-[0fr] lg:opacity-0 lg:pointer-events-none",
              )}
            >
              <div className="overflow-hidden">
                <div
                  role="region"
                  aria-label="فیلترهای محصولات"
                  // Keep the collapsed panel out of the tab order / a11y tree.
                  inert={!mobileFiltersOpen && !desktopFiltersOpen}
                  aria-hidden={!mobileFiltersOpen && !desktopFiltersOpen}
                  className="rounded-[24px] border border-border-subtle bg-white p-4 sm:p-5 shadow-card"
                >
                  <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4 lg:gap-0 lg:[&>*:not(:last-child)]:border-e lg:[&>*:not(:last-child)]:border-border-subtle">
                    {/* Product Category */}
                    <div className="flex flex-col gap-3 lg:pe-5">
                      <h3 className="text-sm font-bold text-brand-dark">دسته‌بندی</h3>
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-1">
                        {PRODUCT_CATEGORY_OPTIONS.map((option) => (
                          <FilterCheckbox
                            key={option.value}
                            label={getCategoryDisplayName(option.value)}
                            checked={selectedCategories.includes(option.value)}
                            onToggle={() => toggleCategory(option.value)}
                          />
                        ))}
                      </div>
                    </div>

                    {/* Quality */}
                    <div className="flex flex-col gap-3 lg:px-5">
                      <h3 className="text-sm font-bold text-brand-dark">درجه کیفیت</h3>
                      <div className="flex flex-col gap-2.5">
                        {QUALITY_OPTIONS.map((option) => (
                          <FilterCheckbox
                            key={option.value}
                            label={option.label}
                            checked={selectedQualities.includes(option.value)}
                            onToggle={() => toggleQuality(option.value)}
                          />
                        ))}
                      </div>

                      <div className="mt-1 border-t border-border-subtle pt-3">
                        <FilterCheckbox
                          label="فقط تخفیف‌دارها"
                          checked={discountOnly}
                          onToggle={() => setDiscountOnly((prev) => !prev)}
                        />
                      </div>
                    </div>

                    {/* Price Range */}
                    <div className="flex flex-col gap-3 lg:px-5">
                      <h3 className="text-sm font-bold text-brand-dark">محدوده قیمت</h3>
                      <PriceRangeSlider
                        value={priceRange}
                        onChange={setPriceRange}
                        className="mt-1"
                      />
                    </div>

                    {/* Weight */}
                    <div className="flex flex-col gap-3 lg:ps-5">
                      <h3 className="text-sm font-bold text-brand-dark">وزن بسته‌بندی</h3>
                      <div className="flex flex-col gap-2.5">
                        {WEIGHT_OPTIONS.map((option) => (
                          <FilterCheckbox
                            key={option.value}
                            label={option.label}
                            checked={selectedWeights.includes(option.value)}
                            onToggle={() => toggleWeight(option.value)}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Filter Actions */}
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
                    <div className="flex items-center gap-2.5">
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={handleApplyFilters}
                        className="px-6"
                      >
                        اعمال فیلتر ({toPersianDigits(filteredProducts.length)} کالا)
                      </Button>

                      {activeFilterCount > 0 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={resetAllFilters}
                          className="text-text-muted hover:text-rose-text hover:bg-rose-soft/60"
                        >
                          پاک کردن فیلترها
                        </Button>
                      )}
                    </div>

                    <span className="text-xs text-text-muted">
                      {liveLoading
                        ? "در حال بارگذاری محصولات…"
                        : `نمایش ${toPersianDigits(filteredProducts.length)} محصول از ${toPersianDigits(allCatalogProducts.length)}`}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Active Filter Chips */}
            {activeFilterCount > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                {searchQuery.trim() && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="inline-flex items-center gap-1.5 rounded-full border border-brand-primary/20 bg-surface-light px-3 py-1 text-xs font-bold text-brand-dark cursor-pointer hover:bg-brand-light"
                  >
                    <span>جستجو: {searchQuery}</span>
                    <CloseIcon className="h-3.5 w-3.5" />
                  </button>
                )}

                {selectedCategories.map((cat) => {
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => toggleCategory(cat)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-brand-primary/20 bg-surface-light px-3 py-1 text-xs font-bold text-brand-dark cursor-pointer hover:bg-brand-light"
                    >
                      <span>{getCategoryDisplayName(cat)}</span>
                      <CloseIcon className="h-3.5 w-3.5" />
                    </button>
                  );
                })}

                {selectedQualities.map((quality) => {
                  const label =
                    QUALITY_OPTIONS.find((item) => item.value === quality)?.label ??
                    quality;
                  return (
                    <button
                      key={quality}
                      type="button"
                      onClick={() => toggleQuality(quality)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-brand-primary/20 bg-surface-light px-3 py-1 text-xs font-bold text-brand-dark cursor-pointer hover:bg-brand-light"
                    >
                      <span>{label}</span>
                      <CloseIcon className="h-3.5 w-3.5" />
                    </button>
                  );
                })}

                {selectedWeights.map((weight) => {
                  const label =
                    WEIGHT_OPTIONS.find((item) => item.value === weight)?.label ??
                    formatWeight(weight);
                  return (
                    <button
                      key={weight}
                      type="button"
                      onClick={() => toggleWeight(weight)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-brand-primary/20 bg-surface-light px-3 py-1 text-xs font-bold text-brand-dark cursor-pointer hover:bg-brand-light"
                    >
                      <span>{label}</span>
                      <CloseIcon className="h-3.5 w-3.5" />
                    </button>
                  );
                })}

                {isPriceFiltered && (
                  <button
                    type="button"
                    onClick={() => setPriceRange([PRICE_MIN, PRICE_MAX])}
                    className="inline-flex items-center gap-1.5 rounded-full border border-brand-primary/20 bg-surface-light px-3 py-1 text-xs font-bold text-brand-dark cursor-pointer hover:bg-brand-light"
                  >
                    <span>
                      {formatPrice(priceRange[0])} تا {formatPrice(priceRange[1])} تومان
                    </span>
                    <CloseIcon className="h-3.5 w-3.5" />
                  </button>
                )}

                {discountOnly && (
                  <button
                    type="button"
                    onClick={() => setDiscountOnly(false)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-rose-text/20 bg-rose-soft px-3 py-1 text-xs font-bold text-rose-text cursor-pointer"
                  >
                    <span>فقط تخفیف‌دارها</span>
                    <CloseIcon className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}

            {/* Products Grid */}
            <div ref={gridAnchorRef} className="scroll-mt-24">
              {liveLoading ? (
                <div
                  aria-busy="true"
                  className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4"
                >
                  {[0, 1, 2, 3, 4, 5, 6, 7].map((item) => (
                    <div
                      key={item}
                      className="aspect-[3/4] animate-pulse rounded-[22px] bg-surface-light"
                    />
                  ))}
                </div>
              ) : filteredProducts.length > 0 ? (
                <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
                  {filteredProducts.map((product) => {
                    const live = adminProducts.find(
                      (a) => a.slug === product.id || a.id === product.id,
                    );
                    const activeVars = live ? getActiveVariants(live) : [];
                    const card = getCheapestCardVariant(product);
                    const anyInStock =
                      product.variants && product.variants.length > 0
                        ? card.inStock
                        : !live ||
                          !live.manageStock ||
                          activeVars.length === 0 ||
                          activeVars.some((v) => v.stock > 0);
                    return (
                      <ProductCard
                        key={product.id}
                        id={product.id}
                        size="sm"
                        title={product.title}
                        subtitle={product.subtitle}
                        price={card.price}
                        unit={card.weightLabel}
                        originalPrice={card.originalPrice}
                        image={product.image}
                        imageFit={product.imageFit ?? "contain"}
                        imageWrapperClassName="bg-[#EEF3E4]"
                        href={product.href}
                        badge={product.badge}
                        inStock={anyInStock}
                        quantity={
                          quantitiesById[card.variantId ?? product.id] ?? 0
                        }
                        onQuantityChange={(next) =>
                          handleQuantityChange(product.id, next)
                        }
                      />
                    );
                  })}
                </div>
              ) : liveLoadFailed && allCatalogProducts.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-3 rounded-[26px] border border-rose-text/25 bg-rose-soft/40 px-6 py-14 text-center shadow-card">
                  <p className="text-base font-bold text-rose-text">
                    دریافت فهرست محصولات ناموفق بود.
                  </p>
                  <p className="text-xs sm:text-sm text-text-muted">
                    اتصال به سرور برقرار نشد؛ صفحه را دوباره بارگذاری کنید.
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => window.location.reload()}
                    className="mt-1"
                  >
                    تلاش دوباره
                  </Button>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center gap-3 rounded-[26px] border border-border-subtle bg-white px-6 py-14 text-center shadow-card">
                  <p className="text-base font-bold text-brand-dark">
                    {allCatalogProducts.length === 0
                      ? "هنوز محصولی ثبت نشده است."
                      : selectedCategories.length === 1 && activeFilterCount === 1
                        ? `در دسته‌ی «${getCategoryDisplayName(selectedCategories[0])}» هنوز محصولی ثبت نشده است.`
                        : "محصولی با فیلترهای انتخاب‌شده پیدا نشد."}
                  </p>
                  <p className="text-xs sm:text-sm text-text-muted">
                    فیلترها را تغییر دهید یا تمام فیلترها را پاک کنید تا همه محصولات نمایش داده شوند.
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={resetAllFilters}
                    className="mt-1"
                  >
                    پاک کردن همه فیلترها
                  </Button>
                </div>
              )}
            </div>

            {/* Bottom Wholesale Banner */}
            <Link
              href="/contact?subject=wholesale"
              className="group relative mt-2 block aspect-[1888/543] w-full overflow-hidden rounded-[22px] sm:rounded-[26px] bg-[#E8F1D5] shadow-card transition-shadow duration-300 hover:shadow-card-hover"
            >
              <Image
                src="/صفحه محصولات (1).jpeg"
                alt="فروش عمده برنج - همکاری مطمئن برای کسب‌وکار شما"
                fill
                sizes="(max-width: 1024px) 100vw, 980px"
                className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.015]"
              />
            </Link>
          </div>

          {/* Left Sidebar (Quick-Buy Guide) */}
          <QuickBuySidebar
            recommendedProduct={recommendedProduct}
            onGuideSelect={handleGuideSelect}
            className="lg:sticky lg:top-24"
          />
        </div>
      </main>
    </>
  );
}
