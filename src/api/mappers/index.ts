import type {
  CheckDto,
  OrderSummaryDto,
  UnifiedCustomerDto,
  WholesaleRequestDto,
} from "@/domain/types";
import { normalizeIranianMobile } from "@/domain/validators";

/**
 * Pure DTO ↔ Domain Model mappers (`src/api/mappers`).
 * Guarantee canonical contracts:
 * - Integer Toman (no decimals/strings)
 * - ISO-8601 UTC date strings
 * - Canonical `09xxxxxxxxx` mobile numbers
 */

export function toIntegerToman(raw: unknown): number {
  const num = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.round(num));
}

export function toIsoUtc(raw: string | Date | null | undefined): string {
  if (!raw) return new Date(0).toISOString();
  const date = raw instanceof Date ? raw : new Date(raw);
  return Number.isNaN(date.getTime())
    ? new Date(0).toISOString()
    : date.toISOString();
}

export function toCanonicalMobileOrEmpty(raw: string | null | undefined): string {
  if (!raw) return "";
  return normalizeIranianMobile(raw) ?? raw.trim();
}

export interface DomainOrderSummary {
  code: string;
  customerId: string;
  customerName: string;
  customerMobile: string;
  status: OrderSummaryDto["status"];
  subtotal: number;
  discount: number;
  shippingCost: number;
  total: number;
  createdAt: string;
}

export function mapOrderSummaryFromDto(dto: OrderSummaryDto): DomainOrderSummary {
  return {
    code: dto.code,
    customerId: dto.customer_id,
    customerName: dto.customer_name,
    customerMobile: toCanonicalMobileOrEmpty(dto.customer_mobile),
    status: dto.status,
    subtotal: toIntegerToman(dto.subtotal),
    discount: toIntegerToman(dto.discount),
    shippingCost: toIntegerToman(dto.shipping_cost),
    total: toIntegerToman(dto.total),
    createdAt: toIsoUtc(dto.created_at),
  };
}

export function mapOrderSummaryToDto(model: DomainOrderSummary): OrderSummaryDto {
  return {
    code: model.code,
    customer_id: model.customerId,
    customer_name: model.customerName,
    customer_mobile: toCanonicalMobileOrEmpty(model.customerMobile),
    status: model.status,
    subtotal: toIntegerToman(model.subtotal),
    discount: toIntegerToman(model.discount),
    shipping_cost: toIntegerToman(model.shippingCost),
    total: toIntegerToman(model.total),
    created_at: toIsoUtc(model.createdAt),
  };
}

export function mapCustomerFromDto(dto: UnifiedCustomerDto) {
  return {
    id: dto.id,
    fullName: dto.full_name,
    mobile: toCanonicalMobileOrEmpty(dto.mobile),
    email: dto.email,
    channels: dto.channels,
    balance: toIntegerToman(dto.balance),
    balanceType: dto.balance_type,
    createdAt: toIsoUtc(dto.created_at),
  };
}

export function mapCheckFromDto(dto: CheckDto) {
  return {
    id: dto.id,
    checkNumber: dto.check_number,
    ownerId: dto.owner_id,
    ownerName: dto.owner_name,
    mobile: toCanonicalMobileOrEmpty(dto.mobile),
    amount: toIntegerToman(dto.amount),
    dueDate: toIsoUtc(dto.due_date),
    type: dto.type,
    status: dto.status,
    reminderEnabled: dto.reminder_enabled,
    reminderDays: Math.max(0, Math.round(dto.reminder_days)),
    reminderSentAt: dto.reminder_sent_at ? toIsoUtc(dto.reminder_sent_at) : null,
  };
}

export function mapWholesaleFromDto(dto: WholesaleRequestDto) {
  return {
    id: dto.id,
    fullName: dto.full_name,
    companyName: dto.company_name,
    mobile: toCanonicalMobileOrEmpty(dto.mobile),
    city: dto.city,
    productInterest: dto.product_interest,
    approxQuantity: dto.approx_quantity,
    description: dto.description,
    status: dto.status,
    convertedCustomerId: dto.converted_customer_id,
    createdAt: toIsoUtc(dto.created_at),
  };
}
