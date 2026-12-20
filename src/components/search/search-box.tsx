"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ChevronLeftIcon,
  CloseIcon,
  SearchIcon,
  SpinnerIcon,
} from "@/components/icons";
import { SearchResultsSkeleton } from "@/components/ui/skeleton";
import { PRODUCT_CATEGORY_OPTIONS, getCategoryLabel } from "@/data/products";
import { buildSearchHref, searchProducts } from "@/lib/search";
import { cn } from "@/lib/cn";
import { formatPrice } from "@/lib/format";
import { IS_LIVE_API } from "@/config/env";
import { fetchLiveProducts } from "@/lib/live-api";
import type { CatalogProduct } from "@/data/products";

export type SearchBoxVariant = "header" | "inline" | "hero";

export interface SearchBoxProps {
  variant?: SearchBoxVariant;
  autoFocus?: boolean;
  placeholder?: string;
  className?: string;
  /** Called on explicit submit instead of the default navigation to /products?q=... */
  onSubmit?: (query: string) => void;
  /** Called after choosing a result, a category or the "view all" link. */
  onNavigate?: () => void;
  onClose?: () => void;
  showCloseButton?: boolean;
  maxResults?: number;
  debounceMs?: number;
}

const QUICK_SEARCHES = ["برنج طارم", "زعفران نگین", "چای سیاه", "برنج هاشمی"];
const LIVE_QUICK_SEARCHES = ["برنج طارم", "برنج هاشمی", "برنج صدری", "برنج فجر"];

function isSvgSource(src: string) {
  return src.toLowerCase().endsWith(".svg");
}

/**
 * Reusable live (as-you-type) product search with a debounced dropdown,
 * keyboard navigation, and empty/loading/no-results states.
 */
