import type { AdminStatusKey } from "@/lib/admin/status";

export type AdminOrderStatus = Extract<
  AdminStatusKey,
  "pending_review" | "paid" | "processing" | "delivered" | "completed"
>;

export interface AdminOrderItem {
  productId: string;
  variantId?: string;
  sku?: string;
  title: string;
  weight: string;
  quantity: number;
  unitPrice: number;
  /** Backend line total (quantity * unitPrice at purchase time). */
  lineTotal?: number;
  image: string;
}

export interface OrderEditHistoryEntry {
  id: string;
  at: string;
  actorName: string;
  summary: string;
}

export interface AdminOrderTimelineEntry {
  step: 1 | 2 | 3 | 4;
  title: string;
  description: string;
  at: string | null;
  done: boolean;
}

export interface AdminOrder {
  /** Raw numeric order code used in URLs (e.g. `"10025"`). Displayed as `#۱۰۰۲۵`. */
  code: string;
  customerId: string;
  customerName: string;
  customerMobile: string;
  paymentMethod: string;
  shippingMethod: string;
  shippingAddress: string;
  createdAt: string;
  status: AdminOrderStatus;
  /** Raw backend status (live only), e.g. "CANCELED" — the UI status map
   * collapses canceled/refunded into "completed", so totals need this. */
  backendStatus?: string;
  /** Raw backend payment status (live only), e.g. "PAID" / "UNPAID".
   * Paid-only aggregates must check this, not the UI status. */
  paymentStatus?: string;
  items: AdminOrderItem[];
  subtotal: number;
  discount?: number;
  shippingCost: number;
  total: number;
  internalNote?: string;
  editHistory?: OrderEditHistoryEntry[];
  timelineDates: {
    submittedAt: string;
    paidAt: string | null;
    preparingAt: string | null;
    deliveredAt: string | null;
  };
}

export type AdminCustomerStatus = Extract<
  AdminStatusKey,
  "active" | "inactive" | "blocked"
>;

export interface AdminCustomerAddress {
  province: string;
  city: string;
  street: string;
  postalCode: string;
}

export interface AdminCustomer {
  id: string;
  fullName: string;
  mobile: string;
  email: string;
  joinedAt: string;
  orderCount: number;
  totalSpent: number;
  lastOrderAt: string | null;
  status: AdminCustomerStatus;
  address: AdminCustomerAddress;
}

export interface AdminCustomerInput {
  fullName: string;
  mobile: string;
  email: string;
  status: AdminCustomerStatus;
  province: string;
  city: string;
  street: string;
  postalCode: string;
}
