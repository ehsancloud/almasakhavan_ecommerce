import { Injectable, Logger, Inject } from '@nestjs/common';
import { createCipheriv, createDecipheriv, createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { appendFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { loadEnv, type Env } from '../../config/env';
import { PrismaService } from '../../prisma/prisma.service';
import { renderSmsTemplate } from '../../common/domain';
import { AppError } from '../../common/errors';
import { HttpStatus } from '@nestjs/common';

// ---------- SMS (console dev adapter + generic HTTP adapter + Faraz SMS) ----------
export interface SmsProvider {
  send(mobile: string, text: string, templateKey?: string, vars?: Record<string, string | number>): Promise<{ ok: boolean; providerRef?: string }>;
}
@Injectable()
export class ConsoleSmsProvider implements SmsProvider {
  private readonly logger = new Logger('SMS:console');
  async send(mobile: string, text: string, templateKey?: string): Promise<{ ok: boolean }> {
    // OTP templates: SmsService emits the dashboard [dev SMS] line itself,
    // unconditionally (every provider), so don't log it twice here.
    if (templateKey !== 'otp' && templateKey !== 'admin-otp') {
      this.logger.log(`[dev SMS] to=${mobile} text=${text}`);
    }
    return { ok: true };
  }
}
@Injectable()
export class HttpSmsProvider implements SmsProvider {
  private readonly logger = new Logger('SMS:http');
  async send(mobile: string, text: string, templateKey?: string, vars?: Record<string, string | number>): Promise<{ ok: boolean; providerRef?: string }> {
    const env = loadEnv();
    if (!env.SMS_HTTP_URL) throw new Error('SMS_HTTP_URL is not configured');
    const res = await fetch(env.SMS_HTTP_URL, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(env.SMS_HTTP_API_KEY ? { authorization: `Bearer ${env.SMS_HTTP_API_KEY}` } : {}),
      },
      body: JSON.stringify({ to: mobile, text, sender: env.SMS_HTTP_SENDER, template: templateKey, vars }),
    });
    if (!res.ok) {
      this.logger.error(`SMS provider HTTP ${res.status} for template=${templateKey ?? '-'}`);
      return { ok: false };
    }
    const body = (await res.json().catch(() => ({}))) as { id?: string; messageId?: string };
    return { ok: true, providerRef: body.id ?? body.messageId };
  }
}

/** Normalize an Iranian mobile to 09xxxxxxxxx (Persian/Arabic digits, +98/0098/98 prefixes). */
export function normalizeIranMobile(input: string): string {
  const digits = String(input)
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[^0-9+]/g, '');
  let national = digits;
  if (national.startsWith('+98')) national = `0${national.slice(3)}`;
  else if (national.startsWith('0098')) national = `0${national.slice(4)}`;
  else if (national.startsWith('98') && national.length === 12) national = `0${national.slice(2)}`;
  else if (/^9\d{9}$/.test(national)) national = `0${national}`;
  if (!/^09\d{9}$/.test(national)) throw new Error('Invalid Iranian mobile number for SMS recipient');
  return national;
}

export interface FarazSmsConfig {
  apiKey?: string;
  lineNumber?: string;
  otpPatternCode?: string;
  baseUrl?: string;
  numberFormat?: 'english' | 'persian';
  timeoutMs?: number;
}

/**
 * Faraz SMS (فراز اس‌ام‌اس) — https://api.iranpayamak.com, Api-Key header.
 * OTP templates use the pattern endpoint when FARAZSMS_OTP_PATTERN_CODE is
 * configured (panel pattern must contain %code%); everything else, and OTPs
 * without a pattern, use the simple endpoint. Never logs the key or OTP.
 */
