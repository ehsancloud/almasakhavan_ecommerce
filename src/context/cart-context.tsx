"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { IS_LIVE_API } from "@/config/env";
import { apiRequest, getGuestToken, rotateGuestToken } from "@/api/client";
import { useAuth } from "@/lib/auth";
import { resolveMediaUrl } from "@/lib/media";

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
  /** Backend CartItem row id (live mode), for PATCH/DELETE sync. */
  serverItemId?: string;
  title: string;
  weightLabel: string;
  unitPrice: number;
  quantity: number;
  image: string;
  href: string;
}

export type CartItemInput = Omit<CartItem, "quantity">;

const STORAGE_KEY = "almasakhavan_cart_v1";
/**
 * Whose cart the local snapshot belongs to: "user:<id>" or
 * "guest:<token>". Live mode's source of truth is the backend cart
 * (per account when signed in, per guest token when not); localStorage
 * is only a cache of that cart. The owner tag is how we know, on login /
 * logout / account switch, whether the cached items belong to the
 * identity now active — the bug this fixes was a single browser cart
 * shared across logout and login.
 */
const OWNER_KEY = "almasakhavan_cart_owner_v1";

function readOwner(): string | null {
  try {
    return window.localStorage.getItem(OWNER_KEY);
  } catch {
    return null;
  }
}

