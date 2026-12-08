import type { NextFunction, Request, Response } from 'express';
import { recordAuditTrail } from '../middlewares/auth.ts';
import { findAthleteById } from '../repositories/athletesRepository.ts';
import {
  getCachedGrowthGovernance,
  listAthleteGrowthRecords,
  patchGrowthAssessment,
  registerGrowthAssessment,
  removeGrowthAssessment,
} from '../services/growthService.ts';
import {
  addFinishingEventToMatch,
  getAthleteMatchDetail,
  getCachedAthleteScoutMetrics,
  listAthleteMatches,
  modifyMatchScout,
  registerMatchScout,
  removeFinishingEventFromMatch,
  removeMatchScout,
} from '../services/scoutService.ts';
import type { GrowthRecordType, MatchContext, MatchPhase } from '../types/domain.ts';
import { ForbiddenError } from '../utils/errors.ts';
import { parsePagination } from '../utils/pagination.ts';

// --- Matches Scout & Finishing Events ---

export async function listAthleteMatchesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const q = req.query as {
      page?: number;
      limit?: number;
      seasonYear?: number;
      categoryId?: string;
      teamPlayedName?: string;
      competitionName?: string;
      matchContext?: MatchContext;
      matchPhase?: MatchPhase;
      isKnockout?: boolean;
      isWo?: boolean;
      isAggregated?: boolean;
      fromDate?: string;
      toDate?: string;
    };

    const result = await listAthleteMatches(
      {
        athleteId: req.params.athleteId,
        clubId: req.clubContext!.clubId,
        seasonYear: q.seasonYear,
        categoryId: q.categoryId,
        teamPlayedName: q.teamPlayedName,
        competitionName: q.competitionName,
        matchContext: q.matchContext,
        matchPhase: q.matchPhase,
        isKnockout: q.isKnockout,
        isWo: q.isWo,
        isAggregated: q.isAggregated,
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

export async function getAthleteScoutMetricsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const q = req.query as {
      seasonYear?: number;
      categoryId?: string;
      teamPlayedName?: string;
      competitionName?: string;
      matchContext?: MatchContext;
      isKnockout?: boolean;
      fromDate?: string;
      toDate?: string;
    };

    const summary = await getCachedAthleteScoutMetrics(
      req.params.athleteId,
      req.clubContext!.clubId,
      q,
    );

    res.status(200).json({ data: summary });
  } catch (err) {
    next(err);
  }
}

export async function createAthleteMatchHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const created = await registerMatchScout({
      ...req.body,
      athleteId: req.params.athleteId,
      clubId: req.clubContext!.clubId,
      recordedByUserId: req.authUser!.id,
    });

    await recordAuditTrail(req, {
      action: 'CREATE',
      resourceTable: 'matches_scout',
      resourceId: created.id,
      athleteId: req.params.athleteId,
    });

    res.status(201).json({ data: created });
  } catch (err) {
    next(err);
  }
}

export async function getMatchDetailHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const detail = await getAthleteMatchDetail(req.params.matchId, req.clubContext!.clubId);
    res.status(200).json({ data: detail });
  } catch (err) {
    next(err);
  }
}

export async function updateMatchHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const clubId = req.clubContext!.clubId;
    const scopedCategories = req.clubContext!.scopedCategoryIds;
    const detail = await getAthleteMatchDetail(req.params.matchId, clubId);

    if (scopedCategories.length > 0) {
      const athlete = await findAthleteById(detail.match.athleteId, clubId);
      if (
        athlete?.primaryCategoryId &&
        !scopedCategories.includes(athlete.primaryCategoryId)
      ) {
        throw new ForbiddenError(
          'Atleta pertence a categoria fora do escopo autorizado para o usuário.',
          'CATEGORY_SCOPE_FORBIDDEN',
        );
      }
      if (
        typeof req.body?.categoryId === 'string' &&
        !scopedCategories.includes(req.body.categoryId)
      ) {
        throw new ForbiddenError(
          'Categoria informada fora do escopo autorizado para o usuário.',
          'CATEGORY_SCOPE_FORBIDDEN',
        );
      }
    }

    const updated = await modifyMatchScout(
      req.params.matchId,
      clubId,
      req.body,
      detail.match,
    );

    await recordAuditTrail(req, {
      action: 'UPDATE',
      resourceTable: 'matches_scout',
      resourceId: req.params.matchId,
      athleteId: detail.match.athleteId,
      changesJson: { updatedFields: Object.keys(req.body ?? {}) },
    });

    res.status(200).json({ data: updated });
  } catch (err) {
    next(err);
  }
}

