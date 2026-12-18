import { AccountPageSkeleton } from "@/components/skeletons/page-skeletons";

/** Route-level loading UI for the orders list. */
export default function AccountOrdersLoading() {
  return <AccountPageSkeleton rows={5} />;
}
