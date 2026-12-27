import type { Metadata } from "next";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { SITE_URL } from "@/data/site";

export const metadata: Metadata = {
  title: "حریم خصوصی",
  description: "سیاست حفظ حریم خصوصی و نگهداری اطلاعات مشتریان فروشگاه برنج الماس اخوان.",
  alternates: { canonical: `${SITE_URL}/privacy` },
  openGraph: {
    title: "حریم خصوصی | الماس اخوان",
    description: "سیاست حفظ حریم خصوصی فروشگاه برنج الماس اخوان.",
    url: `${SITE_URL}/privacy`,
  },
};

export default function PrivacyPage() {
  return (
    <>
      <Header activePath="/privacy" sticky />
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 pt-[100px] pb-16 sm:px-6 sm:pt-[118px]">
        <article className="rounded-[26px] border border-border-subtle bg-surface-card p-6 shadow-card sm:p-10">
          <h1 className="text-2xl font-bold text-brand-dark sm:text-3xl">
            سیاست حفظ حریم خصوصی
          </h1>
          <div className="mt-5 flex flex-col gap-4 text-xs leading-8 text-text-secondary sm:text-sm">
            <p>
              فروشگاه برنج الماس اخوان متعهد به حفظ محرمانگی اطلاعات شخصی کاربران است.
              شماره‌ی موبایل، نام، نشانی و سابقه‌ی سفارش‌ها صرفاً برای پردازش سفارش،
              ارسال کالا، صدور رسید و ارائه‌ی پشتیبانی استفاده می‌شوند.
            </p>
            <p>
              اطلاعات تماس شما در اختیار اشخاص ثالث غیرمرتبط قرار نمی‌گیرد و صرفاً برای
              هماهنگی ارسال مرسوله یا اطلاع‌رسانی‌های ضروری سفارش (از طریق پیامک) به کار
              می‌رود.
            </p>
            <p>
              برای ثبت درخواست اصلاح یا حذف اطلاعات حساب کاربری، می‌توانید از بخش
              «پشتیبانی» در حساب کاربری خود تیکت ثبت کنید.
            </p>
          </div>
        </article>
      </main>
      <Footer />
    </>
  );
}
