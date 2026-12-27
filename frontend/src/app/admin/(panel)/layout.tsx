import type { ReactNode } from "react";
import { AdminShell } from "@/components/admin";

export default function AdminPanelLayout({ children }: { children: ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
