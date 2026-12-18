import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: {
    default: "پنل مدیریت",
    template: "%s | پنل مدیریت الماس اخوان",
  },
  description: "پنل مدیریت فروشگاه تخصصی برنج ایرانی الماس اخوان",
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
