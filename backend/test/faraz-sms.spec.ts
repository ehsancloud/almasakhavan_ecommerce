import 'reflect-metadata';
import { describe, expect, it, vi } from 'vitest';
import { FarazSmsProvider, normalizeIranMobile, resolveSmsSelection, farazFallbackWarning } from '../src/modules/core/adapters';
import { loadEnv } from '../src/config/env';

const baseConfig = {
  apiKey: 'test-key-not-real',
  lineNumber: '5000',
  baseUrl: 'https://api.iranpayamak.com',
  numberFormat: 'english' as const,
};

function okFetch(capture: { url?: string; init?: RequestInit }) {
  return vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    capture.url = String(url);
    capture.init = init;
    return new Response(
      JSON.stringify({ status: 'success', message: 'ok', data: { id: 98765, type: 'pattern', status: 'in-queue' } }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  }) as unknown as typeof fetch;
}

describe('Faraz SMS provider', () => {
  it('normalizes Iranian mobiles to 09xxxxxxxxx', () => {
    expect(normalizeIranMobile('09123456789')).toBe('09123456789');
    expect(normalizeIranMobile('+98 912 345 6789')).toBe('09123456789');
    expect(normalizeIranMobile('00989123456789')).toBe('09123456789');
    expect(normalizeIranMobile('989123456789')).toBe('09123456789');
    expect(normalizeIranMobile('۰۹۱۲۳۴۵۶۷۸۹')).toBe('09123456789');
    expect(normalizeIranMobile('9123456789')).toBe('09123456789');
    expect(() => normalizeIranMobile('12345')).toThrow(/Invalid Iranian mobile/);
  });

  it('OTP with pattern code uses the pattern endpoint', async () => {
    const capture: { url?: string; init?: RequestInit } = {};
    const provider = new FarazSmsProvider({ ...baseConfig, otpPatternCode: 'pat-1' }, okFetch(capture));
    const result = await provider.send('+989123456789', 'کد ورود شما: 123456', 'otp', { code: '123456' });
    expect(result).toEqual({ ok: true, providerRef: '98765' });
    expect(capture.url).toBe('https://api.iranpayamak.com/ws/v1/sms/pattern');
    const headers = capture.init?.headers as Record<string, string>;
    expect(headers['Api-Key']).toBe('test-key-not-real');
    expect(headers['Idempotency-Key']).toMatch(/^[0-9a-f-]{36}$/);
    expect(JSON.parse(String(capture.init?.body))).toEqual({
      code: 'pat-1',
      recipient: '09123456789',
      attributes: { code: '123456' },
      line_number: '5000',
      number_format: 'english',
    });
  });

  it('OTP without pattern code and non-OTP use the simple endpoint', async () => {
    const capture: { url?: string; init?: RequestInit } = {};
    const provider = new FarazSmsProvider(baseConfig, okFetch(capture));
    await provider.send('09123456789', 'کد ورود شما: 123456', 'admin-otp', { code: '123456' });
    expect(capture.url).toBe('https://api.iranpayamak.com/ws/v1/sms/simple');
    expect(JSON.parse(String(capture.init?.body))).toMatchObject({
      text: 'کد ورود شما: 123456',
      recipients: ['09123456789'],
      line_number: '5000',
      number_format: 'english',
    });

    const capture2: { url?: string; init?: RequestInit } = {};
    const withPattern = new FarazSmsProvider({ ...baseConfig, otpPatternCode: 'pat-1' }, okFetch(capture2));
    await withPattern.send('09123456789', 'سفارش شما ارسال شد', 'order-shipped', { orderNumber: '10001' });
    expect(capture2.url).toBe('https://api.iranpayamak.com/ws/v1/sms/simple');
  });

  it('error envelope throws with provider message, scrubbed of key and OTP', async () => {
    const fetchFn = vi.fn(async () => new Response(
      JSON.stringify({ status: 'error', message: 'bad key test-key-not-real code 123456', data: null }),
      { status: 422, headers: { 'content-type': 'application/json' } },
    )) as unknown as typeof fetch;
    const provider = new FarazSmsProvider({ ...baseConfig, otpPatternCode: 'pat-1' }, fetchFn);
    await expect(provider.send('09123456789', 'x', 'otp', { code: '123456' }))
      .rejects.toThrow(/Faraz SMS send failed: bad key \*\*\* code \*\*\*\*\*\*/);
  });

  it('missing config throws a clear error', async () => {
    const noKey = new FarazSmsProvider({ lineNumber: '5000' }, okFetch({}));
    await expect(noKey.send('09123456789', 'x')).rejects.toThrow(/FARAZSMS_API_KEY is not configured/);
    const noLine = new FarazSmsProvider({ apiKey: 'k' }, okFetch({}));
    await expect(noLine.send('09123456789', 'x')).rejects.toThrow(/FARAZSMS_LINE_NUMBER is not configured/);
  });

  it('env accepts faraz before key/line are placed (empty treated as unset)', () => {
    const minimal = {
      DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
      JWT_ACCESS_SECRET: 'x'.repeat(32),
    } as NodeJS.ProcessEnv;
    const pending = loadEnv({ ...minimal, SMS_PROVIDER: 'faraz', FARAZSMS_API_KEY: '', FARAZSMS_LINE_NUMBER: '  ' });
    expect(pending.SMS_PROVIDER).toBe('faraz');
    expect(pending.FARAZSMS_API_KEY).toBeUndefined();
    expect(pending.FARAZSMS_LINE_NUMBER).toBeUndefined();
    const env = loadEnv({
      ...minimal, SMS_PROVIDER: 'farazsms', FARAZSMS_API_KEY: 'k', FARAZSMS_LINE_NUMBER: '5000',
    });
    expect(env.SMS_PROVIDER).toBe('farazsms');
    expect(env.FARAZSMS_BASE_URL).toBe('https://api.iranpayamak.com');
    expect(env.FARAZSMS_NUMBER_FORMAT).toBe('english');
    // console stays valid without any Faraz config
    expect(loadEnv({ ...minimal, SMS_PROVIDER: 'console' }).SMS_PROVIDER).toBe('console');
  });
  it('selection falls back to console until key+line are placed, then faraz', () => {
    expect(resolveSmsSelection({ SMS_PROVIDER: 'faraz' })).toEqual({
      name: 'console',
      missingFarazConfig: ['FARAZSMS_API_KEY', 'FARAZSMS_LINE_NUMBER'],
    });
    expect(resolveSmsSelection({ SMS_PROVIDER: 'farazsms', FARAZSMS_API_KEY: 'k' })).toEqual({
      name: 'console',
      missingFarazConfig: ['FARAZSMS_LINE_NUMBER'],
    });
    expect(resolveSmsSelection({ SMS_PROVIDER: 'faraz', FARAZSMS_LINE_NUMBER: '5000' })).toEqual({
      name: 'console',
      missingFarazConfig: ['FARAZSMS_API_KEY'],
    });
    expect(resolveSmsSelection({
      SMS_PROVIDER: 'faraz', FARAZSMS_API_KEY: 'k', FARAZSMS_LINE_NUMBER: '5000',
    })).toEqual({ name: 'faraz', missingFarazConfig: [] });
    expect(resolveSmsSelection({ SMS_PROVIDER: 'console' }).name).toBe('console');
    expect(resolveSmsSelection({ SMS_PROVIDER: 'http' }).name).toBe('http');
    const warning = farazFallbackWarning(['FARAZSMS_API_KEY', 'FARAZSMS_LINE_NUMBER']);
    expect(warning).toContain('FARAZSMS_API_KEY and FARAZSMS_LINE_NUMBER not set');
    expect(warning).toContain('falling back to console SMS');
    expect(warning).toContain('dashboard OTP tab');
  });
});

