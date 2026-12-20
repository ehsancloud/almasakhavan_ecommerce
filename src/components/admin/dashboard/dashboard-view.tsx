"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowLeftIcon,
  BookOpenIcon,
  BoxIcon,
  ClockIcon,
  EditIcon,
  EyeIcon,
  FileTextIcon,
  HeadsetIcon,
  ImageIcon,
  PlusIcon,
  ReceiptIcon,
  TagIcon,
  TrendingUpIcon,
  UsersIcon,
} from "@/components/icons";
import { AdminSalesChart } from "@/components/admin/dashboard/sales-chart";
import { AdminCard } from "@/components/admin/ui/fields";
import { AdminStatCard } from "@/components/admin/ui/stat-card";
import { StatusBadge } from "@/components/admin/ui/status-badge";
import { Button } from "@/components/ui/button";
import { useAdminAuth } from "@/lib/admin/auth";
import {
  BLOG_CATEGORY_LABELS,
  getBlogStats,
  useAdminBlogPosts,
} from "@/lib/admin/blog-store";
import {
  SUPER_ADMIN_ACTIVITIES,
  WRITER_ACTIVITIES,
  type RecentActivityItem,
} from "@/lib/admin/dashboard-data";
import {
  formatAdminNumber,
  formatJalaliDate,
  formatToman,
} from "@/lib/admin/format";
import {
  formatOrderNumber,
  getOrderStats,
  useAdminOrders,
} from "@/lib/admin/orders-store";
import { DASHBOARD_MODE_LABELS, ROLE_LABELS } from "@/lib/admin/permissions";
import { getProductStats, useAdminProducts } from "@/lib/admin/products-store";
import {
  formatTicketNumber,
  getTicketStats,
  useAdminTickets,
} from "@/lib/admin/tickets-store";
import { useDashboardMode } from "@/lib/admin/use-permissions";
import { cn } from "@/lib/cn";
import { IS_LIVE_API } from "@/config/env";
import {
  fetchAdminDashboardSummary,
  type AdminDashboardSummary,
} from "@/lib/live-api";
import { fetchLiveRecentActivities } from "@/lib/live-mutations";
import { useUnifiedCustomers } from "@/lib/customers/unified-store";
import { computeCustomerCounts } from "@/lib/customers/customer-counts";
import { isPaidAdminOrder } from "@/lib/admin/reports-data";

const ACTIVITY_DOT_CLASS: Record<RecentActivityItem["tone"], string> = {
  primary: "bg-brand-primary",
  warning: "bg-warning-text",
  info: "bg-info-text",
  rose: "bg-rose-text",
};

function WelcomeBanner({
  userName,
  roleLabel,
  modeLabel,
}: {
  userName: string;
  roleLabel: string;
  modeLabel: string;
}) {
  return (
    <section className="relative overflow-hidden rounded-[26px] bg-gradient-to-l from-brand-surface-from via-brand-surface-via to-brand-surface-to p-5 text-white shadow-card sm:p-7">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(215,240,186,0.18),transparent_55%)]"
      />

      <div className="relative z-10 grid grid-cols-1 items-center gap-5 md:grid-cols-[minmax(0,1fr)_240px] lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold backdrop-blur-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-light" aria-hidden="true" />
              {roleLabel} · {modeLabel}
            </span>
          </div>

          <h1 className="text-xl font-bold leading-snug sm:text-2xl lg:text-[26px]">
            به پنل مدیریت فروشگاه الماس اخوان خوش آمدید!
          </h1>
          <p className="max-w-[54ch] text-xs leading-6 text-white/80 sm:text-sm">
            نمایی از عملکرد فروشگاه و فعالیت‌های اخیر — خوش آمدید، {userName}.
          </p>
        </div>

        <div className="relative hidden aspect-[16/10] w-full overflow-hidden rounded-2xl border border-white/15 shadow-card md:block">
          <Image
            src="/77.jpeg"
            alt="کیسه برنج و شالیزار الماس اخوان"
            fill
            sizes="(max-width: 1024px) 240px, 280px"
            preload
            className="object-cover"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-brand-deep/60 via-transparent to-transparent"
          />
        </div>
      </div>
    </section>
  );
}

