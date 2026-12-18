import { AccountPageSkeleton } from "@/components/skeletons/page-skeletons";

/** Route-level loading UI for the account dashboard. */
export default function AccountLoading() {
  return <AccountPageSkeleton rows={3} />;
}
