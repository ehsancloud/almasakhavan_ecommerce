/**
 * Cart glide micro-animation plumbing.
 *
 * The header cart button is small and sits far from the product grid,
 * so after tapping "add" shoppers may not notice where the item went.
 * Any add-to-cart action calls `dispatchFlyToCart()`; the
 * `FlyToCartOverlay` mounted in the root layout glides a small dot
 * from ~1cm under the cart button straight up into it and pulses the
 * button on arrival.
 */

export const FLY_TO_CART_EVENT = "almas:fly-to-cart";

export function dispatchFlyToCart(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(FLY_TO_CART_EVENT));
}
