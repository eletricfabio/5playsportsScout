import type { NextFunction, Request, Response } from 'express';
import { recordAuditTrail } from '../middlewares/auth.ts';
import {
  createAnamnesis,
  createInjury,
  getNonClinicalReadiness,
  listAnamnesis,
  listInjuries,
  updateInjury,
} from '../repositories/anamnesisRepository.ts';
import {
  createBioimpedanceWithSegmental,
  deleteBioimpedance,
  listBioimpedance,
  updateBioimpedanceWithSegmental,
} from '../repositories/bioimpedanceRepository.ts';
import { NotFoundError } from '../utils/errors.ts';
import { parsePagination } from '../utils/pagination.ts';

// --- Segmental Bioimpedance (Sensitive Health - LGPD Art. 11) ---

export async function listBioimpedanceHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const q = req.query as { page?: number; limit?: number };
    const result = await listBioimpedance(
      req.params.athleteId,
      req.clubContext!.clubId,
      parsePagination(q.page, q.limit),
    );

    await recordAuditTrail(req, {
      action: 'READ',
      resourceTable: 'bioimpedance_assessments',
      athleteId: req.params.athleteId,
      sensitiveHealthAccess: true,
    });

    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function createBioimpedanceHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const created = await createBioimpedanceWithSegmental({
      ...req.body,
      athleteId: req.params.athleteId,
      clubId: req.clubContext!.clubId,
      recordedByUserId: req.authUser!.id,
    });

    await recordAuditTrail(req, {
      action: 'CREATE',
      resourceTable: 'bioimpedance_assessments',
      resourceId: created.id,
      athleteId: req.params.athleteId,
      sensitiveHealthAccess: true,
    });

    res.status(201).json({ data: created });
  } catch (err) {
    next(err);
  }
}

export async function updateBioimpedanceHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const ok = await updateBioimpedanceWithSegmental(
      req.params.bioId,
      req.params.athleteId,
      req.clubContext!.clubId,
      req.body,
    );
    if (!ok) {
      throw new NotFoundError('Avaliação de bioimpedância não encontrada.');
    }

    await recordAuditTrail(req, {
      action: 'UPDATE',
      resourceTable: 'bioimpedance_assessments',
      resourceId: req.params.bioId,
      athleteId: req.params.athleteId,
      sensitiveHealthAccess: true,
      changesJson: { updatedFields: Object.keys(req.body) },
    });

    res.status(200).json({ data: { id: req.params.bioId, updated: true } });
  } catch (err) {
    next(err);
  }
}

export async function deleteBioimpedanceHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const ok = await deleteBioimpedance(
      req.params.bioId,
      req.params.athleteId,
      req.clubContext!.clubId,
    );
    if (!ok) {
      throw new NotFoundError('Avaliação de bioimpedância não encontrada.');
    }

    await recordAuditTrail(req, {
      action: 'DELETE',
      resourceTable: 'bioimpedance_assessments',
      resourceId: req.params.bioId,
      athleteId: req.params.athleteId,
      sensitiveHealthAccess: true,
    });

    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

// --- Anamnesis, Aptitude & Injuries ---

export async function getReadinessSummaryHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const readiness = await getNonClinicalReadiness(
      req.params.athleteId,
      req.clubContext!.clubId,
    );
    res.status(200).json({ data: readiness });
  } catch (err) {
    next(err);
  }
}

export async function listAnamnesisHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const q = req.query as { page?: number; limit?: number };
    const result = await listAnamnesis(
      req.params.athleteId,
      req.clubContext!.clubId,
      parsePagination(q.page, q.limit),
    );

    await recordAuditTrail(req, {
      action: 'READ',
      resourceTable: 'athlete_anamnesis',
      athleteId: req.params.athleteId,
      sensitiveHealthAccess: true,
    });

    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function createAnamnesisHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const created = await createAnamnesis({
      ...req.body,
      athleteId: req.params.athleteId,
      clubId: req.clubContext!.clubId,
      evaluatedByUserId: req.authUser!.id,
    });

    await recordAuditTrail(req, {
      action: 'CREATE',
      resourceTable: 'athlete_anamnesis',
      resourceId: created.id,
      athleteId: req.params.athleteId,
      sensitiveHealthAccess: true,
      changesJson: { aptitudeStatus: req.body.aptitudeStatus },
    });

    res.status(201).json({ data: created });
  } catch (err) {
    next(err);
  }
}

export async function listInjuriesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const q = req.query as { page?: number; limit?: number };
    const result = await listInjuries(
      req.params.athleteId,
      req.clubContext!.clubId,
      parsePagination(q.page, q.limit),
    );

    await recordAuditTrail(req, {
      action: 'READ',
      resourceTable: 'athlete_injuries',
      athleteId: req.params.athleteId,
      sensitiveHealthAccess: true,
    });

    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function createInjuryHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const created = await createInjury({
      ...req.body,
      athleteId: req.params.athleteId,
      clubId: req.clubContext!.clubId,
      recordedByUserId: req.authUser!.id,
    });

    await recordAuditTrail(req, {
      action: 'CREATE',
      resourceTable: 'athlete_injuries',
      resourceId: created.id,
      athleteId: req.params.athleteId,
      sensitiveHealthAccess: true,
    });

    res.status(201).json({ data: created });
  } catch (err) {
    next(err);
  }
}

export async function updateInjuryHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const ok = await updateInjury(
      req.params.injuryId,
      req.params.athleteId,
      req.clubContext!.clubId,
      req.body,
    );
    if (!ok) {
      throw new NotFoundError('Registro de lesão não encontrado.');
    }

    await recordAuditTrail(req, {
      action: 'UPDATE',
      resourceTable: 'athlete_injuries',
      resourceId: req.params.injuryId,
      athleteId: req.params.athleteId,
      sensitiveHealthAccess: true,
      changesJson: { updatedFields: Object.keys(req.body) },
    });

    res.status(200).json({ data: { id: req.params.injuryId, updated: true } });
  } catch (err) {
    next(err);
  }
}
