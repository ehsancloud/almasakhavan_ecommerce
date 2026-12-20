"use client";

import { IS_LIVE_API } from "@/config/env";
import { SITE_CONTACT } from "@/data/site";
import { usePersistedSetting } from "@/lib/admin/settings-store";
import {
  IN_STORE_DATE_RANGE_OPTIONS,
  isCheckDueSoon,
  matchesDateRange,
} from "@/lib/in-store/date-filter";
import { formatJalaliDateTime } from "@/lib/in-store/format";
import {
  INITIAL_IN_STORE_CHECKS,
  INITIAL_IN_STORE_CUSTOMERS,
  INITIAL_IN_STORE_INVOICES,
  INITIAL_IN_STORE_PAYMENTS,
  INITIAL_SUPPLIERS,
  INITIAL_WHOLESALE_PURCHASES,
} from "@/lib/in-store/mock-data";
import type {
  InStoreCheck,
  InStoreCustomer,
  InStoreDateRangeKey,
  InStoreInvoice,
  InStorePayment,
  InStoreSettings,
  PaymentDirection,
  Supplier,
  WholesalePurchase,
} from "@/lib/in-store/types";

/**
 * Reactive mock adapters for `/in-store` — reuses the existing `usePersistedSetting`
 * hook so there is zero duplicated `localStorage` / `useSyncExternalStore` plumbing.
 */

export const IN_STORE_STORAGE_KEYS = {
  customers: "almasakhavan_instore_customers_v1",
  suppliers: "almasakhavan_instore_suppliers_v1",
  invoices: "almasakhavan_instore_invoices_v1",
  purchases: "almasakhavan_instore_purchases_v1",
  checks: "almasakhavan_instore_checks_v1",
  payments: "almasakhavan_instore_payments_v1",
  settings: "almasakhavan_instore_settings_v1",
} as const;

export const DEFAULT_IN_STORE_SETTINGS: InStoreSettings = {
  storeName: "الماس اخوان",
  storeCode: "ALMAS-AKHAVAN",
  currencyLabel: "تومان",
  invoicePrefix: "F-",
  purchasePrefix: "P-",
  receiptPrefix: "R-",
  invoiceFooterText: "از خرید شما سپاسگزاریم",
  storePhone: SITE_CONTACT.phoneDisplay,
  storeAddress: SITE_CONTACT.address || "اراک، نشانی فروشگاه",
  showPhoneInInvoice: true,
  showAddressInInvoice: true,
  showLogoInInvoice: true,
  paperSize: "A4",
  activePaymentMethods: {
    pos: true,
    cash: true,
    check: true,
    transfer: true,
  },
  bankAccounts: [
    {
      id: "ba-1",
      bankName: "بانک ملی",
      accountHolder: "فروشگاه برنج الماس اخوان",
      accountNumber: "0105544332200",
      sheba: "IR420170000000105544332200",
    },
    {
      id: "ba-2",
      bankName: "بانک ملت",
      accountHolder: "فروشگاه برنج الماس اخوان",
      accountNumber: "2489900112233",
      sheba: "IR190120000000248990011223",
    },
  ],
  checkReminderEnabled: true,
  checkReminderDays: 3,
  lowStockAlertEnabled: true,
  newInvoiceAlertEnabled: true,
  autoPrintAfterSave: false,
};

/**
 * Baseline KPI figures matching `/in-store` Stage 2 spec:
 * فروش حضوری: ۱۸,۷۵۰,۰۰۰ | ۱۴ فاکتور | ۱۲ تسویه شده | ۶,۵۰۰,۰۰۰ مانده
 */
export const IN_STORE_SALES_BASELINE = {
  todaySalesAmount: 18750000,
  todayInvoiceCount: 14,
  settledCount: 12,
  receivableBalance: 6500000,
} as const;

/**
 * Baseline KPI figures for customers:
 * مشتریان فعال: ۱۲۸ | جدید: ۱۲ | خرید تکراری: ۶۸ | مانده بدهی: ۲۵,۰۰۰,۰۰۰
 */
export const IN_STORE_CUSTOMERS_BASELINE = {
  activeCount: 128,
  newThisMonth: 12,
  repeatCustomers: 68,
  totalDebtBalance: 25000000,
} as const;

