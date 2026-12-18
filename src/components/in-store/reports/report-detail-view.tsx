"use client";

import Link from "next/link";
import { useMemo } from "react";
import { ArrowLeftIcon, DownloadIcon } from "@/components/icons";
import { AdminCard } from "@/components/admin/ui/fields";
import { AdminPageHeader } from "@/components/admin/ui/page-header";
import { AdminEmptyState } from "@/components/admin/ui/states";
import { StatusBadge } from "@/components/admin/ui/status-badge";
import { useToast } from "@/components/admin/ui/toast";
import { Button } from "@/components/ui/button";
import { downloadCsvFile } from "@/lib/admin/csv";
import {
  formatCheckNumber,
  formatInvoiceCode,
  formatJalaliDate,
  formatToman,
  toPersianDigits,
} from "@/lib/in-store/format";
import {
  BALANCE_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  SALE_PAYMENT_METHOD_LABELS,
} from "@/lib/in-store/mock-data";
import {
  type InStoreReportSlug,
  useInStoreChecks,
  useInStoreCustomers,
  useInStoreInvoices,
  useInStorePayments,
  useInStorePurchases,
} from "@/lib/in-store/stores";

interface ReportChartBar {
  label: string;
  value: number;
}

interface ReportDetailRow {
  id: string;
  code: string;
  href: string;
  party: string;
  dateLabel: string;
  meta: string;
  amount: number;
  status: string;
}

const VALID_SLUGS = new Set<InStoreReportSlug>([
  "sales",
  "purchases",
  "checks",
  "payments",
  "customers",
]);

function formatCompactAxis(value: number): string {
  if (value <= 0) return "۰";
  if (value >= 1_000_000) {
    const millions = Math.round((value / 1_000_000) * 10) / 10;
    return `${toPersianDigits(millions)}م`;
  }
  return `${toPersianDigits(Math.round(value / 1000))}ه`;
}

