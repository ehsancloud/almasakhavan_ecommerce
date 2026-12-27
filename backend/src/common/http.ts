import { ArgumentsHost, CallHandler, Catch, ExecutionContext, ExceptionFilter, HttpException,
  HttpStatus, Injectable, NestInterceptor, PipeTransform, ArgumentMetadata, Inject } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, map } from 'rxjs';
import { ZodError, ZodType } from 'zod';
import { randomUUID } from 'node:crypto';
import { AppError, err } from './errors';

export const RAW_RESPONSE_KEY = 'rawResponse';
export const RawResponse = (): MethodDecorator & ClassDecorator =>
  ((target: object, _key?: string | symbol, descriptor?: PropertyDescriptor) => {
    if (descriptor) Reflect.defineMetadata(RAW_RESPONSE_KEY, true, descriptor.value as object);
    else Reflect.defineMetadata(RAW_RESPONSE_KEY, true, target);
    return descriptor;
  }) as MethodDecorator & ClassDecorator;

/** Serialize BigInt money as JSON numbers recursively. */
export function serializeBigInt(value: unknown): unknown {
  if (typeof value === 'bigint') return Number(value);
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(serializeBigInt);
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) out[k] = serializeBigInt(v);
    return out;
  }
  return value;
}

export interface Paged<T> { items: T[]; meta: { page: number; limit: number; total: number; totalPages: number } }

@Injectable()
export class EnvelopeInterceptor implements NestInterceptor {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}
  intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    const raw = this.reflector.get<boolean>(RAW_RESPONSE_KEY, ctx.getHandler());
    return next.handle().pipe(
      map((data: unknown) => {
        if (raw) return data;
        const serialized = serializeBigInt(data);
        if (
          serialized && typeof serialized === 'object' && !Array.isArray(serialized) &&
          'items' in (serialized as Record<string, unknown>) && 'meta' in (serialized as Record<string, unknown>)
        ) {
          const paged = serialized as Paged<unknown>;
          return { success: true, data: paged.items, message: 'موفق', meta: paged.meta };
        }
        return { success: true, data: serialized ?? null, message: 'موفق', meta: null };
      }),
    );
  }
}

interface FastifyLikeReply {
  status: (code: number) => FastifyLikeReply;
  send: (body: unknown) => void;
  header: (k: string, v: string) => void;
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const reply = ctx.getResponse<FastifyLikeReply>();
    const request = ctx.getRequest<{ id?: string; headers?: Record<string, string> }>();
    const requestId = request.id ?? request.headers?.['x-request-id'] ?? randomUUID();
    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = 'INTERNAL_ERROR';
    let message = 'خطای داخلی سرور رخ داد';
    let details: unknown;
    if (exception instanceof AppError) {
      status = exception.getStatus();
      code = exception.code;
      const body = exception.getResponse() as { message: string; details?: unknown };
      message = body.message;
      details = body.details;
    } else if (exception instanceof ZodError) {
      status = HttpStatus.BAD_REQUEST;
      code = 'VALIDATION_ERROR';
      message = 'اطلاعات ورودی معتبر نیست';
      details = exception.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();
      if (typeof body === 'object' && body !== null) {
        const b = body as Record<string, unknown>;
        code = typeof b.code === 'string' ? b.code : status === 401 ? 'UNAUTHORIZED' : status === 403 ? 'FORBIDDEN' : status === 404 ? 'NOT_FOUND' : 'HTTP_ERROR';
        message = typeof b.message === 'string' ? b.message : message;
        details = b.details;
      } else {
        message = String(body);
      }
    } else if (
      exception instanceof Error &&
      (exception as { code?: unknown }).code === 'P2002'
    ) {
      // Prisma unique-constraint violation (e.g. variant SKU race): a
      // client conflict with a clear message, never a bare 500.
      const target = (exception as { meta?: { target?: unknown } }).meta?.target;
      const fields = Array.isArray(target) ? target.map(String) : [String(target ?? '')];
      status = HttpStatus.CONFLICT;
      code = fields.includes('sku') ? 'SKU_DUPLICATE' : 'CONFLICT';
      message = fields.includes('sku')
        ? 'کد SKU قبلاً برای محصول دیگری استفاده شده است؛ کد دیگری انتخاب کنید'
        : fields.includes('slug')
          ? 'این نامک قبلاً استفاده شده است؛ نامک دیگری انتخاب کنید'
          : 'این مقدار قبلاً ثبت شده است و نمی‌تواند تکراری باشد';
      details = { fields };
    } else if (exception instanceof Error && /موجودی|مبلغ|کد تخفیف/.test(exception.message)) {
      status = HttpStatus.BAD_REQUEST;
      code = 'BUSINESS_RULE';
      message = exception.message;
    }
    if (status >= 500) console.error(`[${requestId}]`, exception);
    reply.header('x-request-id', String(requestId));
    // Envelope per spec + top-level duplicates the companion frontend client reads
    // ({code,message,field_errors,request_id}) so it works without unwrapping errors.
    const fieldErrors: Record<string, string[]> = {};
    if (Array.isArray(details)) {
      for (const d of details as Array<{ path?: string; message?: string }>) {
        if (d.path) (fieldErrors[d.path] ??= []).push(d.message ?? message);
      }
    }
    reply.status(status).send({
      success: false,
      error: { code, message, details: details ?? null },
      code, message, field_errors: fieldErrors, request_id: String(requestId),
      meta: { requestId },
    });
  }
}

@Injectable()
export class ZodPipe<T> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: ZodType<T>) {}
  transform(value: unknown, _meta: ArgumentMetadata): T {
    const result = this.schema.safeParse(value ?? {});
    if (!result.success) throw result.error;
    return result.data;
  }
}
export const zodBody = <T>(schema: ZodType<T>): ZodPipe<T> => new ZodPipe(schema);

/**
 * Fastify's default JSON parser 400s on an empty body sent with
 * `Content-Type: application/json` (deep-test #4: every DELETE from clients
 * that set the header globally). Treat empty/whitespace as {} and report
 * malformed JSON as a clean VALIDATION_ERROR instead of INTERNAL_ERROR.
 * Must be registered before app.init()/listen (useBodyParser marks Nest's
 * parsers as registered, so urlencoded is registered here too — the payment
 * callback posts form data).
 */
export function registerBodyParsers(app: {
  useBodyParser: (type: string, options: Record<string, unknown>,
    parser: (req: object, body: Buffer, done: (err: Error | null, value?: unknown) => void) => void) => unknown;
}): void {
  app.useBodyParser('application/json', {}, (_req, body, done) => {
    const text = body.toString('utf8').trim();
    if (!text) { done(null, {}); return; }
    try { done(null, JSON.parse(text) as unknown); }
    catch { done(err.validation('بدنه JSON معتبر نیست')); }
  });
  app.useBodyParser('application/x-www-form-urlencoded', {}, (_req, body, done) => {
    done(null, Object.fromEntries(new URLSearchParams(body.toString('utf8'))));
  });
}
