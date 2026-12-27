import {
  formatCheckNumber,
  formatJalaliDate,
  formatToman,
} from "@/lib/in-store/format";
import type { InStoreCheck } from "@/lib/in-store/types";
import { toCanonicalMobile } from "@/lib/mobile";
import {
  renderSmsTemplate,
  type SmsTemplateRecord,
} from "@/lib/sms/provider";

export const CHECK_REMINDER_DAY_OPTIONS = [
  { value: "0", label: "روز سررسید" },
  { value: "1", label: "۱ روز قبل" },
  { value: "3", label: "۳ روز قبل" },
  { value: "7", label: "۷ روز قبل" },
] as const;

export interface CheckReminderMeta {
  isPayable: boolean;
  missingMobile: boolean;
  status: "not_applicable" | "not_sent" | "scheduled" | "sent";
  statusLabel: string;
  scheduledDateLabel: string | null;
  canSendManual: boolean;
  previewBody: string;
}

/**
 * Computes SMS reminder status, warning flags, and live template preview for a check (D08 / A03).
 * Always renders the shared `check_reminder` template managed in `/admin/settings/sms`.
 */
export function computeCheckReminderMeta(
  check: Pick<
    InStoreCheck,
    | "type"
    | "status"
    | "mobile"
    | "ownerName"
    | "checkNumber"
    | "amount"
    | "dueDate"
    | "reminderEnabled"
    | "reminderDays"
    | "reminderSentAt"
  >,
  globalEnabled = true,
  templatesOverride?: readonly SmsTemplateRecord[],
): CheckReminderMeta {
  const isPayable = check.type === "payable";
  const canonicalMobile = toCanonicalMobile(check.mobile);
  const missingMobile = !isPayable && !canonicalMobile;
  const days = typeof check.reminderDays === "number" ? check.reminderDays : 3;

  const previewBody = renderSmsTemplate(
    "check_reminder",
    {
      name: check.ownerName || "مشتری گرامی",
      check_number: formatCheckNumber(check.checkNumber || "10000"),
      amount: formatToman(check.amount || 0).replace(/\s*تومان$/, ""),
      due_date: formatJalaliDate(check.dueDate),
    },
    templatesOverride,
  );

  if (isPayable) {
    return {
      isPayable: true,
      missingMobile: false,
      status: "not_applicable",
      statusLabel: "فقط نشانگر پنل (پیامک ندارد)",
      scheduledDateLabel: null,
      canSendManual: false,
      previewBody,
    };
  }

  if (check.reminderSentAt) {
    return {
      isPayable: false,
      missingMobile,
      status: "sent",
      statusLabel: `ارسال شد (${formatJalaliDate(check.reminderSentAt)})`,
      scheduledDateLabel: null,
      canSendManual: check.status === "pending" && !missingMobile,
      previewBody,
    };
  }

  const dueMs = new Date(check.dueDate).getTime();
  const scheduledDateLabel = Number.isNaN(dueMs)
    ? null
    : formatJalaliDate(new Date(dueMs - days * 24 * 60 * 60 * 1000).toISOString());

  if (
    globalEnabled &&
    check.reminderEnabled &&
    check.status === "pending" &&
    !missingMobile &&
    scheduledDateLabel
  ) {
    return {
      isPayable: false,
      missingMobile: false,
      status: "scheduled",
      statusLabel: `زمان‌بندی‌شده برای ${scheduledDateLabel}`,
      scheduledDateLabel,
      canSendManual: true,
      previewBody,
    };
  }

  return {
    isPayable: false,
    missingMobile,
    status: "not_sent",
    statusLabel: "ارسال نشده",
    scheduledDateLabel: null,
    canSendManual: check.status === "pending" && !missingMobile,
    previewBody,
  };
}
