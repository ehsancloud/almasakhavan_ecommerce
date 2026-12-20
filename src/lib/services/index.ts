import { apiRequest } from "@/lib/api/client";
import { IS_LIVE_API } from "@/lib/env";
import type { AdminProduct } from "@/lib/admin/catalog-types";
import { readAdminProducts } from "@/lib/admin/products-store";
import type { AdminOrder } from "@/lib/admin/crm-types";
import { INITIAL_ADMIN_ORDERS } from "@/lib/admin/orders-store";
import type { UnifiedCustomer } from "@/lib/customers/unified-store";
import {
  readUnifiedCustomers,
  upsertUnifiedCustomerByMobile,
} from "@/lib/customers/unified-store";
import type { ShippingMethodRecord } from "@/lib/shipping/store";
import { readShippingMethods } from "@/lib/shipping/store";
import type {
  WholesaleRequest,
  WholesaleRequestInput,
} from "@/lib/wholesale/store";
import {
  createWholesaleRequest,
  readWholesaleRequests,
} from "@/lib/wholesale/store";
import type { ProductReviewRecord } from "@/lib/reviews/store";
import { submitPendingReview } from "@/lib/reviews/store";
import type { UploadOptions, UploadResult } from "@/lib/uploads/service";
import { uploadFileMock } from "@/lib/uploads/service";
import { paymentProvider, type PaymentProvider } from "@/lib/payment/provider";
import {
  fetchLiveAdminOrders,
  fetchLiveAdminProducts,
  fetchLiveShippingMethods,
} from "@/lib/live-api";

/**
 * UNIFIED DUAL-MODE SERVICE LAYER (Mock | Live).
 * - Selected via `NEXT_PUBLIC_API_MODE=mock|live` (`src/lib/env.ts`).
 * - Components/pages should depend on these service contracts, never raw `fetch`.
 * - In `live` mode, the backend is the sole source of truth for prices, stock,
 *   totals, discounts, shipping costs, and permissions.
 */

export interface ProductsService {
  list(): Promise<AdminProduct[]>;
  getBySlug(slug: string): Promise<AdminProduct | null>;
}

export interface ShippingService {
  listMethods(): Promise<ShippingMethodRecord[]>;
}

export interface CustomersService {
  list(): Promise<UnifiedCustomer[]>;
  upsert(input: {
    fullName: string;
    mobile: string;
    channel: "online" | "in_store";
    email?: string;
    province?: string;
    city?: string;
    address?: string;
    postalCode?: string;
  }): Promise<{ customer: UnifiedCustomer; merged: boolean }>;
}

export interface OrdersService {
  listAdmin(): Promise<AdminOrder[]>;
}

export interface WholesaleService {
  list(): Promise<WholesaleRequest[]>;
  submit(input: WholesaleRequestInput): Promise<WholesaleRequest>;
}

export interface ReviewsService {
  submit(input: {
    productId: string;
    productName: string;
    customerMobile: string;
    authorName: string;
    rating: number;
    comment: string;
  }): Promise<ProductReviewRecord>;
}

export interface UploadsService {
  upload(file: File, options?: UploadOptions): Promise<UploadResult>;
}

/* ------------------------------------------------------------------ */
/* Mock Implementations (delegate to existing localStorage adapters)  */
/* ------------------------------------------------------------------ */

const mockProductsService: ProductsService = {
  async list() {
    return readAdminProducts();
  },
  async getBySlug(slug) {
    return (
      readAdminProducts().find((p) => p.slug === slug || p.id === slug) ?? null
    );
  },
};

const mockShippingService: ShippingService = {
  async listMethods() {
    return readShippingMethods();
  },
};

const mockCustomersService: CustomersService = {
  async list() {
    return readUnifiedCustomers();
  },
  async upsert(input) {
    const res = upsertUnifiedCustomerByMobile(input);
    return { customer: res.customer, merged: res.existed };
  },
};

const mockOrdersService: OrdersService = {
  async listAdmin() {
    return INITIAL_ADMIN_ORDERS;
  },
};

const mockWholesaleService: WholesaleService = {
  async list() {
    return readWholesaleRequests();
  },
  async submit(input) {
    return createWholesaleRequest(input);
  },
};

const mockReviewsService: ReviewsService = {
  async submit(input) {
    return submitPendingReview(input);
  },
};

const mockUploadsService: UploadsService = {
  upload: uploadFileMock,
};

/* ------------------------------------------------------------------ */
/* Live Implementations (single HTTP gateway via `apiRequest`)        */
/* ------------------------------------------------------------------ */

const liveProductsService: ProductsService = {
  list: () => fetchLiveAdminProducts(),
  getBySlug: async (slug) => {
    const products = await fetchLiveAdminProducts();
    return products.find((p) => p.slug === slug || p.id === slug) ?? null;
  },
};

const liveShippingService: ShippingService = {
  listMethods: () => fetchLiveShippingMethods(),
};

const liveCustomersService: CustomersService = {
  list: () => apiRequest<UnifiedCustomer[]>("/api/v1/customers"),
  upsert: (input) =>
    apiRequest<{ customer: UnifiedCustomer; merged: boolean }>("/api/v1/customers", {
      method: "POST",
      body: input,
    }),
};

const liveOrdersService: OrdersService = {
  listAdmin: () => fetchLiveAdminOrders(),
};

const liveWholesaleService: WholesaleService = {
  list: () => apiRequest<WholesaleRequest[]>("/api/v1/in-store/wholesale-requests"),
  submit: (input) =>
    apiRequest<WholesaleRequest>("/api/v1/wholesale-requests", {
      method: "POST",
      body: input,
    }),
};

const liveReviewsService: ReviewsService = {
  submit: (input) =>
    apiRequest<ProductReviewRecord>("/api/v1/reviews", {
      method: "POST",
      body: input,
    }),
};

const liveUploadsService: UploadsService = {
  async upload(file) {
    const formData = new FormData();
    formData.append("file", file);
    return apiRequest<UploadResult>("/api/v1/uploads", {
      method: "POST",
      body: formData,
    });
  },
};

const livePaymentProvider: PaymentProvider = {
  id: "zarinpal",
  createPayment: (input) =>
    apiRequest("/api/v1/payments/zarinpal/create", {
      method: "POST",
      body: input,
    }),
  verifyPayment: (input) =>
    apiRequest("/api/v1/payments/zarinpal/verify", {
      method: "POST",
      body: input,
    }),
};

/* ------------------------------------------------------------------ */
/* Active Exported Service Registry                                   */
/* ------------------------------------------------------------------ */

export const services = {
  products: IS_LIVE_API ? liveProductsService : mockProductsService,
  shipping: IS_LIVE_API ? liveShippingService : mockShippingService,
  customers: IS_LIVE_API ? liveCustomersService : mockCustomersService,
  orders: IS_LIVE_API ? liveOrdersService : mockOrdersService,
  wholesale: IS_LIVE_API ? liveWholesaleService : mockWholesaleService,
  reviews: IS_LIVE_API ? liveReviewsService : mockReviewsService,
  uploads: IS_LIVE_API ? liveUploadsService : mockUploadsService,
  payment: IS_LIVE_API ? livePaymentProvider : paymentProvider,
} as const;
