import { AccountPageSkeleton } from "@/components/skeletons/page-skeletons";

/** Route-level loading UI for the admin account sessions page. */
export default function AccountSessionsLoading() {
  return <AccountPageSkeleton rows={2} />;
}
