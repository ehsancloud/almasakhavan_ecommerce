import type { Metadata } from "next";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { SITE_URL } from "@/data/site";

export const metadata: Metadata = {
  title: "قوانین و مقررات",
  description: "شرایط خرید، ارسال، مرجوعی و استفاده از خدمات فروشگاه برنج الماس اخوان.",
  alternates: { canonical: `${SITE_URL}/terms` },
  openGraph: {
    title: "قوانین و مقررات | الماس اخوان",
    description: "شرایط خرید و استفاده از فروشگاه برنج الماس اخوان.",
    url: `${SITE_URL}/terms`,
  },
};

export default function TermsPage() {
  return (
    <>
      <Header activePath="/terms" sticky />
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 pt-[100px] pb-16 sm:px-6 sm:pt-[118px]">
        <article className="rounded-[26px] border border-border-subtle bg-surface-card p-6 shadow-card sm:p-10">
          <h1 className="text-2xl font-bold text-brand-dark sm:text-3xl">
            قوانین و مقررات استفاده
          </h1>
          <div className="mt-5 flex flex-col gap-4 text-xs leading-8 text-text-secondary sm:text-sm">
            <p>
              ثبت سفارش در فروشگاه الماس اخوان به منزله‌ی مطالعه‌ی دقیق مشخصات و وزن
              واریانت انتخاب‌شده و پذیرش شرایط ارسال است. تمامی مبالغ در وب‌سایت به تومان
              محاسبه و نمایش داده می‌شوند.
            </p>
            <p>
              زمان و هزینه‌ی ارسال بر اساس روش انتخابی شما در صفحه‌ی تسویه‌حساب محاسبه و
              پیش از پرداخت نهایی نمایش داده می‌شود. پس از تأیید پرداخت، وضعیت سفارش از
              بخش «سفارش‌های من» و «پیگیری سفارش» قابل مشاهده است.
            </p>
            <p>
              برای پیگیری موارد احتمالی، مغایرت کالا یا درخواست خرید عمده می‌توانید از
              طریق بخش «پشتیبانی» یا صفحه‌ی «فروش عمده» اقدام کنید.
            </p>
          </div>
        </article>
      </main>
      <Footer />
    </>
  );
}
