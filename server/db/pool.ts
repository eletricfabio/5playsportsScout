import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from 'pg';
import { env } from '../config/env.ts';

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
    const useConnectionString = Boolean(
      env.DATABASE_URL && !env.DATABASE_URL.includes('CHANGE_ME'),
    );

    poolInstance = new Pool(
      useConnectionString
        ? {
            connectionString: env.DATABASE_URL,
            min: env.DB_POOL_MIN,
            max: env.DB_POOL_MAX,
            idleTimeoutMillis: 30_000,
            connectionTimeoutMillis: 10_000,
            ssl: buildSslConfig(env.DATABASE_URL),
          }
        : {
            host: env.POSTGRES_HOST,
            port: env.POSTGRES_PORT,
            database: env.POSTGRES_DB,
            user: env.POSTGRES_USER,
            password: env.POSTGRES_PASSWORD,
            min: env.DB_POOL_MIN,
            max: env.DB_POOL_MAX,
            idleTimeoutMillis: 30_000,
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
