"use client";

import Link from "next/link";
import { useMemo } from "react";
import { HeadsetIcon, PlusIcon } from "@/components/icons";
import { AccountShell } from "@/components/account/account-shell";
import { StatusBadge } from "@/components/admin/ui/status-badge";
import { Button } from "@/components/ui/button";
import {
  formatTicketNumber,
  TICKET_DEPARTMENT_LABELS,
  useAdminTickets,
} from "@/lib/admin/tickets-store";
import { useAuth } from "@/lib/auth";
import { toCanonicalMobile } from "@/lib/mobile";

/**
 * Storefront customer support tickets list (`/account/support` — A08).
 * Reads directly from the shared `tickets-store.ts` used by `/admin/support`.
 */
export function AccountSupportListContent() {
  const { user } = useAuth();
  const { tickets } = useAdminTickets();

  const myTickets = useMemo(() => {
    if (!user) return [];
    const canonical = toCanonicalMobile(user.mobile);
    return tickets.filter((ticket) => {
      if (ticket.customerMobile && canonical && ticket.customerMobile === canonical) {
        return true;
      }
      return ticket.customerName === user.fullName;
    });
  }, [tickets, user]);

  if (!user) return <AccountShell breadcrumb="پشتیبانی">{null}</AccountShell>;

  return (
    <AccountShell
      subtitle="ارسال تیکت جدید و پیگیری پاسخ تیم پشتیبانی فروشگاه الماس اخوان."
      breadcrumb="پشتیبانی"
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-brand-dark">تیکت‌های من</h2>
          <Button
            href="/account/support/new"
            size="sm"
            startIcon={<PlusIcon className="h-3.5 w-3.5" />}
          >
            تیکت جدید
          </Button>
        </div>

        {myTickets.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-[24px] border border-border-subtle bg-surface-card px-6 py-12 text-center shadow-card">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-light text-brand-primary">
              <HeadsetIcon className="h-6 w-6" />
            </span>
            <p className="text-sm font-bold text-brand-dark">
              هنوز تیکتی ثبت نکرده‌اید
            </p>
            <p className="max-w-sm text-xs text-text-muted">
              اگر درباره سفارش، محصول یا ارسال سؤالی دارید، یک تیکت جدید ثبت کنید تا
              همکاران ما پاسخ دهند.
            </p>
            <Button
              href="/account/support/new"
              size="sm"
              startIcon={<PlusIcon className="h-3.5 w-3.5" />}
            >
              ثبت اولین تیکت
            </Button>
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {myTickets.map((ticket) => (
              <li key={ticket.code}>
                <Link
                  href={`/account/support/${ticket.code}`}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-border-subtle bg-surface-card p-4 shadow-card transition-colors hover:border-brand-primary/35 hover:bg-surface-light/40"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold tabular-nums text-brand-primary">
                        {formatTicketNumber(ticket.code)}
                      </span>
                      <span className="text-sm font-bold text-brand-dark">
                        {ticket.subject}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-text-muted">
                      بخش {TICKET_DEPARTMENT_LABELS[ticket.department]} · آخرین پیام:{" "}
                      {ticket.lastMessageLabel}
                    </p>
                  </div>
                  <StatusBadge status={ticket.status} size="xs" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AccountShell>
  );
}
