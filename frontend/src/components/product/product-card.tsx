"use client";

import type { StaticImageData } from "next/image";
import { SafeImage as Image } from "@/components/ui/safe-image";
import Link, { type LinkProps } from "next/link";
import { isValidElement, useState, type ReactNode } from "react";
import {
  CartIcon,
  FlameIcon,
  HeartIcon,
  MinusIcon,
  PlusIcon,
  SpinnerIcon,
  TrashIcon,
} from "@/components/icons";
import { Badge, type BadgeVariant } from "@/components/ui/badge";
import { Button, type ButtonVariant } from "@/components/ui/button";
import { Price, type PriceSize } from "@/components/ui/price";
import { cn } from "@/lib/cn";
import { toPersianDigits } from "@/lib/format";
import { useFavorites } from "@/lib/favorites";
import { useToast } from "@/components/admin/ui/toast";
import { dispatchFlyToCart } from "@/lib/fly-to-cart";
import { PRODUCT_PLACEHOLDER_SRC } from "@/config/brand";

export type ProductCardVariant = "elevated" | "outlined" | "flat";
export type ProductCardLayout = "vertical" | "horizontal";
export type ProductCardSize = "sm" | "md" | "lg";
export type ProductCardImageAspect = "square" | "4/3" | "4/5" | "16/10";
export type ProductCardActionMode = "icon" | "button" | "quantity" | "none";

export interface ProductBadgeConfig {
  label: string;
  variant?: BadgeVariant;
  icon?: ReactNode | "flame";
}

export interface ProductCardProps {
  id?: string | number;
  title: string;
  subtitle?: string;
  image?: string | StaticImageData | null;
  imageAlt?: string;
  imageFit?: "cover" | "contain";
  imageSizes?: string;
  preloadImage?: boolean;
  href?: LinkProps["href"];

  price: number;
  originalPrice?: number;
  discountPercent?: number;
  showDiscountBadge?: boolean;
  currency?: string;
  pricePrefix?: string;
  unit?: string;
  persianDigits?: boolean;

  badge?: ProductBadgeConfig | ReactNode;
  secondaryBadge?: ProductBadgeConfig | ReactNode;

  inStock?: boolean;
  outOfStockLabel?: string;

  showFavorite?: boolean;
  isFavorite?: boolean;
  defaultFavorite?: boolean;
  onToggleFavorite?: (nextFavorite: boolean) => void;

  actionMode?: ProductCardActionMode;
  actionVariant?: ButtonVariant;
  actionPlacement?: "inline" | "below";
  morphToQuantity?: boolean;
  addToCartLabel?: string;
  isAddingToCart?: boolean;
  onAddToCart?: () => void;

  quantity?: number;
  defaultQuantity?: number;
  onQuantityChange?: (nextQuantity: number) => void;
  onIncrease?: () => void;
  onDecrease?: () => void;

  variant?: ProductCardVariant;
  layout?: ProductCardLayout;
  size?: ProductCardSize;
  align?: "start" | "center";
  imageAspect?: ProductCardImageAspect;
  imageFade?: boolean;
  titleLines?: 1 | 2;
  subtitleLines?: 1 | 2;

  topStartSlot?: ReactNode;
  topEndSlot?: ReactNode;
  footerSlot?: ReactNode;
  renderActions?: (defaultAction: ReactNode) => ReactNode;

  className?: string;
  imageWrapperClassName?: string;
  contentClassName?: string;
}

const VARIANT_CLASSES: Record<ProductCardVariant, string> = {
  elevated:
    "bg-surface-card border border-border-subtle shadow-card hover:shadow-card-hover",
  outlined:
    "bg-surface-card border border-brand-primary/15 hover:border-brand-primary/35 shadow-xs",
  flat: "bg-surface-light/70 border border-transparent hover:bg-surface-light",
};

