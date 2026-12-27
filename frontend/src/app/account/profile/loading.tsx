import { AccountPageSkeleton } from "@/components/skeletons/page-skeletons";

/** Route-level loading UI for the profile page. */
export default function AccountProfileLoading() {
  return <AccountPageSkeleton rows={2} />;
}
