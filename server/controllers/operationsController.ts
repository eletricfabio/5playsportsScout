import type { NextFunction, Request, Response } from 'express';
import { checkRedisHealth } from '../cache/redis.ts';
import { checkPostgresHealth } from '../db/pool.ts';
import { recordAuditTrail } from '../middlewares/auth.ts';
import { listAuditLogs } from '../repositories/auditRepository.ts';
import {
  getImportBatch,
  getImportBatchRowErrors,
  listClubImportBatches,
  submitSpreadsheetImport,
  triggerClubKpiRecalculation,
} from '../services/importService.ts';
import type { AuditAction, ImportType } from '../types/domain.ts';
import { ValidationError } from '../utils/errors.ts';
import { parsePagination } from '../utils/pagination.ts';

export async function healthCheckHandler(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const [postgres, redis] = await Promise.all([checkPostgresHealth(), checkRedisHealth()]);
    const isHealthy = postgres === 'up' && redis === 'up';
    res.status(isHealthy ? 200 : 503).json({
      status: isHealthy ? 'healthy' : 'degraded',
      services: {
        postgres,
        redis,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
}

export async function statusCheckHandler(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const [postgres, redis] = await Promise.all([checkPostgresHealth(), checkRedisHealth()]);
    const isHealthy = postgres === 'up' && redis === 'up';
    res.status(200).json({
      status: isHealthy ? 'healthy' : 'degraded',
      services: {
        postgres,
        redis,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
}

export async function uploadImportHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.file) {
      throw new ValidationError('Arquivo de planilha (.csv ou .xlsx) é obrigatório no campo file.');
    }

    const body = req.body as { importType: ImportType };
    const batch = await submitSpreadsheetImport({
      clubId: req.clubContext!.clubId,
      uploadedByUserId: req.authUser!.id,
      importType: body.importType,
      originalFilename: req.file.originalname,
      fileBuffer: req.file.buffer,
      requestId: req.ctx?.requestId ?? null,
    });

    await recordAuditTrail(req, {
      action: 'IMPORT',
      resourceTable: 'import_batches',
      resourceId: batch.id,
      changesJson: {
        importType: body.importType,
        originalFilename: batch.originalFilename,
        status: batch.status,
      },
    });

    res.status(202).json({ data: batch });
  } catch (err) {
    next(err);
  }
}

export async function listImportBatchesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const q = req.query as { page?: number; limit?: number; importType?: ImportType };
    const result = await listClubImportBatches(
      req.clubContext!.clubId,
      parsePagination(q.page, q.limit),
      q.importType,
    );
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function getImportBatchHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const batch = await getImportBatch(req.params.batchId, req.clubContext!.clubId);
    res.status(200).json({ data: batch });
  } catch (err) {
    next(err);
  }
}

export async function getImportBatchErrorsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const q = req.query as { page?: number; limit?: number };
    const errors = await getImportBatchRowErrors(
      req.params.batchId,
      req.clubContext!.clubId,
      parsePagination(q.page, q.limit),
    );
    res.status(200).json(errors);
  } catch (err) {
    next(err);
  }
}

export async function recalculateAnalyticsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.body as { athleteId?: string; reason?: string };
    const result = await triggerClubKpiRecalculation({
      clubId: req.clubContext!.clubId,
      athleteId: body.athleteId,
      reason: body.reason,
      triggeredByUserId: req.authUser!.id,
    });
    res.status(202).json({ data: result });
  } catch (err) {
    next(err);
  }
}

export async function listAuditLogsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const q = req.query as {
      page?: number;
      limit?: number;
      athleteId?: string;
      sensitiveHealthOnly?: boolean;
      action?: AuditAction;
      fromDate?: string;
      toDate?: string;
    };

    const result = await listAuditLogs(
      {
        clubId: req.clubContext!.clubId,
        athleteId: q.athleteId,
        sensitiveHealthOnly: q.sensitiveHealthOnly,
        action: q.action,
        fromDate: q.fromDate,
        toDate: q.toDate,
      },
      parsePagination(q.page, q.limit),
    );

    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}