@Injectable()
export class FarazSmsProvider implements SmsProvider {
  private readonly logger = new Logger('SMS:faraz');
  constructor(
    private readonly config?: FarazSmsConfig,
    private readonly fetchFn: typeof fetch = fetch,
  ) {}
  private cfg(): Required<Omit<FarazSmsConfig, 'otpPatternCode'>> & Pick<FarazSmsConfig, 'otpPatternCode'> {
    const env = this.config ? null : loadEnv();
    const cfg = {
      apiKey: this.config?.apiKey ?? env?.FARAZSMS_API_KEY,
      lineNumber: this.config?.lineNumber ?? env?.FARAZSMS_LINE_NUMBER,
      otpPatternCode: this.config?.otpPatternCode ?? env?.FARAZSMS_OTP_PATTERN_CODE,
      baseUrl: (this.config?.baseUrl ?? env?.FARAZSMS_BASE_URL ?? 'https://api.iranpayamak.com').replace(/\/+$/, ''),
      numberFormat: this.config?.numberFormat ?? env?.FARAZSMS_NUMBER_FORMAT ?? 'english',
      timeoutMs: this.config?.timeoutMs ?? 10_000,
    };
    if (!cfg.apiKey) throw new Error('FARAZSMS_API_KEY is not configured (required when SMS_PROVIDER=faraz)');
    if (!cfg.lineNumber) throw new Error('FARAZSMS_LINE_NUMBER is not configured (required when SMS_PROVIDER=faraz)');
    return cfg as Required<Omit<FarazSmsConfig, 'otpPatternCode'>> & Pick<FarazSmsConfig, 'otpPatternCode'>;
  }
  async send(mobile: string, text: string, templateKey?: string, vars?: Record<string, string | number>): Promise<{ ok: boolean; providerRef?: string }> {
    const cfg = this.cfg();
    const recipient = normalizeIranMobile(mobile);
    const isOtp = (templateKey === 'otp' || templateKey === 'admin-otp') && vars?.code !== undefined && String(vars.code) !== '';
    const usePattern = isOtp && Boolean(cfg.otpPatternCode);
    const path = usePattern ? '/ws/v1/sms/pattern' : '/ws/v1/sms/simple';
    const body = usePattern
      ? {
          code: cfg.otpPatternCode,
          recipient,
          attributes: { code: String(vars?.code) },
          line_number: cfg.lineNumber,
          number_format: cfg.numberFormat,
        }
      : {
          text,
          recipients: [recipient],
          line_number: cfg.lineNumber,
          number_format: cfg.numberFormat,
        };
    let res: Response;
    try {
      res = await this.fetchFn(`${cfg.baseUrl}${path}`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json',
          'Api-Key': cfg.apiKey,
          'Idempotency-Key': randomUUID(),
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(cfg.timeoutMs),
      });
    } catch (e) {
      const reason = (e as Error).name === 'TimeoutError' ? `timed out after ${cfg.timeoutMs}ms` : 'network error';
      this.logger.error(`Faraz SMS ${reason} for template=${templateKey ?? '-'}`);
      throw new Error(`Faraz SMS send failed: ${reason}`);
    }
    const envelope = (await res.json().catch(() => null)) as {
      status?: string; message?: string; data?: { id?: string | number; status?: string };
    } | null;
    if (!res.ok || envelope?.status !== 'success') {
      // Provider message only — scrub key/OTP defensively before it can reach logs/SmsLog.
      let message = envelope?.message ?? `HTTP ${res.status}`;
      message = message.split(cfg.apiKey).join('***');
      if (vars?.code !== undefined && String(vars.code)) message = message.split(String(vars.code)).join('******');
      this.logger.error(`Faraz SMS rejected (HTTP ${res.status}) for template=${templateKey ?? '-'}: ${message.slice(0, 300)}`);
      throw new Error(`Faraz SMS send failed: ${message.slice(0, 300)}`);
    }
    return { ok: true, providerRef: envelope.data?.id !== undefined ? String(envelope.data.id) : undefined };
  }
}


export interface SmsSelection {
  /** Provider actually used for sends and recorded in SmsLog. */
  name: 'console' | 'http' | 'faraz';
  /** Faraz env vars still missing when SMS_PROVIDER=faraz (empty otherwise). */
  missingFarazConfig: string[];
}

