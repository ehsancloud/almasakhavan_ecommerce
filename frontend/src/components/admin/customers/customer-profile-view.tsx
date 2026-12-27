"use client";

import { UnifiedCustomerProfile } from "@/components/customers/unified-customer-profile";
import { useCan } from "@/lib/admin/use-permissions";

export interface AdminCustomerProfileViewProps {
  customerId: string;
}

export function AdminCustomerProfileView({
  customerId,
}: AdminCustomerProfileViewProps) {
  const canEdit = useCan("customers.edit");
  return (
    <UnifiedCustomerProfile
      customerId={customerId}
      panel="admin"
      canEdit={canEdit}
    />
  );
}