/**
 * Baseline KPI figures matching `/in-store` Stage 3 spec:
 * خرید عمده: ۸۴,۵۰۰,۰۰۰ | ۱۸ سند خرید | ۸ تأمین‌کننده | ۲۱,۰۰۰,۰۰۰ مانده پرداخت
 */
export const IN_STORE_PURCHASES_BASELINE = {
  monthlyAmount: 84500000,
  purchaseCount: 18,
  supplierCount: 8,
  payableBalance: 21000000,
} as const;

/**
 * Baseline KPI figures matching `/in-store` Stage 3 spec:
 * مدیریت چک‌ها: ۳ در انتظار | ۳۵,۵۰۰,۰۰۰ چک دریافتی | ۱۲ وصول شده | ۲ سررسید این هفته
 */
export const IN_STORE_CHECKS_BASELINE = {
  pendingCount: 3,
  receivableAmount: 35500000,
  cashedCount: 12,
  dueThisWeekCount: 2,
} as const;

/**
 * Baseline KPI figures matching `/in-store` Stage 4 spec:
 * پرداخت‌ها: ۲۸,۵۰۰,۰۰۰ امروز | ۸۵,۰۰۰,۰۰۰ دریافت ماه | ۳۴,۰۰۰,۰۰۰ پرداخت به تأمین‌کننده | ۲۵,۰۰۰,۰۰۰ مانده مشتریان
 */
export const IN_STORE_PAYMENTS_BASELINE = {
  todayTotal: 28500000,
  monthlyReceived: 85000000,
  paidToSuppliers: 34000000,
  customerBalance: 25000000,
} as const;

/**
 * Baseline KPI figures matching `/in-store` Stage 4 spec:
 * گزارش‌ها: ۱۳۰,۷۵۰,۰۰۰ فروش کل | ۸۲ فاکتور | ۱,۵۹۴,۰۰۰ میانگین فروش | ۲۵,۰۰۰,۰۰۰ مانده دریافت
 */
export const IN_STORE_REPORTS_BASELINE = {
  totalSales: 130750000,
  invoiceCount: 82,
  receivableBalance: 25000000,
} as const;

export type InStoreReportSlug =
  | "sales"
  | "purchases"
  | "checks"
  | "payments"
  | "customers";

export interface InStoreReportSummary {
  slug: InStoreReportSlug;
  title: string;
  rangeLabel: string;
  count: number;
  amount: number;
  updatedLabel: string;
  updatedAt: string;
  status: "ready";
}

/* Live-mode helpers: Tehran calendar day/month keys for "today"/"this month". */
const tehranDayFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Tehran",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function tehranDayKey(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? "" : tehranDayFormatter.format(date);
}

function isTodayTehran(iso: string): boolean {
  return tehranDayKey(iso) === tehranDayKey(new Date());
}

function isThisMonthTehran(iso: string): boolean {
  const key = tehranDayKey(iso);
  return key !== "" && key.slice(0, 7) === tehranDayKey(new Date()).slice(0, 7);
}

export function getInStoreSalesStats(invoices: readonly InStoreInvoice[]) {
  if (IS_LIVE_API) {
    const active = invoices.filter((i) => i.status !== "cancelled");
    const today = active.filter((i) => isTodayTehran(i.date));
    return {
      todaySalesAmount: today.reduce((sum, i) => sum + i.total, 0),
      todayInvoiceCount: today.length,
      settledCount: active.filter((i) => i.status === "settled").length,
      // Receivable = unsettled remainder, not full pending totals
      // (partially-settled invoices only owe the balance).
      receivableBalance: active
        .filter((i) => i.status === "pending")
        .reduce(
          (sum, i) => sum + Math.max(0, i.total - (i.paidAmount ?? 0)),
          0,
        ),
    };
  }
  const baseCount = INITIAL_IN_STORE_INVOICES.length;
  const baseSettled = INITIAL_IN_STORE_INVOICES.filter((i) => i.status === "settled").length;
  const basePendingSum = INITIAL_IN_STORE_INVOICES.filter((i) => i.status === "pending").reduce(
    (sum, i) => sum + i.total,
    0,
  );
  const baseTotalSum = INITIAL_IN_STORE_INVOICES.reduce((sum, i) => sum + i.total, 0);

  const curSettled = invoices.filter((i) => i.status === "settled").length;
  const curPendingSum = invoices
    .filter((i) => i.status === "pending")
    .reduce((sum, i) => sum + i.total, 0);
  const curTotalSum = invoices.reduce((sum, i) => sum + i.total, 0);

  return {
    todaySalesAmount: Math.max(
      0,
      IN_STORE_SALES_BASELINE.todaySalesAmount + (curTotalSum - baseTotalSum),
    ),
    todayInvoiceCount: Math.max(
      0,
      IN_STORE_SALES_BASELINE.todayInvoiceCount + (invoices.length - baseCount),
    ),
    settledCount: Math.max(
      0,
      IN_STORE_SALES_BASELINE.settledCount + (curSettled - baseSettled),
    ),
    receivableBalance: Math.max(
      0,
      IN_STORE_SALES_BASELINE.receivableBalance + (curPendingSum - basePendingSum),
    ),
  };
}

