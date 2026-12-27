"use client";

import type { FormEvent, ReactNode } from "react";
import { AdminFormPage } from "@/components/admin/ui/form-page";
import { Button } from "@/components/ui/button";
import type { BreadcrumbItem } from "@/components/ui/breadcrumb";

export interface InStoreFormPageProps {
  formId: string;
  title: string;
  subtitle?: string;
  breadcrumbItems?: BreadcrumbItem[];
  saveLabel: string;
  cancelHref: string;
  cancelLabel?: string;
  isSaving?: boolean;
  errorSummary?: string | null;
  mainContent: ReactNode;
  sideContent?: ReactNode;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onSubmit: (
    event: FormEvent<HTMLFormElement>,
  ) => void | boolean | string | Promise<void | boolean | string>;
  className?: string;
}

/**
 * In-store form template built directly on top of the shared `AdminFormPage`
 * with Breadcrumb and standardized Save (primary) + Cancel (outline) buttons.
 */
export function InStoreFormPage({
  cancelHref,
  cancelLabel = "انصراف",
  ...props
}: InStoreFormPageProps) {
  return (
    <AdminFormPage
      {...props}
      secondaryAction={
        <Button href={cancelHref} variant="outline" size="md">
          {cancelLabel}
        </Button>
      }
    />
  );
}
