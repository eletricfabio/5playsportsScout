import type { IncomingMessage, ServerResponse } from 'node:http';

let cachedApp: ((req: IncomingMessage, res: ServerResponse) => void) | null = null;

export default async function vercelApiHandler(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  try {
    if (!cachedApp) {
      const { createApiApp } = await import('./app.ts');
      cachedApp = createApiApp({ attachErrorHandler: true }) as unknown as (
        req: IncomingMessage,
        res: ServerResponse,
      ) => void;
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
      const message =
        err instanceof Error
          ? err.message
          : 'Erro interno ao inicializar a API do 5Play Sports Scout.';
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
