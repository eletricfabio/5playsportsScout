import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { closeRedisClient } from './server/cache/redis.ts';
import { env, getAllowedCorsOrigins } from './server/config/env.ts';
import { closePgPool } from './server/db/pool.ts';
import { errorHandlerMiddleware } from './server/middlewares/errorHandler.ts';
import { requestContextMiddleware } from './server/middlewares/requestContext.ts';
import { closeQueues } from './server/queues/bullmq.ts';
import { apiRouter } from './server/routes/apiRouter.ts';
import { formatErrorResponse } from './server/utils/errors.ts';
import { startWorkers, stopWorkers } from './server/workers/index.ts';

async function bootstrapServer() {
  const app = express();

  if (env.TRUST_PROXY) {
    app.set('trust proxy', 1);
  }

  app.use(requestContextMiddleware);

  app.use(
    helmet({
      contentSecurityPolicy: env.NODE_ENV === 'production' ? undefined : false,
      crossOriginEmbedderPolicy: false,
    }),
  );

  const allowedOrigins = getAllowedCorsOrigins();
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) {
          callback(null, true);
          return;
        }
        if (allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error('Origem CORS não autorizada.'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Authorization', 'Content-Type', 'X-Club-Id', 'X-Category-Id', 'X-Request-Id'],
    }),
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));

  // REST API v1
  app.use('/api/v1', apiRouter);

  // Standardized 404 for unknown API routes
  app.use('/api', (req, res) => {
    res
      .status(404)
      .json(
        formatErrorResponse(
          'ENDPOINT_NOT_FOUND',
          `Rota ${req.method} ${req.originalUrl} não encontrada.`,
          req.ctx?.requestId,
        ),
      );
  });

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
