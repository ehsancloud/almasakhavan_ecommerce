/**
 * Canonical versioned REST API endpoint registry (`/api/v1/...`).
 * Covers all 20 required modules in one place.
 */
const V1 = "/api/v1";

export const API_ENDPOINTS = {
  auth: {
    customerRequestOtp: `${V1}/auth/customer/otp/request`,
    customerVerifyOtp: `${V1}/auth/customer/otp/verify`,
    customerLogout: `${V1}/auth/customer/logout`,
    adminLogin: `${V1}/auth/admin/login`,
    adminVerifyOtp: `${V1}/auth/admin/otp/verify`,
    adminResendOtp: `${V1}/auth/admin/otp/resend`,
    adminRefresh: `${V1}/auth/admin/refresh`,
    adminLogout: `${V1}/auth/admin/logout`,
    adminMe: `${V1}/admin/me`,
  },
  customers: {
    list: `${V1}/customers`,
    byId: (id: string) => `${V1}/customers/${encodeURIComponent(id)}`,
    byMobile: (mobile: string) =>
      `${V1}/customers/lookup?mobile=${encodeURIComponent(mobile)}`,
  },
  products: {
    list: `${V1}/products`,
    bySlug: (slug: string) => `${V1}/products/${encodeURIComponent(slug)}`,
    adminList: `${V1}/admin/products`,
    adminById: (id: string) => `${V1}/admin/products/${encodeURIComponent(id)}`,
  },
  categories: {
    list: `${V1}/categories`,
    adminById: (id: string) => `${V1}/admin/categories/${encodeURIComponent(id)}`,
  },
  inventory: {
    levels: `${V1}/inventory/levels`,
    movements: `${V1}/inventory/movements`,
    adjust: `${V1}/inventory/adjust`,
  },
  orders: {
    myOrders: `${V1}/account/orders`,
    myOrderByCode: (code: string) =>
      `${V1}/account/orders/${encodeURIComponent(code)}`,
    track: `${V1}/orders/track`,
    adminList: `${V1}/admin/orders`,
    adminByCode: (code: string) =>
      `${V1}/admin/orders/${encodeURIComponent(code)}`,
  },
  cart: {
    get: `${V1}/cart`,
    merge: `${V1}/cart/merge`,
    previewCheckout: `${V1}/checkout/preview`,
    placeOrder: `${V1}/checkout/orders`,
  },
  payments: {
    createZarinpal: `${V1}/payments/zarinpal/create`,
    verifyZarinpal: `${V1}/payments/zarinpal/verify`,
  },
  shippingMethods: {
    listActive: `${V1}/shipping-methods`,
    adminList: `${V1}/admin/shipping-methods`,
    adminById: (id: string) =>
      `${V1}/admin/shipping-methods/${encodeURIComponent(id)}`,
  },
  discounts: {
    validate: `${V1}/discounts/validate`,
    adminList: `${V1}/admin/discounts`,
    adminById: (id: string) => `${V1}/admin/discounts/${encodeURIComponent(id)}`,
  },
  blog: {
    list: `${V1}/blog`,
    bySlug: (slug: string) => `${V1}/blog/${encodeURIComponent(slug)}`,
    adminList: `${V1}/admin/blog`,
  },
  reviews: {
    byProduct: (productId: string) =>
      `${V1}/products/${encodeURIComponent(productId)}/reviews`,
    submit: `${V1}/reviews`,
    adminList: `${V1}/admin/reviews`,
    adminById: (id: string) => `${V1}/admin/reviews/${encodeURIComponent(id)}`,
  },
  tickets: {
    myList: `${V1}/account/tickets`,
    myByCode: (code: string) =>
      `${V1}/account/tickets/${encodeURIComponent(code)}`,
    adminList: `${V1}/admin/tickets`,
    adminByCode: (code: string) =>
      `${V1}/admin/tickets/${encodeURIComponent(code)}`,
  },
  settings: {
    sitePublic: `${V1}/settings/site`,
    adminSection: (section: string) =>
      `${V1}/admin/settings/${encodeURIComponent(section)}`,
    banners: `${V1}/banners`,
    pages: (slug: string) => `${V1}/pages/${encodeURIComponent(slug)}`,
  },
  sms: {
    config: `${V1}/admin/sms/config`,
    templates: `${V1}/admin/sms/templates`,
    templateByKey: (key: string) =>
      `${V1}/admin/sms/templates/${encodeURIComponent(key)}`,
    sendTest: `${V1}/admin/sms/test`,
    logs: `${V1}/admin/sms/logs`,
  },
  wholesaleRequests: {
    submit: `${V1}/wholesale-requests`,
    list: `${V1}/in-store/wholesale-requests`,
    byId: (id: string) =>
      `${V1}/in-store/wholesale-requests/${encodeURIComponent(id)}`,
    convert: (id: string) =>
      `${V1}/in-store/wholesale-requests/${encodeURIComponent(id)}/convert`,
  },
  inStore: {
    invoices: `${V1}/in-store/invoices`,
    purchases: `${V1}/in-store/purchases`,
    checks: `${V1}/in-store/checks`,
    checkRemind: (id: string) =>
      `${V1}/in-store/checks/${encodeURIComponent(id)}/remind`,
    payments: `${V1}/in-store/payments`,
    reports: `${V1}/in-store/reports`,
  },
  reports: {
    adminSummary: `${V1}/admin/reports/summary`,
    adminSales: `${V1}/admin/reports/sales`,
  },
  uploads: {
    create: `${V1}/uploads`,
  },
  notifications: {
    list: `${V1}/admin/notifications`,
    markRead: (id: string) =>
      `${V1}/admin/notifications/${encodeURIComponent(id)}/read`,
  },
} as const;