export async function deleteMatchHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const detail = await getAthleteMatchDetail(req.params.matchId, req.clubContext!.clubId);
    await removeMatchScout(req.params.matchId, req.clubContext!.clubId, detail.match.athleteId);

    await recordAuditTrail(req, {
      action: 'DELETE',
      resourceTable: 'matches_scout',
      resourceId: req.params.matchId,
      athleteId: detail.match.athleteId,
    });

    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

export async function createFinishingEventHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const created = await addFinishingEventToMatch(
      req.params.matchId,
      req.clubContext!.clubId,
      req.body,
    );

    await recordAuditTrail(req, {
      action: 'CREATE',
      resourceTable: 'match_finishing_events',
      resourceId: created.id,
      athleteId: created.athleteId,
    });

    res.status(201).json({ data: { id: created.id } });
  } catch (err) {
    next(err);
  }
}

export async function deleteFinishingEventHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const removed = await removeFinishingEventFromMatch(
      req.params.matchId,
      req.params.eventId,
      req.clubContext!.clubId,
    );

    await recordAuditTrail(req, {
      action: 'DELETE',
      resourceTable: 'match_finishing_events',
      resourceId: req.params.eventId,
      athleteId: removed.athleteId,
    });

    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

// --- Growth, Escanometria MMII & Bone Age ---

export async function listGrowthHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const q = req.query as {
      page?: number;
      limit?: number;
      recordType?: GrowthRecordType;
      pendingOnly?: boolean;
    };

    const [records, governance] = await Promise.all([
      listAthleteGrowthRecords(
        {
          athleteId: req.params.athleteId,
          clubId: req.clubContext!.clubId,
          recordType: q.recordType,
          pendingOnly: q.pendingOnly,
        },
        parsePagination(q.page, q.limit),
      ),
      getCachedGrowthGovernance(req.params.athleteId, req.clubContext!.clubId),
    ]);

    res.status(200).json({ ...records, governance });
  } catch (err) {
    next(err);
  }
}

export async function createGrowthHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const created = await registerGrowthAssessment({
      ...req.body,
      athleteId: req.params.athleteId,
      clubId: req.clubContext!.clubId,
      recordedByUserId: req.authUser!.id,
    });

    await recordAuditTrail(req, {
      action: 'CREATE',
      resourceTable: 'growth_assessments',
      resourceId: created.id,
      athleteId: req.params.athleteId,
    });

    res.status(201).json({ data: created });
  } catch (err) {
    next(err);
  }
}

export async function updateGrowthHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await patchGrowthAssessment(
      req.params.assessmentId,
      req.params.athleteId,
      req.clubContext!.clubId,
      req.body,
    );

    await recordAuditTrail(req, {
      action: 'UPDATE',
      resourceTable: 'growth_assessments',
      resourceId: req.params.assessmentId,
      athleteId: req.params.athleteId,
      changesJson: { updatedFields: Object.keys(req.body) },
    });

    res.status(200).json({ data: { id: req.params.assessmentId, updated: true } });
  } catch (err) {
    next(err);
  }
}

export async function deleteGrowthHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await removeGrowthAssessment(
      req.params.assessmentId,
      req.params.athleteId,
      req.clubContext!.clubId,
    );

    await recordAuditTrail(req, {
      action: 'DELETE',
      resourceTable: 'growth_assessments',
      resourceId: req.params.assessmentId,
      athleteId: req.params.athleteId,
    });

    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