export function getInStoreCustomerStats(customers: readonly InStoreCustomer[]) {
  if (IS_LIVE_API) {
    return {
      activeCount: customers.filter((c) => c.status === "active").length,
      newThisMonth: customers.filter((c) => isThisMonthTehran(c.createdAt))
        .length,
      // Repeat-buyer count is not derivable from the party list alone.
      repeatCustomers: 0,
      totalDebtBalance: customers
        .filter((c) => c.balanceType === "debtor")
        .reduce((sum, c) => sum + c.balance, 0),
    };
  }
  const baseActive = INITIAL_IN_STORE_CUSTOMERS.filter((c) => c.status === "active").length;
  const baseDebt = INITIAL_IN_STORE_CUSTOMERS.filter((c) => c.balanceType === "debtor").reduce(
    (sum, c) => sum + c.balance,
    0,
  );
  const curActive = customers.filter((c) => c.status === "active").length;
  const curDebt = customers
    .filter((c) => c.balanceType === "debtor")
    .reduce((sum, c) => sum + c.balance, 0);
  const deltaTotal = customers.length - INITIAL_IN_STORE_CUSTOMERS.length;

  return {
    activeCount: Math.max(
      0,
      IN_STORE_CUSTOMERS_BASELINE.activeCount + (curActive - baseActive),
    ),
    newThisMonth: Math.max(
      0,
      IN_STORE_CUSTOMERS_BASELINE.newThisMonth + Math.max(0, deltaTotal),
    ),
    repeatCustomers: IN_STORE_CUSTOMERS_BASELINE.repeatCustomers,
    totalDebtBalance: Math.max(
      0,
      IN_STORE_CUSTOMERS_BASELINE.totalDebtBalance + (curDebt - baseDebt),
    ),
  };
}

export function getInStorePurchaseStats(
  purchases: readonly WholesalePurchase[],
  suppliers: readonly Supplier[],
) {
  if (IS_LIVE_API) {
    const active = purchases.filter((p) => p.status !== "cancelled");
    return {
      monthlyAmount: active
        .filter((p) => isThisMonthTehran(p.date))
        .reduce((sum, p) => sum + p.total, 0),
      purchaseCount: active.length,
      supplierCount: suppliers.length,
      payableBalance: active
        .filter((p) => p.status === "pending")
        .reduce(
          (sum, p) => sum + Math.max(0, p.total - (p.paidAmount ?? 0)),
          0,
        ),
    };
  }
  const baseTotal = INITIAL_WHOLESALE_PURCHASES.reduce((sum, p) => sum + p.total, 0);
  const basePending = INITIAL_WHOLESALE_PURCHASES.filter((p) => p.status === "pending").reduce(
    (sum, p) => sum + p.total,
    0,
  );
  const curTotal = purchases.reduce((sum, p) => sum + p.total, 0);
  const curPending = purchases
    .filter((p) => p.status === "pending")
    .reduce((sum, p) => sum + p.total, 0);

  return {
    monthlyAmount: Math.max(
      0,
      IN_STORE_PURCHASES_BASELINE.monthlyAmount + (curTotal - baseTotal),
    ),
    purchaseCount: Math.max(
      0,
      IN_STORE_PURCHASES_BASELINE.purchaseCount +
        (purchases.length - INITIAL_WHOLESALE_PURCHASES.length),
    ),
    supplierCount: Math.max(
      0,
      IN_STORE_PURCHASES_BASELINE.supplierCount +
        (suppliers.length - INITIAL_SUPPLIERS.length),
    ),
    payableBalance: Math.max(
      0,
      IN_STORE_PURCHASES_BASELINE.payableBalance + (curPending - basePending),
    ),
  };
}

