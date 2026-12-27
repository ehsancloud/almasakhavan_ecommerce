import type { Metadata } from "next";
import { WholesaleFormContent } from "@/components/wholesale/wholesale-form-content";
import { SITE_URL } from "@/data/site";

export const metadata: Metadata = {
  title: "درخواست خرید عمده برنج",
  description:
    "فرم ثبت درخواست خرید عمده برنج الماس اخوان برای فروشگاه‌ها، رستوران‌ها و سازمان‌ها.",
  alternates: { canonical: `${SITE_URL}/wholesale` },
  openGraph: {
    title: "درخواست خرید عمده برنج | الماس اخوان",
    description:
      "فرم ثبت درخواست خرید عمده برنج ایرانی برای فروشگاه‌ها، رستوران‌ها و سازمان‌ها.",
    url: `${SITE_URL}/wholesale`,
  },
};

export default function WholesalePage() {
  return <WholesaleFormContent />;
}
