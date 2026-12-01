import cors, { type CorsOptionsDelegate } from 'cors';
import express, { type Express, type Request } from 'express';
import helmet from 'helmet';
import { env, getAllowedCorsOrigins } from './config/env.ts';
import { errorHandlerMiddleware } from './middlewares/errorHandler.ts';
import { requestContextMiddleware } from './middlewares/requestContext.ts';
import { apiRouter } from './routes/apiRouter.ts';
import { formatErrorResponse } from './utils/errors.ts';

function buildAllowedOrigins(): Set<string> {
  const origins = new Set<string>(getAllowedCorsOrigins());
  const vercelHosts = [
    process.env.VERCEL_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
  ];
  for (const host of vercelHosts) {
    const trimmed = host?.trim();
    if (trimmed) {
      origins.add(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    }
  }
  return origins;
}

export function createApiApp(options?: { attachErrorHandler?: boolean }): Express {
  const app = express();

  if (env.TRUST_PROXY || Boolean(process.env.VERCEL)) {
    app.set('trust proxy', 1);
  }

  app.use(requestContextMiddleware);

  app.use(
    helmet({
      contentSecurityPolicy: env.NODE_ENV === 'production' ? undefined : false,
      crossOriginEmbedderPolicy: false,
    }),
  );

  const allowedOrigins = buildAllowedOrigins();
  const corsDelegate: CorsOptionsDelegate<Request> = (req, callback) => {
    const origin = req.header('origin');
    const corsConfig = {
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: [
        'Authorization',
        'Content-Type',
        'X-Club-Id',
        'X-Category-Id',
        'X-Request-Id',
      ],
    };

    if (!origin) {
      callback(null, { ...corsConfig, origin: false });
      return;
    }

    if (allowedOrigins.has(origin)) {
      callback(null, { ...corsConfig, origin: true });
      return;
    }

    // Allow strict same-origin requests behind reverse proxies (Vercel / Nginx)
    try {
      const originUrl = new URL(origin);
      const forwardedHost = (req.header('x-forwarded-host') || req.header('host') || '')
        .split(',')[0]
        .trim()
        .toLowerCase();
      if (forwardedHost && originUrl.host.toLowerCase() === forwardedHost) {
        callback(null, { ...corsConfig, origin: true });
        return;
      }
    } catch {
      // Malformed Origin header
    }

    callback(new Error('Origem CORS não autorizada.'));
  };

  app.use(cors(corsDelegate));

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

  if (options?.attachErrorHandler ?? true) {
    app.use(errorHandlerMiddleware);
  }

  return app;
}
