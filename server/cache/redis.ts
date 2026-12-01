import type { ConnectionOptions } from 'bullmq';
import { Redis, type RedisOptions } from 'ioredis';
import { env } from '../config/env.ts';

let redisClientInstance: Redis | null = null;
let redisCooldownUntil = 0;
let hasLoggedOfflineWarning = false;

const REDIS_COOLDOWN_MS = 30_000;

function stripQuotes(raw: string | undefined): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

export function getEffectiveRedisUrl(): string | null {
  const candidate = stripQuotes(env.REDIS_URL) || stripQuotes(env.UPSTASH_REDIS_URL);
  if (!candidate || candidate.includes('CHANGE_ME') || candidate.includes('YOUR_UPSTASH')) {
    return null;
  }
  return candidate;
}

function getSanitizedRedisTarget(): string {
  const urlStr = getEffectiveRedisUrl();
  if (urlStr) {
    try {
      const parsed = new URL(urlStr);
      return `${parsed.hostname}:${parsed.port || '6379'}`;
    } catch {
      return 'REDIS_URL (inválida)';
    }
  }
  return `${env.REDIS_HOST}:${env.REDIS_PORT}`;
}

function buildUrlRedisOptions(urlStr: string, forBullMq: boolean): RedisOptions {
  const parsed = new URL(urlStr);
  const useTls = parsed.protocol === 'rediss:' || env.REDIS_TLS_ENABLED;
  const dbIndex =
    parsed.pathname && parsed.pathname.length > 1 ? Number(parsed.pathname.slice(1)) : 0;

  const options: RedisOptions = {
    host: parsed.hostname,
    port: Number(parsed.port || 6379),
    username: parsed.username ? decodeURIComponent(parsed.username) : undefined,
    password: parsed.password ? decodeURIComponent(parsed.password) : undefined,
    ...(dbIndex > 0 ? { db: dbIndex } : {}),
    connectTimeout: 8_000,
    enableReadyCheck: false,
    maxRetriesPerRequest: forBullMq ? null : 1,
    ...(useTls
      ? {
          tls: {
            rejectUnauthorized: true,
            servername: parsed.hostname,
          },
        }
      : {}),
  };

  if (!forBullMq) {
    options.lazyConnect = true;
    options.retryStrategy = (times: number) => {
      if (times >= 2) {
        redisCooldownUntil = Date.now() + REDIS_COOLDOWN_MS;
        return null;
      }
      return 200;
    };
  } else {
    options.retryStrategy = (times: number) => Math.min(times * 500, 10_000);
  }

  return options;
}

function buildBaseRedisOptions(forBullMq = false): RedisOptions {
  const options: RedisOptions = {
    host: env.REDIS_HOST,
    port: env.REDIS_PORT,
    db: env.REDIS_DB,
    lazyConnect: true,
    enableReadyCheck: false,
    connectTimeout: 8_000,
    maxRetriesPerRequest: forBullMq ? null : 1,
    retryStrategy: (times: number) => {
      if (forBullMq) {
        return Math.min(times * 500, 10_000);
      }
      // Stop infinite background reconnect loops when Redis is offline in preview/dev
      if (times >= 2) {
        redisCooldownUntil = Date.now() + REDIS_COOLDOWN_MS;
        return null;
      }
      return 200;
    },
  };

  if (env.REDIS_PASSWORD && !env.REDIS_PASSWORD.includes('CHANGE_ME')) {
    options.password = env.REDIS_PASSWORD;
  }

  if (env.REDIS_TLS_ENABLED) {
    options.tls = { rejectUnauthorized: true, servername: env.REDIS_HOST };
  }

  return options;
}

export function getBullMqConnectionOptions(): ConnectionOptions {
  const urlStr = getEffectiveRedisUrl();
  if (urlStr) {
    const opts = buildUrlRedisOptions(urlStr, true);
    return {
      host: opts.host,
      port: opts.port,
      username: opts.username,
      password: opts.password,
      ...(opts.db ? { db: opts.db } : {}),
      maxRetriesPerRequest: null,
      enableReadyCheck: false,
      ...(opts.tls ? { tls: opts.tls } : {}),
    };
  }
  const base = buildBaseRedisOptions(true);
  return {
    host: base.host,
    port: base.port,
    password: base.password,
    db: base.db,
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    ...(base.tls ? { tls: base.tls } : {}),
  };
}

