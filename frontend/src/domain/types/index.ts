import type {
  DomainAdminRole,
  DomainCheckStatus,
  DomainCheckType,
  DomainCustomerChannel,
  DomainOrderStatus,
  DomainReviewStatus,
  DomainStockMovementType,
  DomainTicketStatus,
  DomainWholesaleStatus,
} from "@/domain/enums";

/**
 * Shared API contract types & DTO envelopes (`src/domain/types`).
 * Conventions:
 * - Money: integer Toman (never float/string)
 * - Dates: ISO-8601 UTC strings
 * - Mobile: canonical `09xxxxxxxxx`
 */

export type IntegerToman = number;
export type IsoUtcDateString = string;
export type CanonicalMobile = string;

export interface ListQueryParams {
  page?: number;
  per_page?: number;
  /** e.g. `"-created_at"` or `"price"` */
  sort?: string;
  q?: string;
  status?: string;
  date_from?: IsoUtcDateString;
  date_to?: IsoUtcDateString;
  [key: string]: string | number | boolean | undefined | null;
}

export interface PaginationMeta {
  page: number;
  per_page: number;
  total: number;
  total_pages: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: PaginationMeta;
}

export type FieldErrorsMap = Record<string, string[]>;

export interface ApiErrorPayload {
  status: number;
  code: string;
  message: string;
  field_errors?: FieldErrorsMap;
  request_id?: string;
}

export interface AdminMeResponse {
  id: string;
  username: string;
  display_name: string;
  email: string;
  mobile: CanonicalMobile;
  role: DomainAdminRole;
  /** Authoritative fine-grained permissions returned by `GET /api/v1/admin/me`. */
  permissions: string[];
  last_login_at: IsoUtcDateString;
}

export interface CartItemDto {
  product_id: string;
  variant_id: string;
  quantity: number;
}

export interface CartPricingPreviewDto {
  items: {
    product_id: string;
    variant_id: string;
    title: string;
    weight_label: string;
    unit_price: IntegerToman;
    quantity: number;
    line_total: IntegerToman;
    available_stock: number;
  }[];
  subtotal: IntegerToman;
  discount: IntegerToman;
  shipping_cost: IntegerToman;
  total: IntegerToman;
}

export interface OrderSummaryDto {
  code: string;
  customer_id: string;
  customer_name: string;
  customer_mobile: CanonicalMobile;
  status: DomainOrderStatus;
  subtotal: IntegerToman;
  discount: IntegerToman;
  shipping_cost: IntegerToman;
  total: IntegerToman;
  created_at: IsoUtcDateString;
}

export interface UnifiedCustomerDto {
  id: string;
  full_name: string;
  mobile: CanonicalMobile;
  email: string;
  channels: DomainCustomerChannel[];
  balance: IntegerToman;
  balance_type: "debtor" | "creditor" | "settled";
  created_at: IsoUtcDateString;
}

export interface CheckDto {
  id: string;
  check_number: string;
  owner_id: string;
  owner_name: string;
  mobile: CanonicalMobile;
  amount: IntegerToman;
  due_date: IsoUtcDateString;
  type: DomainCheckType;
  status: DomainCheckStatus;
  reminder_enabled: boolean;
  reminder_days: number;
  reminder_sent_at: IsoUtcDateString | null;
}

export interface WholesaleRequestDto {
  id: string;
  full_name: string;
  company_name: string;
  mobile: CanonicalMobile;
  city: string;
  product_interest: string;
  approx_quantity: string;
  description: string;
  status: DomainWholesaleStatus;
  converted_customer_id: string | null;
  created_at: IsoUtcDateString;
}

export interface ReviewDto {
  id: string;
  product_id: string;
  product_name: string;
  customer_mobile: CanonicalMobile;
  author_name: string;
  rating: number;
  comment: string;
  status: DomainReviewStatus;
  admin_reply?: string;
  created_at: IsoUtcDateString;
}

export interface TicketDto {
  code: string;
  subject: string;
  customer_mobile?: CanonicalMobile;
  status: DomainTicketStatus;
  created_at: IsoUtcDateString;
}

export interface StockMovementDto {
  id: string;
  product_id: string;
  variant_id: string;
  type: DomainStockMovementType;
  delta: number;
  stock_after: number;
  ref_code?: string;
  reason?: string;
  actor_name: string;
  created_at: IsoUtcDateString;
}

export interface UploadFileResponse {
  id: string;
  url: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
}