const ASPECT_CLASSES: Record<ProductCardImageAspect, string> = {
  square: "aspect-square",
  "4/3": "aspect-[4/3]",
  "4/5": "aspect-[4/5]",
  "16/10": "aspect-[16/10]",
};

const SIZE_CONFIG: Record<
  ProductCardSize,
  {
    cardRadius: string;
    imagePadding: string;
    imageRadius: string;
    bodyPadding: string;
    titleClass: string;
    subtitleClass: string;
    priceSize: PriceSize;
    pillHeight: string;
    iconCollapsedWidth: string;
    buttonCollapsedWidth: string;
    expandedWidth: string;
    stepBtnSize: string;
    iconSize: string;
    /** Fixed height of the price block (old-price row always reserved). */
    priceHeight: string;
    priceHeightNoUnit: string;
    titleHeight: Record<1 | 2, string>;
    subtitleHeight: Record<1 | 2, string>;
    badgeMinHeight: string;
  }
> = {
  sm: {
    cardRadius: "rounded-[18px] sm:rounded-[20px]",
    imagePadding: "p-1.5 sm:p-2 pb-0",
    imageRadius: "rounded-[14px]",
    bodyPadding: "px-2.5 sm:px-3 pt-2 pb-2.5 sm:pb-3",
    titleClass: "text-[13px] sm:text-sm font-bold",
    subtitleClass: "text-[10px] sm:text-[11px]",
    priceSize: "sm",
    pillHeight: "h-7 sm:h-8",
    iconCollapsedWidth: "w-9 sm:w-10",
    buttonCollapsedWidth: "w-[122px]",
    expandedWidth: "w-[68px] sm:w-[78px]",
    stepBtnSize: "h-[22px] w-[22px] sm:h-6 sm:w-6",
    iconSize: "h-3.5 w-3.5 sm:h-4 sm:w-4",
    priceHeight: "h-[48px] sm:h-[52px]",
    priceHeightNoUnit: "h-[32px] sm:h-[36px]",
    titleHeight: { 1: "min-h-[18px] sm:min-h-[20px]", 2: "min-h-[36px] sm:min-h-[39px]" },
    subtitleHeight: { 1: "min-h-[14px] sm:min-h-[15px]", 2: "min-h-[28px] sm:min-h-[31px]" },
    badgeMinHeight: "min-h-[20px]",
  },
  md: {
    cardRadius: "rounded-[24px]",
    imagePadding: "p-2.5 pb-0",
    imageRadius: "rounded-[18px]",
    bodyPadding: "px-3.5 sm:px-4 pt-2 pb-3 sm:pb-3.5",
    titleClass: "text-[17px] font-bold",
    subtitleClass: "text-xs",
    priceSize: "md",
    pillHeight: "h-9",
    iconCollapsedWidth: "w-[46px] sm:w-[48px]",
    buttonCollapsedWidth: "w-[134px]",
    expandedWidth: "w-[84px] sm:w-[88px]",
    stepBtnSize: "h-[26px] w-[26px]",
    iconSize: "h-[18px] w-[18px]",
    priceHeight: "h-[57px]",
    priceHeightNoUnit: "h-[41px]",
    titleHeight: { 1: "min-h-[24px]", 2: "min-h-[47px]" },
    subtitleHeight: { 1: "min-h-[17px]", 2: "min-h-[33px]" },
    badgeMinHeight: "min-h-[22px]",
  },
  lg: {
    cardRadius: "rounded-[28px]",
    imagePadding: "p-3 pb-0",
    imageRadius: "rounded-[20px]",
    bodyPadding: "px-5 pt-2.5 pb-4",
    titleClass: "text-xl font-bold",
    subtitleClass: "text-sm",
    priceSize: "lg",
    pillHeight: "h-10",
    iconCollapsedWidth: "w-[52px]",
    buttonCollapsedWidth: "w-[146px]",
    expandedWidth: "w-[94px]",
    stepBtnSize: "h-7 w-7",
    iconSize: "h-[19px] w-[19px]",
    priceHeight: "h-[62px]",
    priceHeightNoUnit: "h-[47px]",
    titleHeight: { 1: "min-h-[28px]", 2: "min-h-[55px]" },
    subtitleHeight: { 1: "min-h-[20px]", 2: "min-h-[39px]" },
    badgeMinHeight: "min-h-[22px]",
  },
};