/**
 * Resolve the active SMS provider. SMS_PROVIDER=faraz with the API key or
 * sender line not yet placed falls back to console (OTP codes keep printing
 * to the backend log / dashboard OTP tab) instead of breaking startup;
 * once both are set, Faraz becomes active on next restart.
 */
export function resolveSmsSelection(
  env: Pick<Env, 'SMS_PROVIDER' | 'FARAZSMS_API_KEY' | 'FARAZSMS_LINE_NUMBER'>,
): SmsSelection {
  if (env.SMS_PROVIDER === 'http') return { name: 'http', missingFarazConfig: [] };
  if (env.SMS_PROVIDER === 'faraz' || env.SMS_PROVIDER === 'farazsms') {
    const missingFarazConfig = [
      ...(!env.FARAZSMS_API_KEY ? ['FARAZSMS_API_KEY'] : []),
      ...(!env.FARAZSMS_LINE_NUMBER ? ['FARAZSMS_LINE_NUMBER'] : []),
    ];
    return missingFarazConfig.length
      ? { name: 'console', missingFarazConfig }
      : { name: 'faraz', missingFarazConfig };
  }
  return { name: 'console', missingFarazConfig: [] };
}

export function farazFallbackWarning(missingFarazConfig: string[]): string {
  return (
    `SMS_PROVIDER=faraz but ${missingFarazConfig.join(' and ')} not set — ` +
    'falling back to console SMS (OTP codes print to the backend log / dashboard OTP tab). ' +
    'Place the API key in admin SMS settings (or backend/.env) to enable Faraz SMS.'
  );
}

export type SmsProviderName = 'console' | 'http' | 'faraz';
export interface StoredSmsSettings {
  provider?: string | null;
  apiKeyEncrypted?: string | null;
  lineNumber?: string | null;
  otpPatternCode?: string | null;
  baseUrl?: string | null;
  numberFormat?: string | null;
}
export interface ResolvedSmsSettings {
  /** Provider selected in admin settings (or env when no DB row exists). */
  provider: SmsProviderName;
  /** Provider actually used: faraz without key/line falls back to console. */
  activeProvider: SmsProviderName;
  apiKey?: string;
  hasApiKey: boolean;
  lineNumber?: string;
  otpPatternCode?: string;
  baseUrl: string;
  numberFormat: 'english' | 'persian';
  missingFarazConfig: string[];
}
type SmsEnv = Pick<Env, 'SMS_PROVIDER' | 'FARAZSMS_API_KEY' | 'FARAZSMS_LINE_NUMBER' | 'FARAZSMS_OTP_PATTERN_CODE' | 'FARAZSMS_BASE_URL' | 'FARAZSMS_NUMBER_FORMAT'>;
function normalizeProviderName(raw?: string | null): SmsProviderName | undefined {
  if (raw === 'faraz' || raw === 'farazsms') return 'faraz';
  if (raw === 'http') return 'http';
  if (raw === 'console' || raw === 'mock') return 'console';
  return undefined;
}
/**
 * Runtime SMS settings: DB row (admin panel) wins per-field, env is the
 * fallback. The API key is decrypted server-side only; maskSmsSettings()
 * is the only shape allowed to leave the backend.
 */