export function SearchBox({
  variant = "header",
  autoFocus = false,
  placeholder = IS_LIVE_API ? "جستجوی برنج…" : "جستجوی برنج، زعفران، چای…",
  className,
  onSubmit,
  onNavigate,
  onClose,
  showCloseButton = false,
  maxResults = 5,
  debounceMs = 220,
}: SearchBoxProps) {
  const router = useRouter();
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const optionRefs = useRef<Array<HTMLElement | null>>([]);

  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  const trimmedQuery = query.trim();
  // Ignore a stale debounced value as soon as the input is cleared.
  const activeQuery = trimmedQuery ? debouncedQuery : "";

  // Live mode searches the real catalog only — sample products/prices must
  // never flash while the API list is still loading.
  const [liveProducts, setLiveProducts] = useState<CatalogProduct[] | null>(
    null,
  );
  const [liveLoadFailed, setLiveLoadFailed] = useState(false);
  useEffect(() => {
    if (!IS_LIVE_API || !trimmedQuery || liveProducts !== null) return;
    let cancelled = false;
    fetchLiveProducts()
      .then((products) => {
        if (!cancelled) setLiveProducts(products);
      })
      .catch(() => {
        if (!cancelled) setLiveLoadFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [trimmedQuery, liveProducts]);

  const results = useMemo(
    () =>
      activeQuery
        ? searchProducts(
            activeQuery,
            maxResults,
            IS_LIVE_API ? (liveProducts ?? []) : undefined,
          )
        : [],
    [activeQuery, maxResults, liveProducts],
  );

  const isLoading =
    trimmedQuery !== activeQuery ||
    (IS_LIVE_API && Boolean(trimmedQuery) && liveProducts === null && !liveLoadFailed);
  const hasResults = results.length > 0;
  const optionCount = hasResults ? results.length + 1 : 0;
  const showDropdown = isOpen && trimmedQuery.length > 0;

  // Debounce the raw input before running the (local) catalog search.
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) return;

    const timer = window.setTimeout(() => {
      setDebouncedQuery(trimmed);
      setHighlightedIndex(-1);
    }, debounceMs);

    return () => window.clearTimeout(timer);
  }, [query, debounceMs]);

  useEffect(() => {
    if (autoFocus) {
      const timer = window.setTimeout(() => inputRef.current?.focus(), 80);
      return () => window.clearTimeout(timer);
    }
  }, [autoFocus]);

  // Close the dropdown when clicking anywhere outside of the search box.
  useEffect(() => {
    if (!showDropdown) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    window.addEventListener("pointerdown", handlePointerDown);
    return () => window.removeEventListener("pointerdown", handlePointerDown);
  }, [showDropdown]);

  useEffect(() => {
    if (highlightedIndex < 0) return;
    optionRefs.current[highlightedIndex]?.scrollIntoView({ block: "nearest" });
  }, [highlightedIndex]);

  const closeAndNotify = useCallback(() => {
    setIsOpen(false);
    onNavigate?.();
  }, [onNavigate]);

  const submitQuery = useCallback(
    (value: string) => {
      const trimmed = value.trim();
      if (!trimmed) return;
      setIsOpen(false);
      if (onSubmit) {
        onSubmit(trimmed);
        onNavigate?.();
        return;
      }
      router.push(buildSearchHref(trimmed));
      onNavigate?.();
    },
    [onSubmit, onNavigate, router],
  );

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      if (showDropdown) {
        setIsOpen(false);
        setHighlightedIndex(-1);
      } else {
        onClose?.();
      }
      return;
    }

    if (!showDropdown || optionCount === 0) {
      if (event.key === "ArrowDown" && trimmedQuery) {
        event.preventDefault();
        setIsOpen(true);
      }
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % optionCount);
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlightedIndex((prev) => (prev <= 0 ? optionCount - 1 : prev - 1));
      return;
    }

    if (event.key === "Enter") {
      event.preventDefault();
      if (highlightedIndex >= 0 && highlightedIndex < results.length) {
        const product = results[highlightedIndex].product;
        setIsOpen(false);
        router.push(product.href);
        onNavigate?.();
        return;
      }
      submitQuery(query);
    }
  };

  const containerClasses = cn(
    "relative w-full",
    variant === "inline" && "max-w-xl",
    className,
  );

  const formClasses = cn(
    "flex w-full items-center gap-2 rounded-full border bg-white transition-[border-color,box-shadow] duration-200",
    variant === "header"
      ? "h-11 border-brand-primary/12 px-4 shadow-[0_16px_38px_rgba(23,70,21,0.12)]"
      : variant === "hero"
        ? "h-12 border-brand-primary/15 px-4 shadow-card"
        : "h-12 border-border-subtle px-4 shadow-card",
    showDropdown
      ? "border-brand-primary/40 shadow-[0_18px_40px_rgba(23,70,21,0.16)]"
      : "focus-within:border-brand-primary/40",
  );

  const viewAllHref = buildSearchHref(trimmedQuery || activeQuery);

  return (
    <div ref={containerRef} className={containerClasses}>
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          submitQuery(query);
        }}
        className={formClasses}
      >
        <SearchIcon
          className={cn(
            "shrink-0",
            variant === "header" ? "h-4 w-4" : "h-[18px] w-[18px]",
            showDropdown ? "text-brand-primary" : "text-text-muted",
          )}
        />

        <input
          ref={inputRef}
          type="search"
          value={query}
          role="combobox"
          aria-label="جستجوی محصولات"
          aria-autocomplete="list"
          aria-expanded={showDropdown}
          aria-controls={listboxId}
          aria-activedescendant={
            highlightedIndex >= 0
              ? `${listboxId}-option-${highlightedIndex}`
              : undefined
          }
          autoComplete="off"
          enterKeyHint="search"
          placeholder={placeholder}
          onChange={(event) => {
            setQuery(event.target.value);
            setHighlightedIndex(-1);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          className={cn(
            "w-full min-w-0 bg-transparent text-text-primary placeholder:text-text-muted focus:outline-none",
            variant === "header" ? "text-sm" : "text-xs sm:text-sm",
          )}
        />

        {trimmedQuery && !isLoading && (
          <button
            type="button"
            aria-label="پاک کردن جستجو"
            onClick={() => {
              setQuery("");
              setDebouncedQuery("");
              setHighlightedIndex(-1);
              inputRef.current?.focus();
            }}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-text-muted transition-colors hover:bg-surface-light hover:text-text-primary cursor-pointer"
          >
            <CloseIcon className="h-3.5 w-3.5" />
          </button>
        )}

        {variant !== "header" && (
          <button
            type="submit"
            className="shrink-0 rounded-full bg-brand-primary px-4 py-1.5 text-xs font-bold text-white transition-colors hover:bg-brand-dark cursor-pointer"
          >
            جستجو
          </button>
        )}

        {showCloseButton && (
          <button
            type="button"
            aria-label="بستن جستجو"
            onClick={() => onClose?.()}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-text-muted transition-colors hover:bg-surface-light hover:text-text-primary cursor-pointer"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        )}
      </form>

      {showDropdown && (
        <div
          id={listboxId}
          role="listbox"
          aria-label="نتایج جستجو"
          className="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-[22px] border border-brand-primary/12 bg-white shadow-[0_24px_60px_-12px_rgba(23,70,21,0.25)] animate-[search-dropdown_180ms_ease-out]"
        >
          {isLoading ? (
            <div className="flex flex-col gap-2 p-3">
              <div className="flex items-center gap-2 px-2 pb-1 text-xs font-bold text-text-muted">
                <SpinnerIcon className="h-3.5 w-3.5 animate-spin text-brand-primary" />
                در حال جستجو…
              </div>
              <SearchResultsSkeleton rows={3} />
            </div>
          ) : hasResults ? (
            <div className="flex flex-col">
              <ul className="max-h-[min(60vh,340px)] overflow-y-auto p-2">
                {results.map(({ product }, index) => {
                  const isActive = highlightedIndex === index;
                  return (
                    <li key={product.id}>
                      <Link
                        href={product.href}
                        id={`${listboxId}-option-${index}`}
                        role="option"
                        aria-selected={isActive}
                        ref={(node) => {
                          optionRefs.current[index] = node;
                        }}
                        tabIndex={-1}
                        onMouseEnter={() => setHighlightedIndex(index)}
                        onClick={closeAndNotify}
                        className={cn(
                          "flex items-center gap-3 rounded-2xl p-2 transition-colors",
                          isActive ? "bg-surface-light" : "hover:bg-surface-light/70",
                        )}
                      >
                        <span className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#EEF3E4]">
                          <Image
                            src={product.image}
                            alt={product.title}
                            width={48}
                            height={48}
                            unoptimized={isSvgSource(product.image)}
                            className="h-full w-full object-contain p-1 mix-blend-multiply"
                          />
                        </span>

                        <span className="flex min-w-0 flex-1 flex-col gap-0.5 text-start">
                          <span className="truncate text-[13px] font-bold text-text-primary">
                            {product.title}
                          </span>
                          <span className="truncate text-[11px] text-text-muted">
                            {getCategoryLabel(product.category)} • {product.subtitle}
                          </span>
                        </span>

                        <span className="shrink-0 whitespace-nowrap text-end text-[12px] font-bold text-brand-primary tabular-nums">
                          {formatPrice(product.price)}
                          <span className="text-[10px] font-normal text-text-muted"> تومان</span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>

              {/* SEARCH_VIEW_ALL_LINK */}
              <Link
                href={viewAllHref}
                id={`${listboxId}-option-${results.length}`}
                role="option"
                aria-selected={highlightedIndex === results.length}
                ref={(node) => {
                  optionRefs.current[results.length] = node;
                }}
                tabIndex={-1}
                onMouseEnter={() => setHighlightedIndex(results.length)}
                onClick={() => {
                  setIsOpen(false);
                  onNavigate?.();
                }}
                className={cn(
                  "flex items-center justify-between gap-2 border-t border-border-subtle px-4 py-3 text-xs font-bold transition-colors",
                  highlightedIndex === results.length
                    ? "bg-surface-light text-brand-dark"
                    : "text-brand-primary hover:bg-surface-light/70",
                )}
              >
                <span className="truncate">
                  مشاهده همه نتایج برای «{trimmedQuery || activeQuery}»
                </span>
                <ChevronLeftIcon className="h-4 w-4 shrink-0" />
              </Link>
            </div>
          ) : (
            <div className="flex flex-col">
              {/* SEARCH_EMPTY_STATE */}
              <div className="flex flex-col items-center gap-1.5 px-4 py-6 text-center">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-light text-brand-primary">
                  <SearchIcon className="h-5 w-5" />
                </span>
                <p className="text-[13px] font-bold text-brand-dark">
                  نتیجه‌ای برای «{trimmedQuery}» پیدا نشد
                </p>
                <p className="text-[11px] text-text-muted">
                  املای عبارت را بررسی کنید یا از دسته‌بندی‌های پرطرفدار کمک بگیرید.
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5 border-t border-border-subtle px-3 py-2.5">
                {PRODUCT_CATEGORY_OPTIONS.filter(
                  (option) =>
                    !IS_LIVE_API ||
                    !["saffron", "tea"].includes(option.value),
                ).map((option) => (
                  <Link
                    key={option.value}
                    href={`/products?category=${option.value}`}
                    onClick={() => {
                      setIsOpen(false);
                      onNavigate?.();
                    }}
                    className="rounded-full bg-surface-light px-3 py-1 text-[11px] font-bold text-brand-dark transition-colors hover:bg-brand-light"
                  >
                    {option.label}
                  </Link>
                ))}
              </div>

              <Link
                href={viewAllHref}
                onClick={() => {
                  setIsOpen(false);
                  onNavigate?.();
                }}
                className="flex items-center justify-between gap-2 border-t border-border-subtle px-4 py-3 text-xs font-bold text-brand-primary transition-colors hover:bg-surface-light/70"
              >
                <span className="truncate">
                  مشاهده همه نتایج برای «{trimmedQuery}»
                </span>
                <ChevronLeftIcon className="h-4 w-4 shrink-0" />
              </Link>
            </div>
          )}

          {/* SEARCH_QUICK_CHIPS */}
          {!isLoading && hasResults && (
            <div className="hidden flex-wrap gap-1.5 border-t border-border-subtle px-3 py-2 sm:flex">
              {(IS_LIVE_API ? LIVE_QUICK_SEARCHES : QUICK_SEARCHES).filter(
                (item) => item !== (trimmedQuery || activeQuery),
              )
                .slice(0, 3)
                .map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => {
                      setQuery(item);
                      inputRef.current?.focus();
                    }}
                    className="rounded-full bg-surface-light px-3 py-1 text-[11px] font-bold text-brand-dark transition-colors hover:bg-brand-light cursor-pointer"
                  >
                    {item}
                  </button>
                ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
