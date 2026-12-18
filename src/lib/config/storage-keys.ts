/**
 * Single registry for all browser storage keys (localStorage / sessionStorage).
 * Eliminates duplicated magic key strings across mock adapters and stores.
 */
export const STORAGE_KEYS = {
  cart: "almasakhavan_cart_v1",
  lastOrder: "almasakhavan_last_order_v1",
  accountOrders: "almasakhavan_account_orders_v1",
  adminSession: "almasakhavan_admin_session_v1",
  adminPendingOtp: "almasakhavan_admin_pending_otp_v1",
  adminRememberUser: "almasakhavan_admin_remember_user_v1",
  adminProducts: "almasakhavan_admin_products_v1",
  adminCategories: "almasakhavan_admin_categories_v1",
  adminOrders: "almasakhavan_admin_orders_v1",
  adminCustomers: "almasakhavan_admin_customers_v1",
  adminBlog: "almasakhavan_admin_blog_v1",
  adminDiscounts: "almasakhavan_admin_discounts_v1",
  adminTickets: "almasakhavan_admin_tickets_v1",
  unifiedCustomers: "almasakhavan_unified_customers_v1",
  inventoryMovements: "almasakhavan_inventory_movements_v1",
  inStoreInvoices: "almasakhavan_instore_invoices_v1",
  inStorePurchases: "almasakhavan_instore_purchases_v1",
  inStoreChecks: "almasakhavan_instore_checks_v1",
  inStorePayments: "almasakhavan_instore_payments_v1",
  inStoreCustomers: "almasakhavan_instore_customers_v1",
  inStoreSuppliers: "almasakhavan_instore_suppliers_v1",
  inStoreSettings: "almasakhavan_instore_settings_v1",
  shippingMethods: "almasakhavan_shipping_methods_v1",
  paymentTx: "almasakhavan_payment_tx_v1",
  productReviews: "almasakhavan_product_reviews_v1",
  smsLog: "almasakhavan_sms_log_v1",
  smsConfig: "almasakhavan_sms_config_v1",
  smsTemplates: "almasakhavan_sms_templates_v1",
  wholesaleRequests: "almasakhavan_wholesale_requests_v1",
  wholesaleCooldown: "almasakhavan_wholesale_cooldown_v1",
} as const;

export type StorageKeyName = keyof typeof STORAGE_KEYS;