export function getRedisClient(): Redis {
  if (redisClientInstance && redisClientInstance.status === 'end') {
    redisClientInstance = null;
  }

  if (!redisClientInstance) {
    const urlStr = getEffectiveRedisUrl();
    if (urlStr) {
      redisClientInstance = new Redis(buildUrlRedisOptions(urlStr, false));
    } else {
      redisClientInstance = new Redis(buildBaseRedisOptions(false));
    }

    redisClientInstance.on('ready', () => {
      redisCooldownUntil = 0;
      hasLoggedOfflineWarning = false;
    });

    redisClientInstance.on('error', (err) => {
      const code = (err as NodeJS.ErrnoException).code;
      const isNetworkOrAuthFailure =
        code === 'ECONNREFUSED' ||
        code === 'ENOTFOUND' ||
        code === 'ETIMEDOUT' ||
        code === 'EAI_AGAIN' ||
        code === 'ECONNRESET' ||
        err.message.includes('ECONNREFUSED') ||
        err.message.includes('WRONGPASS') ||
        err.message.includes('NOAUTH');

      if (isNetworkOrAuthFailure) {
        redisCooldownUntil = Date.now() + REDIS_COOLDOWN_MS;
        if (!hasLoggedOfflineWarning) {
          hasLoggedOfflineWarning = true;
          console.warn(
            `[Redis] Indisponível em ${getSanitizedRedisTarget()} (${err.message}) — operando em modo degradado até reconexão.`,
          );
        }
        return;
      }
      console.warn('[Redis]', err.message);
    });
  }
  return redisClientInstance;
}

export async function ensureRedisConnected(): Promise<Redis> {
  if (
    Boolean(process.env.VERCEL) &&
    !getEffectiveRedisUrl() &&
    (env.REDIS_HOST === 'localhost' || env.REDIS_HOST === '127.0.0.1')
  ) {
    throw new Error('Redis externo não configurado no ambiente serverless.');
  }

  if (Date.now() < redisCooldownUntil) {
    throw new Error('Redis em cooldown após falha de conexão.');
  }

  const client = getRedisClient();
  if (client.status === 'wait') {
    await client.connect();
  }
  if (client.status !== 'ready' && client.status !== 'connecting' && client.status !== 'connect') {
    throw new Error(`Redis indisponível (status: ${client.status}).`);
  }
  return client;
}

export async function checkRedisHealth(): Promise<'up' | 'down'> {
  try {
    const client = await ensureRedisConnected();
    const pong = await client.ping();
    return pong === 'PONG' ? 'up' : 'down';
  } catch {
    return 'down';
  }
}

export async function closeRedisClient(): Promise<void> {
  if (redisClientInstance) {
    await redisClientInstance.quit().catch(() => {
      redisClientInstance?.disconnect();
    });
    redisClientInstance = null;
  }
}

// --- Epoch-based analytical KPI caching per club ---

export async function getClubKpiEpoch(clubId: string): Promise<number> {
  try {
    const client = await ensureRedisConnected();
    const raw = await client.get(`kpi:club:${clubId}:epoch`);
    return raw ? Number(raw) : 1;
  } catch {
    return 1;
  }
}

export async function bumpClubKpiEpoch(clubId: string): Promise<number> {
  try {
    const client = await ensureRedisConnected();
    return await client.incr(`kpi:club:${clubId}:epoch`);
  } catch {
    return 1;
  }
}

export async function getCachedJson<T>(key: string): Promise<T | null> {
  try {
    const client = await ensureRedisConnected();
    const raw = await client.get(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export async function setCachedJson(key: string, value: unknown, ttlSeconds = 300): Promise<void> {
  try {
    const client = await ensureRedisConnected();
    await client.set(key, JSON.stringify(value), 'EX', ttlSeconds);
  } catch {
    // Cache write failures never break primary API flow
  }
}

export async function isTokenRevokedInCache(uid: string, tokenIatSeconds: number): Promise<boolean> {
  try {
    const client = await ensureRedisConnected();
    const revokedAfterStr = await client.get(`auth:revoked_after:${uid}`);
    if (!revokedAfterStr) return false;
    return tokenIatSeconds <= Number(revokedAfterStr);
  } catch {
    return false;
  }
}

export async function markUserTokensRevokedInCache(uid: string, ttlSeconds = 3600): Promise<void> {
  try {
    const client = await ensureRedisConnected();
    const nowSec = Math.floor(Date.now() / 1000);
    await client.set(`auth:revoked_after:${uid}`, String(nowSec), 'EX', ttlSeconds);
  } catch {
    // Non-fatal
  }
}
