import { z } from 'zod';

// Load backend/.env explicitly. Previously this happened only as a side
// effect of importing the generated Prisma client; when that stopped,
// production start died with DATABASE_URL/JWT_ACCESS_SECRET Required
// even though .env was present. Real environment variables win:
// loadEnvFile does not overwrite already-set values.
try {
  process.loadEnvFile();
} catch {
  // No .env file (tests/CI inject real env vars) — validation below
  // reports anything genuinely missing.
}

const boolFromString = z
  .union([z.boolean(), z.string()])
  .transform((v) => (typeof v === 'boolean' ? v : ['1', 'true', 'yes'].includes(v.toLowerCase())));

const optionalNonEmpty = z.preprocess(
  (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
  z.string().trim().min(1).optional(),
);

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  HOST: z.string().default('0.0.0.0'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required (see .env.example)'),
  REDIS_URL: z.string().optional(),
  JWT_ACCESS_SECRET: z.string().min(16, 'JWT_ACCESS_SECRET must be at least 16 chars'),
  JWT_ACCESS_TTL: z.string().default('15m'),
  REFRESH_TTL_DAYS: z.coerce.number().int().positive().default(30),
  OTP_PEPPER: z.string().min(8).default('dev-otp-pepper-change-me'),
  OTP_TTL_SECONDS: z.coerce.number().int().positive().default(120),
  OTP_COOLDOWN_SECONDS: z.coerce.number().int().nonnegative().default(60),
  OTP_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
  CORS_ORIGINS: z.string().default('http://localhost:3000,http://localhost:5173'),
  COOKIE_SECURE: boolFromString.default(false),
  SMS_PROVIDER: z.enum(['console', 'http', 'faraz', 'farazsms']).default('console'),
  SMS_HTTP_URL: z.string().optional(),
  SMS_HTTP_API_KEY: z.string().optional(),
  SMS_HTTP_SENDER: z.string().optional(),
  // Faraz SMS (فراز اس‌ام‌اس). Empty key/line is accepted: SmsService
  // falls back to the console provider with a warning until both are set,
  // so SMS_PROVIDER=faraz can be configured before the key is placed.
  FARAZSMS_API_KEY: optionalNonEmpty,
  FARAZSMS_LINE_NUMBER: optionalNonEmpty,
  FARAZSMS_OTP_PATTERN_CODE: optionalNonEmpty,
  FARAZSMS_BASE_URL: z.string().url().default('https://api.iranpayamak.com'),
  FARAZSMS_NUMBER_FORMAT: z.enum(['english', 'persian']).default('english'),
  ZARINPAL_MERCHANT_ID: z.string().optional(),
  ZARINPAL_SANDBOX: boolFromString.default(true),
  PAYMENT_CALLBACK_URL: z.string().default('http://localhost:3000/api/v1/payments/callback'),
  FRONTEND_URL: z.string().default('http://localhost:3000'), // storefront origin; browser payment callback redirects here
  PAYMENT_SECRET_KEY: z.string().optional(), // 32-byte hex/base64 for AES-256-GCM at rest
  STORAGE_DRIVER: z.enum(['s3', 'local']).default('local'),
  S3_ENDPOINT: z.string().optional(),
  S3_REGION: z.string().default('us-east-1'),
  S3_BUCKET: z.string().default('almas-akhavan'),
  S3_ACCESS_KEY: z.string().optional(),
  S3_SECRET_KEY: z.string().optional(),
  S3_PUBLIC_URL: z.string().optional(),
  LOCAL_UPLOAD_DIR: z.string().default('uploads'),
  RESERVATION_TTL_MINUTES: z.coerce.number().int().positive().default(15),
  CHEQUE_REMINDER_DAYS: z.coerce.number().int().nonnegative().default(3),
  QUEUES_ENABLED: boolFromString.default(true),
  LOG_LEVEL: z.string().default('info'),
});

export type Env = z.infer<typeof envSchema>;

let cached: Env | undefined;
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  if (cached && source === process.env) return cached;
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid environment configuration: ${issues}. Copy .env.example to .env and fill it.`);
  }
  if (source === process.env) cached = parsed.data;
  return parsed.data;
}
export function corsOrigins(env: Env): string[] {
  return env.CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean);
}
