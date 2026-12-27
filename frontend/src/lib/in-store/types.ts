import type { AdminStatusKey } from "@/lib/admin/status";

export type InStoreDateRangeKey = "all" | "7d" | "30d" | "90d" | "1y";

export interface InStoreLineItem {
  id: string;
  productId: string;
  productName: string;
  /** Selected variant snapshot (D12) */
  variantId?: string;
  variantLabel?: string;
  sku?: string;
  quantity: number;
  /** Snapshot unit price in Toman at transaction time */
  unitPrice: number;
  unit: string;
}

/* ------------------------------------------------------------------ */
/* Customers                                                           */
/* ------------------------------------------------------------------ */

export type InStoreBalanceType = "debtor" | "creditor" | "settled";

export interface InStoreCustomer {
  id: string;
  fullName: string;
  mobile: string;
  landline: string;
  nationalCode: string;
  province?: string;
  city?: string;
  address: string;
  group: string;
  balance: number;
  balanceType: InStoreBalanceType;
  status: Extract<AdminStatusKey, "active" | "inactive">;
  note: string;
  createdAt: string;
}

export type InStorePaperSize = "A4" | "A5" | "thermal";

export interface InStoreBankAccount {
  id: string;
  bankName: string;
  accountHolder: string;
  accountNumber: string;
  sheba: string;
}

export interface InStoreSettings {
  storeName: string;
  storeCode: string;
  currencyLabel: string;
  invoicePrefix: string;
  purchasePrefix: string;
  receiptPrefix: string;
  invoiceFooterText: string;
  storePhone: string;
  storeAddress: string;
  showPhoneInInvoice: boolean;
  showAddressInInvoice: boolean;
  showLogoInInvoice: boolean;
  paperSize: InStorePaperSize;
  activePaymentMethods: {
    pos: boolean;
    cash: boolean;
    check: boolean;
    transfer: boolean;
  };
  bankAccounts: InStoreBankAccount[];
  checkReminderEnabled: boolean;
  checkReminderDays: number;
  lowStockAlertEnabled: boolean;
  newInvoiceAlertEnabled: boolean;
  autoPrintAfterSave: boolean;
}

/* ------------------------------------------------------------------ */
/* Suppliers                                                           */
/* ------------------------------------------------------------------ */

export interface Supplier {
  id: string;
  name: string;
  contactName: string;
  mobile: string;
  city: string;
  address?: string;
  status: Extract<AdminStatusKey, "active" | "inactive">;
}

/* ------------------------------------------------------------------ */
/* In-Store Sales Invoices                                             */
/* ------------------------------------------------------------------ */

export type InStoreSalePaymentMethod = "pos" | "check" | "cash" | "mixed";

export interface InStoreInvoice {
  /** e.g. `"F-1042"` (displayed as `#F-1042`) */
  code: string;
  customerId: string;
  customerName: string;
  date: string; // ISO
  items: InStoreLineItem[];
  discount: number;
  total: number;
  paymentMethod: InStoreSalePaymentMethod;
  status: Extract<AdminStatusKey, "settled" | "pending" | "cancelled">;
  /** Raw backend status (live only), e.g. "CANCELLED" / "PARTIALLY_PAID". */
  backendStatus?: string;
  /** Amount already settled against this invoice (live only). */
  paidAmount?: number;
  note: string;
}

/* ------------------------------------------------------------------ */
/* Wholesale Purchases                                                 */
/* ------------------------------------------------------------------ */

export type PurchaseDeliveryStatus = "received" | "pending" | "ready";
export type PurchaseSettlementMethod = "transfer" | "check" | "cash" | "mixed";

export interface WholesalePurchase {
  /** e.g. `"P-205"` (displayed as `#P-205`) */
  code: string;
  supplierId: string;
  supplierName: string;
  date: string; // ISO
  bagCount: number;
  total: number;
  supplierInvoiceNumber: string;
  deliveryStatus: PurchaseDeliveryStatus;
  shippingCost: number;
  settlementMethod: PurchaseSettlementMethod;
  status: Extract<AdminStatusKey, "settled" | "pending" | "cancelled">;
  backendStatus?: string;
  paidAmount?: number;
  note: string;
  items: InStoreLineItem[];
  stockUpdated?: boolean;
}

/* ------------------------------------------------------------------ */
/* Checks                                                              */
/* ------------------------------------------------------------------ */

export type CheckBank = "ملی" | "ملت" | "صادرات";
export type CheckType = "receivable" | "payable";
export type CheckStatus = Extract<AdminStatusKey, "pending" | "cashed" | "unpaid">;

export interface InStoreCheck {
  id: string;
  /** Numeric string e.g. `"10045"` (displayed as `#۱۰۰۴۵`) */
  checkNumber: string;
  ownerId: string;
  ownerName: string;
  mobile: string;
  bank: CheckBank;
  accountNumber: string;
  amount: number;
  dueDate: string; // ISO
  type: CheckType;
  description: string;
  status: CheckStatus;
  reminderEnabled: boolean;
  reminderDays?: number;
  reminderSentAt?: string | null;
  reminderStatus?: "not_sent" | "scheduled" | "sent";
  relatedInvoiceCode: string | null;
  imageUrl: string;
}

/* ------------------------------------------------------------------ */
/* Payments & Receipts                                                 */
/* ------------------------------------------------------------------ */

export type PaymentMethod = "pos" | "transfer" | "cash" | "check";
export type PaymentDirection = "receive_from_customer" | "pay_to_supplier";
export type PaymentStatus = Extract<
  AdminStatusKey,
  "recorded" | "pending" | "cancelled"
>;

export interface InStorePayment {
  /** e.g. `"R-308"` (displayed as `#R-308`) */
  code: string;
  partyType: "customer" | "supplier";
  partyId: string;
  partyName: string;
  date: string; // ISO
  method: PaymentMethod;
  amount: number;
  direction: PaymentDirection;
  status: PaymentStatus;
  trackingNumber: string;
  relatedInvoiceCode: string | null;
  checkNumber: string | null;
  receiptImageUrl: string;
  description?: string;
  appliedToBalance?: boolean;
}