export function getInStoreCheckStats(checks: readonly InStoreCheck[]) {
  if (IS_LIVE_API) {
    return {
      pendingCount: checks.filter((c) => c.status === "pending").length,
      receivableAmount: checks
        .filter((c) => c.type === "receivable")
        .reduce((sum, c) => sum + c.amount, 0),
      cashedCount: checks.filter((c) => c.status === "cashed").length,
      dueThisWeekCount: checks.filter((c) =>
        isCheckDueSoon(c.status, c.dueDate),
      ).length,
    };
  }
  const basePending = INITIAL_IN_STORE_CHECKS.filter((c) => c.status === "pending").length;
  const baseCashed = INITIAL_IN_STORE_CHECKS.filter((c) => c.status === "cashed").length;
  const baseReceivable = INITIAL_IN_STORE_CHECKS.filter((c) => c.type === "receivable").reduce(
    (sum, c) => sum + c.amount,
    0,
  );
  const baseDueSoon = INITIAL_IN_STORE_CHECKS.filter((c) =>
    isCheckDueSoon(c.status, c.dueDate),
  ).length;

  const curPending = checks.filter((c) => c.status === "pending").length;
  const curCashed = checks.filter((c) => c.status === "cashed").length;
  const curReceivable = checks
    .filter((c) => c.type === "receivable")
    .reduce((sum, c) => sum + c.amount, 0);
  const curDueSoon = checks.filter((c) =>
    isCheckDueSoon(c.status, c.dueDate),
  ).length;

  return {
    pendingCount: Math.max(
      0,
      IN_STORE_CHECKS_BASELINE.pendingCount + (curPending - basePending),
    ),
    receivableAmount: Math.max(
      0,
      IN_STORE_CHECKS_BASELINE.receivableAmount + (curReceivable - baseReceivable),
    ),
    cashedCount: Math.max(
      0,
      IN_STORE_CHECKS_BASELINE.cashedCount + (curCashed - baseCashed),
    ),
    dueThisWeekCount: Math.max(
      0,
      IN_STORE_CHECKS_BASELINE.dueThisWeekCount + (curDueSoon - baseDueSoon),
    ),
  };
}

export function getInStorePaymentStats(
  payments: readonly InStorePayment[],
  customers: readonly InStoreCustomer[],
) {
  if (IS_LIVE_API) {
    const recorded = payments.filter((p) => p.status === "recorded");
    return {
      todayTotal: recorded
        .filter((p) => isTodayTehran(p.date))
        .reduce((sum, p) => sum + p.amount, 0),
      monthlyReceived: recorded
        .filter(
          (p) =>
            p.direction === "receive_from_customer" &&
            isThisMonthTehran(p.date),
        )
        .reduce((sum, p) => sum + p.amount, 0),
      paidToSuppliers: recorded
        .filter((p) => p.direction === "pay_to_supplier")
        .reduce((sum, p) => sum + p.amount, 0),
      customerBalance: customers
        .filter((c) => c.balanceType === "debtor")
        .reduce((sum, c) => sum + c.balance, 0),
    };
  }
  const sumBy = (list: readonly InStorePayment[], dir?: PaymentDirection) =>
    list
      .filter((p) => (dir ? p.direction === dir : true))
      .reduce((sum, p) => sum + p.amount, 0);

  const baseAll = sumBy(INITIAL_IN_STORE_PAYMENTS);
  const baseReceived = sumBy(INITIAL_IN_STORE_PAYMENTS, "receive_from_customer");
  const basePaid = sumBy(INITIAL_IN_STORE_PAYMENTS, "pay_to_supplier");
  const baseDebt = INITIAL_IN_STORE_CUSTOMERS.filter((c) => c.balanceType === "debtor").reduce(
    (sum, c) => sum + c.balance,
    0,
  );

  const curAll = sumBy(payments);
  const curReceived = sumBy(payments, "receive_from_customer");
  const curPaid = sumBy(payments, "pay_to_supplier");
  const curDebt = customers
    .filter((c) => c.balanceType === "debtor")
    .reduce((sum, c) => sum + c.balance, 0);

  return {
    todayTotal: Math.max(
      0,
      IN_STORE_PAYMENTS_BASELINE.todayTotal + (curAll - baseAll),
    ),
    monthlyReceived: Math.max(
      0,
      IN_STORE_PAYMENTS_BASELINE.monthlyReceived + (curReceived - baseReceived),
    ),
    paidToSuppliers: Math.max(
      0,
      IN_STORE_PAYMENTS_BASELINE.paidToSuppliers + (curPaid - basePaid),
    ),
    customerBalance: Math.max(
      0,
      IN_STORE_PAYMENTS_BASELINE.customerBalance + (curDebt - baseDebt),
    ),
  };
}

