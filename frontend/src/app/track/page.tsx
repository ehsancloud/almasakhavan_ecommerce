import type { Metadata } from "next";
import { TrackPageContent } from "@/components/track/track-page-content";

export const metadata: Metadata = {
  title: "پیگیری سفارش",
  description:
    "وضعیت سفارش خود را با شماره سفارش و شماره موبایل پیگیری کنید — بدون نیاز به ورود به حساب کاربری.",
  alternates: { canonical: "/track" },
};

export default function TrackOrderPage() {
  return <TrackPageContent />;
}
