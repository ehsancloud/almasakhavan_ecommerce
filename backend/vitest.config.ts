import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.spec.ts'],
    environment: 'node',
    testTimeout: 30000,
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: 'postgresql://almas:almas@localhost:5432/almas_test',
      JWT_ACCESS_SECRET: 'test-secret-at-least-16-chars',
      OTP_PEPPER: 'test-otp-pepper',
      OTP_COOLDOWN_SECONDS: '0',
      SMS_PROVIDER: 'console',
      ZARINPAL_SANDBOX: 'true',
      QUEUES_ENABLED: 'false',
      PAYMENT_SECRET_KEY: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      LOG_LEVEL: 'silent',
    },
  },
});
