"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeftIcon } from "@/components/icons";
import {
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/admin/ui/fields";
import {
  AdminFormPage,
  AdminFormSection,
  validateRequiredFields,
} from "@/components/admin/ui/form-page";
import { Button } from "@/components/ui/button";
import { useAdminAuth } from "@/lib/admin/auth";
import type {
  AdminTicketDepartment,
  AdminTicketPriority,
} from "@/lib/admin/stage4-types";
import {
  createAdminTicket,
  formatTicketNumber,
  TICKET_DEPARTMENT_OPTIONS,
} from "@/lib/admin/tickets-store";
import { useCan } from "@/lib/admin/use-permissions";

/**
 * Form page for registering a new support ticket.
 */
export function AdminTicketCreateForm() {
  const router = useRouter();
  const { user } = useAdminAuth();
  const canCreate = useCan("support.create");

  const [subject, setSubject] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [department, setDepartment] = useState<AdminTicketDepartment>("orders");
  const [priority, setPriority] = useState<AdminTicketPriority>("normal");
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [errorSummary, setErrorSummary] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const clearFieldError = (field: string) => {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
    if (errorSummary) setErrorSummary(null);
  };

  const handleSubmit = async () => {
    const nextErrors = validateRequiredFields([
      { field: "subject", label: "موضوع تیکت", value: subject },
      { field: "customerName", label: "نام مشتری", value: customerName },
      { field: "message", label: "متن پیام", value: message },
    ]);

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setErrorSummary("لطفاً فیلدهای اجباری تیکت را تکمیل کنید.");
      return false;
    }

    setIsSaving(true);
    setErrorSummary(null);
    await new Promise((resolve) => window.setTimeout(resolve, 300));

    const created = createAdminTicket({
      subject,
      customerName,
      department,
      priority,
      message,
      authorName: user?.displayName ?? "پشتیبان فروشگاه",
    });
    setIsSaving(false);
    router.push(`/admin/support/${created.code}`);
    return `تیکت جدید ${formatTicketNumber(created.code)} با موفقیت ثبت شد.`;
  };

  return (
    <AdminFormPage
      formId="admin-ticket-create-form"
      title="تیکت جدید"
      subtitle="ثبت درخواست جدید پشتیبانی به نمایندگی از مشتری"
      breadcrumbItems={[
        { label: "داشبورد", href: "/admin" },
        { label: "پشتیبانی", href: "/admin/support" },
        { label: "تیکت جدید" },
      ]}
      saveLabel="ثبت تیکت"
      isSaving={isSaving}
      canSave={canCreate}
      errorSummary={errorSummary}
      onSubmit={handleSubmit}
      secondaryAction={
        <Button
          href="/admin/support"
          variant="outline"
          size="md"
          endIcon={<ArrowLeftIcon className="h-4 w-4" />}
        >
          انصراف
        </Button>
      }
      mainContent={
        <AdminFormSection title="اطلاعات درخواست">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField
              id="ticket-subject"
              label="موضوع"
              required
              placeholder="مثال: پیگیری سفارش"
              value={subject}
              onChange={(event) => {
                setSubject(event.target.value);
                clearFieldError("subject");
              }}
              error={errors.subject}
            />

            <TextField
              id="ticket-customer"
              label="نام مشتری"
              required
              placeholder="مثال: سارا رضایی"
              value={customerName}
              onChange={(event) => {
                setCustomerName(event.target.value);
                clearFieldError("customerName");
              }}
              error={errors.customerName}
            />

            <TextAreaField
              id="ticket-message"
              label="متن پیام"
              required
              rows={6}
              placeholder="شرح کامل درخواست یا سوال مشتری…"
              value={message}
              onChange={(event) => {
                setMessage(event.target.value);
                clearFieldError("message");
              }}
              error={errors.message}
              className="sm:col-span-2"
            />
          </div>
        </AdminFormSection>
      }
      sideContent={
        <AdminFormSection title="طبقه‌بندی تیکت">
          <div className="flex flex-col gap-4">
            <SelectField
              id="ticket-department"
              label="بخش"
              value={department}
              onChange={(event) =>
                setDepartment(event.target.value as AdminTicketDepartment)
              }
            >
              {TICKET_DEPARTMENT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </SelectField>

            <SelectField
              id="ticket-priority"
              label="اولویت"
              value={priority}
              onChange={(event) =>
                setPriority(event.target.value as AdminTicketPriority)
              }
            >
              <option value="low">کم</option>
              <option value="normal">عادی</option>
              <option value="high">بالا</option>
              <option value="urgent">فوری</option>
            </SelectField>
          </div>
        </AdminFormSection>
      }
    />
  );
}
