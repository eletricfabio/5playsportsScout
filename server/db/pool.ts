import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from 'pg';
import { env } from '../config/env.ts';
import { ServiceUnavailableError } from '../utils/errors.ts';

let poolInstance: Pool | null = null;

function buildSslConfig(connectionString?: string): boolean | { rejectUnauthorized: boolean } {
  if (env.POSTGRES_SSL_MODE === 'verify-full') {
    return { rejectUnauthorized: true };
  }
  if (env.POSTGRES_SSL_MODE === 'require') {
    return { rejectUnauthorized: false };
  }
  if (connectionString) {
    try {
      const parsed = new URL(connectionString);
      const sslMode = parsed.searchParams.get('sslmode');
      if (sslMode === 'verify-full') {
        return { rejectUnauthorized: true };
      }
      if (sslMode === 'require' || sslMode === 'verify-ca' || sslMode === 'prefer') {
        return { rejectUnauthorized: false };
      }
    } catch {
      // Fallback to POSTGRES_SSL_MODE
    }
  }
  return false;
}

export function getPgPool(): Pool {
  if (!poolInstance) {
    const rawUrl = env.DATABASE_URL?.trim() ?? '';
    const cleanUrl =
      (rawUrl.startsWith('"') && rawUrl.endsWith('"')) ||
      (rawUrl.startsWith("'") && rawUrl.endsWith("'"))
        ? rawUrl.slice(1, -1).trim()
        : rawUrl;

    const useConnectionString = Boolean(cleanUrl && !cleanUrl.includes('CHANGE_ME'));
    if (process.env.VERCEL && !useConnectionString && env.POSTGRES_HOST === 'localhost') {
      throw new ServiceUnavailableError(
        'Variável DATABASE_URL não configurada nas Environment Variables da Vercel.',
        'DATABASE_NOT_CONFIGURED',
      );
    }

    const isVercel = Boolean(process.env.VERCEL);
    const poolMin = isVercel ? 0 : env.DB_POOL_MIN;
    const poolMax = isVercel ? Math.min(env.DB_POOL_MAX, 5) : env.DB_POOL_MAX;
    const idleTimeoutMillis = isVercel ? 10_000 : 30_000;

    poolInstance = new Pool(
      useConnectionString
        ? {
            connectionString: cleanUrl,
            min: poolMin,
            max: poolMax,
            idleTimeoutMillis,
            connectionTimeoutMillis: 10_000,
            ssl: buildSslConfig(cleanUrl),
          }
        : {
            host: env.POSTGRES_HOST,
            port: env.POSTGRES_PORT,
            database: env.POSTGRES_DB,
            user: env.POSTGRES_USER,
            password: env.POSTGRES_PASSWORD,
            min: poolMin,
            max: poolMax,
            idleTimeoutMillis,
            connectionTimeoutMillis: 10_000,
            ssl: buildSslConfig(),
          },
    );

    poolInstance.on('error', (err) => {
      console.error('[PostgreSQL Pool Error]', err.message);
    });
  }
  return poolInstance;
}

export async function dbQuery<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: readonly unknown[] = [],
  client?: PoolClient,
): Promise<QueryResult<T>> {
  const executor = client ?? getPgPool();
  return executor.query<T>(text, params as unknown[]);
}

export async function withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await getPgPool().connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

export async function checkPostgresHealth(): Promise<'up' | 'down'> {
  try {
    await getPgPool().query('SELECT 1');
    return 'up';
  } catch {
    return 'down';
  }
}

export async function closePgPool(): Promise<void> {
  if (poolInstance) {
    await poolInstance.end();
    poolInstance = null;
  }
}
