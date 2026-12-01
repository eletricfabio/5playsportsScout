import type { Request, Response } from 'express';
import { createApiApp } from './app.ts';

let cachedApp: ReturnType<typeof createApiApp> | null = null;

export default function vercelApiHandler(req: Request, res: Response): void {
  try {
    if (!cachedApp) {
      cachedApp = createApiApp({ attachErrorHandler: true });
    }
    cachedApp(req, res);
  } catch (err) {
    console.error('[Vercel API Boot Error]', err);
    const message =
      err instanceof Error ? err.message : 'Erro interno ao inicializar a API do 5Play Sports Scout.';
    res.status(500).json({
      error: {
        code: 'SERVER_BOOT_ERROR',
        message,
      },
    });
  }
}
