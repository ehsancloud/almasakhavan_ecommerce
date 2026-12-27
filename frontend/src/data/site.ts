import { ENV } from "@/lib/env";

export const SITE_URL = ENV.siteUrl;

export const SITE_CONTACT = {
  phoneDisplay: "۰۲۱-۱۲۳۴ ۵۶۷۸",
  phoneHref: "tel:+982112345678",
  phoneHours: "همه روزه از ساعت ۹ صبح تا ۹ شب",
  email: "info@almasakhavan.ir",
  emailNote: "پاسخگویی در کوتاه‌ترین زمان",
  address: "اراک، خیابان امام خمینی، فروشگاه الماس اخوان",
  addressNote: "بازدید حضوری با هماهنگی قبلی",
  cityLabel: "اراک",
  mapLat: 34.0954,
  mapLng: 49.7013,
};

export interface ContactFaqItem {
  id: string;
  question: string;
  answer: string;
}

export const CONTACT_FAQS: ContactFaqItem[] = [
  {
    id: "track-order",
    question: "چگونه می‌توانم سفارش خود را پیگیری کنم؟",
    answer:
      "پس از ثبت نهایی سفارش، کد رهگیری مرسوله از طریق پیامک و ایمیل برای شما ارسال می‌شود. همچنین می‌توانید با پشتیبانی تلفنی الماس اخوان تماس بگیرید.",
  },
  {
    id: "shipping-terms",
    question: "شرایط ارسال چگونه است؟",
    answer:
      "سفارش‌ها طی ۲۴ تا ۴۸ ساعت کاری بسته‌بندی و از طریق باربری مطمئن یا پست ویژه به سراسر کشور ارسال می‌شوند.",
  },
  {
    id: "wholesale-option",
    question: "آیا امکان خرید عمده وجود دارد؟",
    answer:
      "بله؛ برای رستوران‌ها، فروشگاه‌ها و سازمان‌ها امکان ثبت درخواست خرید عمده از طریق صفحه‌ی «فروش عمده» فراهم است و همکاران فروش برای هماهنگی مستقیم تماس می‌گیرند.",
  },
];

