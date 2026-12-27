import { redirect } from "next/navigation";

/**
 * Product categories are hardcoded (برنج، زعفران، چای، هل) — there is no
 * category management in the admin panel anymore.
 */
export default function AdminCategoriesPage() {
  redirect("/admin/products");
}
