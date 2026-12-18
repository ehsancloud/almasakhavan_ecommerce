import { downloadCsvFile } from "@/lib/admin/csv";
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