export function mergeSmsSettings(
  stored: StoredSmsSettings | null,
  env: SmsEnv,
  decrypt: (payload: string) => string = decryptSecret,
): ResolvedSmsSettings {
  const provider = normalizeProviderName(stored?.provider) ?? normalizeProviderName(env.SMS_PROVIDER) ?? 'console';
  let apiKey: string | undefined;
  if (stored?.apiKeyEncrypted) {
    try { apiKey = decrypt(stored.apiKeyEncrypted) || undefined; } catch { apiKey = undefined; }
  }
  apiKey = apiKey ?? env.FARAZSMS_API_KEY;
  const lineNumber = stored?.lineNumber?.trim() || env.FARAZSMS_LINE_NUMBER;
  const missingFarazConfig = provider === 'faraz'
    ? [...(!apiKey ? ['FARAZSMS_API_KEY'] : []), ...(!lineNumber ? ['FARAZSMS_LINE_NUMBER'] : [])]
    : [];
  return {
    provider,
    activeProvider: missingFarazConfig.length ? 'console' : provider,
    apiKey,
    hasApiKey: Boolean(apiKey),
    lineNumber,
    otpPatternCode: stored?.otpPatternCode?.trim() || env.FARAZSMS_OTP_PATTERN_CODE,
    baseUrl: (stored?.baseUrl?.trim() || env.FARAZSMS_BASE_URL || 'https://api.iranpayamak.com').replace(/\/+$/, ''),
    numberFormat: stored?.numberFormat === 'persian' ? 'persian' : stored?.numberFormat === 'english' ? 'english' : env.FARAZSMS_NUMBER_FORMAT,
    missingFarazConfig,
  };
}
/** Public/admin shape: never carries the API key, only whether one is saved. */
export function maskSmsSettings(resolved: ResolvedSmsSettings) {
  return {
    provider: resolved.provider,
    activeProvider: resolved.activeProvider,
    hasApiKey: resolved.hasApiKey,
    apiKeyMasked: resolved.hasApiKey ? '••••••••' : null,
    lineNumber: resolved.lineNumber ?? null,
    otpPatternCode: resolved.otpPatternCode ?? null,
    baseUrl: resolved.baseUrl,
    numberFormat: resolved.numberFormat,
    missingFarazConfig: resolved.missingFarazConfig,
  };
}

