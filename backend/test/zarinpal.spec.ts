import 'reflect-metadata';
import { describe, expect, it, vi } from 'vitest';
import { PaymentService, SandboxGateway, ZarinpalGateway, encryptSecret } from '../src/modules/core/adapters';
import type { PrismaService } from '../src/prisma/prisma.service';

function prismaWithSetting(setting: Record<string, unknown> | null): PrismaService {
  return {
    paymentSetting: { findUnique: async () => setting },
  } as unknown as PrismaService;
}

function captureFetch(responseBody: unknown, capture: { url?: string; body?: Record<string, unknown> }) {
  return vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    capture.url = String(url);
    capture.body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    return new Response(JSON.stringify(responseBody), {
      status: 200, headers: { 'content-type': 'application/json' },
    });
  }) as unknown as typeof fetch;
}

const merchantSetting = () => ({
  gateway: 'ZARINPAL',
  merchantIdEncrypted: encryptSecret('test-merchant-id'),
  sandbox: false,
  onlinePaymentEnabled: true,
});

describe('Zarinpal gateway amounts', () => {
  it('request sends Toman with currency IRT', async () => {
    const capture: { url?: string; body?: Record<string, unknown> } = {};
    const gw = new ZarinpalGateway(
      prismaWithSetting(merchantSetting()), false,
      captureFetch({ data: { code: 100, authority: 'A0001' } }, capture),
    );
    const req = await gw.request({
      amountToman: 250_000n, description: 'test', callbackUrl: 'https://example.ir/cb',
    });
    expect(capture.url).toBe('https://payment.zarinpal.com/pg/v4/payment/request.json');
    expect(capture.body?.amount).toBe(250_000);
    expect(capture.body?.currency).toBe('IRT');
    expect(req.redirectUrl).toBe('https://payment.zarinpal.com/pg/StartPay/A0001');
  });

  it('verify sends Rial (Toman x10) with no currency field', async () => {
    const capture: { url?: string; body?: Record<string, unknown> } = {};
    const gw = new ZarinpalGateway(
      prismaWithSetting(merchantSetting()), false,
      captureFetch({ data: { code: 100, ref_id: 123 } }, capture),
    );
    const verified = await gw.verify({ authority: 'A0001', amountToman: 250_000n });
    expect(capture.url).toBe('https://payment.zarinpal.com/pg/v4/payment/verify.json');
    expect(capture.body?.amount).toBe(2_500_000);
    expect(capture.body).not.toHaveProperty('currency');
    expect(verified.ok).toBe(true);
  });

  it('request rejects non-100 codes even with an authority', async () => {
    const gw = new ZarinpalGateway(
      prismaWithSetting(merchantSetting()), true,
      captureFetch({ data: { code: -9, authority: 'A0001' } }, {}),
    );
    await expect(gw.request({
      amountToman: 1000n, description: 't', callbackUrl: 'https://example.ir/cb',
    })).rejects.toThrow(/Zarinpal request failed/);
  });

  it('DB sandbox=false overrides env sandbox=true', async () => {
    const svc = new PaymentService(prismaWithSetting(merchantSetting()));
    const gw = await svc.gateway();
    expect(gw).toBeInstanceOf(ZarinpalGateway);
    expect(gw.sandbox).toBe(false);
  });

  it('no merchant in test/dev still returns the auto-approve sandbox gateway', async () => {
    const svc = new PaymentService(prismaWithSetting(null));
    const gw = await svc.gateway();
    expect(gw).toBeInstanceOf(SandboxGateway);
  });
});
