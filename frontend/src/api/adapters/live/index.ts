import { apiRequest } from "@/api/client";
import { API_ENDPOINTS } from "@/api/endpoints";
import type { ServiceRegistry } from "@/api/services";
import type {
  AdminMeResponse,
  CartItemDto,
  CartPricingPreviewDto,
  PaginatedResponse,
  UploadFileResponse,
} from "@/domain/types";

/**
 * Pure REST Live Adapters (`src/api/adapters/live`).
 * Zero imports from `src/mocks/` or any localStorage mock store.
 */
export const liveAdapters: ServiceRegistry = {
  auth: {
    getAdminMe: (signal) =>
      apiRequest<AdminMeResponse>(API_ENDPOINTS.auth.adminMe, { signal }),
    logoutAdmin: () =>
      apiRequest<void>(API_ENDPOINTS.auth.adminLogout, { method: "POST" }),
    logoutCustomer: () =>
      apiRequest<void>(API_ENDPOINTS.auth.customerLogout, { method: "POST" }),
  },
  customers: {
    list: (params, signal) =>
      apiRequest<PaginatedResponse<unknown>>(API_ENDPOINTS.customers.list, {
        query: params,
        signal,
      }),
    lookupByMobile: (mobile, signal) =>
      apiRequest<unknown | null>(API_ENDPOINTS.customers.byMobile(mobile), {
        signal,
      }),
  },
  products: {
    list: (params, signal) =>
      apiRequest<PaginatedResponse<unknown>>(API_ENDPOINTS.products.list, {
        query: params,
        signal,
      }),
    getBySlug: (slug, signal) =>
      apiRequest<unknown | null>(API_ENDPOINTS.products.bySlug(slug), { signal }),
  },
  categories: {
    list: (params, signal) =>
      apiRequest<PaginatedResponse<unknown>>(API_ENDPOINTS.categories.list, {
        query: params,
        signal,
      }),
  },
  inventory: {
    getLevels: (params, signal) =>
      apiRequest<PaginatedResponse<unknown>>(API_ENDPOINTS.inventory.levels, {
        query: params,
        signal,
      }),
    getMovements: (params, signal) =>
      apiRequest<PaginatedResponse<unknown>>(API_ENDPOINTS.inventory.movements, {
        query: params,
        signal,
      }),
    adjustStock: (input) =>
      apiRequest<{ ok: boolean }>(API_ENDPOINTS.inventory.adjust, {
        method: "POST",
        body: input,
      }),
  },
  orders: {
    listAdmin: (params, signal) =>
      apiRequest<PaginatedResponse<unknown>>(API_ENDPOINTS.orders.adminList, {
        query: params,
        signal,
      }),
    getByCode: (code, signal) =>
      apiRequest<unknown | null>(API_ENDPOINTS.orders.adminByCode(code), {
        signal,
      }),
  },
  cart: {
    getCart: (signal) =>
      apiRequest<CartItemDto[]>(API_ENDPOINTS.cart.get, { signal }),
    mergeGuestCart: (items) =>
      apiRequest<CartItemDto[]>(API_ENDPOINTS.cart.merge, {
        method: "POST",
        body: { items },
      }),
    previewCheckout: (items, shippingMethodId) =>
      apiRequest<CartPricingPreviewDto>(API_ENDPOINTS.cart.previewCheckout, {
        method: "POST",
        body: { items, shipping_method_id: shippingMethodId },
      }),
    placeOrder: (input, idempotencyKey) =>
      apiRequest<{ orderCode: string; total: number }>(
        API_ENDPOINTS.cart.placeOrder,
        {
          method: "POST",
          body: input,
          idempotencyKey,
        },
      ),
  },
  payments: {
    createPayment: (input, idempotencyKey) =>
      apiRequest<{ authority: string; redirectUrl: string }>(
        API_ENDPOINTS.payments.createZarinpal,
        {
          method: "POST",
          body: input,
          idempotencyKey,
        },
      ),
    verifyPayment: (input) =>
      apiRequest<{ ok: boolean; refId?: string; alreadyVerified?: boolean }>(
        API_ENDPOINTS.payments.verifyZarinpal,
        {
          method: "POST",
          body: input,
        },
      ),
  },
  shippingMethods: {
    listActive: (signal) =>
      apiRequest<unknown[]>(API_ENDPOINTS.shippingMethods.listActive, { signal }),
  },
  discounts: {
    listAdmin: (params, signal) =>
      apiRequest<PaginatedResponse<unknown>>(API_ENDPOINTS.discounts.adminList, {
        query: params,
        signal,
      }),
  },
  blog: {
    list: (params, signal) =>
      apiRequest<PaginatedResponse<unknown>>(API_ENDPOINTS.blog.list, {
        query: params,
        signal,
      }),
  },
  reviews: {
    listAdmin: (params, signal) =>
      apiRequest<PaginatedResponse<unknown>>(API_ENDPOINTS.reviews.adminList, {
        query: params,
        signal,
      }),
    submit: (input) =>
      apiRequest<unknown>(API_ENDPOINTS.reviews.submit, {
        method: "POST",
        body: input,
      }),
  },
  tickets: {
    listAdmin: (params, signal) =>
      apiRequest<PaginatedResponse<unknown>>(API_ENDPOINTS.tickets.adminList, {
        query: params,
        signal,
      }),
    listMine: (signal) =>
      apiRequest<unknown[]>(API_ENDPOINTS.tickets.myList, { signal }),
  },
  settings: {
    getSitePublic: (signal) =>
      apiRequest<Record<string, unknown>>(API_ENDPOINTS.settings.sitePublic, {
        signal,
      }),
  },
  sms: {
    listTemplates: (signal) =>
      apiRequest<unknown[]>(API_ENDPOINTS.sms.templates, { signal }),
    sendTest: (input) =>
      apiRequest<{ ok: boolean }>(API_ENDPOINTS.sms.sendTest, {
        method: "POST",
        body: input,
      }),
  },
  wholesaleRequests: {
    list: (params, signal) =>
      apiRequest<PaginatedResponse<unknown>>(API_ENDPOINTS.wholesaleRequests.list, {
        query: params,
        signal,
      }),
    submit: (input) =>
      apiRequest<unknown>(API_ENDPOINTS.wholesaleRequests.submit, {
        method: "POST",
        body: input,
      }),
  },
  inStore: {
    listInvoices: (params, signal) =>
      apiRequest<PaginatedResponse<unknown>>(API_ENDPOINTS.inStore.invoices, {
        query: params,
        signal,
      }),
    listChecks: (params, signal) =>
      apiRequest<PaginatedResponse<unknown>>(API_ENDPOINTS.inStore.checks, {
        query: params,
        signal,
      }),
  },
  reports: {
    getAdminSummary: (signal) =>
      apiRequest<unknown>(API_ENDPOINTS.reports.adminSummary, { signal }),
  },
  uploads: {
    upload: async (file) => {
      const formData = new FormData();
      formData.append("file", file);
      return apiRequest<UploadFileResponse>(API_ENDPOINTS.uploads.create, {
        method: "POST",
        body: formData,
      });
    },
  },
  notifications: {
    list: (signal) =>
      apiRequest<unknown[]>(API_ENDPOINTS.notifications.list, { signal }),
  },
};
