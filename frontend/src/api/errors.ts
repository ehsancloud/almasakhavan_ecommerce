import type { ApiErrorPayload, FieldErrorsMap } from "@/domain/types";

/**
 * Central API error model (`src/api/errors.ts`).
 * Includes Persian business-code dictionary and automatic `field_errors` form mapper.
 */

export type BusinessErrorCode =
  | "NETWORK_ERROR"
  | "TIMEOUT"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "PERMISSION_DENIED"
  | "NOT_FOUND"
  | "VALIDATION_ERROR"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "OUT_OF_STOCK"
  | "INSUFFICIENT_STOCK"
  | "PRICE_CHANGED"
  | "PRICE_MISMATCH"
  | "OTP_INVALID"
  | "OTP_EXPIRED"
  | "OTP_LOCKED"
  | "ADMIN_MOBILE"
  | "PAYMENT_FAILED"
  | "SERVER_ERROR"
  | "UNKNOWN";

export const API_ERROR_MESSAGES_FA: Record<BusinessErrorCode, string> = {
  NETWORK_ERROR:
    "ارتباط با سرور برقرار نشد؛ اتصال اینترنت را بررسی و دوباره تلاش کنید.",
  TIMEOUT: "پاسخ سرور بیش از حد طول کشید؛ لطفاً دوباره تلاش کنید.",
  UNAUTHORIZED: "نشست کاربری شما منقضی شده است؛ لطفاً دوباره وارد شوید.",
  FORBIDDEN: "شما دسترسی مجاز به این بخش یا عملیات را ندارید.",
  PERMISSION_DENIED: "شما مجوز انجام این عملیات را ندارید.",
  NOT_FOUND: "مورد درخواستی یافت نشد.",
  VALIDATION_ERROR: "اطلاعات واردشده معتبر نیست؛ لطفاً خطای فیلدها را بررسی کنید.",
  CONFLICT: "این رکورد با اطلاعات موجود تداخل دارد.",
  RATE_LIMITED: "تعداد درخواست‌ها بیش از حد مجاز است؛ لطفاً کمی صبر کنید.",
  OUT_OF_STOCK: "موجودی انبار برای یکی از اقلام انتخاب‌شده به اتمام رسیده است.",
  INSUFFICIENT_STOCK: "موجودی انبار برای تعداد انتخاب‌شده کافی نیست.",
  PRICE_CHANGED:
    "قیمت یکی از اقلام سبد خرید تغییر کرده است؛ لطفاً مبلغ به‌روزشده را بررسی کنید.",
  PRICE_MISMATCH:
    "مبلغ نهایی با قیمت روز سرور مطابقت ندارد؛ لطفاً سبد خرید را تازه‌سازی کنید.",
  OTP_INVALID: "کد تأیید واردشده اشتباه است.",
  OTP_EXPIRED: "کد تأیید منقضی شده است؛ لطفاً درخواست ارسال مجدد بدهید.",
  OTP_LOCKED: "تعداد تلاش‌های اشتباه بیش از حد مجاز است؛ لطفاً ۱۵ دقیقه صبر کنید.",
  ADMIN_MOBILE:
    "این شماره متعلق به مدیریت سایت است؛ برای ورود از صفحه ورود مدیریت استفاده کنید.",
  PAYMENT_FAILED: "پرداخت انجام نشد؛ در صورت کسر وجه ظرف ۷۲ ساعت بازگردانده می‌شود.",
  SERVER_ERROR: "خطای داخلی سرور رخ داده است؛ لطفاً کمی بعد دوباره تلاش کنید.",
  UNKNOWN: "خطای غیرمنتظره رخ داد؛ لطفاً دوباره تلاش کنید.",
};

export class ApiError extends Error implements ApiErrorPayload {
  readonly status: number;
  readonly code: BusinessErrorCode;
  readonly field_errors: FieldErrorsMap;
  readonly request_id?: string;

  constructor(payload: {
    status: number;
    code: BusinessErrorCode;
    message?: string;
    field_errors?: FieldErrorsMap;
    request_id?: string;
  }) {
    const resolvedMessage =
      payload.message?.trim() ||
      API_ERROR_MESSAGES_FA[payload.code] ||
      API_ERROR_MESSAGES_FA.UNKNOWN;
    super(resolvedMessage);
    this.name = "ApiError";
    this.status = payload.status;
    this.code = payload.code;
    this.field_errors = payload.field_errors ?? {};
    this.request_id = payload.request_id;
  }
}

export function mapHttpStatusToCode(status: number): BusinessErrorCode {
  if (status === 401) return "UNAUTHORIZED";
  if (status === 403) return "FORBIDDEN";
  if (status === 404) return "NOT_FOUND";
  if (status === 409) return "CONFLICT";
  if (status === 400 || status === 422) return "VALIDATION_ERROR";
  if (status === 429) return "RATE_LIMITED";
  if (status >= 500) return "SERVER_ERROR";
  return "UNKNOWN";
}

/** Extracts the first Persian error string per field for direct binding into form inputs. */
export function mapApiFieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError)) return {};
  const result: Record<string, string> = {};
  for (const [field, messages] of Object.entries(error.field_errors)) {
    if (Array.isArray(messages) && messages.length > 0 && messages[0]) {
      result[field] = messages[0];
    }
  }
  return result;
}

export function toUserFacingErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return API_ERROR_MESSAGES_FA[error.code] ?? error.message;
  }
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }
  return API_ERROR_MESSAGES_FA.UNKNOWN;
}
