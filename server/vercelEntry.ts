import type { IncomingMessage, ServerResponse } from 'node:http';
import { createRequire } from 'node:module';

type ExpressAppFn = (req: IncomingMessage, res: ServerResponse) => void;

declare const __VERCEL_BUNDLED_CJS__: boolean | undefined;

let cachedApp: ExpressAppFn | null = null;

function normalizeVercelApiRequestUrl(req: IncomingMessage): void {
  if (!req.url) return;
  try {
    const parsed = new URL(req.url, 'http://localhost');
    const rewrittenPath = parsed.searchParams.get('__path');
    if (rewrittenPath !== null) {
      parsed.searchParams.delete('__path');
      const cleaned = rewrittenPath.replace(/^\/+/, '');
      if (
        (parsed.pathname === '/api/index' || parsed.pathname === '/api') &&
        cleaned &&
        cleaned !== 'index'
      ) {
        parsed.pathname = cleaned.startsWith('api/') ? `/${cleaned}` : `/api/${cleaned}`;
      }
      const qs = parsed.searchParams.toString();
      req.url = `${parsed.pathname}${qs ? `?${qs}` : ''}`;
    }
  } catch {
    // Keep original URL if parsing fails
  }
}

async function loadCreateApiApp(): Promise<
  (options?: { attachErrorHandler?: boolean }) => ExpressAppFn
> {
  if (typeof __VERCEL_BUNDLED_CJS__ !== 'undefined' && __VERCEL_BUNDLED_CJS__) {
    const require = createRequire(import.meta.url);
    const mod = require('./_app.cjs') as {
      createApiApp: (options?: { attachErrorHandler?: boolean }) => ExpressAppFn;
    };
    return mod.createApiApp;
  }

  const mod = await import('./app.ts');
  return mod.createApiApp as unknown as (options?: {
    attachErrorHandler?: boolean;
  }) => ExpressAppFn;
}

export default async function vercelApiHandler(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  try {
    normalizeVercelApiRequestUrl(req);

    if (!cachedApp) {
      const createApiApp = await loadCreateApiApp();
      cachedApp = createApiApp({ attachErrorHandler: true });
    }

    await new Promise<void>((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        res.off('finish', done);
        res.off('close', done);
        res.off('error', done);
        resolve();
      };
      res.once('finish', done);
      res.once('close', done);
      res.once('error', done);
      cachedApp!(req, res);
    });
  } catch (err) {
    console.error('[Vercel API Boot Error]', err);
    if (!res.headersSent) {
      const rawMessage =
        err instanceof Error
          ? err.message.split('\n')[0].trim()
          : 'Erro interno ao inicializar a API do 5Play Sports Scout.';
      const message =
        rawMessage.includes('/') || rawMessage.includes('\\')
          ? 'Falha ao inicializar a função serverless da API. Verifique os logs da Vercel e as variáveis de ambiente.'
          : rawMessage;
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(
        JSON.stringify({
          error: {
            code: 'SERVER_BOOT_ERROR',
            message,
          },
        }),
      );
    }
  }
}
