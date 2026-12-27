import type { ServiceRegistry } from "@/api/services";
import type { ListQueryParams, PaginatedResponse } from "@/domain/types";
import { APP_CONFIG } from "@/config/app";
import * as mocks from "@/mocks";

/**
 * Mock Adapters (`src/api/adapters/mock`).
 * Sole authorized consumer of `src/mocks/`. Loaded dynamically when `API_MODE=mock`.
 */
function paginate<T>(
  items: readonly T[],
  params?: ListQueryParams,
): PaginatedResponse<T> {
  const page = Math.max(1, params?.page ?? 1);
  const perPage = Math.max(1, params?.per_page ?? APP_CONFIG.pagination.defaultPageSize);
  const start = (page - 1) * perPage;
  const total = items.length;
  return {
    data: items.slice(start, start + perPage),
    meta: {
      page,
      per_page: perPage,
      total,
      total_pages: Math.max(1, Math.ceil(total / perPage)),
    },
  };
}

export const mockAdapters: ServiceRegistry = {
  auth: {
    async getAdminMe() {
      const acc = mocks.DEMO_ADMIN_ACCOUNTS[0];
      return {
        id: acc.id,
        username: acc.username,
        display_name: acc.displayName,
        email: acc.email,
        mobile: acc.mobile,
        role: acc.role,
        permissions: ["*"],
        last_login_at: new Date().toISOString(),
      };
    },
    async logoutAdmin() {
      mocks.logoutAdmin();
    },
    async logoutCustomer() {
      await mocks.logout();
    },
  },
  customers: {
    async list(params) {
      return paginate(mocks.readUnifiedCustomers(), params);
    },
    async lookupByMobile(mobile) {
      return mocks.findUnifiedCustomerByMobile(mobile);
    },
  },
  products: {
    async list(params) {
      return paginate(mocks.readAdminProducts(), params);
    },
    async getBySlug(slug) {
      return (
        mocks.readAdminProducts().find((p) => p.slug === slug || p.id === slug) ??
        null
      );
    },
  },
  categories: {
    async list(params) {
      return paginate(mocks.INITIAL_ADMIN_CATEGORIES, params);
    },
  },
  inventory: {
    async getLevels(params) {
      return paginate(mocks.readAdminProducts(), params);
    },
    async getMovements(params) {
      return paginate(mocks.INITIAL_INVENTORY_MOVEMENTS, params);
    },
    async adjustStock(input) {
      const res = mocks.recordBatchStockMovements([
        {
          productId: input.productId,
          variantId: input.variantId,
          delta: input.delta,
          type: "manual_adjustment",
          reason: input.reason,
          actorName: "مدیر ارشد",
        },
      ]);
      return { ok: res.ok };
    },
  },
  orders: {
    async listAdmin(params) {
      return paginate(mocks.INITIAL_ADMIN_ORDERS, params);
    },
    async getByCode(code) {
      return mocks.INITIAL_ADMIN_ORDERS.find((o) => o.code === code) ?? null;
    },
  },
  cart: {
    async getCart() {
      return [];
    },
    async mergeGuestCart(items) {
      return items;
    },
    async previewCheckout(items) {
      return {
        items: items.map((it) => ({
          product_id: it.product_id,
          variant_id: it.variant_id,
          title: it.product_id,
          weight_label: it.variant_id,
          unit_price: 0,
          quantity: it.quantity,
          line_total: 0,
          available_stock: 0,
        })),
        subtotal: 0,
        discount: 0,
        shipping_cost: 0,
        total: 0,
      };
    },
    async placeOrder() {
      return { orderCode: `MOCK-${Date.now().toString(36)}`, total: 0 };
    },
  },
  payments: {
    async createPayment(input) {
      const res = await mocks.paymentProvider.createPayment(input);
      return { authority: res.authority, redirectUrl: res.redirectUrl };
    },
    async verifyPayment(input) {
      const res = await mocks.paymentProvider.verifyPayment(input);
      return {
        ok: res.ok,
        refId: res.refId,
        alreadyVerified: res.alreadyVerified,
      };
    },
  },
  shippingMethods: {
    async listActive() {
      return mocks.readShippingMethods().filter((m) => m.active);
    },
  },
  discounts: {
    async listAdmin(params) {
      return paginate(mocks.INITIAL_ADMIN_DISCOUNTS, params);
    },
  },
  blog: {
    async list(params) {
      return paginate(mocks.INITIAL_ADMIN_BLOG_POSTS, params);
    },
  },
  reviews: {
    async listAdmin(params) {
      return paginate(mocks.INITIAL_PRODUCT_REVIEWS, params);
    },
    async submit(input) {
      return mocks.submitPendingReview(input);
    },
  },
  tickets: {
    async listAdmin(params) {
      return paginate(mocks.INITIAL_ADMIN_TICKETS, params);
    },
    async listMine() {
      return mocks.INITIAL_ADMIN_TICKETS;
    },
  },
  settings: {
    async getSitePublic() {
      return { name: "الماس اخوان" };
    },
  },
  sms: {
    async listTemplates() {
      return mocks.readSmsTemplates();
    },
    async sendTest(input) {
      const res = await mocks.smsProvider.sendRaw(input);
      return { ok: res.ok };
    },
  },
  wholesaleRequests: {
    async list(params) {
      return paginate(mocks.readWholesaleRequests(), params);
    },
    async submit(input) {
      return mocks.createWholesaleRequest(input);
    },
  },
  inStore: {
    async listInvoices(params) {
      return paginate(mocks.INITIAL_IN_STORE_INVOICES, params);
    },
    async listChecks(params) {
      return paginate(mocks.INITIAL_IN_STORE_CHECKS, params);
    },
  },
  reports: {
    async getAdminSummary() {
      return { ok: true };
    },
  },
  uploads: {
    async upload(file) {
      const res = await mocks.uploadFileMock(file);
      return {
        id: `upl-${Date.now().toString(36)}`,
        url: res.url,
        file_name: res.fileName,
        mime_type: res.mimeType,
        size_bytes: res.sizeBytes,
      };
    },
  },
  notifications: {
    async list() {
      return [];
    },
  },
};
