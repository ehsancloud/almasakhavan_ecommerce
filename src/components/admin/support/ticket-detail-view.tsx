"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import {
  ArrowLeftIcon,
  CheckIcon,
  HeadsetIcon,
  SendIcon,
  UserIcon,
} from "@/components/icons";
import { Can } from "@/components/admin/can";
import { AdminCard, TextAreaField } from "@/components/admin/ui/fields";
import { AdminPageHeader } from "@/components/admin/ui/page-header";
import { AdminEmptyState } from "@/components/admin/ui/states";
import { StatusBadge } from "@/components/admin/ui/status-badge";
import { useToast } from "@/components/admin/ui/toast";
import { Button } from "@/components/ui/button";
import { useAdminAuth } from "@/lib/admin/auth";
import { formatJalaliDate } from "@/lib/admin/format";
import {
  addAdminTicketReply,
  formatTicketNumber,
  TICKET_DEPARTMENT_LABELS,
  TICKET_PRIORITY_META,
  updateAdminTicketStatus,
  useAdminTickets,
} from "@/lib/admin/tickets-store";
import { cn } from "@/lib/cn";

export interface AdminTicketDetailViewProps {
  ticketCode: string;
}

/**
 * Support ticket detail view with bubble conversation thread, working reply box,
 * close ticket action, and ticket metadata side card.
 */
