import type { NextFunction, Request, Response } from 'express';
import { recordAuditTrail } from '../middlewares/auth.ts';
import { findAthleteById } from '../repositories/athletesRepository.ts';
import {
  getAthleteProfileOverview,
  getAthletesComparisonData,
  getSquadOverview,
  verifyAthleteScopeAccess,
  type SquadAptitudeFilter,
} from '../repositories/squadOverviewRepository.ts';
import { ForbiddenError, NotFoundError } from '../utils/errors.ts';

export async function getSquadOverviewHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const clubCtx = req.clubContext!;
    const user = req.authUser!;
    const q = req.query as {
      categoryId?: string;
      search?: string;
      aptitude?: SquadAptitudeFilter;
      seasonYear?: number;
    };

    const isOnlyGuardian =
      clubCtx.roles.length === 1 && clubCtx.roles[0] === 'responsavel_legal';

    const data = await getSquadOverview({
      clubId: clubCtx.clubId,
      scopedCategoryIds: clubCtx.scopedCategoryIds,
      guardianUserId: isOnlyGuardian ? user.id : undefined,
      categoryId: q.categoryId,
      search: q.search,
      aptitude: q.aptitude,
      seasonYear: q.seasonYear,
    });

    res.status(200).json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getAthleteProfileOverviewHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const clubCtx = req.clubContext!;
    const q = req.query as { seasonYear?: number };
    const canReadGuardiansLgpd = clubCtx.roles.some((r) =>
      ['coordenador_tecnico', 'diretor', 'medico_fisiologia', 'responsavel_legal'].includes(r),
    );

    const data = await getAthleteProfileOverview({
      athleteId: req.params.athleteId,
      clubId: clubCtx.clubId,
      seasonYear: q.seasonYear,
      canReadGuardiansLgpd,
    });

    if (!data) {
      throw new NotFoundError('Atleta não encontrado no clube selecionado.', 'ATHLETE_NOT_FOUND');
    }

    await recordAuditTrail(req, {
      action: 'READ',
      resourceTable: 'athletes',
      resourceId: req.params.athleteId,
      athleteId: req.params.athleteId,
    });

    res.status(200).json({ data });
  } catch (err) {
    next(err);
  }
}

export async function compareAthletesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const clubCtx = req.clubContext!;
    const user = req.authUser!;
    const q = req.query as unknown as {
      athleteAId: string;
      athleteBId: string;
      seasonYear?: number;
    };

    const [athleteA, athleteB] = await Promise.all([
      findAthleteById(q.athleteAId, clubCtx.clubId),
      findAthleteById(q.athleteBId, clubCtx.clubId),
    ]);

    if (!athleteA || !athleteB) {
      throw new NotFoundError(
        'Um ou ambos os atletas informados não foram encontrados neste clube.',
        'ATHLETE_NOT_FOUND',
      );
    }

    const isOnlyGuardian =
      clubCtx.roles.length === 1 && clubCtx.roles[0] === 'responsavel_legal';

    const [canAccessA, canAccessB] = await Promise.all([
      verifyAthleteScopeAccess({
        athlete: athleteA,
        userId: user.id,
        isOnlyGuardian,
        scopedCategoryIds: clubCtx.scopedCategoryIds,
      }),
      verifyAthleteScopeAccess({
        athlete: athleteB,
        userId: user.id,
        isOnlyGuardian,
        scopedCategoryIds: clubCtx.scopedCategoryIds,
      }),
    ]);

    if (!canAccessA || !canAccessB) {
      throw new ForbiddenError(
        'Usuário não possui permissão para comparar um dos atletas selecionados.',
        'ATHLETE_COMPARE_FORBIDDEN',
      );
    }

    const canReadClinical = clubCtx.roles.some(
      (r) => r === 'medico_fisiologia' || r === 'responsavel_legal',
    );

    const comparison = await getAthletesComparisonData({
      clubId: clubCtx.clubId,
      athleteA,
      athleteB,
      seasonYear: q.seasonYear,
      canReadClinical,
    });

    await recordAuditTrail(req, {
      action: 'READ',
      resourceTable: 'athletes',
      athleteId: athleteA.id,
      sensitiveHealthAccess: canReadClinical,
      changesJson: { comparedWithAthleteId: athleteB.id },
    });

    res.status(200).json({ data: comparison });
  } catch (err) {
    next(err);
  }
}
