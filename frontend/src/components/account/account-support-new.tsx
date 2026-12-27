"use client";

import { useRouter } from "next/navigation";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { AlertTriangleIcon, ArrowLeftIcon } from "@/components/icons";
import { AccountShell } from "@/components/account/account-shell";
import {
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/admin/ui/fields";
import { Button } from "@/components/ui/button";
import type { AdminTicketDepartment } from "@/lib/admin/stage4-types";
import {
  createAdminTicket,
  TICKET_DEPARTMENT_OPTIONS,
} from "@/lib/admin/tickets-store";
import { useAuth } from "@/lib/auth";
import {
  DEFAULT_ATTACHMENT_TYPES,
  DEFAULT_IMAGE_MAX_BYTES,
  uploadFileMock,
} from "@/lib/uploads/service";

/**
 * Create a new support ticket from the storefront account (`/account/support/new` — A08).
 */
export function AccountSupportNewContent() {
  const router = useRouter();
  const { user } = useAuth();

  const [department, setDepartment] = useState<AdminTicketDepartment>("orders");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [attachment, setAttachment] = useState<{
    name: string;
    url: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!user) return <AccountShell breadcrumb="تیکت جدید">{null}</AccountShell>;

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
      setError(
        err instanceof Error ? err.message : "آپلود فایل پیوست ناموفق بود.",
      );
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;
    if (!subject.trim()) {
      setError("موضوع تیکت را وارد کنید.");
      return;
    }
    if (!message.trim()) {
      setError("متن پیام را وارد کنید.");
      return;
    }

    setError(null);
    setIsSubmitting(true);
    await new Promise((resolve) => window.setTimeout(resolve, 250));

    const created = createAdminTicket({
      subject,
      customerName: user.fullName,
      customerId: user.id,
      customerMobile: user.mobile,
      department,
      priority: "normal",
      message,
      authorName: user.fullName,
      attachmentName: attachment?.name,
      attachmentUrl: attachment?.url,
    });

    router.push(`/account/support/${created.code}`);
  };

  return (
    <AccountShell
      subtitle="پیام خود را برای تیم پشتیبانی ارسال کنید."
      breadcrumb="تیکت جدید"
    >
      <form
        onSubmit={handleSubmit}
        noValidate
        className="flex flex-col gap-4 rounded-[24px] border border-border-subtle bg-surface-card p-5 shadow-card sm:p-6"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <SelectField
            id="acc-ticket-dept"
            label="بخش مربوطه"
            value={department}
            onChange={(e) =>
              setDepartment(e.target.value as AdminTicketDepartment)
            }
          >
            {TICKET_DEPARTMENT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </SelectField>

          <TextField
            id="acc-ticket-subject"
            label="موضوع"
            required
            placeholder="مثال: پیگیری ارسال سفارش"
            value={subject}
            onChange={(e) => {
              setSubject(e.target.value);
              if (error) setError(null);
            }}
          />
        </div>

        <TextAreaField
          id="acc-ticket-message"
          label="متن پیام"
          required
          rows={5}
          placeholder="توضیحات کامل خود را بنویسید..."
          value={message}
          onChange={(e) => {
            setMessage(e.target.value);
            if (error) setError(null);
          }}
        />

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="acc-ticket-file"
            className="text-xs font-bold text-text-secondary"
          >
            پیوست فایل (اختیاری — PNG, JPG, PDF حداکثر ۵ مگابایت)
          </label>
          <input
            id="acc-ticket-file"
            type="file"
            accept="image/png,image/jpeg,application/pdf"
            onChange={handleFileChange}
            className="block w-full text-xs text-text-muted file:me-3 file:rounded-full file:border-0 file:bg-surface-light file:px-4 file:py-2 file:text-xs file:font-bold file:text-brand-dark hover:file:bg-brand-light"
          />
          {attachment && (
            <p className="text-[11px] font-bold text-brand-primary">
              فایل پیوست‌شده: {attachment.name}
            </p>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-2xl border border-rose-text/20 bg-rose-soft px-3.5 py-2.5 text-xs font-bold text-rose-text"
          >
            <AlertTriangleIcon className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          <Button href="/account/support" variant="ghost" size="sm">
            بازگشت به تیکت‌ها
          </Button>
          <Button
            type="submit"
            size="md"
            isLoading={isSubmitting}
            endIcon={<ArrowLeftIcon className="h-4 w-4" />}
          >
            ارسال تیکت
          </Button>
        </div>
      </form>
    </AccountShell>
  );
}