function isBadgeConfig(
  value: ProductBadgeConfig | ReactNode,
): value is ProductBadgeConfig {
  return (
    typeof value === "object" &&
    value !== null &&
    !isValidElement(value) &&
    "label" in value
  );
}

function renderBadgeItem(
  item: ProductBadgeConfig | ReactNode,
  size: ProductCardSize,
) {
  if (!item) return null;
  if (!isBadgeConfig(item)) return item;

  const iconNode =
    item.icon === "flame" ? (
      <FlameIcon className="h-3.5 w-3.5" />
    ) : (
      item.icon
    );

  return (
    <Badge
      variant={item.variant ?? "green"}
      size={size === "sm" ? "xs" : "sm"}
      icon={iconNode}
    >
      {item.label}
    </Badge>
  );
}

interface CartMorphActionProps {
  mode: Exclude<ProductCardActionMode, "none">;
  size: ProductCardSize;
  actionVariant: ButtonVariant;
  fullWidth: boolean;
  inStock: boolean;
  morphToQuantity: boolean;
  quantity: number;
  persianDigits: boolean;
  isAddingToCart: boolean;
  addToCartLabel: string;
  outOfStockLabel: string;
  onAddToCart: () => void;
  onIncrease: () => void;
  onDecrease: () => void;
}

