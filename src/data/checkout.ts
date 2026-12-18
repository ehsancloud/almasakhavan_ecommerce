/**
 * Checkout constants. Shipping prices and gateway list are PLACEHOLDERS until the backend exists.
 */

export const IRAN_PROVINCES = [
  "آذربایجان شرقی", "آذربایجان غربی", "اردبیل", "اصفهان", "البرز", "ایلام",
  "بوشهر", "تهران", "چهارمحال و بختیاری", "خراسان جنوبی", "خراسان رضوی",
  "خراسان شمالی", "خوزستان", "زنجان", "سمنان", "سیستان و بلوچستان", "فارس",
  "قزوین", "قم", "کردستان", "کرمان", "کرمانشاه", "کهگیلویه و بویراحمد",
  "گلستان", "گیلان", "لرستان", "مازندران", "مرکزی", "هرمزگان", "همدان", "یزد",
] as const;

export type ShippingMethodId = "post" | "courier" | "freight";

export interface ShippingMethod {
  id: ShippingMethodId;
  title: string;
  description: string;
  eta: string;
  /** Price in Toman; 0 = free */
  price: number;
  /** Only available when the destination is Arak (same-day courier) */
  arakOnly?: boolean;
}

export const SHIPPING_METHODS: ShippingMethod[] = [
  {
    id: "post",
    title: "پست پیشتاز",
    description: "ارسال به سراسر کشور با کد رهگیری",
    eta: "۳ تا ۵ روز کاری",
    price: 0,
  },
  {
    id: "freight",
    title: "باربری / تیپاکس",
    description: "مناسب سفارش‌های سنگین، تحویل درب منزل",
    eta: "۲ تا ۴ روز کاری",
    price: 80000,
  },
  {
    id: "courier",
    title: "پیک موتوری (فقط اراک)",
    description: "تحویل همان روز در سطح شهر اراک",
    eta: "همان روز",
    price: 45000,
    arakOnly: true,
  },
];

export type PaymentGatewayId = "zarinpal" | "behpardakht" | "sadad";

export interface PaymentGateway {
  id: PaymentGatewayId;
  title: string;
  description: string;
}

export const PAYMENT_GATEWAYS: PaymentGateway[] = [
  { id: "zarinpal", title: "زرین‌پال", description: "پرداخت با تمام کارت‌های عضو شتاب" },
  { id: "behpardakht", title: "به‌پرداخت ملت", description: "درگاه بانک ملت" },
  { id: "sadad", title: "سداد (بانک ملی)", description: "درگاه بانک ملی ایران" },
];

export type PaymentFailureReason =
  | "cancelled"
  | "insufficient-funds"
  | "bank-error"
  | "timeout"
  | "verification-failed"
  | "unknown";

export const PAYMENT_FAILURE_MESSAGES: Record<
  PaymentFailureReason,
  { title: string; description: string }
> = {
  cancelled: {
    title: "پرداخت توسط شما لغو شد",
    description: "شما از ادامه‌ی پرداخت در درگاه انصراف دادید. سبد خرید شما همچنان محفوظ است.",
  },
  "insufficient-funds": {
    title: "موجودی حساب کافی نبود",
    description: "تراکنش به‌دلیل کمبود موجودی انجام نشد. می‌توانید با کارت دیگری دوباره تلاش کنید.",
  },
  "bank-error": {
    title: "خطا در ارتباط با بانک",
    description: "درگاه پرداخت پاسخ معتبری برنگرداند. لطفاً چند دقیقه بعد دوباره تلاش کنید.",
  },
  timeout: {
    title: "زمان پرداخت به پایان رسید",
    description: "مهلت پرداخت در درگاه تمام شد. برای ادامه، پرداخت را دوباره شروع کنید.",
  },
  "verification-failed": {
    title: "تأیید تراکنش ناموفق بود",
    description: "تراکنش شما تأیید نشد. در صورت کسر وجه، مبلغ به‌صورت خودکار به حساب شما بازمی‌گردد.",
  },
  unknown: {
    title: "پرداخت انجام نشد",
    description: "مشکلی در انجام پرداخت پیش آمد. لطفاً دوباره تلاش کنید یا با پشتیبانی تماس بگیرید.",
  },
};

export function parseFailureReason(value: string | null | undefined): PaymentFailureReason {
  return value && value in PAYMENT_FAILURE_MESSAGES
    ? (value as PaymentFailureReason)
    : "unknown";
}
