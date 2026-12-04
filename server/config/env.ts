import { config as loadDotenv } from 'dotenv';
import { z } from 'zod';

if (!process.env.VERCEL) {
  loadDotenv();
}

const emptyToUndefined = (val: unknown) => {
  if (typeof val === 'string' && val.trim() === '') {
    return undefined;
  }
  return val;
};

const optionalString = (fallback = '') =>
  z.preprocess(emptyToUndefined, z.string().optional().default(fallback).catch(fallback));

const optionalInt = (min: number, max: number, fallback: number) =>
  z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(min).max(max).default(fallback).catch(fallback),
  );

const booleanFromEnv = z
  .preprocess(emptyToUndefined, z.string().optional())
  .transform((val) => val === 'true' || val === '1')
  .catch(false);

const envSchema = z.object({
  NODE_ENV: z.preprocess(
    emptyToUndefined,
    z.enum(['development', 'test', 'production']).catch('production').default('development'),
  ),
  PORT: optionalInt(1, 65535, 3000),
  APP_URL: optionalString(''),
  API_CORS_ORIGINS: optionalString(''),
  TRUST_PROXY: booleanFromEnv,

  // PostgreSQL
  DATABASE_URL: z.preprocess(emptyToUndefined, z.string().optional().catch(undefined)),
  POSTGRES_HOST: optionalString('localhost'),
  POSTGRES_PORT: optionalInt(1, 65535, 5432),
  POSTGRES_DB: optionalString('fiveplay_scout'),
  POSTGRES_USER: optionalString('fiveplay_app'),
  POSTGRES_PASSWORD: optionalString(''),
  POSTGRES_SSL_MODE: z.preprocess(
    emptyToUndefined,
    z.enum(['disable', 'require', 'verify-full']).catch('require').default('disable'),
  ),
  DB_POOL_MIN: optionalInt(0, 50, 2),
  DB_POOL_MAX: optionalInt(1, 100, 20),

  // Redis (Local / Upstash TLS)
  REDIS_URL: z.preprocess(emptyToUndefined, z.string().optional().catch(undefined)),
  UPSTASH_REDIS_URL: z.preprocess(emptyToUndefined, z.string().optional().catch(undefined)),
  REDIS_HOST: optionalString('localhost'),
  REDIS_PORT: optionalInt(1, 65535, 6379),
  REDIS_PASSWORD: optionalString(''),
  REDIS_DB: optionalInt(0, 15, 0),
  REDIS_TLS_ENABLED: booleanFromEnv,

  // Firebase Admin
  FIREBASE_PROJECT_ID: optionalString(''),
  VITE_FIREBASE_PROJECT_ID: optionalString(''),
  ID_DO_PROJETO_VITE_FIREBASE: optionalString(''),
  VITE_FIREBASE_AUTH_DOMAIN: optionalString(''),
  FIREBASE_CLIENT_EMAIL: optionalString(''),
  FIREBASE_PRIVATE_KEY: optionalString(''),
  FIREBASE_CHECK_REVOKED_TOKENS: z
    .preprocess(emptyToUndefined, z.string().optional())
    .transform((val) => (val === undefined ? true : val !== 'false' && val !== '0'))
    .catch(true),
  BOOTSTRAP_ADMIN_EMAILS: optionalString(''),

  // Storage & LGPD
  STORAGE_PROVIDER: z.preprocess(
    emptyToUndefined,
    z.enum(['gcs', 's3']).catch('gcs').default('gcs'),
  ),
  STORAGE_BUCKET_PRIVATE: optionalString('5play-scout-private-docs'),
  STORAGE_SIGNED_URL_TTL_SECONDS: optionalInt(30, 900, 120),
  LGPD_CPF_ENCRYPTION_KEY: optionalString(''),
  LGPD_CPF_HMAC_KEY: optionalString(''),

  // Transactional E-mail (Resend optional server-side)
  RESEND_API_KEY: optionalString(''),
  MAIL_FROM: optionalString('5Play Sports Scout <onboarding@resend.dev>'),

  // Workers & Rate Limit
  BULLMQ_IMPORT_CONCURRENCY: optionalInt(1, 20, 2),
  BULLMQ_KPI_CONCURRENCY: optionalInt(1, 32, 4),
  ENABLE_EMBEDDED_WORKERS: booleanFromEnv,
  RATE_LIMIT_WINDOW_MS: optionalInt(1000, 3600000, 60000),
  RATE_LIMIT_MAX_REQUESTS: optionalInt(10, 10000, 120),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
}

export const env = parsed.success ? parsed.data : envSchema.parse({});

export function getBootstrapAdminEmails(): Set<string> {
  return new Set(
    env.BOOTSTRAP_ADMIN_EMAILS.split(',')
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean),
  );
}

export function getAllowedCorsOrigins(): string[] {
  const origins = new Set<string>();
  for (const item of env.API_CORS_ORIGINS.split(',')) {
    const trimmed = item.trim();
    if (trimmed) {
      origins.add(trimmed);
    }
  }
  if (env.APP_URL && !env.APP_URL.includes('MY_APP_URL')) {
    try {
      origins.add(new URL(env.APP_URL).origin);
    } catch {
      // Ignore malformed APP_URL placeholder
    }
  }
  if (env.NODE_ENV !== 'production') {
    origins.add(`http://localhost:${env.PORT}`);
    origins.add(`http://127.0.0.1:${env.PORT}`);
  }
  return Array.from(origins);
}
