"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  CheckIcon,
  ClockIcon,
  EyeIcon,
  HeadsetIcon,
  PlusIcon,
} from "@/components/icons";
import { Can } from "@/components/admin/can";
import {
  AdminListPage,
  type AdminTableColumn,
} from "@/components/admin/ui/list-page";
import type { AdminStatCardProps } from "@/components/admin/ui/stat-card";
import { StatusBadge } from "@/components/admin/ui/status-badge";
import { Button } from "@/components/ui/button";
import type { AdminTicket } from "@/lib/admin/stage4-types";
import {
  formatTicketNumber,
  getTicketStats,
  TICKET_DEPARTMENT_LABELS,
  TICKET_DEPARTMENT_OPTIONS,
  useAdminTickets,
} from "@/lib/admin/tickets-store";

const TICKET_STATUS_OPTIONS = [
  { value: "pending_review", label: "در حال بررسی" },
  { value: "answered", label: "پاسخ داده شده" },
  { value: "completed", label: "تکمیل شده" },
];

/**
 * Support tickets list view accessible to `super_admin` and `support`; blocked (403) for `writer`.
 */
export function AdminTicketsListView() {
  const { tickets } = useAdminTickets();
  const [departmentFilter, setDepartmentFilter] = useState("all");

  const stats = useMemo<AdminStatCardProps[]>(() => {
    const counts = getTicketStats(tickets);
    return [
      {
        title: "کل درخواست‌ها",
        value: counts.total,
        growthPercent: 7,
        progress: 84,
        tone: "primary",
        icon: <HeadsetIcon className="h-5 w-5" />,
      },
      {
        title: "در انتظار پاسخ",
        value: counts.pendingReply,
        growthPercent: -10,
        progress: 32,
        tone: "warning",
        icon: <ClockIcon className="h-5 w-5" />,
      },
      {
        title: "پاسخ داده شده",
        value: counts.answered,
        growthPercent: 12,
        progress: 91,
        tone: "info",
        icon: <CheckIcon className="h-5 w-5" />,
      },
      {
        title: "میانگین پاسخ",
        value: counts.avgResponseLabel,
        growthPercent: 5,
        growthLabel: "بهبود زمان پاسخ نسبت به ماه قبل",
        progress: 78,
        tone: "dark",
        icon: <ClockIcon className="h-5 w-5" />,
      },
    ];
  }, [tickets]);

  const filteredByDepartment = useMemo(() => {
    if (departmentFilter === "all") return tickets;
    return tickets.filter((ticket) => ticket.department === departmentFilter);
  }, [tickets, departmentFilter]);

  const columns = useMemo<AdminTableColumn<AdminTicket>[]>(
    () => [
      {
        key: "subject",
        header: "شماره / موضوع",
        cell: (item) => (
          <div className="min-w-[200px]">
            <Link
              href={`/admin/support/${item.code}`}
              className="font-bold text-brand-dark transition-colors hover:text-brand-primary"
            >
              <span className="tabular-nums">{formatTicketNumber(item.code)}</span>
              <span className="mx-1.5 text-text-muted">·</span>
              <span>{item.subject}</span>
            </Link>
          </div>
        ),
      },
      {
        key: "customer",
        header: "مشتری",
        cell: (item) =>
          item.customerId ? (
            <Link
              href={`/admin/customers/${item.customerId}`}
              className="whitespace-nowrap font-bold text-text-primary transition-colors hover:text-brand-primary"
            >
              {item.customerName}
            </Link>
          ) : (
            <span className="whitespace-nowrap font-bold text-text-primary">
              {item.customerName}
            </span>
          ),
      },
      {
        key: "department",
        header: "بخش",
        cell: (item) => (
          <span className="whitespace-nowrap rounded-full bg-surface-light px-2.5 py-1 text-[11px] font-bold text-brand-dark">
            {TICKET_DEPARTMENT_LABELS[item.department]}
          </span>
        ),
      },
      {
        key: "lastMessage",
        header: "آخرین پیام",
        cell: (item) => (
          <span className="whitespace-nowrap text-text-muted">
            {item.lastMessageLabel}
          </span>
        ),
      },
      {
        key: "status",
        header: "وضعیت",
        cell: (item) => <StatusBadge status={item.status} size="xs" />,
      },
    ],
    [],
  );

  return (
    <AdminListPage<AdminTicket>
      title="پشتیبانی"
      subtitle="مدیریت تیکت‌های مشتریان، پاسخگویی سریع و پیگیری درخواست‌های باز"
      breadcrumbItems={[{ label: "داشبورد", href: "/admin" }, { label: "پشتیبانی" }]}
      primaryAction={
        <Can permission="support.create">
          <Button
            href="/admin/support/new"
            size="md"
            startIcon={<PlusIcon className="h-4 w-4" />}
          >
            تیکت جدید
          </Button>
        </Can>
      }
      stats={stats}
      listTitle="فهرست تیکت‌ها"
      listSubtitle="جستجو بر اساس شماره تیکت، موضوع یا نام مشتری"
      items={filteredByDepartment}
      columns={columns}
      getRowKey={(item) => item.code}
      getSearchText={(item) =>
        `${item.code} ${formatTicketNumber(item.code)} ${item.subject} ${item.customerName} ${TICKET_DEPARTMENT_LABELS[item.department]}`
      }
      getStatus={(item) => item.status}
      statusOptions={TICKET_STATUS_OPTIONS}
      searchPlaceholder="جستجو در تیکت‌ها..."
      extraFilters={
        <select
          value={departmentFilter}
          onChange={(event) => setDepartmentFilter(event.target.value)}
          aria-label="فیلتر بخش تیکت"
          className="h-10 min-w-[140px] cursor-pointer rounded-2xl border border-border-subtle bg-background/70 px-3 text-xs font-bold text-text-primary transition-colors focus:border-brand-primary focus:bg-white focus:outline-none sm:text-[13px]"
        >
          <option value="all">همه بخش‌ها</option>
          {TICKET_DEPARTMENT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      }
      renderActions={(item) => (
        <Button
          href={`/admin/support/${item.code}`}
          variant="surface"
          size="xs"
          startIcon={<EyeIcon className="h-3.5 w-3.5" />}
        >
          مشاهده
        </Button>
      )}
      pageSize={5}
      emptyTitle="تیکتی یافت نشد"
      emptyDescription="عبارت جستجو یا فیلتر بخش و وضعیت را تغییر دهید."
    />
  );
}
