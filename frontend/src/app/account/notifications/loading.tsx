import { AccountPageSkeleton } from "@/components/skeletons/page-skeletons";

/** Route-level loading UI for the admin account notifications page. */
export default function AccountNotificationsLoading() {
  return <AccountPageSkeleton rows={2} />;
}
