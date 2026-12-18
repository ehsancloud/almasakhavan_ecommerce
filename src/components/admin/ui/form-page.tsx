"use client";

import type { FormEvent, ReactNode } from "react";
import { AlertTriangleIcon, SaveIcon } from "@/components/icons";
import { AdminCard } from "@/components/admin/ui/fields";
import { AdminPageHeader } from "@/components/admin/ui/page-header";
import { AdminFormPageSkeleton } from "@/components/admin/ui/skeletons";
import { AdminErrorState } from "@/components/admin/ui/states";
import { useToast } from "@/components/admin/ui/toast";
import { Button } from "@/components/ui/button";
import type { BreadcrumbItem } from "@/components/ui/breadcrumb";
import { cn } from "@/lib/cn";

export interface RequiredFieldRule {
  field: string;
  label: string;
  value: string | number | boolean | null | undefined;
}

/**
 * Validates required form fields and returns a field→message error map.
 */
export function validateRequiredFields(
  rules: readonly RequiredFieldRule[],
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const rule of rules) {
    const empty =
      rule.value === undefined ||
      rule.value === null ||
      (typeof rule.value === "string" && rule.value.trim().length === 0);
    if (empty) {
      errors[rule.field] = `تکمیل فیلد «${rule.label}» الزامی است.`;
    }
  }
  return errors;
}

export interface AdminFormPageProps {
  formId: string;
  title: string;
  subtitle?: string;
  breadcrumbItems?: BreadcrumbItem[];
  saveLabel?: string;
  isSaving?: boolean;
  /** Disable saving (e.g. for read-only roles). */
  canSave?: boolean;
  secondaryAction?: ReactNode;
  /** Main wide column (cards of form inputs). */
  mainContent: ReactNode;
  /** Narrower side column (status, publishing, metadata). */
  sideContent?: ReactNode;
  /** Optional form-level validation error summary. */
  errorSummary?: string | null;
  /** Called on form submit. Return `true` (or string message) to emit a success toast automatically. */
  onSubmit: (event: FormEvent<HTMLFormElement>) => void | boolean | string | Promise<void | boolean | string>;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  className?: string;
}

/**
 * Reusable Stage 1 Form Page pattern:
 * Top Page Header with Save button → Main form cards (8 cols) + Side panel cards (4 cols)
 * + required-field validation summary + automatic success Toast.
 */
export function AdminFormPage({
  formId,
  title,
  subtitle,
  breadcrumbItems,
  saveLabel = "ذخیره تغییرات",
  isSaving = false,
  canSave = true,
  secondaryAction,
  mainContent,
  sideContent,
  errorSummary,
  onSubmit,
  loading = false,
  error = null,
  onRetry,
  className,
}: AdminFormPageProps) {
  const toast = useToast();

  if (loading) {
    return <AdminFormPageSkeleton className={className} />;
  }

  if (error) {
    return (
      <div className={cn("flex flex-col gap-5", className)}>
        <AdminPageHeader
          title={title}
          subtitle={subtitle}
          breadcrumbItems={breadcrumbItems}
          secondaryAction={secondaryAction}
        />
        <AdminCard>
          <AdminErrorState description={error} onRetry={onRetry} />
        </AdminCard>
      </div>
    );
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = await onSubmit(event);
    if (result === true) {
      toast.success("تغییرات با موفقیت ذخیره شد.");
    } else if (typeof result === "string" && result.trim()) {
      toast.success(result);
    }
  };

  return (
    <form
      id={formId}
      onSubmit={handleSubmit}
      noValidate
      className={cn("flex flex-col gap-5 sm:gap-6", className)}
    >
      <AdminPageHeader
        title={title}
        subtitle={subtitle}
        breadcrumbItems={breadcrumbItems}
        secondaryAction={secondaryAction}
        action={
          <Button
            type="submit"
            form={formId}
            size="md"
            isLoading={isSaving}
            disabled={!canSave || isSaving}
            startIcon={<SaveIcon className="h-4 w-4" />}
          >
            {saveLabel}
          </Button>
        }
      />

      {errorSummary && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-rose-text/20 bg-rose-soft px-4 py-3 text-xs font-bold text-rose-text"
        >
          <AlertTriangleIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="leading-5">{errorSummary}</span>
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        <div
          className={cn(
            "flex min-w-0 flex-col gap-5",
            sideContent ? "lg:col-span-8" : "lg:col-span-12",
          )}
        >
          {mainContent}
        </div>

        {sideContent && (
          <aside className="flex min-w-0 flex-col gap-5 lg:col-span-4 lg:sticky lg:top-[88px]">
            {sideContent}
          </aside>
        )}
      </div>
    </form>
  );
}

export { AdminCard as AdminFormSection };