function CartMorphAction({
  mode,
  size,
  actionVariant,
  fullWidth,
  inStock,
  morphToQuantity,
  quantity,
  persianDigits,
  isAddingToCart,
  addToCartLabel,
  outOfStockLabel,
  onAddToCart,
  onIncrease,
  onDecrease,
}: CartMorphActionProps) {
  const styles = SIZE_CONFIG[size];
  const isButtonMode = mode === "button";

  if (!inStock) {
    if (isButtonMode) {
      return (
        <Button
          variant={actionVariant}
          size={size === "sm" ? "xs" : "sm"}
          disabled
          fullWidth={fullWidth}
          className={cn(styles.pillHeight, "w-full")}
        >
          {outOfStockLabel}
        </Button>
      );
    }

    return (
      <span
        className={cn(
          "inline-flex items-center justify-center rounded-full bg-disabled-bg text-disabled-text",
          styles.pillHeight,
          styles.iconCollapsedWidth,
        )}
        aria-label={outOfStockLabel}
        title={outOfStockLabel}
        role="img"
      >
        <CartIcon className={styles.iconSize} />
      </span>
    );
  }

  const isExpanded = morphToQuantity && quantity > 0;
  const widthClass = fullWidth
    ? "w-full"
    : isExpanded
      ? styles.expandedWidth
      : isButtonMode
        ? styles.buttonCollapsedWidth
        : styles.iconCollapsedWidth;

  const idleSurfaceClasses =
    actionVariant === "dark"
      ? "border-transparent bg-brand-dark text-white hover:bg-[#10320e]"
      : actionVariant === "outline"
        ? "border-brand-primary bg-surface-card text-brand-dark hover:bg-surface-light"
        : actionVariant === "soft"
          ? "border-transparent bg-brand-light text-brand-dark hover:bg-[#c7e6a3]"
          : "border-transparent bg-brand-primary text-white hover:bg-brand-dark";

  return (
    <div
      className={cn(
        "relative inline-flex max-w-full shrink-0 items-center overflow-hidden rounded-full border transition-[width,background-color,border-color,box-shadow] duration-[420ms] ease-[cubic-bezier(0.34,1.4,0.64,1)] motion-reduce:transition-none",
        styles.pillHeight,
        widthClass,
        isExpanded
          ? "border-brand-primary/20 bg-surface-light text-brand-dark"
          : idleSurfaceClasses,
      )}
    >
      {/* Collapsed State: Add to Cart */}
      <button
        type="button"
        disabled={isExpanded || isAddingToCart}
        tabIndex={isExpanded ? -1 : 0}
        aria-hidden={isExpanded}
        aria-label={!isButtonMode ? addToCartLabel : undefined}
        title={!isButtonMode ? addToCartLabel : undefined}
        onClick={onAddToCart}
        className={cn(
          "group/cart absolute inset-0 flex items-center justify-center gap-1.5 cursor-pointer transition-[opacity,transform] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none active:scale-95 focus-visible:outline-none",
          isButtonMode && "px-3 text-xs font-bold whitespace-nowrap",
          isExpanded
            ? "pointer-events-none scale-90 opacity-0"
            : "pointer-events-auto scale-100 opacity-100 delay-75",
        )}
      >
        {isAddingToCart ? (
          <SpinnerIcon className="h-4 w-4 animate-spin shrink-0" />
        ) : (
          <CartIcon
            className={cn(
              isButtonMode ? "h-4 w-4" : styles.iconSize,
              "shrink-0",
            )}
          />
        )}
        {isButtonMode && <span>{addToCartLabel}</span>}
      </button>

      {/* Expanded State: Quantity Selector */}
      <div
        aria-hidden={!isExpanded}
        className={cn(
          "absolute inset-0 flex items-center justify-between px-1 transition-[opacity,transform] duration-[380ms] ease-[cubic-bezier(0.34,1.4,0.64,1)] motion-reduce:transition-none",
          isExpanded
            ? "pointer-events-auto scale-100 opacity-100 delay-75"
            : "pointer-events-none scale-90 opacity-0",
        )}
      >
        <Button
          variant="ghost"
          size="icon-sm"
          tabIndex={isExpanded ? 0 : -1}
          aria-label={quantity === 1 ? "حذف از سبد خرید" : "کاهش تعداد"}
          onClick={onDecrease}
          className={cn(
            styles.stepBtnSize,
            "active:scale-95",
            quantity === 1
              ? "text-rose-text hover:bg-rose-soft/80 hover:text-rose-text"
              : "text-brand-dark hover:bg-white",
          )}
        >
          {quantity === 1 ? (
            <TrashIcon className="h-3.5 w-3.5" />
          ) : (
            <MinusIcon className="h-3 w-3" />
          )}
        </Button>

        <span
          key={quantity}
          className="min-w-[18px] text-center text-[13px] font-bold text-brand-dark tabular-nums animate-[qty-pop_220ms_cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:animate-none"
        >
          {persianDigits ? toPersianDigits(quantity) : quantity}
        </span>

        <Button
          variant="primary"
          size="icon-sm"
          tabIndex={isExpanded ? 0 : -1}
          aria-label="افزایش تعداد"
          onClick={onIncrease}
          className={cn(styles.stepBtnSize, "transition-transform duration-200 hover:scale-110 active:scale-90 motion-reduce:transition-none")}
        >
          <PlusIcon className="h-3 w-3" />
        </Button>
      </div>
    </div>
  );
}

/**
 * Highly configurable product card supporting vertical/horizontal layouts,
 * custom badges, discount pricing, wishlist toggle, and smooth cart morphing.
 */
