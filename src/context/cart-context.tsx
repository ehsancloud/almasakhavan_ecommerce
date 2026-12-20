"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { IS_LIVE_API } from "@/config/env";

export interface CartItem {
  /** Unique cart-line identifier (for variable products, equals `variantId`). */
  id: string;
  /** Optional parent product ID/slug (D12). */
  productId?: string;
  /** Optional selected variant ID (D12). */
  variantId?: string;
  /** Optional variant SKU snapshot. */
  sku?: string;
  /** Optional available stock cap for client-side quantity clamping. */
  maxStock?: number;
  title: string;
  weightLabel: string;
  unitPrice: number;
  quantity: number;
  image: string;
  href: string;
}

export type CartItemInput = Omit<CartItem, "quantity">;

const STORAGE_KEY = "almasakhavan_cart_v1";

const DEFAULT_CART_ITEMS: CartItem[] = [
  {
    id: "tarom-hashemi-5kg",
    productId: "tarom-hashemi",
    variantId: "tarom-hashemi-5kg",
    sku: "TRM-5KG",
    maxStock: 18,
    title: "برنج طارم هاشمی",
    weightLabel: "۵ کیلوگرم",
    unitPrice: 331500,
    quantity: 1,
    image: "/دسته بندی (1).png",
    href: "/products/tarom-hashemi",
  },
  {
    id: "hashemi-momtaz-10kg",
    productId: "hashemi-momtaz",
    variantId: "hashemi-momtaz-10kg",
    sku: "HSH-10KG",
    maxStock: 16,
    title: "برنج هاشمی ممتاز",
    weightLabel: "۱۰ کیلوگرم",
    unitPrice: 629000,
    quantity: 1,
    image: "/دسته بندی (4).png",
    href: "/products/hashemi-momtaz",
  },
];

const LIVE_DEFAULT_CART_ITEMS: CartItem[] = [];

function defaultCartItems(): CartItem[] {
  return IS_LIVE_API ? LIVE_DEFAULT_CART_ITEMS : DEFAULT_CART_ITEMS;
}

/** In live mode only backend variant lines are valid checkout items. */
function sanitizeLiveItems(items: CartItem[]): CartItem[] {
  if (!IS_LIVE_API) return items;
  return items.filter(
    (item) =>
      item.variantId &&
      item.variantId.length >= 20 &&
      !/-(1|5|10)kg$/.test(item.variantId),
  );
}

let cachedRaw: string | null | undefined;
let cachedItems: CartItem[] = defaultCartItems();
const listeners = new Set<() => void>();

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

function readSnapshot(): CartItem[] {
  if (typeof window === "undefined") {
    return defaultCartItems();
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) {
      return cachedItems;
    }

    cachedRaw = raw;
    if (raw === null) {
      cachedItems = defaultCartItems();
      return cachedItems;
    }

    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      cachedItems = sanitizeLiveItems(parsed as CartItem[]);
      return cachedItems;
    }
  } catch {
    // Ignore malformed storage and keep default snapshot
  }

  return cachedItems;
}

function writeSnapshot(nextItems: CartItem[]) {
  const serialized = JSON.stringify(nextItems);
  cachedRaw = serialized;
  cachedItems = nextItems;

  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, serialized);
    } catch {
      // Ignore storage quota errors
    }
  }

  emitChange();
}

function subscribe(listener: () => void) {
  listeners.add(listener);

  if (typeof window === "undefined") {
    return () => {
      listeners.delete(listener);
    };
  }

  const handleStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) {
      cachedRaw = undefined;
      emitChange();
    }
  };

  window.addEventListener("storage", handleStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

function getServerSnapshot(): CartItem[] {
  return defaultCartItems();
}

interface CartContextValue {
  items: CartItem[];
  totalCount: number;
  subtotal: number;
  quantitiesById: Record<string, number>;
  addItem: (item: CartItemInput) => void;
  setItemQuantity: (item: CartItemInput, nextQuantity: number) => void;
  updateQuantityById: (id: string, nextQuantity: number) => void;
  removeItem: (id: string) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const items = useSyncExternalStore(subscribe, readSnapshot, getServerSnapshot);

  const addItem = useCallback((item: CartItemInput) => {
    const current = readSnapshot();
    const existing = current.find((entry) => entry.id === item.id);
    const cap = item.maxStock ?? existing?.maxStock;
    if (existing) {
      const nextQty = existing.quantity + 1;
      const clamped = cap !== undefined ? Math.min(cap, nextQty) : nextQty;
      writeSnapshot(
        current.map((entry) =>
          entry.id === item.id ? { ...entry, quantity: clamped, maxStock: cap } : entry,
        ),
      );
    } else if (cap === undefined || cap > 0) {
      writeSnapshot([...current, { ...item, quantity: 1 }]);
    }
  }, []);

  const setItemQuantity = useCallback(
    (item: CartItemInput, nextQuantity: number) => {
      const cap = item.maxStock;
      const clamped = Math.max(
        0,
        cap !== undefined ? Math.min(cap, nextQuantity) : nextQuantity,
      );
      const current = readSnapshot();
      const exists = current.some((entry) => entry.id === item.id);

      if (clamped === 0) {
        writeSnapshot(current.filter((entry) => entry.id !== item.id));
        return;
      }

      if (exists) {
        writeSnapshot(
          current.map((entry) =>
            entry.id === item.id
              ? { ...entry, ...item, quantity: clamped }
              : entry,
          ),
        );
      } else {
        writeSnapshot([...current, { ...item, quantity: clamped }]);
      }
    },
    [],
  );

  const updateQuantityById = useCallback((id: string, nextQuantity: number) => {
    const current = readSnapshot();
    const target = current.find((entry) => entry.id === id);
    const cap = target?.maxStock;
    const clamped = Math.max(
      0,
      cap !== undefined ? Math.min(cap, nextQuantity) : nextQuantity,
    );

    if (clamped === 0) {
      writeSnapshot(current.filter((entry) => entry.id !== id));
      return;
    }

    writeSnapshot(
      current.map((entry) =>
        entry.id === id ? { ...entry, quantity: clamped } : entry,
      ),
    );
  }, []);

  const removeItem = useCallback((id: string) => {
    const current = readSnapshot();
    writeSnapshot(current.filter((entry) => entry.id !== id));
  }, []);

  const clearCart = useCallback(() => {
    writeSnapshot([]);
  }, []);

  const value = useMemo<CartContextValue>(() => {
    const quantitiesById: Record<string, number> = {};
    let totalCount = 0;
    let subtotal = 0;

    for (const item of items) {
      quantitiesById[item.id] = item.quantity;
      if (item.productId && item.productId !== item.id) {
        quantitiesById[item.productId] =
          (quantitiesById[item.productId] ?? 0) + item.quantity;
      }
      totalCount += item.quantity;
      subtotal += item.unitPrice * item.quantity;
    }

    return {
      items,
      totalCount,
      subtotal,
      quantitiesById,
      addItem,
      setItemQuantity,
      updateQuantityById,
      removeItem,
      clearCart,
    };
  }, [items, addItem, setItemQuantity, updateQuantityById, removeItem, clearCart]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used within CartProvider");
  }
  return ctx;
}
