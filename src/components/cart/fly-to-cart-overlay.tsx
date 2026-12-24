"use client";

import { useEffect, useRef, useState } from "react";
import { FLY_TO_CART_EVENT } from "@/lib/fly-to-cart";

interface Flight {
  id: number;
  /** Start point: centered under the cart button. */
  x: number;
  y: number;
  /** Straight-line distance up into the cart button's center. */
  rise: number;
}

/** Below the cart button, where the glide starts. */
const START_GAP_PX = 64;

/**
 * When an item is added, a small green dot appears ~1cm under the
 * header cart button and glides straight up into it, then the button
 * pulses. The cart button is small and far from the product grid, so
 * this little motion right under it is what tells the shopper where
 * their item went and where to tap next. Decorative only:
 * pointer-events-none, aria-hidden, skipped for reduced motion.
 */
export function FlyToCartOverlay() {
  const [flights, setFlights] = useState<Flight[]>([]);
  const nextId = useRef(0);

  useEffect(() => {
    const onFly = () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        return;
      }
      // Desktop and mobile headers each render a cart button; glide
      // into whichever one is actually visible at this viewport width.
      const target = [
        ...document.querySelectorAll<HTMLElement>("[data-cart-target]"),
      ].find((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      });
      if (!target) return;
      const rect = target.getBoundingClientRect();
      const startY = rect.bottom + START_GAP_PX;
      setFlights((prev) => [
        ...prev.slice(-4),
        {
          id: nextId.current++,
          x: rect.left + rect.width / 2,
          y: startY,
          rise: startY - (rect.top + rect.height / 2),
        },
      ]);
    };
    window.addEventListener(FLY_TO_CART_EVENT, onFly);
    return () => window.removeEventListener(FLY_TO_CART_EVENT, onFly);
  }, []);

  const finish = (id: number) => {
    setFlights((prev) => prev.filter((f) => f.id !== id));
    const target = [
      ...document.querySelectorAll<HTMLElement>("[data-cart-target]"),
    ].find((el) => el.getBoundingClientRect().width > 0);
    target?.animate(
      [
        { transform: "scale(1) rotate(0deg)" },
        { transform: "scale(1.38) rotate(-7deg)", offset: 0.4 },
        { transform: "scale(0.94) rotate(3deg)", offset: 0.7 },
        { transform: "scale(1) rotate(0deg)" },
      ],
      { duration: 520, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" },
    );
  };

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[90]">
      {flights.map((flight) => (
        <span
          key={flight.id}
          ref={(el) => {
            if (!el || el.dataset.flying) return;
            el.dataset.flying = "1";
            const animation = el.animate(
              [
                {
                  transform: "translate(-50%, -50%) scale(0.6)",
                  opacity: 0,
                },
                {
                  transform: `translate(-50%, calc(-50% - ${flight.rise * 0.35}px)) scale(1)`,
                  opacity: 1,
                  offset: 0.3,
                },
                {
                  transform: `translate(-50%, calc(-50% - ${flight.rise}px)) scale(0.45)`,
                  opacity: 0.9,
                },
              ],
              {
                duration: 720,
                easing: "cubic-bezier(0.22, 0.9, 0.36, 1)",
                fill: "forwards",
              },
            );
            animation.onfinish = () => finish(flight.id);
            animation.oncancel = () => finish(flight.id);
          }}
          className="absolute flex h-10 w-10 items-center justify-center rounded-full bg-brand-primary text-base font-bold text-white shadow-[0_4px_16px_rgba(46,125,50,0.6)] ring-2 ring-white will-change-transform"
          style={{ left: flight.x, top: flight.y }}
        >
          +۱
        </span>
      ))}
    </div>
  );
}