function writeOwner(owner: string) {
  try {
    window.localStorage.setItem(OWNER_KEY, owner);
  } catch {
    // Ignore storage failures; server cart remains the truth.
  }
}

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
  return items
    .filter(
      (item) =>
        item.variantId &&
        item.variantId.length >= 20 &&
        !/-(1|5|10)kg$/.test(item.variantId),
    )
    .map((item) =>
      // Cached snapshots from before the image fallback have image: "".
      item.image
        ? item
        : { ...item, image: fallbackCartImage(item.href?.split("/").pop()) },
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


/* ------------------------------------------------------------------ */
/* Live server cart sync                                               */
/*                                                                     */
/* Signed in: the cart lives on the account (backend Cart.userId), so  */
/* it follows the customer across devices and survives logout — the   */
/* browser just shows an empty guest cart until they sign in again.   */
/* Signed out: the cart lives on the guest token. On login the guest   */
/* cart merges into the account cart and the guest token rotates, so   */
/* a later logout starts from a genuinely empty guest cart.           */
/* ------------------------------------------------------------------ */

interface ServerCartItem {
  id: string;
  variantId: string;
  productId?: string;
  slug?: string;
  title?: string;
  name?: string;
  weightLabel?: string;
  sku?: string;
  unitPrice: number;
  quantity: number;
  availableStock?: number;
  image?: string | null;
}

interface ServerCart {
  items: ServerCartItem[];
}

/**
 * Seeded products have no uploaded image yet (backend returns null), and
 * the catalog cards cover that with a per-category fallback picture. The
 * cart must do the same — an empty src renders as a broken image. Keep
 * this mapping in sync with CATEGORY_FALLBACK_IMAGES in lib/live-api.ts.
 */
function fallbackCartImage(slug?: string): string {
  if (slug?.includes("hashemi")) return "/دسته بندی (2).png";
  if (slug?.includes("sadri")) return "/دسته بندی (3).png";
  if (slug?.includes("fajr")) return "/دسته بندی (4).png";
  return "/دسته بندی (1).png";
}

function mapServerCart(cart: ServerCart): CartItem[] {
  return (cart.items ?? []).map((item) => ({
    id: item.variantId,
    serverItemId: item.id,
    productId: item.productId,
    variantId: item.variantId,
    sku: item.sku,
    maxStock: item.availableStock,
    title: item.title ?? item.name ?? "",
    weightLabel: item.weightLabel ?? "",
    unitPrice: item.unitPrice,
    quantity: item.quantity,
    image: resolveMediaUrl(item.image) || fallbackCartImage(item.slug),
    href: item.slug ? `/products/${item.slug}` : "/products",
  }));
}

async function fetchServerCart(): Promise<ServerCart> {
  return apiRequest<ServerCart>("/api/v1/cart");
}

/** Replace the active (guest or account) server cart with exactly `items`. */
async function replaceServerCart(items: CartItem[]): Promise<ServerCart> {
  await apiRequest("/api/v1/cart", { method: "DELETE" });
  let cart: ServerCart = { items: [] };
  for (const item of items) {
    if (!item.variantId) continue;
    cart = await apiRequest<ServerCart>("/api/v1/cart/items", {
      method: "POST",
      body: { variantId: item.variantId, quantity: item.quantity },
    });
  }
  return cart;
}

function sameLines(a: CartItem[], b: CartItem[]): boolean {
  if (a.length !== b.length) return false;
  const byVariant = new Map(b.map((i) => [i.variantId, i.quantity]));
  return a.every((i) => byVariant.get(i.variantId) === i.quantity);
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
  const { user, ready } = useAuth();
  const userId = user?.id ?? null;

  // Server sync runs through a queue so rapid quantity clicks cannot
  // race each other, and only the last response overwrites the
  // optimistic local snapshot.
  const queueRef = useRef<Promise<void>>(Promise.resolve());
  const pendingRef = useRef(0);
  const identityRef = useRef<string | null>(null);

  const enqueueServer = useCallback(
    (task: () => Promise<ServerCart | null>) => {
      if (!IS_LIVE_API) return;
      const identity = identityRef.current;
      pendingRef.current += 1;
      queueRef.current = queueRef.current
        .then(async () => {
          try {
            const cart = await task();
            pendingRef.current -= 1;
            if (
              cart &&
              pendingRef.current === 0 &&
              identityRef.current === identity
            ) {
              writeSnapshot(mapServerCart(cart));
            }
          } catch {
            pendingRef.current -= 1;
            // Resync from the server truth (e.g. stock cap rejected the
            // optimistic change) instead of keeping a phantom cart.
            if (identityRef.current === identity) {
              try {
                const cart = await fetchServerCart();
                if (identityRef.current === identity) {
                  writeSnapshot(mapServerCart(cart));
                }
              } catch {
                // Offline: keep the optimistic local cart.
              }
            }
          }
        })
        .catch(() => undefined);
    },
    [],
  );

  /**
   * Identity transitions are where the per-account cart is won or lost:
   *  - guest -> user: merge the guest cart into the account, rotate the
   *    guest token, show the account cart (which includes anything added
   *    on another device).
   *  - user -> guest (logout): rotate the guest token and show an empty
   *    cart. The account cart is untouched on the server.
   *  - user A -> user B: show B's cart; A's stays on A's account.
   *  - first load: server cart wins, except a legacy pre-sync local cart
   *    with items is migrated up instead of being silently dropped.
   */
  const loadForIdentity = useCallback(
    async (nextUserId: string | null): Promise<ServerCart | null> => {
      const owner = readOwner();
      const local = readSnapshot();

      if (nextUserId) {
        const ownerKey = `user:${nextUserId}`;
        if (owner === ownerKey) {
          return fetchServerCart();
        }
        if (owner?.startsWith("guest:")) {
          // Guest cart was synced under this token: merge it server-side.
          const guestToken = owner.slice("guest:".length);
          const merged = await apiRequest<ServerCart>("/api/v1/cart/merge", {
            method: "POST",
            body: { guestToken },
          });
          rotateGuestToken();
          writeOwner(ownerKey);
          return merged;
        }
        // Legacy local-only cart (or another account's cache).
        const server = await fetchServerCart();
        const serverItems = mapServerCart(server);
        writeOwner(ownerKey);
        if (local.length === 0 || sameLines(local, serverItems)) {
          return server;
        }
        if (owner?.startsWith("user:")) {
          // Another account's cached cart: never merge it into this one.
          return server;
        }
        const merged = await apiRequest<ServerCart>("/api/v1/cart/merge", {
          method: "POST",
          body: {
            items: local
              .filter((i) => i.variantId)
              .map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
          },
        });
        rotateGuestToken();
        return merged;
      }

      // Signed out.
      if (owner?.startsWith("user:")) {
        // Logout (or session expiry): the account cart stays on the
        // account; this browser gets a fresh, empty guest cart.
        const token = rotateGuestToken();
        writeOwner(`guest:${token ?? ""}`);
        writeSnapshot([]);
        return { items: [] };
      }
      const token = getGuestToken();
      const ownerKey = `guest:${token ?? ""}`;
      if (owner === ownerKey) {
        return fetchServerCart();
      }
      // Legacy local-only guest cart: migrate it up so it can merge on
      // login and follow the account afterwards.
      writeOwner(ownerKey);
      if (local.length > 0) {
        return replaceServerCart(local);
      }
      return fetchServerCart();
    },
    [],
  );

  const prevIdentityRef = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (!IS_LIVE_API || !ready) return;
    const identity = userId ? `user:${userId}` : "guest";
    if (prevIdentityRef.current === identity) return;
    prevIdentityRef.current = identity;
    identityRef.current = identity;
    enqueueServer(() => loadForIdentity(userId));
  }, [ready, userId, enqueueServer, loadForIdentity]);

  // Coming back to the tab: pick up changes made on another device.
  useEffect(() => {
    if (!IS_LIVE_API) return;
    const onFocus = () => {
      if (pendingRef.current === 0 && identityRef.current) {
        enqueueServer(() => fetchServerCart());
      }
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [enqueueServer]);

  const addItem = useCallback(
    (item: CartItemInput) => {
      const current = readSnapshot();
      const existing = current.find((entry) => entry.id === item.id);
      const cap = item.maxStock ?? existing?.maxStock;
      let changed = false;
      if (existing) {
        const nextQty = existing.quantity + 1;
        const clamped = cap !== undefined ? Math.min(cap, nextQty) : nextQty;
        changed = clamped !== existing.quantity;
        writeSnapshot(
          current.map((entry) =>
            entry.id === item.id ? { ...entry, quantity: clamped, maxStock: cap } : entry,
          ),
        );
      } else if (cap === undefined || cap > 0) {
        changed = true;
        writeSnapshot([...current, { ...item, quantity: 1 }]);
      }
      if (changed && item.variantId) {
        const variantId = item.variantId;
        enqueueServer(() =>
          apiRequest<ServerCart>("/api/v1/cart/items", {
            method: "POST",
            body: { variantId, quantity: 1 },
          }),
        );
      }
    },
    [enqueueServer],
  );

  const setItemQuantity = useCallback(
    (item: CartItemInput, nextQuantity: number) => {
      const cap = item.maxStock;
      const clamped = Math.max(
        0,
        cap !== undefined ? Math.min(cap, nextQuantity) : nextQuantity,
      );
      const current = readSnapshot();
      const existing = current.find((entry) => entry.id === item.id);

      let next: CartItem[];
      if (clamped === 0) {
        next = current.filter((entry) => entry.id !== item.id);
      } else if (existing) {
        next = current.map((entry) =>
          entry.id === item.id
            ? { ...entry, ...item, quantity: clamped }
            : entry,
        );
      } else {
        next = [...current, { ...item, quantity: clamped }];
      }
      writeSnapshot(next);

      if (existing?.serverItemId) {
        const serverItemId = existing.serverItemId;
        enqueueServer(() =>
          clamped === 0
            ? apiRequest<ServerCart>(`/api/v1/cart/items/${serverItemId}`, {
                method: "DELETE",
              })
            : apiRequest<ServerCart>(`/api/v1/cart/items/${serverItemId}`, {
                method: "PATCH",
                body: { quantity: clamped },
              }),
        );
      } else if (item.variantId && clamped > 0 && !existing) {
        const variantId = item.variantId;
        enqueueServer(() =>
          apiRequest<ServerCart>("/api/v1/cart/items", {
            method: "POST",
            body: { variantId, quantity: clamped },
          }),
        );
      } else {
        enqueueServer(() => replaceServerCart(next));
      }
    },
    [enqueueServer],
  );

  const updateQuantityById = useCallback(
    (id: string, nextQuantity: number) => {
      const current = readSnapshot();
      const target = current.find((entry) => entry.id === id);
      const cap = target?.maxStock;
      const clamped = Math.max(
        0,
        cap !== undefined ? Math.min(cap, nextQuantity) : nextQuantity,
      );

      const next =
        clamped === 0
          ? current.filter((entry) => entry.id !== id)
          : current.map((entry) =>
              entry.id === id ? { ...entry, quantity: clamped } : entry,
            );
      writeSnapshot(next);

      if (target?.serverItemId) {
        const serverItemId = target.serverItemId;
        enqueueServer(() =>
          clamped === 0
            ? apiRequest<ServerCart>(`/api/v1/cart/items/${serverItemId}`, {
                method: "DELETE",
              })
            : apiRequest<ServerCart>(`/api/v1/cart/items/${serverItemId}`, {
                method: "PATCH",
                body: { quantity: clamped },
              }),
        );
      } else {
        enqueueServer(() => replaceServerCart(next));
      }
    },
    [enqueueServer],
  );

  const removeItem = useCallback(
    (id: string) => {
      const current = readSnapshot();
      const target = current.find((entry) => entry.id === id);
      const next = current.filter((entry) => entry.id !== id);
      writeSnapshot(next);
      if (target?.serverItemId) {
        const serverItemId = target.serverItemId;
        enqueueServer(() =>
          apiRequest<ServerCart>(`/api/v1/cart/items/${serverItemId}`, {
            method: "DELETE",
          }),
        );
      } else {
        enqueueServer(() => replaceServerCart(next));
      }
    },
    [enqueueServer],
  );

  const clearCart = useCallback(() => {
    writeSnapshot([]);
    enqueueServer(() =>
      apiRequest<ServerCart>("/api/v1/cart", { method: "DELETE" }),
    );
  }, [enqueueServer]);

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
