"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { ArrowLeftIcon, SendIcon } from "@/components/icons";
import { AccountShell } from "@/components/account/account-shell";
import { TextAreaField } from "@/components/admin/ui/fields";
import { StatusBadge } from "@/components/admin/ui/status-badge";
import { Button } from "@/components/ui/button";
import {
  addCustomerTicketReply,
  formatTicketNumber,
  TICKET_DEPARTMENT_LABELS,
  useAdminTickets,
} from "@/lib/admin/tickets-store";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { resolveMediaUrl } from "@/lib/media";
import {
  DEFAULT_ATTACHMENT_TYPES,
  DEFAULT_IMAGE_MAX_BYTES,
  uploadFileMock,
} from "@/lib/uploads/service";

export function AccountSupportDetailContent({ code }: { code: string }) {
  const { user } = useAuth();
  const { tickets } = useAdminTickets();
  const normalizedCode = decodeURIComponent(code).replace(/^#/, "");
  const ticket = tickets.find((t) => t.code === normalizedCode) ?? null;

  const [replyText, setReplyText] = useState("");
  const [attachment, setAttachment] = useState<{ name: string; url: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!user) return <AccountShell breadcrumb="جزئیات تیکت">{null}</AccountShell>;

  if (!ticket) {
    return (
      <AccountShell breadcrumb="جزئیات تیکت">
        <div className="flex flex-col items-center gap-3 rounded-[24px] border border-border-subtle bg-surface-card p-10 text-center shadow-card">
          <p className="text-sm font-bold text-brand-dark">تیکت مورد نظر پیدا نشد.</p>
          <Button
            href="/account/support"
            size="sm"
            endIcon={<ArrowLeftIcon className="h-3.5 w-3.5" />}
          >
            بازگشت به پشتیبانی
          </Button>
        </div>
      </AccountShell>
    );
  }

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError(null);
    try {
      const uploaded = await uploadFileMock(file, {
        maxSizeBytes: DEFAULT_IMAGE_MAX_BYTES,
        allowedTypes: DEFAULT_ATTACHMENT_TYPES,
      });
      setAttachment({ name: uploaded.fileName, url: uploaded.url });
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در آپلود پیوست.");
    }
  };

  const handleReplySubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!replyText.trim()) {
      setError("متن پاسخ را وارد کنید.");
      return;
    }
    addCustomerTicketReply(
      ticket.code,
      replyText,
      user.fullName,
      attachment ?? undefined,
    );
    setReplyText("");
    setAttachment(null);
    setError(null);
  };

  return (
    <AccountShell
      subtitle={`بخش ${TICKET_DEPARTMENT_LABELS[ticket.department]}`}
      breadcrumb={`تیکت ${formatTicketNumber(ticket.code)}`}
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-border-subtle bg-surface-card px-5 py-4 shadow-card">
          <div>
            <h2 className="text-sm font-bold text-brand-dark sm:text-base">
              {formatTicketNumber(ticket.code)} · {ticket.subject}
            </h2>
            <p className="mt-0.5 text-[11px] text-text-muted">
              آخرین فعالیت: {ticket.lastMessageLabel}
            </p>
          </div>
          <StatusBadge status={ticket.status} size="xs" />
        </div>

        <div className="flex flex-col gap-3 rounded-[24px] border border-border-subtle bg-surface-card p-5 shadow-card">
          {ticket.messages.map((msg) => {
            const isCustomer = msg.senderRole === "customer";
            return (
              <div
                key={msg.id}
                className={cn(
                  "max-w-[85%] rounded-2xl px-4 py-3 text-xs leading-6",
                  isCustomer
                    ? "self-start bg-surface-light text-brand-dark"
                    : "self-end border border-border-subtle bg-background text-text-primary",
                )}
              >
                <div className="mb-1 flex items-center justify-between gap-3 text-[10px] text-text-muted">
                  <span className="font-bold">{msg.senderName}</span>
                  <span className="tabular-nums">{msg.sentAtLabel}</span>
                </div>
                <p className="whitespace-pre-line">{msg.body}</p>
                {msg.attachmentName && msg.attachmentUrl && (
                  <a
                    href={resolveMediaUrl(msg.attachmentUrl)}
                    download={msg.attachmentName}
                    className="mt-2 inline-block text-[11px] font-bold text-brand-primary underline"
                  >
                    پیوست: {msg.attachmentName}
                  </a>
                )}
              </div>
            );
          })}
        </div>

        {ticket.status !== "completed" && (
          <form
            onSubmit={handleReplySubmit}
            className="flex flex-col gap-3 rounded-[24px] border border-border-subtle bg-surface-card p-5 shadow-card"
          >
            <TextAreaField
              id="acc-ticket-reply"
              label="ارسال پاسخ جدید"
              rows={3}
              placeholder="پیام خود را بنویسید..."
              value={replyText}
              onChange={(e) => {
                setReplyText(e.target.value);
                if (error) setError(null);
              }}
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <input
                type="file"
                accept="image/png,image/jpeg,application/pdf"
                onChange={handleFileChange}
                className="text-[11px] text-text-muted file:me-2 file:rounded-full file:border-0 file:bg-surface-light file:px-3 file:py-1.5 file:text-[11px] file:font-bold file:text-brand-dark"
              />
              <Button
                type="submit"
                size="sm"
                startIcon={<SendIcon className="h-3.5 w-3.5" />}
              >
                ارسال پاسخ
              </Button>
            </div>
            {attachment && (
              <p className="text-[11px] font-bold text-brand-primary">
                پیوست انتخاب‌شده: {attachment.name}
              </p>
            )}
            {error && (
              <p role="alert" className="text-xs font-bold text-rose-text">
                {error}
              </p>
            )}
          </form>
        )}
      </div>
    </AccountShell>
  );
}