function ReportBarChart({ bars }: { bars: ReportChartBar[] }) {
  const viewW = 720;
  const viewH = 240;
  const padTop = 24;
  const padBottom = 42;
  const padLeft = 18;
  const padRight = 60;
  const innerW = viewW - padLeft - padRight;
  const innerH = viewH - padTop - padBottom;

  const maxRaw = Math.max(...bars.map((b) => b.value), 1);
  const maxVal = Math.ceil(maxRaw / 1_000_000) * 1_000_000 || maxRaw;
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
    value: maxVal * t,
    y: padTop + innerH - t * innerH,
  }));

  const slotW = bars.length > 0 ? innerW / bars.length : innerW;
  const barW = Math.min(46, Math.max(18, slotW * 0.54));

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${viewW} ${viewH}`}
        role="img"
        aria-label="نمودار میله‌ای گزارش"
        className="h-[220px] w-full min-w-[460px] sm:h-[240px]"
      >
        {yTicks.map((tick, idx) => (
          <g key={idx}>
            <line
              x1={padLeft}
              x2={viewW - padRight}
              y1={tick.y}
              y2={tick.y}
              stroke="var(--border-subtle)"
              strokeWidth="1"
              strokeDasharray={idx === 0 ? undefined : "4 4"}
            />
            <text
              x={viewW - padRight + 10}
              y={tick.y + 4}
              textAnchor="start"
              fontSize="11"
              fill="var(--text-muted)"
              className="font-sans"
            >
              {formatCompactAxis(tick.value)}
            </text>
          </g>
        ))}

        {bars.map((bar, index) => {
          const barH = Math.max(4, (bar.value / maxVal) * innerH);
          const centerX = viewW - padRight - slotW * (index + 0.5);
          const x = centerX - barW / 2;
          const y = padTop + innerH - barH;
          return (
            <g key={`${bar.label}-${index}`}>
              <title>{`${bar.label}: ${formatToman(bar.value)}`}</title>
              <rect
                x={x}
                y={y}
                width={barW}
                height={barH}
                rx="8"
                fill="var(--brand-primary)"
                fillOpacity="0.88"
              />
              <text
                x={centerX}
                y={y - 6}
                textAnchor="middle"
                fontSize="10"
                fontWeight="700"
                fill="var(--brand-dark)"
                className="font-sans"
              >
                {formatCompactAxis(bar.value)}
              </text>
              <text
                x={centerX}
                y={viewH - 14}
                textAnchor="middle"
                fontSize="10.5"
                fill="var(--text-muted)"
                className="font-sans"
              >
                {bar.label.length > 12 ? `${bar.label.slice(0, 11)}…` : bar.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export interface InStoreReportDetailViewProps {
  slug: string;
}

/**
 * Detail view for each in-store report (`/in-store/reports/[slug]`), featuring
 * an accessible SVG bar chart, CSV export, and cross-linked live data table.
 */
export function InStoreReportDetailView({ slug }: InStoreReportDetailViewProps) {
  const toast = useToast();
  const { value: invoices } = useInStoreInvoices();
  const { value: purchases } = useInStorePurchases();
  const { value: checks } = useInStoreChecks();
  const { value: payments } = useInStorePayments();
  const { value: customers } = useInStoreCustomers();

  const report = useMemo(() => {
    const key = slug as InStoreReportSlug;
    if (!VALID_SLUGS.has(key)) return null;

    if (key === "sales") {
      const rows: ReportDetailRow[] = invoices.map((inv) => ({
        id: inv.code,
        code: formatInvoiceCode(inv.code),
        href: `/in-store/sales/${inv.code}/edit`,
        party: inv.customerName,
        dateLabel: formatJalaliDate(inv.date),
        meta: SALE_PAYMENT_METHOD_LABELS[inv.paymentMethod],
        amount: inv.total,
        status: inv.status,
      }));
      return {
        slug: key,
        title: "گزارش فروش حضوری",
        subtitle: "جزئیات فاکتورهای ثبت‌شده و وضعیت تسویه فروشگاه",
        rows,
        bars: rows.slice(0, 7).map((r) => ({ label: r.code, value: r.amount })),
        total: rows.reduce((s, r) => s + r.amount, 0),
      };
    }

    if (key === "purchases") {
      const rows: ReportDetailRow[] = purchases.map((pur) => ({
        id: pur.code,
        code: formatInvoiceCode(pur.code),
        href: `/in-store/purchases/${pur.code}/edit`,
        party: pur.supplierName,
        dateLabel: formatJalaliDate(pur.date),
        meta: `${toPersianDigits(pur.bagCount)} کیسه`,
        amount: pur.total,
        status: pur.status,
      }));
      return {
        slug: key,
        title: "گزارش خرید عمده",
        subtitle: "خلاصه‌ی اسناد خرید از تأمین‌کنندگان و شالیکوبی‌ها",
        rows,
        bars: rows.slice(0, 7).map((r) => ({ label: r.party, value: r.amount })),
        total: rows.reduce((s, r) => s + r.amount, 0),
      };
    }

    if (key === "checks") {
      const receivable = checks.filter((c) => c.type === "receivable");
      const rows: ReportDetailRow[] = receivable.map((chk) => ({
        id: chk.id,
        code: formatCheckNumber(chk.checkNumber),
        href: `/in-store/checks/${chk.id}/edit`,
        party: chk.ownerName,
        dateLabel: formatJalaliDate(chk.dueDate),
        meta: chk.bank,
        amount: chk.amount,
        status: chk.status,
      }));
      return {
        slug: key,
        title: "گزارش چک‌های دریافتی",
        subtitle: "وضعیت وصول و سررسید چک‌های دریافتی از مشتریان",
        rows,
        bars: rows.slice(0, 7).map((r) => ({ label: r.party, value: r.amount })),
        total: rows.reduce((s, r) => s + r.amount, 0),
      };
    }

    if (key === "payments") {
      const rows: ReportDetailRow[] = payments.map((pay) => ({
        id: pay.code,
        code: formatInvoiceCode(pay.code),
        href: `/in-store/payments/${pay.code}/edit`,
        party: pay.partyName,
        dateLabel: formatJalaliDate(pay.date),
        meta: PAYMENT_METHOD_LABELS[pay.method],
        amount: pay.amount,
        status: pay.status,
      }));
      return {
        slug: key,
        title: "گزارش پرداخت‌ها و دریافت‌ها",
        subtitle: "ریز اسناد ثبت‌شده به تفکیک روش و طرف حساب",
        rows,
        bars: rows.slice(0, 7).map((r) => ({ label: r.code, value: r.amount })),
        total: rows.reduce((s, r) => s + r.amount, 0),
      };
    }

    const debtors = customers.filter((c) => c.balance > 0);
    const rows: ReportDetailRow[] = debtors.map((cust) => ({
      id: cust.id,
      code: cust.mobile,
      href: `/in-store/customers/${cust.id}`,
      party: cust.fullName,
      dateLabel: formatJalaliDate(cust.createdAt),
      meta: BALANCE_TYPE_LABELS[cust.balanceType],
      amount: cust.balance,
      status: cust.status,
    }));
    return {
      slug: key,
      title: "گزارش مانده مشتریان",
      subtitle: "مشتریان دارای مانده بدهکار یا بستانکار در حساب حضوری",
      rows,
      bars: rows.slice(0, 7).map((r) => ({ label: r.party, value: r.amount })),
      total: debtors
        .filter((c) => c.balanceType === "debtor")
        .reduce((s, c) => s + c.balance, 0),
    };
  }, [slug, invoices, purchases, checks, payments, customers]);

  if (!report) {
    return (
      <div className="rounded-[24px] border border-border-subtle bg-surface-card p-6 shadow-card">
        <AdminEmptyState
          title="گزارش مورد نظر پیدا نشد"
          action={
            <Button
              href="/in-store/reports"
              size="sm"
              endIcon={<ArrowLeftIcon className="h-3.5 w-3.5" />}
            >
              بازگشت به گزارش‌ها
            </Button>
          }
        />
      </div>
    );
  }

  const handleExport = () => {
    downloadCsvFile(
      `in-store-report-${report.slug}.csv`,
      ["کد/شناسه", "طرف حساب", "تاریخ", "جزئیات", "مبلغ (تومان)"],
      report.rows.map((r) => [r.code, r.party, r.dateLabel, r.meta, r.amount]),
    );
    toast.success(`خروجی CSV «${report.title}» دانلود شد.`);
  };

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <AdminPageHeader
        title={report.title}
        subtitle={report.subtitle}
        badge={<StatusBadge status="ready" />}
        breadcrumbItems={[
          { label: "گزارش‌ها", href: "/in-store/reports" },
          { label: report.title },
        ]}
        secondaryAction={
          <Button
            href="/in-store/reports"
            variant="outline"
            size="md"
            endIcon={<ArrowLeftIcon className="h-4 w-4" />}
          >
            بازگشت به گزارش‌ها
          </Button>
        }
        action={
          <Button
            type="button"
            size="md"
            onClick={handleExport}
            startIcon={<DownloadIcon className="h-4 w-4" />}
          >
            دریافت خروجی CSV
          </Button>
        }
      />

      <AdminCard
        title="نمودار تحلیلی"
        subtitle={`مجموع مبالغ محاسبه‌شده: ${formatToman(report.total)}`}
      >
        {report.bars.length === 0 ? (
          <AdminEmptyState title="داده‌ای برای رسم نمودار موجود نیست" />
        ) : (
          <ReportBarChart bars={report.bars} />
        )}
      </AdminCard>

      <AdminCard
        title="ریز داده‌های گزارش"
        subtitle={`تعداد ردیف‌ها: ${toPersianDigits(report.rows.length)} مورد`}
        bodyClassName="p-0 sm:p-0"
      >
        {report.rows.length === 0 ? (
          <AdminEmptyState title="رکوردی برای این گزارش ثبت نشده است" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-start text-xs sm:text-[13px]">
              <thead>
                <tr className="border-b border-border-subtle bg-background/60 text-[11px] text-text-muted sm:text-xs">
                  <th scope="col" className="px-5 py-3 text-start font-bold">کد / شناسه</th>
                  <th scope="col" className="px-5 py-3 text-start font-bold">طرف حساب</th>
                  <th scope="col" className="px-5 py-3 text-start font-bold">تاریخ</th>
                  <th scope="col" className="px-5 py-3 text-start font-bold">جزئیات</th>
                  <th scope="col" className="px-5 py-3 text-start font-bold">مبلغ (تومان)</th>
                  <th scope="col" className="px-5 py-3 text-end font-bold">وضعیت</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {report.rows.map((row) => (
                  <tr key={row.id} className="hover:bg-background/60">
                    <td className="px-5 py-3.5">
                      <Link
                        href={row.href}
                        dir="ltr"
                        className="font-mono text-xs font-bold text-brand-primary hover:text-brand-dark"
                      >
                        {row.code}
                      </Link>
                    </td>
                    <td className="px-5 py-3.5 font-bold text-text-primary">
                      {row.party}
                    </td>
                    <td className="px-5 py-3.5 tabular-nums text-text-muted">
                      {row.dateLabel}
                    </td>
                    <td className="px-5 py-3.5 text-text-muted">{row.meta}</td>
                    <td className="px-5 py-3.5 font-bold tabular-nums text-brand-dark">
                      {formatToman(row.amount)}
                    </td>
                    <td className="px-5 py-3.5 text-end">
                      <StatusBadge status={row.status} size="xs" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminCard>
    </div>
  );
}
