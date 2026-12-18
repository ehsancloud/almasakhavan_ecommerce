import type { AdminStatusKey } from "@/lib/admin/status";

/* ------------------------------------------------------------------ */
/* Blog                                                                */
/* ------------------------------------------------------------------ */

export type AdminBlogCategory = "buying_guide" | "tutorial" | "knowledge";
export type AdminBlogStatus = Extract<AdminStatusKey, "published" | "draft">;

export interface AdminBlogPost {
  id: string;
  title: string;
  slug: string;
  category: AdminBlogCategory;
  author: string;
  content: string;
  image: string;
  views: number;
  status: AdminBlogStatus;
  publishedAt: string;
}

export interface AdminBlogPostInput {
  title: string;
  slug: string;
  category: AdminBlogCategory;
  content: string;
  image: string;
  status: AdminBlogStatus;
}

/* ------------------------------------------------------------------ */
/* Discounts                                                           */
/* ------------------------------------------------------------------ */

export type AdminDiscountType = "percentage" | "fixed" | "free_shipping";
export type AdminDiscountStatus = Extract<
  AdminStatusKey,
  "active" | "expired" | "inactive"
>;

export interface AdminDiscount {
  id: string;
  title: string;
  code: string;
  type: AdminDiscountType;
  value: number;
  minOrderAmount: number;
  usageLimit: number | null;
  usedCount: number;
  startDate: string; // Shamsi string e.g. "1404/09/01"
  endDate: string; // Shamsi string e.g. "1404/10/15"
  oncePerCustomer: boolean;
  status: AdminDiscountStatus;
}

export interface AdminDiscountInput {
  title: string;
  code: string;
  type: AdminDiscountType;
  value: number;
  minOrderAmount: number;
  usageLimit: number | null;
  startDate: string;
  endDate: string;
  oncePerCustomer: boolean;
  status: AdminDiscountStatus;
}

/* ------------------------------------------------------------------ */
/* Sales Reports                                                       */
/* ------------------------------------------------------------------ */

export interface SalesReportRow {
  id: string;
  productId: string;
  productName: string;
  categoryLabel: string;
  image: string;
  unitPrice: number;
  unitsSold: number;
  revenue: number;
  sharePercent: number;
  status: Extract<AdminStatusKey, "active" | "low_stock" | "out_of_stock">;
}

/* ------------------------------------------------------------------ */
/* Support Tickets                                                     */
/* ------------------------------------------------------------------ */

export type AdminTicketDepartment =
  | "orders"
  | "products"
  | "shipping"
  | "payments";

export type AdminTicketPriority = "urgent" | "high" | "normal" | "low";

export type AdminTicketStatus = Extract<
  AdminStatusKey,
  "pending_review" | "answered" | "completed"
>;

export interface AdminTicketMessage {
  id: string;
  senderRole: "customer" | "support";
  senderName: string;
  body: string;
  sentAtLabel: string;
  attachmentName?: string;
  attachmentUrl?: string;
}

export interface AdminTicket {
  /** Raw numeric ticket ID for URLs (e.g. `"238"`). Displayed as `#۲۳۸`. */
  code: string;
  subject: string;
  customerId: string | null;
  customerName: string;
  customerMobile?: string;
  department: AdminTicketDepartment;
  priority: AdminTicketPriority;
  status: AdminTicketStatus;
  lastMessageLabel: string;
  createdAt: string;
  messages: AdminTicketMessage[];
}

export interface AdminTicketCreateInput {
  subject: string;
  customerName: string;
  customerId?: string | null;
  customerMobile?: string;
  department: AdminTicketDepartment;
  priority: AdminTicketPriority;
  message: string;
  authorName: string;
  attachmentName?: string;
  attachmentUrl?: string;
}
