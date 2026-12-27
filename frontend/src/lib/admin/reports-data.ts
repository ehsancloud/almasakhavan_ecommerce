import { downloadCsvFile } from "@/lib/admin/csv";
import type { AdminProduct } from "@/lib/admin/catalog-types";
import type { AdminOrder } from "@/lib/admin/crm-types";
import type { SalesReportRow } from "@/lib/admin/stage4-types";
import { formatAdminNumber, formatPercent, formatToman } from "@/lib/admin/format";
import { resolveStatus } from "@/lib/admin/status";

/**
 * SALES REPORT MOCK DATA — matching Stage 4 spec:
 * فروش کل: ۶۸,۹۵۰,۰۰۰ | تعداد سفارش: ۱,۲۷۵ | میانگین سبد: ۵۴۰,۰۰۰ | مشتری جدید: ۸۴
 */
export const REPORTS_BASELINE = {
  totalSales: 68950000,
  totalOrders: 1275,
  avgCartValue: 540000,
  newCustomers: 84,
} as const;

export const PRODUCT_SALES_REPORT: SalesReportRow[] = [
  {
    id: "rpt-1",
    productId: "tarom-hashemi",
    productName: "برنج طارم هاشمی",
    categoryLabel: "برنج طارم",
    image: "/دسته بندی (1).png",
    unitPrice: 331500,
    unitsSold: 62,
    revenue: 20553000,
    sharePercent: 30,
    status: "active",
  },
  {
    id: "rpt-2",
    productId: "hashemi-momtaz",
    productName: "برنج هاشمی ممتاز",
    categoryLabel: "برنج هاشمی",
    image: "/دسته بندی (4).png",
    unitPrice: 324000,
    unitsSold: 44,
    revenue: 14256000,
    sharePercent: 21,
    status: "active",
  },
  {
    id: "rpt-3",
    productId: "irani-grade-1",
    productName: "برنج ایرانی درجه یک",
    categoryLabel: "برنج طارم",
    image: "/دسته بندی (2).png",
    unitPrice: 320000,
    unitsSold: 36,
    revenue: 11520000,
    sharePercent: 17,
    status: "active",
  },
  {
    id: "rpt-4",
    productId: "sadri",
    productName: "برنج صدری",
    categoryLabel: "برنج صدری",
    image: "/دسته بندی (3).png",
    unitPrice: 336000,
    unitsSold: 25,
    revenue: 8400000,
    sharePercent: 12,
    status: "low_stock",
  },
  {
    id: "rpt-5",
    productId: "fajr-classic",
    productName: "برنج فجر",
    categoryLabel: "برنج فجر",
    image: "/دسته بندی (4).png",
    unitPrice: 215000,
    unitsSold: 24,
    revenue: 5160000,
    sharePercent: 7,
    status: "active",
  },
  {
    id: "rpt-6",
    productId: "smoked-momtaz",
    productName: "برنج دودی ممتاز",
    categoryLabel: "برنج دودی",
    image: "/دسته بندی (5).png",
    unitPrice: 365000,
    unitsSold: 13,
    revenue: 4745000,
    sharePercent: 7,
    status: "low_stock",
  },
  {
    id: "rpt-7",
    productId: "sadri-domsiah-reserve",
    productName: "برنج صدری دم‌سیاه ویژه",
    categoryLabel: "برنج صدری",
    image: "/دسته بندی (3).png",
    unitPrice: 445000,
    unitsSold: 6,
    revenue: 2670000,
    sharePercent: 4,
    status: "out_of_stock",
  },
  {
    id: "rpt-8",
    productId: "saffron-negin",
    productName: "زعفران نگین قائنات",
    categoryLabel: "زعفران",
    image: "/saffron-negin.svg",
    unitPrice: 460000,
    unitsSold: 4,
    revenue: 1646000,
    sharePercent: 2,
    status: "active",
  },
];

/**
 * Downloads the product sales report as a UTF-8 BOM CSV file.
 */
export function exportSalesReportCsv(rows: readonly SalesReportRow[]) {
  const header = ["محصول", "دسته‌بندی", "تعداد فروش", "مبلغ فروش", "سهم فروش", "وضعیت"];
  const body = rows.map((row) => [
    row.productName,
    row.categoryLabel,
    formatAdminNumber(row.unitsSold),
    formatToman(row.revenue),
    formatPercent(row.sharePercent),
    resolveStatus(row.status).label,
  ]);
  downloadCsvFile("almasakhavan-sales-report.csv", header, body);
}