import { mergeSmsSettings, maskSmsSettings, SmsService } from '../src/modules/core/adapters';

describe('runtime SMS settings (admin DB row over env)', () => {
  const env = {
    SMS_PROVIDER: 'faraz' as const,
    FARAZSMS_LINE_NUMBER: '90008361',
    FARAZSMS_OTP_PATTERN_CODE: 'ybLWi0mcW8',
    FARAZSMS_BASE_URL: 'https://api.iranpayamak.com',
    FARAZSMS_NUMBER_FORMAT: 'english' as const,
  };
  it('no DB row: env preset shows faraz awaiting key, console active', () => {
    const resolved = mergeSmsSettings(null, env);
    expect(resolved.provider).toBe('faraz');
    expect(resolved.activeProvider).toBe('console');
    expect(resolved.hasApiKey).toBe(false);
    expect(resolved.lineNumber).toBe('90008361');
    expect(resolved.otpPatternCode).toBe('ybLWi0mcW8');
    expect(maskSmsSettings(resolved)).not.toHaveProperty('apiKey');
  });
  it('DB row wins per-field; stored key decrypts server-side, masked outside', () => {
    const resolved = mergeSmsSettings(
      { provider: 'faraz', apiKeyEncrypted: 'enc', lineNumber: '5000', otpPatternCode: 'pat-x', numberFormat: 'persian' },
      env,
      () => 'secret-key-value',
    );
    expect(resolved.activeProvider).toBe('faraz');
    expect(resolved.lineNumber).toBe('5000');
    expect(resolved.numberFormat).toBe('persian');
    const masked = maskSmsSettings(resolved);
    expect(masked.hasApiKey).toBe(true);
    expect(JSON.stringify(masked)).not.toContain('secret-key-value');
  });
  it('admin can switch back to console; bad stored key falls back safely', () => {
    expect(mergeSmsSettings({ provider: 'console' }, env).activeProvider).toBe('console');
    const bad = mergeSmsSettings({ provider: 'faraz', apiKeyEncrypted: 'broken' }, env, () => { throw new Error('bad'); });
    expect(bad.activeProvider).toBe('console');
    expect(bad.hasApiKey).toBe(false);
  });
  it('cache invalidates on updateSettings so saves apply without restart', async () => {
    process.env.PAYMENT_SECRET_KEY = 'a'.repeat(64);
    process.env.SMS_PROVIDER = 'faraz';
    delete process.env.FARAZSMS_API_KEY;
    process.env.FARAZSMS_LINE_NUMBER = '90008361';
    let row: Record<string, unknown> | null = null;
    const prisma = {
      smsSetting: {
        findUnique: vi.fn(async () => row),
        upsert: vi.fn(async ({ create }: { create: Record<string, unknown> }) => { row = { ...create }; return row; }),
      },
      smsLog: { create: vi.fn(async () => ({})) },
      smsTemplate: { findUnique: vi.fn(async () => null) },
    };
    const service = new SmsService(prisma as never);
    const before = await service.getSettingsPublic();
    expect(before.hasApiKey).toBe(false);
    const after = await service.updateSettings({
      provider: 'faraz', apiKey: 'placed-key', lineNumber: '90008361', otpPatternCode: 'ybLWi0mcW8',
    });
    expect(after.hasApiKey).toBe(true);
    expect(after.activeProvider).toBe('faraz');
    expect(JSON.stringify(after)).not.toContain('placed-key');
    expect(String(row?.apiKeyEncrypted)).not.toContain('placed-key');
    // empty apiKey on next save keeps the stored key
    const kept = await service.updateSettings({ provider: 'faraz', apiKey: '', lineNumber: '90008361' });
    expect(kept.hasApiKey).toBe(true);
  });
});

