import type { NextFunction, Request, Response } from 'express';
import { recordAuditTrail } from '../middlewares/auth.ts';
import {
  createScheduleEvent,
  deleteScheduleEvent,
  findScheduleEventById,
  getScheduleOverview,
  updateScheduleEvent,
} from '../repositories/scheduleRepository.ts';
import type { ScheduleEventStatus, ScheduleEventType } from '../types/domain.ts';
import { ForbiddenError, NotFoundError, ValidationError } from '../utils/errors.ts';

function assertCategoryWritable(
  scopedCategoryIds: string[],
  categoryId: string | null | undefined,
): void {
  if (scopedCategoryIds.length === 0) return;
  if (!categoryId || !scopedCategoryIds.includes(categoryId)) {
    throw new ForbiddenError(
      'Usuário com escopo restrito só pode criar ou editar eventos nas categorias autorizadas.',
      'CATEGORY_SCOPE_FORBIDDEN',
    );
  }
}

export async function getScheduleOverviewHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const clubCtx = req.clubContext!;
    const user = req.authUser!;
    const q = req.query as {
      fromDate: string;
      toDate: string;
      referenceDate?: string;
      eventType?: ScheduleEventType;
      categoryId?: string;
    };

    if (q.fromDate > q.toDate) {
      throw new ValidationError('fromDate não pode ser posterior a toDate.');
    }

    if (
      q.categoryId &&
      clubCtx.scopedCategoryIds.length > 0 &&
      !clubCtx.scopedCategoryIds.includes(q.categoryId)
    ) {
      throw new ForbiddenError(
        'Vínculo do usuário não autoriza acesso à categoria solicitada.',
        'CATEGORY_ACCESS_DENIED',
      );
    }

    const isOnlyGuardian =
      clubCtx.roles.length === 1 && clubCtx.roles[0] === 'responsavel_legal';

    const data = await getScheduleOverview({
      clubId: clubCtx.clubId,
      fromDate: q.fromDate,
      toDate: q.toDate,
      referenceDate: q.referenceDate,
      scopedCategoryIds: clubCtx.scopedCategoryIds,
      guardianUserId: isOnlyGuardian ? user.id : undefined,
      eventType: q.eventType,
      categoryId: q.categoryId,
    });

    res.status(200).json({ data });
  } catch (err) {
    next(err);
  }
}

export async function createScheduleEventHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const clubCtx = req.clubContext!;
    const user = req.authUser!;
    const body = req.body as {
      categoryId?: string | null;
      eventType: ScheduleEventType;
      subtypeLabel?: string | null;
      title: string;
      eventDate: string;
      startTime: string;
      endTime?: string | null;
      location: string;
      responsibleName?: string | null;
      competitionOrContext?: string | null;
      opponentName?: string | null;
      expectedAthletes?: number | null;
      confirmedAthletes?: number | null;
      status: ScheduleEventStatus;
      notes?: string | null;
    };

    const resolvedCategoryId = body.categoryId ?? null;
    assertCategoryWritable(clubCtx.scopedCategoryIds, resolvedCategoryId);

    const created = await createScheduleEvent({
      clubId: clubCtx.clubId,
      categoryId: resolvedCategoryId,
      eventType: body.eventType,
      subtypeLabel: body.subtypeLabel ?? null,
      title: body.title,
      eventDate: body.eventDate,
      startTime: body.startTime,
      endTime: body.endTime ?? null,
      location: body.location,
      responsibleName: body.responsibleName ?? null,
      competitionOrContext: body.competitionOrContext ?? null,
      opponentName: body.opponentName ?? null,
      expectedAthletes: body.expectedAthletes ?? null,
      confirmedAthletes: body.confirmedAthletes ?? null,
      status: body.status,
      notes: body.notes ?? null,
      createdByUserId: user.id,
    });

    await recordAuditTrail(req, {
      action: 'CREATE',
      resourceTable: 'club_schedule_events',
      resourceId: created.id,
      changesJson: {
        eventType: created.eventType,
        eventDate: created.eventDate,
        categoryId: created.categoryId,
      },
    });

    res.status(201).json({ data: created });
  } catch (err) {
    next(err);
  }
}

export async function updateScheduleEventHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const clubCtx = req.clubContext!;
    const existing = await findScheduleEventById(req.params.eventId, clubCtx.clubId);
    if (!existing) {
      throw new NotFoundError('Evento da agenda não encontrado.', 'SCHEDULE_EVENT_NOT_FOUND');
    }

    assertCategoryWritable(clubCtx.scopedCategoryIds, existing.categoryId);

    const body = req.body as {
      categoryId?: string | null;
      eventType?: ScheduleEventType;
      subtypeLabel?: string | null;
      title?: string;
      eventDate?: string;
      startTime?: string;
      endTime?: string | null;
      location?: string;
      responsibleName?: string | null;
      competitionOrContext?: string | null;
      opponentName?: string | null;
      expectedAthletes?: number | null;
      confirmedAthletes?: number | null;
      status?: ScheduleEventStatus;
      notes?: string | null;
    };

    if (body.categoryId !== undefined) {
      assertCategoryWritable(clubCtx.scopedCategoryIds, body.categoryId);
    }

    const updated = await updateScheduleEvent(req.params.eventId, clubCtx.clubId, body);
    if (!updated) {
      throw new NotFoundError('Evento da agenda não encontrado.', 'SCHEDULE_EVENT_NOT_FOUND');
    }

    await recordAuditTrail(req, {
      action: 'UPDATE',
      resourceTable: 'club_schedule_events',
      resourceId: updated.id,
      changesJson: { fields: Object.keys(body) },
    });

    res.status(200).json({ data: updated });
  } catch (err) {
    next(err);
  }
}

export async function deleteScheduleEventHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const clubCtx = req.clubContext!;
    const existing = await findScheduleEventById(req.params.eventId, clubCtx.clubId);
    if (!existing) {
      throw new NotFoundError('Evento da agenda não encontrado.', 'SCHEDULE_EVENT_NOT_FOUND');
    }

    assertCategoryWritable(clubCtx.scopedCategoryIds, existing.categoryId);

    const deleted = await deleteScheduleEvent(req.params.eventId, clubCtx.clubId);
    if (!deleted) {
      throw new NotFoundError('Evento da agenda não encontrado.', 'SCHEDULE_EVENT_NOT_FOUND');
    }

    await recordAuditTrail(req, {
      action: 'DELETE',
      resourceTable: 'club_schedule_events',
      resourceId: req.params.eventId,
      changesJson: {
        deletedTitle: existing.title,
        deletedDate: existing.eventDate,
      },
    });

    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
