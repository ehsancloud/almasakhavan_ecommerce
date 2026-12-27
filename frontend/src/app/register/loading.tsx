import { AuthPageSkeleton } from "@/components/skeletons/page-skeletons";

/** Route-level loading UI for the registration page. */
export default function RegisterLoading() {
  return <AuthPageSkeleton fields={4} />;
}
