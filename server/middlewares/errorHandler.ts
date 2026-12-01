import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { ZodError } from 'zod';
import { env } from '../config/env.ts';
import { AppError, formatErrorResponse } from '../utils/errors.ts';

interface PgErrorShape {
  code?: string;
  detail?: string;
  constraint?: string;
}

function isPgError(err: unknown): err is PgErrorShape & Error {
  return (
    err instanceof Error &&
    typeof (err as unknown as Record<string, unknown>).code === 'string' &&
    /^[0-9A-Z]{5}$/.test(String((err as unknown as Record<string, unknown>).code))
  );
}

export function errorHandlerMiddleware(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const requestId = req.ctx?.requestId;

  if (err instanceof AppError) {
    res
      .status(err.statusCode)
      .json(formatErrorResponse(err.code, err.message, requestId, err.details));
    return;
  }

  if (err instanceof ZodError) {
    res
      .status(400)
      .json(formatErrorResponse('VALIDATION_ERROR', 'Falha na validação de dados.', requestId, err.issues));
    return;
  }

  if (err instanceof multer.MulterError) {
    const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    res
      .status(status)
      .json(formatErrorResponse('UPLOAD_ERROR', `Erro no upload de arquivo: ${err.message}`, requestId));
    return;
  }

  if (isPgError(err)) {
    if (err.code === '23505') {
      res
        .status(409)
        .json(
          formatErrorResponse(
            'DUPLICATE_RECORD',
            'Registro duplicado viola restrição de unicidade.',
            requestId,
            env.NODE_ENV !== 'production' ? { constraint: err.constraint } : undefined,
          ),
        );
      return;
    }
    if (err.code === '23503') {
      res
        .status(400)
        .json(
          formatErrorResponse(
            'FOREIGN_KEY_VIOLATION',
            'Referência relacionada inexistente para esta operação.',
            requestId,
          ),
        );
      return;
    }
    if (err.code === '23514') {
      res
        .status(400)
        .json(
          formatErrorResponse(
            'CONSTRAINT_VIOLATION',
            'Os valores enviados violam uma regra de integridade do domínio.',
            requestId,
            env.NODE_ENV !== 'production' ? { constraint: err.constraint } : undefined,
          ),
        );
      return;
    }
    if (err.code === '22P02' || err.code === '22001') {
      res
        .status(400)
        .json(formatErrorResponse('INVALID_DATA_FORMAT', 'Formato ou tamanho de dado inválido.', requestId));
      return;
    }
  }

  console.error('[Unhandled API Error]', {
    requestId,
    path: req.originalUrl,
    message: err instanceof Error ? err.message : String(err),
  });

  res
    .status(500)
    .json(
      formatErrorResponse(
        'INTERNAL_SERVER_ERROR',
        'Erro interno ao processar a solicitação.',
        requestId,
      ),
    );
}
