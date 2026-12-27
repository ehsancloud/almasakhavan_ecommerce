import { AccountPageSkeleton } from "@/components/skeletons/page-skeletons";

/** Route-level loading UI for the admin account security page. */
export default function AccountSecurityLoading() {
  return <AccountPageSkeleton rows={2} />;
}