/**
 * Applies (or reverses with `sign = -1`) a customer receipt against the customer's
 * signed debtor balance so recording/editing a payment stays accurate.
 */
export function applyPaymentToCustomerBalance(
  customers: readonly InStoreCustomer[],
  customerId: string,
  amount: number,
  direction: PaymentDirection,
  sign: 1 | -1 = 1,
): InStoreCustomer[] {
  if (amount <= 0) return [...customers];
  const delta = (direction === "receive_from_customer" ? -amount : amount) * sign;

  return customers.map((customer) => {
    if (customer.id !== customerId) return customer;
    const currentSigned =
      customer.balanceType === "debtor"
        ? customer.balance
        : customer.balanceType === "creditor"
          ? -customer.balance
          : 0;
    const nextSigned = currentSigned + delta;
    if (nextSigned > 0) {
      return { ...customer, balance: nextSigned, balanceType: "debtor" as const };
    }
    if (nextSigned < 0) {
      return { ...customer, balance: Math.abs(nextSigned), balanceType: "creditor" as const };
    }
    return { ...customer, balance: 0, balanceType: "settled" as const };
  });
}

export function getInStoreReportStats(
  invoices: readonly InStoreInvoice[],
  customers: readonly InStoreCustomer[],
  range: InStoreDateRangeKey = "all",
) {
  const filteredInvoices = invoices.filter(
    (inv) => inv.status !== "cancelled" && matchesDateRange(inv.date, range),
  );
  const totalSales = filteredInvoices.reduce((sum, i) => sum + i.total, 0);
  const invoiceCount = filteredInvoices.length;
  const averageSale =
    invoiceCount > 0 ? Math.round(totalSales / invoiceCount) : 0;
  // Same receivable definition as the sales list: unsettled invoice
  // remainders (customer debtor balance can include opening balances).
  const receivableBalance = IS_LIVE_API
    ? invoices
        .filter((i) => i.status === "pending")
        .reduce(
          (sum, i) => sum + Math.max(0, i.total - (i.paidAmount ?? 0)),
          0,
        )
    : customers
        .filter((c) => c.balanceType === "debtor")
        .reduce((sum, c) => sum + c.balance, 0);

  return { totalSales, invoiceCount, averageSale, receivableBalance };
}

export function buildInStoreReportSummaries(data: {
  invoices: readonly InStoreInvoice[];
  purchases: readonly WholesalePurchase[];
  checks: readonly InStoreCheck[];
  payments: readonly InStorePayment[];
  customers: readonly InStoreCustomer[];
  range?: InStoreDateRangeKey;
  computedAtIso?: string;
}): InStoreReportSummary[] {
  const range = data.range ?? "all";
  const rangeLabel =
    IN_STORE_DATE_RANGE_OPTIONS.find((opt) => opt.value === range)?.label ??
    "همه بازه‌ها";
  const computedIso = data.computedAtIso ?? new Date().toISOString();
  const computedLabel = formatJalaliDateTime(computedIso);

  const filteredInvoices = data.invoices.filter(
    (i) => i.status !== "cancelled" && matchesDateRange(i.date, range),
  );
  const filteredPurchases = data.purchases.filter(
    (p) => p.status !== "cancelled" && matchesDateRange(p.date, range),
  );
  const filteredReceivableChecks = data.checks.filter(
    (c) => c.type === "receivable" && matchesDateRange(c.dueDate, range),
  );
  const filteredPayments = data.payments.filter(
    (p) => p.status !== "cancelled" && matchesDateRange(p.date, range),
  );
  const debtorCustomers = data.customers.filter((c) => c.balanceType === "debtor");

  return [
    {
      slug: "sales",
      title: "فروش حضوری",
      rangeLabel,
      count: filteredInvoices.length,
      amount: filteredInvoices.reduce((sum, i) => sum + i.total, 0),
      updatedLabel: computedLabel,
      updatedAt: computedIso,
      status: "ready",
    },
    {
      slug: "purchases",
      title: "خرید عمده",
      rangeLabel,
      count: filteredPurchases.length,
      amount: filteredPurchases.reduce((sum, p) => sum + p.total, 0),
      updatedLabel: computedLabel,
      updatedAt: computedIso,
      status: "ready",
    },
    {
      slug: "checks",
      title: "چک‌های دریافتی",
      rangeLabel,
      count: filteredReceivableChecks.length,
      amount: filteredReceivableChecks.reduce((sum, c) => sum + c.amount, 0),
      updatedLabel: computedLabel,
      updatedAt: computedIso,
      status: "ready",
    },
    {
      slug: "payments",
      title: "پرداخت‌ها",
      rangeLabel,
      count: filteredPayments.length,
      amount: filteredPayments.reduce((sum, p) => sum + p.amount, 0),
      updatedLabel: computedLabel,
      updatedAt: computedIso,
      status: "ready",
    },
    {
      slug: "customers",
      title: "مانده مشتریان",
      rangeLabel: "لحظه‌ای (تا اکنون)",
      count: debtorCustomers.length,
      amount: debtorCustomers.reduce((sum, c) => sum + c.balance, 0),
      updatedLabel: computedLabel,
      updatedAt: computedIso,
      status: "ready",
    },
  ];
}