/* ------------------------------------------------------------------ */
/* Live product-sales report (single definition)                       */
/*                                                                     */
/* - Window: last 30 days, matching the dashboard/reports KPI cards.   */
/* - Orders: PAID only (paymentStatus=PAID), excluding canceled /     */
/*   refunded (a canceled order keeps paymentStatus=PAID in the DB).   */
/* - Revenue per product: sum of paid order-item line totals, for ALL  */
/*   products — including products since deleted/archived (their paid  */
/*   items still count, shown under the purchased title). Catalog      */
/*   products with no paid sale in the window appear with 0.           */
/* - Share: revenue / sum of ALL paid item revenue in the window,      */
/*   integer percents allocated by largest remainder so shares of     */
/*   sold products sum to exactly 100.                                  */
/* - Item revenue excludes shipping and order-level discount, so it    */
/*   reconciles to `itemRevenueTotal`, NOT to the order-total KPI      */
/*   (which includes shipping/discount); the view labels both.         */
/* ------------------------------------------------------------------ */

export function isPaidAdminOrder(order: AdminOrder): boolean {
  if (
    order.backendStatus === "CANCELED" ||
    order.backendStatus === "CANCELLED" ||
    order.backendStatus === "REFUNDED"
  ) {
    return false;
  }
  if (order.paymentStatus) return order.paymentStatus === "PAID";
  // Pre-paymentStatus local snapshots: paidAt is only set when PAID.
  return order.timelineDates?.paidAt != null;
}

export interface LiveProductSalesReport {
  rows: SalesReportRow[];
  /** Sum of paid item line totals in window (= sum of row revenues). */
  itemRevenueTotal: number;
  /** Sum of paid order totals in window (incl. shipping/discount). */
  orderTotal: number;
  paidOrderCount: number;
  windowDays: number;
}

export function buildLiveProductSalesReport(
  orders: readonly AdminOrder[],
  products: readonly AdminProduct[],
  windowDays = 30,
  now: Date = new Date(),
): LiveProductSalesReport {
  const since = now.getTime() - windowDays * 24 * 60 * 60 * 1000;
  const paidOrders = orders.filter(
    (order) =>
      isPaidAdminOrder(order) && new Date(order.createdAt).getTime() >= since,
  );

  const byKey = new Map<
    string,
    { units: number; revenue: number; title: string }
  >();
  for (const order of paidOrders) {
    for (const item of order.items) {
      const key = item.productId || item.title;
      const agg = byKey.get(key) ?? { units: 0, revenue: 0, title: item.title };
      agg.units += item.quantity;
      agg.revenue += item.lineTotal ?? item.quantity * item.unitPrice;
      byKey.set(key, agg);
    }
  }
  const itemRevenueTotal = Array.from(byKey.values()).reduce(
    (sum, agg) => sum + agg.revenue,
    0,
  );

  const catalogIds = new Set(products.map((p) => p.id));
  const catalogNames = new Set(products.map((p) => p.name));
  const rows: SalesReportRow[] = products.map((product) => {
    const agg =
      byKey.get(product.id) ??
      byKey.get(product.name) ?? { units: 0, revenue: 0, title: product.name };
    return {
      id: `rpt-${product.id}`,
      productId: product.id,
      productName: product.name,
      categoryLabel: product.categoryLabel,
      image: product.image,
      unitPrice: product.price,
      unitsSold: agg.units,
      revenue: agg.revenue,
      sharePercent: 0,
      status:
        product.stock <= 0
          ? ("out_of_stock" as const)
          : product.stock <= 5
            ? ("low_stock" as const)
            : ("active" as const),
    };
  });
  // Paid items whose product is no longer in the catalog (deleted /
  // archived / test cleanup) still belong in the totals.
  for (const [key, agg] of byKey) {
    if (catalogIds.has(key) || catalogNames.has(key)) continue;
    rows.push({
      id: `rpt-orphan-${key}`,
      productId: key,
      productName: agg.title || "محصول حذف‌شده",
      categoryLabel: "خارج از کاتالوگ فعلی",
      image: "/دسته بندی (1).png",
      unitPrice: agg.units > 0 ? Math.round(agg.revenue / agg.units) : 0,
      unitsSold: agg.units,
      revenue: agg.revenue,
      sharePercent: 0,
      status: "out_of_stock",
    });
  }
  rows.sort((a, b) => b.revenue - a.revenue || b.unitsSold - a.unitsSold);

  // Largest-remainder integer shares summing to exactly 100.
  if (itemRevenueTotal > 0) {
    const exact = rows.map((row) => (row.revenue / itemRevenueTotal) * 100);
    const floors = exact.map((value) => Math.floor(value));
    let remainder = 100 - floors.reduce((sum, value) => sum + value, 0);
    const byFraction = exact
      .map((value, idx) => ({ idx, frac: value - Math.floor(value) }))
      .filter(({ idx }) => rows[idx].revenue > 0)
      .sort((a, b) => b.frac - a.frac);
    for (const { idx } of byFraction) {
      if (remainder <= 0) break;
      floors[idx] += 1;
      remainder -= 1;
    }
    rows.forEach((row, idx) => {
      row.sharePercent = floors[idx];
    });
  }

  return {
    rows,
    itemRevenueTotal,
    orderTotal: paidOrders.reduce((sum, order) => sum + order.total, 0),
    paidOrderCount: paidOrders.length,
    windowDays,
  };
}
