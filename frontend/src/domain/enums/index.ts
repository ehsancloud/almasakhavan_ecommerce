/**
 * Canonical domain enums (`src/domain/enums/index.ts`).
 */

export const ORDER_STATUSES = [
  "awaiting_payment",
  "pending_review",
  "paid",
  "processing",
  "shipped",
  "delivered",
  "completed",
  "cancelled",
] as const;
export type DomainOrderStatus = (typeof ORDER_STATUSES)[number];

export const CHECK_STATUSES = ["pending", "cashed", "unpaid"] as const;
export type DomainCheckStatus = (typeof CHECK_STATUSES)[number];

export const CHECK_TYPES = ["receivable", "payable"] as const;
export type DomainCheckType = (typeof CHECK_TYPES)[number];

export const WHOLESALE_STATUSES = [
  "new",
  "following_up",
  "contacted",
  "converted",
  "archived",
] as const;
export type DomainWholesaleStatus = (typeof WHOLESALE_STATUSES)[number];

export const REVIEW_STATUSES = ["pending", "approved", "rejected"] as const;
export type DomainReviewStatus = (typeof REVIEW_STATUSES)[number];

export const TICKET_STATUSES = ["pending_review", "answered", "completed"] as const;
export type DomainTicketStatus = (typeof TICKET_STATUSES)[number];

export const STOCK_MOVEMENT_TYPES = [
  "online_sale",
  "in_store_sale",
  "wholesale_purchase",
  "manual_adjustment",
  "return_cancel",
] as const;
export type DomainStockMovementType = (typeof STOCK_MOVEMENT_TYPES)[number];

export const ADMIN_ROLES = [
  "super_admin",
  "writer",
  "support",
  "pos_manager",
] as const;
export type DomainAdminRole = (typeof ADMIN_ROLES)[number];

export const CUSTOMER_CHANNELS = ["online", "in_store"] as const;
export type DomainCustomerChannel = (typeof CUSTOMER_CHANNELS)[number];