function QuickActionLink({
  href,
  label,
  description,
  icon,
}: {
  href: string;
  label: string;
  description: string;
  icon: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-3 rounded-2xl border border-border-subtle bg-surface-card p-3.5 shadow-card transition-all hover:border-brand-primary/30 hover:bg-surface-light/60"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-light text-brand-dark transition-colors group-hover:bg-brand-primary group-hover:text-white">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-bold text-brand-dark sm:text-[13px]">
          {label}
        </span>
        <span className="block truncate text-[11px] text-text-muted">{description}</span>
      </span>
      <ArrowLeftIcon className="h-4 w-4 shrink-0 text-text-muted transition-transform group-hover:-translate-x-0.5 group-hover:text-brand-primary" />
    </Link>
  );
}

function RecentActivitiesCard({
  activities,
  subtitle,
}: {
  activities: RecentActivityItem[];
  subtitle: string;
}) {
  return (
    <AdminCard title="آخرین فعالیت‌ها" subtitle={subtitle}>
      {activities.length === 0 && (
        <p className="py-6 text-center text-xs text-text-muted">
          فعالیتی برای نمایش وجود ندارد.
        </p>
      )}
      <ul className="divide-y divide-border-subtle">
        {activities.map((activity) => (
          <li key={activity.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
            <span
              aria-hidden="true"
              className={cn(
                "mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ring-4 ring-surface-light",
                ACTIVITY_DOT_CLASS[activity.tone],
              )}
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold leading-5 text-brand-dark sm:text-[13px]">
                {activity.title}
              </p>
              <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-text-muted">
                <ClockIcon className="h-3 w-3" />
                {activity.timeAgo}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </AdminCard>
  );
}

function RecentOrdersTableCard({ readOnly = false }: { readOnly?: boolean }) {
  const { orders } = useAdminOrders();
  const recentOrders = orders.slice(0, 5);

  return (
    <AdminCard
      title="آخرین سفارش‌ها"
      subtitle={readOnly ? "نمای فقط‌خواندنی سفارش‌های اخیر مشتریان" : "مرور سریع تازه‌ترین سفارش‌های ثبت‌شده"}
      action={
        <Button
          href="/admin/orders"
          variant="ghost"
          size="xs"
          endIcon={<ArrowLeftIcon className="h-3.5 w-3.5" />}
        >
          مشاهده همه
        </Button>
      }
      bodyClassName="p-0 sm:p-0"
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[460px] text-start text-xs sm:text-[13px]">
          <thead>
            <tr className="border-b border-border-subtle bg-background/60 text-[11px] text-text-muted">
              <th scope="col" className="px-5 py-3 text-start font-bold">
                شماره سفارش
              </th>
              <th scope="col" className="px-5 py-3 text-start font-bold">
                نام مشتری
              </th>
              <th scope="col" className="px-5 py-3 text-start font-bold">
                مبلغ کل
              </th>
              <th scope="col" className="px-5 py-3 text-end font-bold">
                وضعیت
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle">
            {recentOrders.map((order) => (
              <tr key={order.code} className="transition-colors hover:bg-background/60">
                <td className="px-5 py-3.5">
                  <Link
                    href={`/admin/orders/${order.code.replace(/^#+/, "")}`}
                    className="font-bold tabular-nums text-brand-dark transition-colors hover:text-brand-primary"
                  >
                    {formatOrderNumber(order.code)}
                  </Link>
                </td>
                <td className="px-5 py-3.5 font-bold text-text-primary">
                  <Link
                    href={`/admin/customers/${order.customerId}`}
                    className="transition-colors hover:text-brand-primary"
                  >
                    {order.customerName}
                  </Link>
                </td>
                <td className="px-5 py-3.5 font-bold tabular-nums text-brand-dark">
                  {formatToman(order.total)}
                </td>
                <td className="px-5 py-3.5 text-end">
                  <StatusBadge status={order.status} size="xs" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminCard>
  );
}

/**
 * Role-aware dashboard for Stage 2:
 * - super_admin ("full"): KPIs, quick links, sales chart, recent orders, activities, top products
 * - writer ("content"): blog KPIs, quick links (new post / banners), recent posts, content activity
 * - support ("support"): order & ticket KPIs, read-only orders, pending tickets, reply quick link
 */
export function AdminDashboardView() {
  const { user } = useAdminAuth();
  const mode = useDashboardMode();
  const { products } = useAdminProducts();
  const { posts } = useAdminBlogPosts();
  const { tickets } = useAdminTickets();
  const { orders } = useAdminOrders();
  const { customers: unifiedCustomers } = useUnifiedCustomers();
  const [liveSummary, setLiveSummary] =
    useState<AdminDashboardSummary | null>(null);
  const [liveActivities, setLiveActivities] = useState<
    RecentActivityItem[] | null
  >(null);

  useEffect(() => {
    if (!IS_LIVE_API) return;
    let cancelled = false;
    fetchLiveRecentActivities()
      .then((items) => {
        if (!cancelled && items) {
          setLiveActivities(
            items.map((item) => ({ ...item, tone: "primary" as const })),
          );
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!IS_LIVE_API) return;
    let cancelled = false;
    fetchAdminDashboardSummary()
      .then((summary) => {
        if (!cancelled) setLiveSummary(summary);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  if (!user) return null;

  const recentBlogPosts = posts.slice(0, 5);
  const pendingTickets = tickets
    .filter((ticket) => ticket.status !== "completed")
    .slice(0, 4);
  const productStats = getProductStats(products);
  // Live KPI derivation from live-synced stores; sample figures stay mock-only.
  const blogStats = getBlogStats(posts);
  const orderStats = getOrderStats(orders);
  const ticketStats = getTicketStats(tickets);
  const tehranDay = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const ordersToday = orders.filter(
    (order) =>
      tehranDay.format(new Date(order.createdAt)) ===
      tehranDay.format(new Date()),
  ).length;
  // Paid-only (same definition as backend summary + reports): unpaid
  // pending orders must not inflate the sales KPI fallback.
  const ordersSalesTotal = orders
    .filter(isPaidAdminOrder)
    .reduce((sum, order) => sum + order.total, 0);
  // Customer counts: same unified source/definitions as the customers
  // lists. Backend newCustomers30d counts deleted/blocked/test rows
  // too (dashboard ۱۱ vs list ۹), so it is not displayed.
  const onlineCustomerCounts = computeCustomerCounts(
    unifiedCustomers,
    "online",
  );
  // Live best-sellers derive from real order line items; the seeded
  // salesCount aggregate is mock-only.
  const liveUnitsByProduct = new Map<string, number>();
  if (IS_LIVE_API) {
    for (const order of orders) {
      if (!isPaidAdminOrder(order)) continue;
      for (const item of order.items) {
        const key = item.productId || item.title;
        liveUnitsByProduct.set(
          key,
          (liveUnitsByProduct.get(key) ?? 0) + item.quantity,
        );
      }
    }
  }
  const unitsSoldOf = (product: (typeof products)[number]) =>
    IS_LIVE_API
      ? (liveUnitsByProduct.get(product.id) ??
        liveUnitsByProduct.get(product.name) ??
        0)
      : product.salesCount;
  const topProducts = [...products]
    .sort((a, b) => unitsSoldOf(b) - unitsSoldOf(a))
    .slice(0, 4);
  const maxSales = Math.max(...topProducts.map((p) => unitsSoldOf(p)), 1);

  if (mode === "content") {
    return (
      <div className="flex flex-col gap-5 sm:gap-6">
        <WelcomeBanner
          userName={user.displayName}
          roleLabel={ROLE_LABELS[user.role]}
          modeLabel={DASHBOARD_MODE_LABELS[mode]}
        />

        <section
          aria-label="آمار وبلاگ"
          className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4 xl:gap-4"
        >
          <AdminStatCard
            title="کل نوشته‌ها"
            value={IS_LIVE_API ? blogStats.total : 48}
            growthPercent={12}
            progress={76}
            tone="primary"
            icon={<BookOpenIcon className="h-5 w-5" />}
          />
          <AdminStatCard
            title="نوشته‌های منتشر شده"
            value={IS_LIVE_API ? blogStats.published : 39}
            growthPercent={8}
            progress={81}
            tone="dark"
            icon={<FileTextIcon className="h-5 w-5" />}
          />
          <AdminStatCard
            title="پیش‌نویس‌ها"
            value={IS_LIVE_API ? blogStats.draft : 9}
            growthPercent={-5}
            progress={32}
            tone="warning"
            icon={<EditIcon className="h-5 w-5" />}
          />
          <AdminStatCard
            title="مجموع بازدید نوشته‌ها"
            value={IS_LIVE_API ? blogStats.monthlyViews : 14280}
            growthPercent={19}
            progress={88}
            tone="info"
            icon={<EyeIcon className="h-5 w-5" />}
          />
        </section>

        <section aria-label="دسترسی سریع محتوا" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <QuickActionLink
            href="/admin/blog/new"
            label="نوشته جدید"
            description="ایجاد و انتشار مقاله جدید در وبلاگ"
            icon={<PlusIcon className="h-4.5 w-4.5" />}
          />
          <QuickActionLink
            href="/admin/settings/banners"
            label="مدیریت بنرها"
            description="به‌روزرسانی بنرهای تبلیغاتی فروشگاه"
            icon={<ImageIcon className="h-4.5 w-4.5" />}
          />
          <QuickActionLink
            href="/admin/settings/home"
            label="تنظیمات صفحه اصلی"
            description="مدیریت بخش‌های نمایشی صفحه‌ی نخست"
            icon={<BoxIcon className="h-4.5 w-4.5" />}
          />
          <QuickActionLink
            href="/admin/settings/pages"
            label="ویرایش متن صفحات"
            description="اصلاح محتوای درباره ما و تماس با ما"
            icon={<EditIcon className="h-4.5 w-4.5" />}
          />
        </section>

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          <AdminCard
            title="آخرین نوشته‌ها"
            subtitle="تازه‌ترین مقالات منتشرشده و پیش‌نویس‌های وبلاگ"
            className="xl:col-span-8"
            action={
              <Button
                href="/admin/blog"
                variant="ghost"
                size="xs"
                endIcon={<ArrowLeftIcon className="h-3.5 w-3.5" />}
              >
                مدیریت وبلاگ
              </Button>
            }
            bodyClassName="p-0 sm:p-0"
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-start text-xs sm:text-[13px]">
                <thead>
                  <tr className="border-b border-border-subtle bg-background/60 text-[11px] text-text-muted">
                    <th scope="col" className="px-5 py-3 text-start font-bold">
                      عنوان نوشته
                    </th>
                    <th scope="col" className="px-5 py-3 text-start font-bold">
                      دسته
                    </th>
                    <th scope="col" className="px-5 py-3 text-start font-bold">
                      تاریخ
                    </th>
                    <th scope="col" className="px-5 py-3 text-start font-bold">
                      بازدید
                    </th>
                    <th scope="col" className="px-5 py-3 text-end font-bold">
                      وضعیت
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {recentBlogPosts.map((post) => (
                    <tr key={post.id} className="transition-colors hover:bg-background/60">
                      <td className="px-5 py-3.5 font-bold text-brand-dark">
                        <Link
                          href={`/admin/blog/${post.id}/edit`}
                          className="transition-colors hover:text-brand-primary"
                        >
                          {post.title}
                        </Link>
                      </td>
                      <td className="px-5 py-3.5 text-text-muted">
                        {BLOG_CATEGORY_LABELS[post.category]}
                      </td>
                      <td className="px-5 py-3.5 tabular-nums text-text-muted">
                        {formatJalaliDate(post.publishedAt)}
                      </td>
                      <td className="px-5 py-3.5 font-bold tabular-nums text-text-primary">
                        {formatAdminNumber(post.views)}
                      </td>
                      <td className="px-5 py-3.5 text-end">
                        <StatusBadge status={post.status} size="xs" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </AdminCard>

          <div className="xl:col-span-4">
            <RecentActivitiesCard
              activities={
                IS_LIVE_API ? (liveActivities ?? []) : WRITER_ACTIVITIES
              }
              subtitle="تغییرات اخیر محتوا و بنرهای سایت"
            />
          </div>
        </div>
      </div>
    );
  }

  if (mode === "support") {
    return (
      <div className="flex flex-col gap-5 sm:gap-6">
        <WelcomeBanner
          userName={user.displayName}
          roleLabel={ROLE_LABELS[user.role]}
          modeLabel={DASHBOARD_MODE_LABELS[mode]}
        />

        <section
          aria-label="آمار سفارش و تیکت"
          className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4 xl:gap-4"
        >
          <AdminStatCard
            title="سفارش‌های در حال پردازش"
            value={IS_LIVE_API ? orderStats.processing : 42}
            growthPercent={6}
            progress={64}
            tone="warning"
            icon={<ReceiptIcon className="h-5 w-5" />}
          />
          <AdminStatCard
            title="سفارش‌های امروز"
            value={IS_LIVE_API ? ordersToday : 18}
            growthPercent={14}
            progress={72}
            tone="primary"
            icon={<TrendingUpIcon className="h-5 w-5" />}
          />
          <AdminStatCard
            title="تیکت‌های در انتظار پاسخ"
            value={IS_LIVE_API ? ticketStats.pendingReply : 7}
            growthPercent={-12}
            progress={38}
            tone="rose"
            icon={<HeadsetIcon className="h-5 w-5" />}
          />
          <AdminStatCard
            title="تیکت‌های پاسخ داده شده"
            value={IS_LIVE_API ? ticketStats.answered : 164}
            growthPercent={11}
            progress={86}
            tone="info"
            icon={<UsersIcon className="h-5 w-5" />}
          />
        </section>

        <section aria-label="دسترسی سریع پشتیبانی" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <QuickActionLink
            href="/admin/support"
            label="پاسخگویی به تیکت‌ها"
            description="بررسی و بستن درخواست‌های باز مشتریان"
            icon={<HeadsetIcon className="h-4.5 w-4.5" />}
          />
          <QuickActionLink
            href="/admin/orders"
            label="مشاهده سفارشات"
            description="پیگیری وضعیت مرسوله‌ها (فقط‌خواندنی)"
            icon={<ReceiptIcon className="h-4.5 w-4.5" />}
          />
          <QuickActionLink
            href="/admin/customers"
            label="مشاهده مشتریان"
            description="جستجوی اطلاعات تماس و سابقه خرید"
            icon={<UsersIcon className="h-4.5 w-4.5" />}
          />
        </section>

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          <div className="xl:col-span-7">
            <RecentOrdersTableCard readOnly />
          </div>

          <AdminCard
            title="تیکت‌های در انتظار پاسخ"
            subtitle="اولویت‌های پشتیبانی که نیاز به رسیدگی دارند"
            className="xl:col-span-5"
            action={
              <Button
                href="/admin/support"
                variant="ghost"
                size="xs"
                endIcon={<ArrowLeftIcon className="h-3.5 w-3.5" />}
              >
                همه تیکت‌ها
              </Button>
            }
          >
            <ul className="divide-y divide-border-subtle">
              {pendingTickets.map((ticket) => (
                <li key={ticket.code} className="flex flex-col gap-2 py-3.5 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      href={`/admin/support/${ticket.code}`}
                      className="text-[11px] font-bold tabular-nums text-brand-primary hover:text-brand-dark"
                    >
                      {formatTicketNumber(ticket.code)}
                    </Link>
                    <StatusBadge status={ticket.status} size="xs" />
                  </div>
                  <Link
                    href={`/admin/support/${ticket.code}`}
                    className="text-xs font-bold text-brand-dark transition-colors hover:text-brand-primary sm:text-[13px]"
                  >
                    {ticket.subject}
                  </Link>
                  <div className="flex items-center justify-between gap-2 text-[11px] text-text-muted">
                    <span>{ticket.customerName}</span>
                    <span>{ticket.lastMessageLabel}</span>
                  </div>
                </li>
              ))}
            </ul>
          </AdminCard>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <WelcomeBanner
        userName={user.displayName}
        roleLabel={ROLE_LABELS[user.role]}
        modeLabel={DASHBOARD_MODE_LABELS[mode]}
      />

      {/* 4 KPI stat cards matching exact Stage 2 values */}
      <section
        aria-label="شاخص‌های کلیدی فروشگاه"
        className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4 xl:gap-4"
      >
        <AdminStatCard
          title={
            IS_LIVE_API
              ? "مشتریان جدید آنلاین (۳۰ روز)"
              : "تعداد مشتریان"
          }
          value={IS_LIVE_API ? onlineCustomerCounts.new30d : 2480}
          growthPercent={14}
          progress={78}
          tone="primary"
          icon={<UsersIcon className="h-5 w-5" />}
        />
        <AdminStatCard
          title={
            liveSummary ? "سفارش پرداخت‌شده (۳۰ روز)" : "تعداد سفارشات"
          }
          value={
            liveSummary?.orders30d ?? (IS_LIVE_API ? orderStats.total : 1275)
          }
          growthPercent={11}
          progress={71}
          tone="info"
          icon={<ReceiptIcon className="h-5 w-5" />}
        />
        <AdminStatCard
          title={liveSummary ? "فروش پرداخت‌شده (۳۰ روز)" : "کل فروش"}
          value={
            liveSummary?.sales30d ??
            (IS_LIVE_API ? ordersSalesTotal : 68950000)
          }
          unit="تومان"
          growthPercent={22}
          progress={86}
          tone="dark"
          icon={<TrendingUpIcon className="h-5 w-5" />}
        />
        <AdminStatCard
          title="تعداد محصولات"
          value={productStats.total}
          growthPercent={4}
          progress={64}
          tone="warning"
          icon={<BoxIcon className="h-5 w-5" />}
        />
      </section>

      {/* Quick actions */}
      <section aria-label="دسترسی سریع" className="flex flex-col gap-3">
        <h2 className="text-sm font-bold text-brand-dark sm:text-base">دسترسی سریع</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <QuickActionLink
            href="/admin/products"
            label="مدیریت محصولات"
            description="افزودن، ویرایش و کنترل موجودی"
            icon={<BoxIcon className="h-4.5 w-4.5" />}
          />
          <QuickActionLink
            href="/admin/orders"
            label="مشاهده سفارشات"
            description="بررسی و تغییر وضعیت سفارش‌ها"
            icon={<ReceiptIcon className="h-4.5 w-4.5" />}
          />
          <QuickActionLink
            href="/admin/discounts"
            label="مدیریت تخفیف‌ها"
            description="ساخت کد تخفیف و پیشنهاد ویژه"
            icon={<TagIcon className="h-4.5 w-4.5" />}
          />
          <QuickActionLink
            href="/admin/support"
            label="پاسخگویی به تیکت‌ها"
            description="مدیریت پیام‌های پشتیبانی مشتریان"
            icon={<HeadsetIcon className="h-4.5 w-4.5" />}
          />
        </div>
      </section>

      {/* Sales line chart */}
      <AdminSalesChart />

      {/* Recent orders + activities */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="xl:col-span-8">
          <RecentOrdersTableCard />
        </div>
        <div className="xl:col-span-4">
          <RecentActivitiesCard
            activities={
              liveActivities ?? (IS_LIVE_API ? [] : SUPER_ADMIN_ACTIVITIES)
            }
            subtitle="رخدادهای لحظه‌ای ثبت‌شده در فروشگاه"
          />
        </div>
      </div>

      {/* Top selling products */}
      <AdminCard
        title="محصولات پرفروش"
        subtitle="بر اساس تعداد اقلام سفارش‌های پرداخت‌شده (بدون لغو/بازپرداخت)"
        action={
          <Button
            href="/admin/products"
            variant="ghost"
            size="xs"
            endIcon={<ArrowLeftIcon className="h-3.5 w-3.5" />}
          >
            مشاهده همه محصولات
          </Button>
        }
      >
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {topProducts.map((product) => {
            const percent = Math.round((unitsSoldOf(product) / maxSales) * 100);
            const isSvg = product.image.toLowerCase().endsWith(".svg");
            return (
              <Link
                key={product.id}
                href={`/admin/products/${product.id}/edit`}
                className="flex items-center gap-3.5 rounded-2xl border border-border-subtle bg-background/50 p-3 transition-colors hover:border-brand-primary/30 hover:bg-surface-light/60"
              >
                <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-surface-light">
                  <Image
                    src={product.image}
                    alt={product.name}
                    fill
                    sizes="56px"
                    unoptimized={isSvg}
                    className="object-contain p-1 mix-blend-multiply"
                  />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs font-bold text-brand-dark sm:text-[13px]">
                      {product.name}
                    </p>
                    <span className="shrink-0 text-[11px] font-bold tabular-nums text-brand-primary">
                      {formatAdminNumber(unitsSoldOf(product))} فروش
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-text-muted">
                    {product.categoryLabel} · {formatToman(product.price)}
                  </p>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-light">
                    <div
                      className="h-full rounded-full bg-brand-primary transition-all duration-500"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </AdminCard>
    </div>
  );
}