@Injectable()
export class SmsService {
  private readonly logger = new Logger('SMS');
  private readonly console = new ConsoleSmsProvider();
  private readonly http = new HttpSmsProvider();
  private warnedFarazFallback = false;
  private settingsCache: { at: number; value: ResolvedSmsSettings } | null = null;
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}
  /** Drop the cached settings so an admin save applies without restart. */
  invalidateSmsSettingsCache(): void {
    this.settingsCache = null;
    this.warnedFarazFallback = false;
  }
  async resolvedSettings(): Promise<ResolvedSmsSettings> {
    if (this.settingsCache && Date.now() - this.settingsCache.at < 30_000) return this.settingsCache.value;
    const stored = await Promise.resolve(this.prisma.smsSetting?.findUnique({ where: { singletonKey: 'default' } })).catch(() => null);
    const value = mergeSmsSettings(stored, loadEnv());
    if (value.missingFarazConfig.length && !this.warnedFarazFallback) {
      this.warnedFarazFallback = true;
      this.logger.warn(farazFallbackWarning(value.missingFarazConfig));
    }
    this.settingsCache = { at: Date.now(), value };
    return value;
  }
  async getSettingsPublic() {
    return maskSmsSettings(await this.resolvedSettings());
  }
  async updateSettings(input: {
    provider: string; apiKey?: string; clearApiKey?: boolean;
    lineNumber?: string; otpPatternCode?: string; baseUrl?: string; numberFormat?: string;
  }) {
    const provider = normalizeProviderName(input.provider);
    if (!provider) throw new Error('ارائه‌دهنده پیامک معتبر نیست');
    const existing = await Promise.resolve(this.prisma.smsSetting?.findUnique({ where: { singletonKey: 'default' } })).catch(() => null);
    const apiKeyEncrypted = input.clearApiKey
      ? null
      : input.apiKey?.trim()
        ? encryptSecret(input.apiKey.trim())
        : existing?.apiKeyEncrypted ?? null;
    const data = {
      provider,
      apiKeyEncrypted,
      lineNumber: input.lineNumber?.trim() || null,
      otpPatternCode: input.otpPatternCode?.trim() || null,
      baseUrl: input.baseUrl?.trim() || null,
      numberFormat: input.numberFormat === 'persian' ? 'persian' : 'english',
    };
    await this.prisma.smsSetting.upsert({
      where: { singletonKey: 'default' },
      create: { singletonKey: 'default', ...data },
      update: data,
    });
    this.invalidateSmsSettingsCache();
    return this.getSettingsPublic();
  }
  private providerFor(settings: ResolvedSmsSettings): SmsProvider {
    if (settings.activeProvider === 'http') return this.http;
    if (settings.activeProvider === 'faraz') {
      return new FarazSmsProvider({
        apiKey: settings.apiKey,
        lineNumber: settings.lineNumber,
        otpPatternCode: settings.otpPatternCode,
        baseUrl: settings.baseUrl,
        numberFormat: settings.numberFormat,
      });
    }
    return this.console;
  }
  /** Record every send (console included) in SmsLog; OTP codes are masked. */
  private async record(input: {
    mobile: string; templateKey?: string; status: string; text: string;
    providerRef?: string; error?: string; vars?: Record<string, string | number>;
    providerName?: string;
  }): Promise<void> {
    let text = input.text;
    const code = input.vars?.code;
    if (code !== undefined && String(code)) text = text.split(String(code)).join('******');
    await this.prisma.smsLog.create({
      data: {
        mobile: input.mobile, templateKey: input.templateKey ?? null,
        provider: input.providerName ?? 'console', status: input.status, text,
        providerRef: input.providerRef ?? null, error: input.error ?? null,
      },
    }).catch(() => undefined); // logging must never break the send path
  }
  async sendTemplate(mobile: string, key: string, vars: Record<string, string | number>): Promise<boolean> {
    const template = await this.prisma.smsTemplate.findUnique({ where: { key } }).catch(() => null);
    const fallback: Record<string, string> = {
      otp: 'کد ورود شما به الماس اخوان: {code}',
      'admin-otp': 'کد ورود مدیریت الماس اخوان: {code}',
      'order-paid': 'سفارش {orderNumber} با موفقیت پرداخت شد. الماس اخوان',
      'order-shipped': 'سفارش {orderNumber} ارسال شد. الماس اخوان',
      'cheque-reminder': 'یادآوری: سررسید چک شما {dueDate} به مبلغ {amount} تومان است. الماس اخوان',
    };
    const body = template?.body ?? fallback[key] ?? '{code}';
    const text = renderSmsTemplate(body, vars);
    // Operator requirement: the OTP code ALWAYS shows in the dashboard OTP
    // tab, whatever the SMS condition — console fallback, Faraz success,
    // Faraz failure, mock. Emit the [dev SMS] line dashboard.py parses
    // BEFORE handing off to the provider, so a provider throw can never
    // hide the code (that lockout is exactly what happened in production:
    // logged out, no visible code, no way back into admin to fix SMS).
    // backend.log/dashboard are operator-only on the server; SmsLog stays
    // masked. Guarantee the parser's anchors (کد + the digits) even if an
    // admin-edited template dropped {code}.
    if ((key === 'otp' || key === 'admin-otp') && vars.code !== undefined && String(vars.code)) {
      const code = String(vars.code);
      let line = text;
      if (!line.includes(code)) line = `${line} کد: ${code}`;
      if (!line.includes('کد')) line = `کد ورود: ${line}`;
      const purpose = key === 'admin-otp' ? 'ADMIN_LOGIN' : 'CUSTOMER';
      const devLine = `[dev SMS] to=${mobile} text=${line.replace(/\s+/g, ' ').trim()} [purpose=${purpose}]`; // single-line: dashboard parses per log line
      this.logger.log(devLine);
      // Belt and braces: also append to a dedicated otp.log next to
      // backend.log. Dashboard reads it directly, so the code survives
      // logger config, pino wrapping, stdout redirection and log growth.
      try {
        const cwd = process.cwd();
        const dir = basename(cwd) === 'backend' ? join(cwd, '..') : cwd;
        appendFileSync(join(dir, 'otp.log'), `${new Date().toISOString()} ${devLine}\n`);
      } catch { /* dashboard file must never break OTP issuance */ }
    }
    const settings = await this.resolvedSettings();
    if (template && !template.enabled && key !== 'otp' && key !== 'admin-otp') {
      await this.record({ mobile, templateKey: key, status: 'SKIPPED_DISABLED', text, vars, providerName: settings.activeProvider });
      return false;
    }
    try {
      const result = await this.providerFor(settings).send(mobile, text, key, vars);
      await this.record({
        mobile, templateKey: key, status: result.ok ? 'SENT' : 'FAILED', text,
        providerRef: result.providerRef, vars, providerName: settings.activeProvider,
      });
      return result.ok;
    } catch (e) {
      await this.record({ mobile, templateKey: key, status: 'FAILED', text, error: (e as Error).message, vars, providerName: settings.activeProvider });
      throw e;
    }
  }
  async sendRaw(mobile: string, text: string): Promise<boolean> {
    const settings = await this.resolvedSettings();
    try {
      const result = await this.providerFor(settings).send(mobile, text);
      await this.record({ mobile, status: result.ok ? 'SENT' : 'FAILED', text, providerRef: result.providerRef, providerName: settings.activeProvider });
      return result.ok;
    } catch (e) {
      await this.record({ mobile, status: 'FAILED', text, error: (e as Error).message, providerName: settings.activeProvider });
      throw e;
    }
  }
}

