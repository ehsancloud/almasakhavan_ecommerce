import { HttpException, HttpStatus } from '@nestjs/common';

export class AppError extends HttpException {
  readonly code: string;
  readonly details?: unknown;
  constructor(code: string, messageFa: string, status: HttpStatus = HttpStatus.BAD_REQUEST, details?: unknown) {
    super({ code, message: messageFa, details }, status);
    this.code = code;
    this.details = details;
  }
}
export const err = {
  notFound: (what = 'مورد') => new AppError('NOT_FOUND', `${what} یافت نشد`, HttpStatus.NOT_FOUND),
  unauthorized: (msg = 'ابتدا وارد شوید') => new AppError('UNAUTHORIZED', msg, HttpStatus.UNAUTHORIZED),
  forbidden: (msg = 'دسترسی به این بخش برای شما مجاز نیست') => new AppError('FORBIDDEN', msg, HttpStatus.FORBIDDEN),
  conflict: (code: string, msg: string) => new AppError(code, msg, HttpStatus.CONFLICT),
  validation: (msg: string, details?: unknown) => new AppError('VALIDATION_ERROR', msg, HttpStatus.BAD_REQUEST, details),
  rateLimited: (msg = 'تعداد درخواست‌ها بیش از حد مجاز است؛ کمی بعد تلاش کنید') =>
    new AppError('RATE_LIMITED', msg, HttpStatus.TOO_MANY_REQUESTS),
};
