import { AuthPageSkeleton } from "@/components/skeletons/page-skeletons";

/** Route-level loading UI for the login page. */
export default function LoginLoading() {
  return <AuthPageSkeleton fields={2} />;
}
