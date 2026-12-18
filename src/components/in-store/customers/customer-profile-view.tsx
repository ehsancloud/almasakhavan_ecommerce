"use client";

import { UnifiedCustomerProfile } from "@/components/customers/unified-customer-profile";

export interface InStoreCustomerProfileViewProps {
  customerId: string;
}

export function InStoreCustomerProfileView({
  customerId,
}: InStoreCustomerProfileViewProps) {
  return (
    <UnifiedCustomerProfile
      customerId={customerId}
      panel="in_store"
      canEdit
    />
  );
}
