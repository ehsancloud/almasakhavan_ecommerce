import { AccountPageSkeleton } from "@/components/skeletons/page-skeletons";

/** Route-level loading UI for the admin account access page. */
export default function AccountAccessLoading() {
  return <AccountPageSkeleton rows={2} />;
}
