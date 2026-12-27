/**
 * DASHBOARD MOCK DATA — isolated fixtures for the 3 role-based dashboard views.
 */

export type SalesRangeKey = "7d" | "30d" | "3m" | "6m" | "1y";

export const SALES_RANGE_OPTIONS: { key: SalesRangeKey; label: string }[] = [
  { key: "7d", label: "۷ روز" },
  { key: "30d", label: "۳۰ روز" },
  { key: "3m", label: "۳ ماه" },
  { key: "6m", label: "۶ ماه" },
  { key: "1y", label: "۱ سال" },
];

export interface SalesPoint {
  label: string;
  revenue: number;
  orders: number;
}

export const SALES_CHART_SERIES: Record<SalesRangeKey, SalesPoint[]> = {
  "7d": [
    { label: "شنبه", revenue: 7450000, orders: 24 },
    { label: "یکشنبه", revenue: 9120000, orders: 31 },
    { label: "دوشنبه", revenue: 8340000, orders: 27 },
    { label: "سه‌شنبه", revenue: 11280000, orders: 38 },
    { label: "چهارشنبه", revenue: 10460000, orders: 34 },
    { label: "پنج‌شنبه", revenue: 12950000, orders: 42 },
    { label: "جمعه", revenue: 9350000, orders: 29 },
  ],
  "30d": [
    { label: "هفته ۱", revenue: 14800000, orders: 49 },
    { label: "هفته ۲", revenue: 17200000, orders: 56 },
    { label: "هفته ۳", revenue: 16450000, orders: 52 },
    { label: "هفته ۴", revenue: 20500000, orders: 68 },
  ],
  "3m": [
    { label: "مهر", revenue: 46800000, orders: 148 },
    { label: "آبان", revenue: 54200000, orders: 179 },
    { label: "آذر", revenue: 68950000, orders: 224 },
  ],
  "6m": [
    { label: "تیر", revenue: 39400000, orders: 122 },
    { label: "مرداد", revenue: 42800000, orders: 135 },
    { label: "شهریور", revenue: 45100000, orders: 141 },
    { label: "مهر", revenue: 46800000, orders: 148 },
    { label: "آبان", revenue: 54200000, orders: 179 },
    { label: "آذر", revenue: 68950000, orders: 224 },
  ],
  "1y": [
    { label: "دی", revenue: 31200000, orders: 96 },
    { label: "بهمن", revenue: 34600000, orders: 108 },
    { label: "اسفند", revenue: 52400000, orders: 171 },
    { label: "فروردین", revenue: 36800000, orders: 116 },
    { label: "اردیبهشت", revenue: 38900000, orders: 124 },
    { label: "خرداد", revenue: 41200000, orders: 132 },
    { label: "تیر", revenue: 39400000, orders: 122 },
    { label: "مرداد", revenue: 42800000, orders: 135 },
    { label: "شهریور", revenue: 45100000, orders: 141 },
    { label: "مهر", revenue: 46800000, orders: 148 },
    { label: "آبان", revenue: 54200000, orders: 179 },
    { label: "آذر", revenue: 68950000, orders: 224 },
  ],
};

export interface RecentActivityItem {
  id: string;
  title: string;
  timeAgo: string;
  tone: "primary" | "warning" | "info" | "rose";
}

export const SUPER_ADMIN_ACTIVITIES: RecentActivityItem[] = [
  { id: "act-1", title: "سفارش جدید #۱۰۰۲۵ ثبت شد", timeAgo: "۲ دقیقه پیش", tone: "primary" },
  { id: "act-2", title: "موجودی برنج صدری به کمتر از ۱۰ کیسه رسید", timeAgo: "۱۸ دقیقه پیش", tone: "warning" },
  { id: "act-3", title: "تیکت پشتیبانی #۲۳۸ پاسخ داده شد", timeAgo: "۴۲ دقیقه پیش", tone: "info" },
  { id: "act-4", title: "مقاله «راهنمای انتخاب برنج ایرانی» منتشر شد", timeAgo: "۲ ساعت پیش", tone: "primary" },
  { id: "act-5", title: "مشتری جدید با شماره ۰۹۱۲***۶۷۸۹ عضو شد", timeAgo: "۳ ساعت پیش", tone: "info" },
];

export const WRITER_ACTIVITIES: RecentActivityItem[] = [
  { id: "wact-1", title: "مقاله «ترفندهای پخت برنج مجلسی» منتشر شد", timeAgo: "۱ ساعت پیش", tone: "primary" },
  { id: "wact-2", title: "بنر فروش عمده پاییزه به‌روزرسانی شد", timeAgo: "۳ ساعت پیش", tone: "info" },
  { id: "wact-3", title: "پیش‌نویس «بررسی کیفیت برداشت پاییزه مازندران» ذخیره شد", timeAgo: "دیروز", tone: "warning" },
  { id: "wact-4", title: "متن صفحه‌ی درباره ما ویرایش شد", timeAgo: "۲ روز پیش", tone: "info" },
];