export function AdminTicketDetailView({ ticketCode }: AdminTicketDetailViewProps) {
  const toast = useToast();
  const { user } = useAdminAuth();
  const { tickets, ready } = useAdminTickets();
  const [replyText, setReplyText] = useState("");
  const [replyError, setReplyError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);

  const normalizedCode = decodeURIComponent(ticketCode).replace(/^#/, "");
  const ticket = tickets.find((item) => item.code === normalizedCode) ?? null;

  if (ready && !ticket) {
    return (
      <div className="rounded-[24px] border border-border-subtle bg-surface-card p-6 shadow-card">
        <AdminEmptyState
          title="تیکت مورد نظر پیدا نشد"
          description="شماره تیکت معتبر نیست یا در فهرست موجود نمی‌باشد."
          action={
            <Button
              href="/admin/support"
              size="sm"
              endIcon={<ArrowLeftIcon className="h-3.5 w-3.5" />}
            >
              بازگشت به پشتیبانی
            </Button>
          }
        />
      </div>
    );
  }

  if (!ticket) return null;

  const isClosed = ticket.status === "completed";
  const priorityMeta = TICKET_PRIORITY_META[ticket.priority];

  const isTyping = replyText.trim().length > 0 && !isSending;

  const handleSendReply = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSending) return;
    if (!replyText.trim()) {
      setReplyError("متن پاسخ را وارد کنید.");
      return;
    }

    setReplyError(null);
    setIsSending(true);
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 250));
      const updated = addAdminTicketReply(
        ticket.code,
        replyText,
        user?.displayName ?? "پشتیبان فروشگاه",
      );
      if (!updated) {
        // Store could not find the ticket: keep the draft, say so —
        // previously this still cleared the text and toasted success.
        setReplyError("ارسال پاسخ انجام نشد؛ تیکت در فهرست پیدا نشد.");
        toast.error("ارسال پاسخ انجام نشد.");
        return;
      }
      setReplyText("");
      toast.success("پاسخ شما با موفقیت ارسال و در گفتگو ثبت شد.");
    } finally {
      setIsSending(false);
    }
  };

  const handleToggleClose = () => {
    if (isClosed) {
      updateAdminTicketStatus(ticket.code, "pending_review");
      toast.info(`تیکت ${formatTicketNumber(ticket.code)} مجدداً باز شد.`);
      return;
    }
    updateAdminTicketStatus(ticket.code, "completed");
    toast.success(`تیکت ${formatTicketNumber(ticket.code)} با موفقیت بسته شد.`);
  };

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <AdminPageHeader
        title={`تیکت ${formatTicketNumber(ticket.code)}`}
        subtitle={ticket.subject}
        badge={<StatusBadge status={ticket.status} />}
        breadcrumbItems={[
          { label: "داشبورد", href: "/admin" },
          { label: "پشتیبانی", href: "/admin/support" },
          { label: ticket.subject },
        ]}
        secondaryAction={
          <Button
            href="/admin/support"
            variant="outline"
            size="md"
            endIcon={<ArrowLeftIcon className="h-4 w-4" />}
          >
            بازگشت
          </Button>
        }
        action={
          <Can permission="support.changeStatus">
            <Button
              variant={isClosed ? "soft" : "dark"}
              size="md"
              onClick={handleToggleClose}
              startIcon={<CheckIcon className="h-4 w-4" />}
            >
              {isClosed ? "بازگشایی تیکت" : "بستن تیکت"}
            </Button>
          </Can>
        }
      />

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* Conversation thread + Reply composer */}
        <div className="flex min-w-0 flex-col gap-5 lg:col-span-8">
          <AdminCard
            title="گفتگو"
            subtitle="پیام‌های مشتری در راست و پاسخ‌های پشتیبانی در چپ نمایش داده می‌شوند"
          >
            <ul className="flex flex-col gap-4">
              {ticket.messages.map((message) => {
                const isSupport = message.senderRole === "support";
                return (
                  <li
                    key={message.id}
                    className={cn(
                      "flex flex-col gap-1.5",
                      isSupport ? "items-end" : "items-start",
                    )}
                  >
                    <div
                      className={cn(
                        "flex items-center gap-2 text-[11px] text-text-muted",
                        isSupport && "flex-row-reverse",
                      )}
                    >
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 font-bold",
                          isSupport ? "text-brand-primary" : "text-brand-dark",
                        )}
                      >
                        {isSupport ? (
                          <HeadsetIcon className="h-3.5 w-3.5" />
                        ) : (
                          <UserIcon className="h-3.5 w-3.5" />
                        )}
                        {message.senderName}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{message.sentAtLabel}</span>
                    </div>

                    <div
                      className={cn(
                        "max-w-[88%] rounded-[20px] border px-4 py-3 text-xs leading-6 sm:max-w-[78%] sm:text-[13px]",
                        isSupport
                          ? "rounded-te-md border-brand-primary/20 bg-brand-light/75 text-brand-dark"
                          : "rounded-ts-md border-border-subtle bg-background text-text-primary",
                      )}
                    >
                      <p className="whitespace-pre-line">{message.body}</p>
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* Typing indicator: animated dots while a reply is being
                written; it is not a close/clear control. */}
            <div
              aria-live="polite"
              className={cn(
                "mt-4 flex items-center gap-2 text-[11px] font-bold text-text-muted transition-opacity duration-200",
                isTyping ? "opacity-100" : "pointer-events-none opacity-0",
              )}
            >
              <span className="flex items-center gap-1 rounded-full bg-surface-light px-3 py-2" aria-hidden="true">
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-primary [animation-delay:0ms]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-primary [animation-delay:150ms]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-primary [animation-delay:300ms]" />
              </span>
              {isTyping ? "در حال نوشتن پاسخ…" : "\u00a0"}
            </div>
          </AdminCard>

          <Can permission="support.reply">
            <AdminCard
              title="ارسال پاسخ"
              subtitle={
                isClosed
                  ? "این تیکت بسته شده است؛ با ارسال پاسخ مجدداً به‌عنوان پاسخ داده شده ثبت می‌شود."
                  : "پاسخ شما بلافاصله به لیست پیام‌ها اضافه می‌شود."
              }
            >
              <form onSubmit={handleSendReply} noValidate className="flex flex-col gap-3.5">
                <TextAreaField
                  id="ticket-reply-body"
                  label="پاسخ شما"
                  required
                  rows={4}
                  placeholder="متن پاسخ پشتیبانی را اینجا بنویسید…"
                  value={replyText}
                  onChange={(event) => {
                    setReplyText(event.target.value);
                    if (replyError) setReplyError(null);
                  }}
                  error={replyError ?? undefined}
                  className="[&_textarea]:resize-y [&_textarea]:leading-6"
                />

                <div className="flex justify-end">
                  <Button
                    type="submit"
                    size="md"
                    isLoading={isSending}
                    startIcon={<SendIcon className="h-4 w-4" />}
                  >
                    ارسال پاسخ
                  </Button>
                </div>
              </form>
            </AdminCard>
          </Can>
        </div>

        {/* Ticket details side card */}
        <aside className="flex min-w-0 flex-col gap-5 lg:col-span-4 lg:sticky lg:top-[88px]">
          <AdminCard title="مشخصات تیکت">
            <dl className="divide-y divide-border-subtle text-xs sm:text-[13px]">
              <div className="flex items-center justify-between gap-2 py-3 first:pt-0">
                <dt className="text-text-muted">مشتری</dt>
                <dd className="font-bold text-brand-dark">
                  {ticket.customerId ? (
                    <Link
                      href={`/admin/customers/${ticket.customerId}`}
                      className="transition-colors hover:text-brand-primary"
                    >
                      {ticket.customerName}
                    </Link>
                  ) : (
                    ticket.customerName
                  )}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-3">
                <dt className="text-text-muted">بخش</dt>
                <dd className="rounded-full bg-surface-light px-2.5 py-1 text-[11px] font-bold text-brand-dark">
                  {TICKET_DEPARTMENT_LABELS[ticket.department]}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-3">
                <dt className="text-text-muted">اولویت</dt>
                <dd>
                  <span
                    className={cn(
                      "inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-bold",
                      priorityMeta.className,
                    )}
                  >
                    {priorityMeta.label}
                  </span>
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-3">
                <dt className="text-text-muted">وضعیت</dt>
                <dd>
                  <StatusBadge status={ticket.status} size="xs" />
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-3 last:pb-0">
                <dt className="text-text-muted">تاریخ ثبت</dt>
                <dd className="tabular-nums text-text-primary">
                  {formatJalaliDate(ticket.createdAt)}
                </dd>
              </div>
            </dl>
          </AdminCard>
        </aside>
      </div>
    </div>
  );
}
