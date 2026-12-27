import type {
  AdminMeResponse,
  CartItemDto,
  CartPricingPreviewDto,
  ListQueryParams,
  PaginatedResponse,
  UploadFileResponse,
} from "@/domain/types";

/**
 * Service interface contracts for ALL 20 modules (`src/api/services`).
 * Both Mock and Live adapters MUST satisfy this exact contract.
 */

export interface AuthServiceContract {
  getAdminMe(signal?: AbortSignal): Promise<AdminMeResponse>;
  logoutAdmin(): Promise<void>;
  logoutCustomer(): Promise<void>;
}

export interface CustomersServiceContract {
  list(params?: ListQueryParams, signal?: AbortSignal): Promise<PaginatedResponse<unknown>>;
  lookupByMobile(mobile: string, signal?: AbortSignal): Promise<unknown | null>;
}

export interface ProductsServiceContract {
  list(params?: ListQueryParams, signal?: AbortSignal): Promise<PaginatedResponse<unknown>>;
  getBySlug(slug: string, signal?: AbortSignal): Promise<unknown | null>;
}

export interface CategoriesServiceContract {
  list(params?: ListQueryParams, signal?: AbortSignal): Promise<PaginatedResponse<unknown>>;
}

export interface InventoryServiceContract {
  getLevels(params?: ListQueryParams, signal?: AbortSignal): Promise<PaginatedResponse<unknown>>;
  getMovements(params?: ListQueryParams, signal?: AbortSignal): Promise<PaginatedResponse<unknown>>;
  adjustStock(input: { productId: string; variantId: string; delta: number; reason: string }): Promise<{ ok: boolean }>;
}

export interface OrdersServiceContract {
  listAdmin(params?: ListQueryParams, signal?: AbortSignal): Promise<PaginatedResponse<unknown>>;
  getByCode(code: string, signal?: AbortSignal): Promise<unknown | null>;
}

/** Dual-mode cart abstraction: local storage for guests, server API for logged-in users. */
export interface CartServiceContract {
  getCart(signal?: AbortSignal): Promise<CartItemDto[]>;
  mergeGuestCart(items: CartItemDto[]): Promise<CartItemDto[]>;
  previewCheckout(items: CartItemDto[], shippingMethodId: string): Promise<CartPricingPreviewDto>;
  placeOrder(
    input: { items: CartItemDto[]; shippingMethodId: string; addressId?: string },
    idempotencyKey: string,
  ): Promise<{ orderCode: string; total: number }>;
}

export interface PaymentsServiceContract {
  createPayment(
    input: { orderCode: string; amount: number; description: string },
    idempotencyKey: string,
  ): Promise<{ authority: string; redirectUrl: string }>;
  verifyPayment(input: {
    authority: string;
    status: "OK" | "NOK" | "CANCEL";
  }): Promise<{ ok: boolean; refId?: string; alreadyVerified?: boolean }>;
}

export interface ShippingMethodsServiceContract {
  listActive(signal?: AbortSignal): Promise<unknown[]>;
}

export interface DiscountsServiceContract {
  listAdmin(params?: ListQueryParams, signal?: AbortSignal): Promise<PaginatedResponse<unknown>>;
}

export interface BlogServiceContract {
  list(params?: ListQueryParams, signal?: AbortSignal): Promise<PaginatedResponse<unknown>>;
}

export interface ReviewsServiceContract {
  listAdmin(params?: ListQueryParams, signal?: AbortSignal): Promise<PaginatedResponse<unknown>>;
  submit(input: {
    productId: string;
    productName: string;
    customerMobile: string;
    authorName: string;
    rating: number;
    comment: string;
  }): Promise<unknown>;
}

export interface TicketsServiceContract {
  listAdmin(params?: ListQueryParams, signal?: AbortSignal): Promise<PaginatedResponse<unknown>>;
  listMine(signal?: AbortSignal): Promise<unknown[]>;
}

export interface SettingsServiceContract {
  getSitePublic(signal?: AbortSignal): Promise<Record<string, unknown>>;
}

export interface SmsServiceContract {
  listTemplates(signal?: AbortSignal): Promise<unknown[]>;
  sendTest(input: { to: string; body: string }): Promise<{ ok: boolean }>;
}

export interface WholesaleRequestsServiceContract {
  list(params?: ListQueryParams, signal?: AbortSignal): Promise<PaginatedResponse<unknown>>;
  submit(input: {
    fullName: string;
    companyName: string;
    mobile: string;
    city: string;
    productInterest: string;
    approxQuantity: string;
    description: string;
  }): Promise<unknown>;
}

export interface InStoreServiceContract {
  listInvoices(params?: ListQueryParams, signal?: AbortSignal): Promise<PaginatedResponse<unknown>>;
  listChecks(params?: ListQueryParams, signal?: AbortSignal): Promise<PaginatedResponse<unknown>>;
}

export interface ReportsServiceContract {
  getAdminSummary(signal?: AbortSignal): Promise<unknown>;
}

export interface UploadsServiceContract {
  upload(file: File, onProgress?: (percent: number) => void): Promise<UploadFileResponse>;
}

export interface NotificationsServiceContract {
  list(signal?: AbortSignal): Promise<unknown[]>;
}

export interface ServiceRegistry {
  auth: AuthServiceContract;
  customers: CustomersServiceContract;
  products: ProductsServiceContract;
  categories: CategoriesServiceContract;
  inventory: InventoryServiceContract;
  orders: OrdersServiceContract;
  cart: CartServiceContract;
  payments: PaymentsServiceContract;
  shippingMethods: ShippingMethodsServiceContract;
  discounts: DiscountsServiceContract;
  blog: BlogServiceContract;
  reviews: ReviewsServiceContract;
  tickets: TicketsServiceContract;
  settings: SettingsServiceContract;
  sms: SmsServiceContract;
  wholesaleRequests: WholesaleRequestsServiceContract;
  inStore: InStoreServiceContract;
  reports: ReportsServiceContract;
  uploads: UploadsServiceContract;
  notifications: NotificationsServiceContract;
}