// ---------- Payment gateway (Zarinpal + sandbox) ----------
export interface PaymentGateway {
  name: string;
  sandbox?: boolean;
  request(input: { amountToman: bigint; description: string; callbackUrl: string; mobile?: string; email?: string }):
    Promise<{ authority: string; redirectUrl: string }>;
  verify(input: { authority: string; amountToman: bigint }):
    Promise<{ ok: boolean; refId?: string; raw: unknown }>;
}
@Injectable()
export class SandboxGateway implements PaymentGateway {
  name = 'SANDBOX';
  sandbox = true;
  async request(input: { amountToman: bigint; callbackUrl: string }): Promise<{ authority: string; redirectUrl: string }> {
    const authority = `SANDBOX-${randomBytes(8).toString('hex')}`;
    const sep = input.callbackUrl.includes('?') ? '&' : '?';
    return { authority, redirectUrl: `${input.callbackUrl}${sep}Authority=${authority}&Status=OK` };
  }
  async verify(input: { authority: string }): Promise<{ ok: boolean; refId?: string; raw: unknown }> {
    const ok = input.authority.startsWith('SANDBOX-');
    return { ok, refId: ok ? `SB-${input.authority.slice(8, 16)}` : undefined, raw: { sandbox: true, authority: input.authority } };
  }
}
@Injectable()
export class ZarinpalGateway implements PaymentGateway {
  name = 'ZARINPAL';
  readonly sandbox: boolean;
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    sandbox?: boolean,
    private readonly fetchFn: typeof fetch = fetch,
  ) {
    // DB admin setting wins; env is only the fallback when no setting row exists.
    this.sandbox = sandbox ?? loadEnv().ZARINPAL_SANDBOX;
  }
  private async merchantId(): Promise<string> {
    const setting = await this.prisma.paymentSetting.findUnique({ where: { gateway: 'ZARINPAL' } }).catch(() => null);
    if (setting?.merchantIdEncrypted) return decryptSecret(setting.merchantIdEncrypted);
    const env = loadEnv();
    if (!env.ZARINPAL_MERCHANT_ID) throw new Error('Zarinpal merchant id is not configured (env or admin payment settings)');
    return env.ZARINPAL_MERCHANT_ID;
  }
  private base(): string {
    return this.sandbox ? 'https://sandbox.zarinpal.com' : 'https://payment.zarinpal.com';
  }
  async request(input: { amountToman: bigint; description: string; callbackUrl: string; mobile?: string; email?: string }):
    Promise<{ authority: string; redirectUrl: string }> {
    // Zarinpal v4 amounts are in Rial unless currency=IRT is sent; we send Toman explicitly.
    const res = await this.fetchFn(`${this.base()}/pg/v4/payment/request.json`, {
      signal: AbortSignal.timeout(10_000),
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        merchant_id: await this.merchantId(),
        amount: Number(input.amountToman),
        currency: 'IRT',
        description: input.description,
        callback_url: input.callbackUrl,
        metadata: { mobile: input.mobile, email: input.email },
      }),
    });
    const body = (await res.json()) as { data?: { code?: number; authority?: string }; errors?: unknown };
    if (body.data?.code !== 100 || !body.data?.authority) throw new Error(`Zarinpal request failed: ${JSON.stringify(body.errors ?? body)}`);
    return { authority: body.data.authority, redirectUrl: `${this.base()}/pg/StartPay/${body.data.authority}` };
  }
  async verify(input: { authority: string; amountToman: bigint }): Promise<{ ok: boolean; refId?: string; raw: unknown }> {
    const res = await this.fetchFn(`${this.base()}/pg/v4/payment/verify.json`, {
      signal: AbortSignal.timeout(10_000),
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        merchant_id: await this.merchantId(),
        // Zarinpal verify amount is ALWAYS Rial (no currency field on verify),
        // unlike request where currency=IRT makes the amount Toman.
        amount: Number(input.amountToman * 10n),
        authority: input.authority,
      }),
    });
    const body = (await res.json()) as { data?: { code?: number; ref_id?: number } };
    const code = body.data?.code;
    // 100 = verified now, 101 = already verified (idempotent callback)
    return { ok: code === 100 || code === 101, refId: body.data?.ref_id ? String(body.data.ref_id) : undefined, raw: body };
  }
}
@Injectable()
export class PaymentService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}
  async gateway(): Promise<PaymentGateway> {
    const env = loadEnv();
    const setting = await this.prisma.paymentSetting.findUnique({ where: { gateway: 'ZARINPAL' } }).catch(() => null);
    const sandbox = setting ? setting.sandbox : env.ZARINPAL_SANDBOX;
    const hasMerchant = Boolean(setting?.merchantIdEncrypted || env.ZARINPAL_MERCHANT_ID);
    if (!hasMerchant) {
      // Sandbox auto-approves payments for free — never on a real deployment.
      const realDomain = [env.FRONTEND_URL, env.PAYMENT_CALLBACK_URL].some((u) => {
        try { const h = new URL(u).hostname; return h !== 'localhost' && h !== '127.0.0.1'; } catch { return false; }
      });
      if (env.NODE_ENV === 'production' || realDomain) {
        throw new AppError(
          'PAYMENT_NOT_CONFIGURED',
          'درگاه پرداخت آنلاین هنوز پیکربندی نشده است؛ لطفاً بعداً تلاش کنید یا با فروشگاه تماس بگیرید.',
          HttpStatus.SERVICE_UNAVAILABLE,
        );
      }
      return new SandboxGateway();
    }
    return new ZarinpalGateway(this.prisma, sandbox);
  }
}

// ---------- Secret encryption at rest (AES-256-GCM) ----------
function secretKey(): Buffer {
  const raw = loadEnv().PAYMENT_SECRET_KEY;
  if (!raw) throw new Error('PAYMENT_SECRET_KEY is required to store payment secrets');
  const buf = /^[0-9a-fA-F]{64}$/.test(raw) ? Buffer.from(raw, 'hex') : Buffer.from(raw, 'base64');
  if (buf.length !== 32) throw new Error('PAYMENT_SECRET_KEY must be 32 bytes (64 hex chars or base64)');
  return buf;
}
export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', secretKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return [iv.toString('base64'), cipher.getAuthTag().toString('base64'), enc.toString('base64')].join('.');
}
export function decryptSecret(payload: string): string {
  const [ivB64, tagB64, dataB64] = payload.split('.');
  if (!ivB64 || !tagB64 || !dataB64) throw new Error('Invalid encrypted secret format');
  const decipher = createDecipheriv('aes-256-gcm', secretKey(), Buffer.from(ivB64, 'base64'));
  decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(dataB64, 'base64')), decipher.final()]).toString('utf8');
}
export function sha256(input: string): string {
  return createHash('sha256').update(input).digest('hex');
}
export function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a); const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}
