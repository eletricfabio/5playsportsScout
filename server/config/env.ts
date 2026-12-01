import 'dotenv/config';
import { z } from 'zod';

const booleanFromEnv = z
  .string()
  .optional()
  .transform((val) => val === 'true' || val === '1');

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  APP_URL: z.string().optional().default(''),
  API_CORS_ORIGINS: z.string().optional().default(''),
  TRUST_PROXY: booleanFromEnv,

  // PostgreSQL
  DATABASE_URL: z.string().optional(),
  POSTGRES_HOST: z.string().default('localhost'),
  POSTGRES_PORT: z.coerce.number().int().default(5432),
  POSTGRES_DB: z.string().default('fiveplay_scout'),
  POSTGRES_USER: z.string().default('fiveplay_app'),
  POSTGRES_PASSWORD: z.string().optional().default(''),
  POSTGRES_SSL_MODE: z.enum(['disable', 'require', 'verify-full']).default('disable'),
  DB_POOL_MIN: z.coerce.number().int().min(0).default(2),
  DB_POOL_MAX: z.coerce.number().int().min(1).max(100).default(20),

  // Redis (Local / Upstash TLS)
  REDIS_URL: z.string().optional(),
  UPSTASH_REDIS_URL: z.string().optional(),
  REDIS_HOST: z.string().default('localhost'),
  REDIS_PORT: z.coerce.number().int().default(6379),
  REDIS_PASSWORD: z.string().optional().default(''),
  REDIS_DB: z.coerce.number().int().min(0).max(15).default(0),
  REDIS_TLS_ENABLED: booleanFromEnv,

  // Firebase Admin
  FIREBASE_PROJECT_ID: z.string().optional().default(''),
  VITE_FIREBASE_PROJECT_ID: z.string().optional().default(''),
  FIREBASE_CLIENT_EMAIL: z.string().optional().default(''),
  FIREBASE_PRIVATE_KEY: z.string().optional().default(''),
  FIREBASE_CHECK_REVOKED_TOKENS: z
    .string()
    .optional()
    .transform((val) => (val === undefined ? true : val !== 'false' && val !== '0')),
  BOOTSTRAP_ADMIN_EMAILS: z.string().optional().default(''),

  // Storage & LGPD
  STORAGE_PROVIDER: z.enum(['gcs', 's3']).default('gcs'),
  STORAGE_BUCKET_PRIVATE: z.string().default('5play-scout-private-docs'),
  STORAGE_SIGNED_URL_TTL_SECONDS: z.coerce.number().int().min(30).max(900).default(120),
  LGPD_CPF_ENCRYPTION_KEY: z.string().optional().default(''),
  LGPD_CPF_HMAC_KEY: z.string().optional().default(''),

  // Workers & Rate Limit
  BULLMQ_IMPORT_CONCURRENCY: z.coerce.number().int().min(1).max(20).default(2),
  BULLMQ_KPI_CONCURRENCY: z.coerce.number().int().min(1).max(32).default(4),
  ENABLE_EMBEDDED_WORKERS: booleanFromEnv,
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(60000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().min(10).default(120),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  throw new Error('Falha na validação das variáveis de ambiente.');
}

export const env = parsed.data;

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
