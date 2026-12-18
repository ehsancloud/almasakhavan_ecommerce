import type { Metadata } from "next";
import { AdminPagesEditorView } from "@/components/admin/settings/pages-editor-view";

export const metadata: Metadata = { title: "ویرایش متن صفحات" };

export default function AdminSettingsPagesPage() {
  return <AdminPagesEditorView />;
}
