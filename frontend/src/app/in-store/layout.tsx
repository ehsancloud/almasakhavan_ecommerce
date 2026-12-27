import type { Metadata } from "next";
import type { ReactNode } from "react";
import { InStoreShell } from "@/components/in-store";

export const metadata: Metadata = {
  title: {
    default: "پنل مدیریت حضوری",
    template: "%s | پنل مدیریت حضوری الماس اخوان",
  },
  description: "پنل مدیریت فروش حضوری، خرید عمده، چک‌ها و پرداخت‌های الماس اخوان",
  robots: { index: false, follow: false },
};

export default function InStoreLayout({ children }: { children: ReactNode }) {
  return <InStoreShell>{children}</InStoreShell>;
}
