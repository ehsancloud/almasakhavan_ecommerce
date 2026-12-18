/**
 * Isolated Mock Data Boundary (`src/mocks`).
 * RULE: Only `src/api/adapters/mock/*` may import from this module.
 * In `NEXT_PUBLIC_API_MODE=live`, this module is excluded via dynamic import.
 */
export { INITIAL_ADMIN_PRODUCTS, readAdminProducts } from "@/lib/admin/products-store";
export { INITIAL_ADMIN_CATEGORIES } from "@/lib/admin/categories-store";
export { INITIAL_ADMIN_ORDERS } from "@/lib/admin/orders-store";
export { INITIAL_ADMIN_DISCOUNTS } from "@/lib/admin/discounts-store";
export { INITIAL_ADMIN_BLOG_POSTS } from "@/lib/admin/blog-store";
export { INITIAL_ADMIN_TICKETS } from "@/lib/admin/tickets-store";
export { INITIAL_PRODUCT_REVIEWS, submitPendingReview } from "@/lib/reviews/store";
export {
  INITIAL_UNIFIED_CUSTOMERS,
  findUnifiedCustomerByMobile,
  readUnifiedCustomers,
} from "@/lib/customers/unified-store";
export {
  INITIAL_INVENTORY_MOVEMENTS,
  recordBatchStockMovements,
} from "@/lib/inventory/store";
export { readShippingMethods } from "@/lib/shipping/store";
export {
  INITIAL_WHOLESALE_REQUESTS,
  createWholesaleRequest,
  readWholesaleRequests,
} from "@/lib/wholesale/store";
export {
  INITIAL_IN_STORE_INVOICES,
  INITIAL_IN_STORE_CHECKS,
} from "@/lib/in-store/mock-data";
export { readSmsTemplates, smsProvider } from "@/lib/sms/provider";
export { paymentProvider } from "@/lib/payment/provider";
export { uploadFileMock } from "@/lib/uploads/service";
export { DEMO_ADMIN_ACCOUNTS, logoutAdmin } from "@/lib/admin/auth";
export { logout } from "@/lib/auth";
