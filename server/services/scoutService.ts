import {
  bumpClubKpiEpoch,
  getCachedJson,
  getClubKpiEpoch,
  setCachedJson,
} from '../cache/redis.ts';
import { enqueueKpiRecalculationJob } from '../queues/bullmq.ts';
import {
  createFinishingEvent,
  createMatchScout,
  deleteFinishingEvent,
  deleteMatchScout,
  findMatchScoutById,
  getAthleteScoutMetrics,
  listFinishingEventsByMatch,
  listMatchesScout,
  updateMatchScout,
  type AthleteScoutMetricsSummary,
  type CreateMatchScoutInput,
  type FinishingEventRecord,
  type MatchScoutFilter,
  type MatchScoutRecord,
  type ScoutMetricsFilters,
  type UpdateMatchScoutInput,
} from '../repositories/scoutRepository.ts';
import type {
  FinishingType,
  MatchContext,
  PitchZone,
  ShootingLeg,
  ShotOutcome,
} from '../types/domain.ts';
import { NotFoundError, ValidationError } from '../utils/errors.ts';
import type { PaginatedResult, PaginationParams } from '../utils/pagination.ts';

export async function listAthleteMatches(
  filter: MatchScoutFilter,
  pagination: PaginationParams,
): Promise<PaginatedResult<MatchScoutRecord>> {
  return listMatchesScout(filter, pagination);
}

export async function getAthleteMatchDetail(
  matchId: string,
  clubId: string,
): Promise<{ match: MatchScoutRecord; finishingEvents: FinishingEventRecord[] }> {
  const match = await findMatchScoutById(matchId, clubId);
  if (!match) {
    throw new NotFoundError('Partida de scout não encontrada no clube.', 'MATCH_NOT_FOUND');
  }
  const finishingEvents = await listFinishingEventsByMatch(match.id);
  return { match, finishingEvents };
}

export async function registerMatchScout(
  input: CreateMatchScoutInput,
): Promise<{ id: string }> {
  const created = await createMatchScout(input);
  await bumpClubKpiEpoch(input.clubId);
  await enqueueKpiRecalculationJob({
    clubId: input.clubId,
    athleteIds: [input.athleteId],
    reason: `match_created:${created.id}`,
    triggeredByUserId: input.recordedByUserId ?? null,
  }).catch(() => undefined);
  return created;
}

export async function modifyMatchScout(
  matchId: string,
  clubId: string,
  patch: UpdateMatchScoutInput,
  existingMatch?: MatchScoutRecord,
): Promise<MatchScoutRecord> {
  const existing = existingMatch ?? (await findMatchScoutById(matchId, clubId));
  if (!existing) {
    throw new NotFoundError('Partida de scout não encontrada para atualização.', 'MATCH_NOT_FOUND');
  }

  const nextIsAggregated =
    patch.isAggregated !== undefined ? patch.isAggregated : existing.isAggregated;
  const nextAggCount =
    patch.aggregatedMatchCount !== undefined
      ? patch.aggregatedMatchCount
      : existing.aggregatedMatchCount;
  const nextIsWo = patch.isWo !== undefined ? patch.isWo : existing.isWo;
  const nextMinutes =
    patch.minutesPlayed !== undefined ? patch.minutesPlayed : existing.minutesPlayed;
  const nextResult =
    patch.matchResult !== undefined ? patch.matchResult : existing.matchResult;

  if (
    (!nextIsAggregated && nextAggCount !== 1) ||
    (nextIsAggregated && nextAggCount < 2)
  ) {
    throw new ValidationError(
      'Partidas agregadas exigem quantidade >= 2; partida unitária exige 1.',
      { field: 'aggregatedMatchCount' },
    );
  }

  if (!nextIsAggregated && nextMinutes > 600) {
    throw new ValidationError(
      'Partida unitária não pode exceder 600 minutos. Para temporada/bloco, marque Registro Agregado.',
      { field: 'minutesPlayed' },
    );
  }
  if (nextIsWo && (nextMinutes !== 0 || (nextResult !== 'WO' && nextResult !== null))) {
    throw new ValidationError('Registros W.O. devem manter minutesPlayed = 0 e matchResult = WO.');
  }

  const pairChecks: Array<[number | null | undefined, number | null | undefined, string]> = [
    [
      patch.shotsOnTarget !== undefined ? patch.shotsOnTarget : existing.shotsOnTarget,
      patch.shotsTotal !== undefined ? patch.shotsTotal : existing.shotsTotal,
      'shotsOnTarget não pode superar shotsTotal.',
    ],
    [
      patch.dribblesCompleted !== undefined ? patch.dribblesCompleted : existing.dribblesCompleted,
      patch.dribblesAttempted !== undefined ? patch.dribblesAttempted : existing.dribblesAttempted,
      'dribblesCompleted não pode superar dribblesAttempted.',
    ],
    [
      patch.passesCompleted !== undefined ? patch.passesCompleted : existing.passesCompleted,
      patch.passesAttempted !== undefined ? patch.passesAttempted : existing.passesAttempted,
      'passesCompleted não pode superar passesAttempted.',
    ],
    [
      patch.longPassesCompleted !== undefined
        ? patch.longPassesCompleted
        : existing.longPassesCompleted,
      patch.longPassesAttempted !== undefined
        ? patch.longPassesAttempted
        : existing.longPassesAttempted,
      'longPassesCompleted não pode superar longPassesAttempted.',
    ],
    [
      patch.crossesCompleted !== undefined ? patch.crossesCompleted : existing.crossesCompleted,
      patch.crossesAttempted !== undefined ? patch.crossesAttempted : existing.crossesAttempted,
      'crossesCompleted não pode superar crossesAttempted.',
    ],
    [
      patch.duelsWon !== undefined ? patch.duelsWon : existing.duelsWon,
      patch.duelsAttempted !== undefined ? patch.duelsAttempted : existing.duelsAttempted,
      'duelsWon não pode superar duelsAttempted.',
    ],
    [
      patch.aerialDuelsWon !== undefined ? patch.aerialDuelsWon : existing.aerialDuelsWon,
      patch.aerialDuelsAttempted !== undefined
        ? patch.aerialDuelsAttempted
        : existing.aerialDuelsAttempted,
      'aerialDuelsWon não pode superar aerialDuelsAttempted.',
    ],
  ];

  for (const [part, total, msg] of pairChecks) {
    if (part != null && total != null && part > total) {
      throw new ValidationError(msg);
    }
  }

  const updated = await updateMatchScout(matchId, clubId, patch);
  if (!updated) {
    throw new NotFoundError('Partida de scout não encontrada para atualização.', 'MATCH_NOT_FOUND');
  }

  await bumpClubKpiEpoch(clubId);
  await enqueueKpiRecalculationJob({
    clubId,
    athleteIds: [existing.athleteId],
    reason: `match_updated:${matchId}`,
  }).catch(() => undefined);

  return updated;
}