export function useInStoreSettings() {
  return usePersistedSetting(
    IN_STORE_STORAGE_KEYS.settings,
    DEFAULT_IN_STORE_SETTINGS,
  );
}

/**
 * Live mode sample-overlay guard: these stores initialise from seed data
 * and render localStorage before the backend sync replaces it, so sample
 * invoices/customers flashed (and were totalled) as if real. In live
 * mode seed records (exact seed ids/codes) and DEEPTEST records are
 * never exposed; the backend sync then replaces the whole list.
 * Mock mode is untouched.
 */
function stripSeedInLive<T>(
  setting: { value: T[]; save: (next: T[]) => void; readFresh: () => T[] },
  seed: readonly T[],
  keyOf: (item: T) => string,
  nameOf?: (item: T) => string,
) {
  if (!IS_LIVE_API || !Array.isArray(setting.value)) return setting;
  const seedKeys = new Set(seed.map(keyOf));
  return {
    ...setting,
    value: setting.value.filter(
      (item) =>
        !seedKeys.has(keyOf(item)) &&
        !(nameOf && /deeptest|deep[-_\s]?test/i.test(nameOf(item))),
    ),
  };
}

export function useInStoreCustomers() {
  return stripSeedInLive(
    usePersistedSetting(
      IN_STORE_STORAGE_KEYS.customers,
      INITIAL_IN_STORE_CUSTOMERS,
    ),
    INITIAL_IN_STORE_CUSTOMERS,
    (c) => c.id,
    (c) => c.fullName,
  );
}

export function useInStoreSuppliers() {
  return stripSeedInLive(
    usePersistedSetting(IN_STORE_STORAGE_KEYS.suppliers, INITIAL_SUPPLIERS),
    INITIAL_SUPPLIERS,
    (s) => s.id,
    (s) => s.name,
  );
}

export function useInStoreInvoices() {
  return stripSeedInLive(
    usePersistedSetting(
      IN_STORE_STORAGE_KEYS.invoices,
      INITIAL_IN_STORE_INVOICES,
    ),
    INITIAL_IN_STORE_INVOICES,
    (i) => i.code,
    (i) => i.customerName,
  );
}

export function useInStorePurchases() {
  return stripSeedInLive(
    usePersistedSetting(
      IN_STORE_STORAGE_KEYS.purchases,
      INITIAL_WHOLESALE_PURCHASES,
    ),
    INITIAL_WHOLESALE_PURCHASES,
    (p) => p.code,
    (p) => p.supplierName,
  );
}

export function useInStoreChecks() {
  return stripSeedInLive(
    usePersistedSetting(IN_STORE_STORAGE_KEYS.checks, INITIAL_IN_STORE_CHECKS),
    INITIAL_IN_STORE_CHECKS,
    (c) => c.id,
    (c) => c.ownerName ?? "",
  );
}

export function useInStorePayments() {
  return stripSeedInLive(
    usePersistedSetting(
      IN_STORE_STORAGE_KEYS.payments,
      INITIAL_IN_STORE_PAYMENTS,
    ),
    INITIAL_IN_STORE_PAYMENTS,
    (p) => p.code,
    (p) => p.partyName,
  );
}
