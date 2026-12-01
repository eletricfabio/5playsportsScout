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
  type AthleteScoutMetricsSummary,
  type CreateMatchScoutInput,
  type FinishingEventRecord,
  type MatchScoutFilter,
  type MatchScoutRecord,
  type ScoutMetricsFilters,
} from '../repositories/scoutRepository.ts';
import type {
  FinishingType,
  MatchContext,
  PitchZone,
  ShootingLeg,
  ShotOutcome,
} from '../types/domain.ts';
import { NotFoundError } from '../utils/errors.ts';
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
