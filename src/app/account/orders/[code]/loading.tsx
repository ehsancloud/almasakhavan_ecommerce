import { AccountPageSkeleton } from "@/components/skeletons/page-skeletons";

/** Route-level loading UI for a single order's details. */
export default function AccountOrderDetailLoading() {
  return <AccountPageSkeleton rows={2} />;
}