import { Logger } from '@nestjs/common';

describe('OTP code always reaches the dashboard log line', () => {
  const mkService = async () => {
    process.env.PAYMENT_SECRET_KEY = 'a'.repeat(64);
    let row: Record<string, unknown> | null = null;
    const prisma = {
      smsSetting: {
        findUnique: vi.fn(async () => row),
        upsert: vi.fn(async ({ create }: { create: Record<string, unknown> }) => { row = { ...create }; return row; }),
      },
      smsLog: { create: vi.fn(async () => ({})) },
      smsTemplate: { findUnique: vi.fn(async () => null) },
    };
    const service = new SmsService(prisma as never);
    // Faraz fully configured (key placed) — NOT console fallback.
    await service.updateSettings({ provider: 'faraz', apiKey: 'placed-key', lineNumber: '90008361', otpPatternCode: 'pat-1' });
    return service;
  };

  it('faraz success: [dev SMS] line with code + purpose still emitted', async () => {
    const service = await mkService();
    const logSpy = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ status: 'success', data: { id: 1 } }), { status: 200 }),
    );
    try {
      await expect(service.sendTemplate('09123456789', 'admin-otp', { code: '654321' })).resolves.toBe(true);
      const lines = logSpy.mock.calls.map((c) => String(c[0]));
      expect(lines.some((l) => l.includes('[dev SMS] to=09123456789') && l.includes('654321') && l.includes('[purpose=ADMIN_LOGIN]'))).toBe(true);
    } finally { logSpy.mockRestore(); fetchSpy.mockRestore(); }
  });

  it('faraz failure: code line emitted before the throw', async () => {
    const service = await mkService();
    const logSpy = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('network down'));
    try {
      await expect(service.sendTemplate('09123456789', 'otp', { code: '111222' })).rejects.toThrow(/Faraz SMS/);
      const lines = logSpy.mock.calls.map((c) => String(c[0]));
      expect(lines.some((l) => l.includes('[dev SMS] to=09123456789') && l.includes('111222') && l.includes('[purpose=CUSTOMER]'))).toBe(true);
    } finally { logSpy.mockRestore(); fetchSpy.mockRestore(); }
  });
});