export function ProductCard({
  id,
  title,
  subtitle,
  image,
  imageAlt,
  imageFit = "cover",
  imageSizes = "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw",
  preloadImage = false,
  href,
  price,
  originalPrice,
  discountPercent,
  showDiscountBadge = true,
  currency = "تومان",
  pricePrefix,
  unit,
  persianDigits = true,
  badge,
  secondaryBadge,
  inStock = true,
  outOfStockLabel = "ناموجود",
  showFavorite = true,
  isFavorite,
  defaultFavorite = false,
  onToggleFavorite,
  actionMode = "icon",
  actionVariant = "primary",
  actionPlacement = "inline",
  morphToQuantity = true,
  addToCartLabel = "افزودن به سبد خرید",
  isAddingToCart = false,
  onAddToCart,
  quantity,
  defaultQuantity = 0,
  onQuantityChange,
  onIncrease,
  onDecrease,
  variant = "elevated",
  layout = "vertical",
  size = "md",
  align = "start",
  imageAspect = "4/3",
  imageFade = true,
  titleLines = 2,
  subtitleLines = 1,
  topStartSlot,
  topEndSlot,
  footerSlot,
  renderActions,
  className,
  imageWrapperClassName,
  contentClassName,
}: ProductCardProps) {
  const [internalQuantity, setInternalQuantity] = useState(defaultQuantity);
  // Shared favorites store: every heart (cards, product page, account)
  // reads/writes the same state; guests persist locally, signed-in
  // toggles await the backend wishlist (see lib/favorites.ts).
  const favorites = useFavorites();
  const toast = useToast();
  const favoriteSlug =
    typeof id === "string" && id
      ? id
      : typeof href === "string"
        ? href.split("/").filter(Boolean).pop()
        : undefined;
  const [imageError, setImageError] = useState(false);

  const favoriteActive =
    isFavorite ??
    (favoriteSlug ? favorites.isFavorite(favoriteSlug) : defaultFavorite);
  const activeQuantity = Math.max(0, quantity ?? internalQuantity);
  const styles = SIZE_CONFIG[size];
  const isHorizontal = layout === "horizontal";

  const handleFavoriteClick = () => {
    const next = !favoriteActive;
    if (onToggleFavorite) {
      onToggleFavorite(next);
      return;
    }
    if (!favoriteSlug) return;
    favorites
      .toggleFavorite(favoriteSlug)
      .then((applied) => {
        toast.success(
          applied
            ? "به علاقه‌مندی‌ها اضافه شد."
            : "از علاقه‌مندی‌ها حذف شد.",
        );
      })
      .catch(() => {
        toast.error("ثبت علاقه‌مندی ناموفق بود؛ دوباره تلاش کنید.");
      });
  };

  const handleAddToCart = () => {
    if (!inStock || isAddingToCart) return;
    dispatchFlyToCart();
    const next = activeQuantity + 1;
    if (quantity === undefined) {
      setInternalQuantity(next);
    }
    onAddToCart?.();
    onQuantityChange?.(next);
  };

  const handleIncrease = () => {
    if (!inStock || isAddingToCart) return;
    dispatchFlyToCart();
    const next = activeQuantity + 1;
    if (quantity === undefined) {
      setInternalQuantity(next);
    }
    if (onIncrease) {
      onIncrease();
    } else {
      onAddToCart?.();
    }
    onQuantityChange?.(next);
  };

  const handleDecrease = () => {
    if (isAddingToCart) return;
    const next = Math.max(0, activeQuantity - 1);
    if (quantity === undefined) {
      setInternalQuantity(next);
    }
    onDecrease?.();
    onQuantityChange?.(next);
  };

  // Discount percent is always derived from compare-at vs price so a
  // stale caller-supplied percent can never disagree with shown prices.
  const resolvedDiscountPercent =
    originalPrice !== undefined && originalPrice > price
      ? Math.round(((originalPrice - price) / originalPrice) * 100)
      : discountPercent;

  const resolvedBadge = !inStock
    ? { label: outOfStockLabel, variant: "neutral" as const }
    : badge;

  const hasValidImage = Boolean(image) && !imageError;

  const imageVisual = (
    <div
      className={cn(
        "relative w-full overflow-hidden bg-surface-light",
        isHorizontal
          ? "h-full min-h-[116px] rounded-[16px]"
          : cn(ASPECT_CLASSES[imageAspect], styles.imageRadius),
        imageWrapperClassName,
      )}
    >
      {hasValidImage && image ? (
        <Image
          src={image}
          alt={imageAlt ?? title}
          fill
          sizes={imageSizes}
          preload={preloadImage}
          onError={() => setImageError(true)}
          className={cn(
            "transition-transform duration-500 ease-out group-hover:scale-[1.04]",
            imageFit === "contain"
              ? "object-contain p-3 mix-blend-multiply"
              : "object-cover",
            !inStock && "opacity-70 grayscale-[35%]",
          )}
        />
      ) : (
        <div
          className={cn(
            "flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-surface-light via-brand-light/40 to-surface-light p-4 text-brand-dark/50",
            !inStock && "opacity-70 grayscale-[35%]",
          )}
        >
          <Image
            src={PRODUCT_PLACEHOLDER_SRC}
            alt="بدون تصویر"
            width={160}
            height={120}
            unoptimized
            className="h-20 w-auto object-contain opacity-80"
          />
        </div>
      )}

      {imageFade && !isHorizontal && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-surface-card via-surface-card/70 to-transparent"
        />
      )}
    </div>
  );

  const defaultActionNode =
    actionMode === "none" ? null : (
      <CartMorphAction
        mode={actionMode}
        size={size}
        actionVariant={actionVariant}
        fullWidth={actionPlacement === "below"}
        inStock={inStock}
        morphToQuantity={morphToQuantity}
        quantity={activeQuantity}
        persianDigits={persianDigits}
        isAddingToCart={isAddingToCart}
        addToCartLabel={addToCartLabel}
        outOfStockLabel={outOfStockLabel}
        onAddToCart={handleAddToCart}
        onIncrease={handleIncrease}
        onDecrease={handleDecrease}
      />
    );

  const resolvedAction = renderActions
    ? renderActions(defaultActionNode)
    : defaultActionNode;

  // The discount % lives in this already-reserved badge row, not beside
  // the price: beside the (narrow) price column it wrapped under the
  // amount and made discounted cards taller than non-discounted ones.
  const showDiscountBadgeInRow =
    showDiscountBadge &&
    resolvedDiscountPercent !== undefined &&
    resolvedDiscountPercent > 0;
  const badgeNodes = (
    <div
      aria-hidden={!resolvedBadge && !secondaryBadge && !showDiscountBadgeInRow}
      className={cn(
        "flex flex-nowrap items-center gap-1.5 overflow-hidden",
        styles.badgeMinHeight,
        !isHorizontal && imageFade ? "relative z-10 -mt-5 mb-1.5" : "mb-1.5",
      )}
    >
      {renderBadgeItem(resolvedBadge, size)}
      {showDiscountBadgeInRow && (
        <Badge
          variant="discount"
          size={size === "sm" ? "xs" : "sm"}
          className="shrink-0 tabular-nums"
        >
          {persianDigits
            ? `${toPersianDigits(resolvedDiscountPercent)}٪`
            : `${resolvedDiscountPercent}%`}
        </Badge>
      )}
      {renderBadgeItem(secondaryBadge, size)}
    </div>
  );

  return (
    <article
      className={cn(
        "group relative flex h-full w-full overflow-hidden transition-shadow duration-300",
        isHorizontal ? "flex-row items-stretch p-2.5 gap-3.5" : "flex-col",
        styles.cardRadius,
        VARIANT_CLASSES[variant],
        className,
      )}
    >
      {/* Image Section */}
      <div
        className={cn(
          "relative shrink-0",
          isHorizontal ? "w-28 sm:w-36" : styles.imagePadding,
        )}
      >
        {href ? (
          <Link
            href={href}
            className="block h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary rounded-[18px]"
          >
            {imageVisual}
          </Link>
        ) : (
          imageVisual
        )}

        {/* Top Start Overlay (RTL: Top Right) */}
        {topStartSlot && (
          <div className="absolute top-4 start-4 z-10 flex items-center gap-1.5">
            {topStartSlot}
          </div>
        )}

        {/* Top End Overlay (RTL: Top Left — Favorite Heart Button) */}
        {(showFavorite || topEndSlot) && (
          <div
            className={cn(
              "absolute z-10 flex items-center gap-1.5",
              isHorizontal ? "top-2 end-2" : "top-4.5 end-4.5",
            )}
          >
            {topEndSlot}
            {showFavorite && (
              <Button
                variant="glass"
                size="icon-sm"
                aria-label={
                  favoriteActive
                    ? "حذف از علاقه‌مندی‌ها"
                    : "افزودن به علاقه‌مندی‌ها"
                }
                aria-pressed={favoriteActive}
                onClick={handleFavoriteClick}
                className={cn(
                  "h-8 w-8 transition-colors duration-200",
                  favoriteActive &&
                    "border-rose-200/80 bg-white/95 text-rose-text hover:bg-white",
                )}
              >
                <HeartIcon
                  filled={favoriteActive}
                  className="h-4 w-4 transition-transform duration-200 hover:scale-110"
                />
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Content Section */}
      <div
        className={cn(
          "flex min-w-0 flex-1 flex-col justify-between",
          isHorizontal ? "py-1 pe-1.5" : styles.bodyPadding,
          align === "center" && "text-center",
          contentClassName,
        )}
      >
        <div>
          {badgeNodes}

          <h3
            className={cn(
              "text-text-primary leading-snug",
              styles.titleClass,
              titleLines === 1 ? "line-clamp-1" : "line-clamp-2",
              !isHorizontal && styles.titleHeight[titleLines],
            )}
          >
            {href ? (
              <Link
                href={href}
                className="transition-colors hover:text-brand-primary focus-visible:outline-none focus-visible:underline"
              >
                {title}
              </Link>
            ) : (
              title
            )}
          </h3>

          <p
            aria-hidden={!subtitle}
            className={cn(
              "mt-0.5 text-text-muted leading-snug",
              styles.subtitleClass,
              subtitleLines === 1 ? "line-clamp-1" : "line-clamp-2",
              !isHorizontal && styles.subtitleHeight[subtitleLines],
              !subtitle && "invisible",
            )}
          >
            {subtitle ?? "\u00a0"}
          </p>

          {footerSlot && <div className="mt-2.5">{footerSlot}</div>}
        </div>

        {/* Footer: Price & Action */}
        <div
          className={cn(
            "mt-auto flex gap-x-2 gap-y-2 pt-2.5",
            actionPlacement === "below"
              ? align === "center"
                ? "flex-col items-center"
                : "flex-col items-stretch"
              : "flex-row flex-nowrap items-end justify-between",
          )}
        >
          <div className="min-w-0 flex-1">
            <Price
              className={cn(
                "items-end",
                unit ? styles.priceHeight : styles.priceHeightNoUnit,
              )}
              amount={price}
              originalPrice={originalPrice}
              discountPercent={resolvedDiscountPercent}
              showDiscountBadge={false}
              currency={currency}
              prefix={pricePrefix}
              unit={unit}
              size={styles.priceSize}
              persianDigits={persianDigits}
            />
          </div>

          {resolvedAction && (
            <div
              className={cn(
                "flex shrink-0 items-end justify-end",
                actionPlacement === "below"
                  ? "w-full"
                  : cn(
                      "ms-auto",
                      // Reserve the widest morph state up front: the
                      // quantity capsule is wider than the icon button,
                      // and without this slot it wrapped below the price.
                      actionMode === "button"
                        ? styles.buttonCollapsedWidth
                        : styles.expandedWidth,
                    ),
              )}
            >
              {resolvedAction}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
