import type { AdminNotification } from "@/lib/admin/types";

/**
 * Mock admin notifications — filtered by role permissions so each role only sees relevant alerts.
 */
export const MOCK_ADMIN_NOTIFICATIONS: AdminNotification[] = [
  {
    id: "ntf-1",
    title: "سفارش جدید #۱۰۰۲۵ ثبت شد",
    description: "سفارش برنج طارم هاشمی و هاشمی ممتاز منتظر بررسی و ارسال است.",
    createdAt: "2026-12-18T11:20:00+03:30",
    read: false,
    href: "/admin/orders/10025",
    requiredPermission: "orders.view",
  },
  {
    id: "ntf-2",
    title: "موجودی برنج صدری رو به اتمام است",
    description: "موجودی بسته‌های ۵ کیلوگرمی به کمتر از ۱۰ عدد رسیده است.",
    createdAt: "2026-12-18T09:45:00+03:30",
    read: false,
    href: "/admin/products",
    requiredPermission: "products.view",
  },
  {
    id: "ntf-3",
    title: "پیش‌نویس مقاله آماده بازبینی است",
    description: "مقاله «بررسی کیفیت برداشت پاییزه مازندران» در انتظار انتشار است.",
    createdAt: "2026-12-17T16:10:00+03:30",
    read: false,
    href: "/admin/blog",
    requiredPermission: "blog.view",
  },
  {
    id: "ntf-4",
    title: "تیکت پشتیبانی جدید #۲۳۸ دریافت شد",
    description: "درخواست پیگیری سفارش از مشتری سارا رضایی ثبت شده است.",
    createdAt: "2026-12-17T14:35:00+03:30",
    read: false,
    href: "/admin/support/238",
    requiredPermission: "support.view",
  },
];
