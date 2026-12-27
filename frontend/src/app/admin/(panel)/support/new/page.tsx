import type { Metadata } from "next";
import { AdminTicketCreateForm } from "@/components/admin/support/ticket-create-form";

export const metadata: Metadata = { title: "تیکت جدید" };

export default function AdminNewTicketPage() {
  return <AdminTicketCreateForm />;
}