export async function removeMatchScout(
  matchId: string,
  clubId: string,
  athleteId: string,
): Promise<void> {
  const deleted = await deleteMatchScout(matchId, clubId);
  if (!deleted) {
    throw new NotFoundError('Partida de scout não encontrada para exclusão.', 'MATCH_NOT_FOUND');
  }
  await bumpClubKpiEpoch(clubId);
  await enqueueKpiRecalculationJob({
    clubId,
    athleteIds: [athleteId],
    reason: `match_deleted:${matchId}`,
  }).catch(() => undefined);
}

export async function addFinishingEventToMatch(
  matchId: string,
  clubId: string,
  payload: {
    minuteOfMatch?: number | null;
    extraMinute?: number;
    finishingType: FinishingType;
    pitchZone: PitchZone;
    shootingLeg: ShootingLeg;
    outcome: ShotOutcome;
    pitchX?: number | null;
    pitchY?: number | null;
    goalTargetX?: number | null;
    goalTargetY?: number | null;
    xg?: number | null;
    xgot?: number | null;
    notes?: string | null;
  },
): Promise<{ id: string; athleteId: string }> {
  const match = await findMatchScoutById(matchId, clubId);
  if (!match) {
    throw new NotFoundError('Partida de scout não encontrada.', 'MATCH_NOT_FOUND');
  }

  const created = await createFinishingEvent({
    matchScoutId: match.id,
    athleteId: match.athleteId,
    ...payload,
  });

  await bumpClubKpiEpoch(clubId);
  await enqueueKpiRecalculationJob({
    clubId,
    athleteIds: [match.athleteId],
    reason: `finishing_event_added:${created.id}`,
  }).catch(() => undefined);

  return { id: created.id, athleteId: match.athleteId };
}

export async function removeFinishingEventFromMatch(
  matchId: string,
  eventId: string,
  clubId: string,
): Promise<{ athleteId: string }> {
  const match = await findMatchScoutById(matchId, clubId);
  if (!match) {
    throw new NotFoundError('Partida de scout não encontrada.', 'MATCH_NOT_FOUND');
  }
  const deleted = await deleteFinishingEvent(eventId, match.id);
  if (!deleted) {
    throw new NotFoundError('Evento de finalização não encontrado.', 'FINISHING_EVENT_NOT_FOUND');
  }
  await bumpClubKpiEpoch(clubId);
  return { athleteId: match.athleteId };
}

export async function getCachedAthleteScoutMetrics(
  athleteId: string,
  clubId: string,
  filters?: ScoutMetricsFilters,
): Promise<AthleteScoutMetricsSummary> {
  const epoch = await getClubKpiEpoch(clubId);
  const filterKey =
    !filters?.seasonYear &&
    !filters?.categoryId &&
    !filters?.teamPlayedName &&
    !filters?.competitionName &&
    !filters?.matchContext &&
    filters?.isKnockout === undefined &&
    !filters?.fromDate &&
    !filters?.toDate
      ? 'all'
      : [
          `s:${filters?.seasonYear ?? '*'}`,
          `cat:${filters?.categoryId ?? '*'}`,
          `team:${filters?.teamPlayedName ?? '*'}`,
          `comp:${filters?.competitionName ?? '*'}`,
          `ctx:${filters?.matchContext ?? '*'}`,
          `ko:${filters?.isKnockout ?? '*'}`,
          `from:${filters?.fromDate ?? '*'}`,
          `to:${filters?.toDate ?? '*'}`,
        ].join(':');

  const cacheKey = `kpi:club:${clubId}:e:${epoch}:athlete:${athleteId}:scout:${filterKey}`;
  const cached = await getCachedJson<AthleteScoutMetricsSummary>(cacheKey);
  if (cached) {
    return cached;
  }

  const metrics = await getAthleteScoutMetrics(athleteId, clubId, filters);
  await setCachedJson(cacheKey, metrics, 300);
  return metrics;
}
