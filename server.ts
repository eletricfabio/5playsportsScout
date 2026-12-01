import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createApiApp } from './server/app.ts';
import { closeRedisClient } from './server/cache/redis.ts';
import { env } from './server/config/env.ts';
import { closePgPool } from './server/db/pool.ts';
import { errorHandlerMiddleware } from './server/middlewares/errorHandler.ts';
import { closeQueues } from './server/queues/bullmq.ts';
import { startWorkers, stopWorkers } from './server/workers/index.ts';

async function bootstrapServer() {
  const app = createApiApp({ attachErrorHandler: false });

  // Frontend Vite dev middleware or production static build
  if (env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.use(errorHandlerMiddleware);

  if (env.ENABLE_EMBEDDED_WORKERS) {
    startWorkers();
  }

  const server = app.listen(env.PORT, '0.0.0.0', () => {
    console.log(
      `[5Play Sports Scout] Servidor HTTP em execução na porta ${env.PORT} (${env.NODE_ENV}).`,
    );
  });

  const gracefulShutdown = async (signal: string) => {
    console.log(`[5Play Sports Scout] Recebido ${signal}. Encerrando conexões...`);
    server.close(async () => {
      await stopWorkers();
      await closeQueues();
      await closeRedisClient();
      await closePgPool();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void gracefulShutdown('SIGINT'));
  process.on('SIGTERM', () => void gracefulShutdown('SIGTERM'));
}

bootstrapServer().catch((err) => {
  console.error('[5Play Sports Scout] Falha fatal na inicialização:', err);
  process.exit(1);
});
