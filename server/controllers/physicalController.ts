import type { NextFunction, Request, Response } from 'express';
import { findAthleteById } from '../repositories/athletesRepository.ts';
import {
  createPhysicalSessionsBatch,
  deletePhysicalSession,
  getAthletePhysicalAnalysis,
  getPhysicalReferencesForClub,
  getPhysicalSquadOverview,
  upsertPhysicalReferenceForClub,
} from '../repositories/physicalRepository.ts';
import { recordAuditTrail } from '../middlewares/auth.ts';
import { parsePhysicalUploadBuffer } from '../services/fitParserService.ts';
import type { PhysicalPositionGroup, PhysicalSessionType } from '../types/domain.ts';
import { UnauthorizedError, ValidationError } from '../utils/errors.ts';

export async function getPhysicalOverviewHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.authUser || !req.clubContext) throw new UnauthorizedError();

    const isOnlyGuardian =
      req.clubContext.roles.length === 1 && req.clubContext.roles[0] === 'responsavel_legal';

    const overview = await getPhysicalSquadOverview(req.clubContext.clubId, {
      categoryId: req.query.categoryId as string | undefined,
      positionGroup: req.query.positionGroup as PhysicalPositionGroup | undefined,
      sessionType: req.query.sessionType as PhysicalSessionType | undefined,
      scopedCategoryIds: req.clubContext.scopedCategoryIds,
      guardianUserId: isOnlyGuardian ? req.authUser.id : undefined,
    });

    res.json(overview);
  } catch (err) {
    next(err);
  }
}

export async function getPhysicalReferencesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.authUser || !req.clubContext) throw new UnauthorizedError();
    const result = await getPhysicalReferencesForClub(req.clubContext.clubId);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function upsertPhysicalReferenceHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.authUser || !req.clubContext) throw new UnauthorizedError();

    const saved = await upsertPhysicalReferenceForClub({
      clubId: req.clubContext.clubId,
      categoryKey: req.body.categoryKey,
      sprintThresholdKmh: req.body.sprintThresholdKmh,
      matrix: req.body.matrix,
      updatedByUserId: req.authUser.id,
    });

    await recordAuditTrail(req, {
      action: 'UPDATE',
      resourceTable: 'physical_reference_matrices',
      changesJson: {
        categoryKey: saved.categoryKey,
        sprintThresholdKmh: saved.sprintThresholdKmh,
      },
    });

    res.json(saved);
  } catch (err) {
    next(err);
  }
}

export async function getAthletePhysicalAnalysisHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.authUser || !req.clubContext) throw new UnauthorizedError();

    const data = await getAthletePhysicalAnalysis(
      req.clubContext.clubId,
      req.params.athleteId,
      {
        sessionType: req.query.sessionType as PhysicalSessionType | undefined,
        limit: req.query.limit ? Number(req.query.limit) : undefined,
      },
    );

    await recordAuditTrail(req, {
      action: 'READ',
      resourceTable: 'physical_telemetry_sessions',
      athleteId: req.params.athleteId,
    });

    res.json(data);
  } catch (err) {
    next(err);
  }
}

export async function parsePhysicalFileHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.authUser || !req.clubContext) throw new UnauthorizedError();
    if (!req.file) {
      throw new ValidationError('Selecione um arquivo .FIT, .CSV ou .XLSX para processamento.');
    }

    const thresholdRaw = Number(req.body?.sprintThresholdKmh);
    const sprintThresholdKmh =
      Number.isFinite(thresholdRaw) && thresholdRaw >= 12 && thresholdRaw <= 42
        ? thresholdRaw
        : 25.2;

    const parsed = await parsePhysicalUploadBuffer(
      req.file.buffer,
      req.file.originalname,
      sprintThresholdKmh,
    );

    res.json(parsed);
  } catch (err) {
    next(err);
  }
}

export async function createPhysicalSessionsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.authUser || !req.clubContext) throw new UnauthorizedError();

    const sessionsInput = req.body.sessions as Array<{
      athleteId: string;
      categoryId?: string | null;
      scheduleEventId?: string | null;
      sessionDate: string;
      sessionLabel: string;
      sessionType: PhysicalSessionType;
      positionGroup: PhysicalPositionGroup;
      sensorMode: '1hz' | '10hz';
      hardwareLabel?: string | null;
      sourceFormat: 'fit' | 'csv' | 'xlsx' | 'manual';
      originalFilename?: string | null;
      durationMinutes?: number | null;
      totalDistanceM?: number | null;
      metersPerMin: number;
      maxSpeedKmh: number;
      hsrP90M: number;
      sprintsP90: number;
      highIntensityPct?: number | null;
      accelerationsP90?: number | null;
      decelerationsP90?: number | null;
      playerLoad?: number | null;
      notes?: string | null;
    }>;

    // Verify all target athletes belong to club + category scope
    for (const item of sessionsInput) {
      const ath = await findAthleteById(item.athleteId, req.clubContext.clubId);
      if (!ath) {
        throw new ValidationError('Atleta informado não pertence ao clube ativo.');
      }
    }

    const created = await createPhysicalSessionsBatch({
      clubId: req.clubContext.clubId,
      createdByUserId: req.authUser.id,
      scopedCategoryIds: req.clubContext.scopedCategoryIds,
      sessions: sessionsInput,
    });

    await recordAuditTrail(req, {
      action: 'IMPORT',
      resourceTable: 'physical_telemetry_sessions',
      resourceId: created[0]?.id ?? null,
      athleteId: created.length === 1 ? created[0].athleteId : null,
      changesJson: {
        sessionsInserted: created.length,
        sourceFormat: created[0]?.sourceFormat ?? null,
      },
    });

    res.status(201).json({
      insertedCount: created.length,
      sessions: created,
    });
  } catch (err) {
    next(err);
  }
}

export async function deletePhysicalSessionHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.authUser || !req.clubContext) throw new UnauthorizedError();

    const deleted = await deletePhysicalSession(
      req.clubContext.clubId,
      req.params.sessionId,
      req.clubContext.scopedCategoryIds,
    );

    await recordAuditTrail(req, {
      action: 'DELETE',
      resourceTable: 'physical_telemetry_sessions',
      resourceId: deleted.id,
      athleteId: deleted.athleteId,
    });

    res.json({ deleted: true, id: deleted.id });
  } catch (err) {
    next(err);
  }
}
