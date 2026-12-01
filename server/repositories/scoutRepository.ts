import type { PoolClient } from 'pg';
import { dbQuery } from '../db/pool.ts';
import type {
  FinishingType,
  MatchContext,
  MatchOutcome,
  MatchPhase,
  PitchZone,
  ShootingLeg,
  ShotOutcome,
  TacticalPosition,
} from '../types/domain.ts';
import { buildPaginatedResult, type PaginatedResult, type PaginationParams } from '../utils/pagination.ts';

export interface MatchScoutRecord {
  id: string;
  athleteId: string;
  clubId: string;
  categoryId: string | null;
  teamPlayedName: string;
  matchDate: string;
  seasonYear: number;
  competitionName: string;
  matchContext: MatchContext;
  matchPhase: MatchPhase;
  isKnockout: boolean;
  opponentName: string;
  goalsFor: number | null;
  goalsAgainst: number | null;
  matchResult: MatchOutcome | null;
  isAggregated: boolean;
  aggregatedMatchCount: number;
  isWo: boolean;
  woReason: string | null;
  minutesPlayed: number;
  isStarter: boolean;
  positionPlayed: TacticalPosition | null;
  scoutRating: number | null;
  goals: number;
  assists: number;
  goalContributions: number;
  xg: number | null;
  xgot: number | null;
  xa: number | null;
  shotsTotal: number;
  shotsOnTarget: number;
  touches: number | null;
  chancesCreated: number | null;
  aerialDuelsWon: number | null;
  defensiveActions: number | null;
  dribblesAttempted: number | null;
  dribblesCompleted: number | null;
  notes: string | null;
  sourceImportBatchId: string | null;
  createdAt: string;
}

export interface FinishingEventRecord {
  id: string;
  matchScoutId: string;
  athleteId: string;
  minuteOfMatch: number | null;
  extraMinute: number;
  finishingType: FinishingType;
  pitchZone: PitchZone;
  shootingLeg: ShootingLeg;
  outcome: ShotOutcome;
  pitchX: number | null;
  pitchY: number | null;
  goalTargetX: number | null;
  goalTargetY: number | null;
  xg: number | null;
  xgot: number | null;
  notes: string | null;
  createdAt: string;
}

export interface MatchScoutFilter {
  athleteId: string;
  clubId: string;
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
}

interface MatchDbRow {
  id: string;
  athlete_id: string;
  club_id: string;
  category_id: string | null;
  team_played_name: string;
  match_date: Date;
  season_year: number;
  competition_name: string;
  match_context: MatchContext;
  match_phase: MatchPhase;
  is_knockout: boolean;
  opponent_name: string;
  goals_for: number | null;
  goals_against: number | null;
  match_result: MatchOutcome | null;
  is_aggregated: boolean;
  aggregated_match_count: number;
  is_wo: boolean;
  wo_reason: string | null;
  minutes_played: number;
  is_starter: boolean;
  position_played: TacticalPosition | null;
  scout_rating: string | null;
  goals: number;
  assists: number;
  xg: string | null;
  xgot: string | null;
  xa: string | null;
  shots_total: number;
  shots_on_target: number;
  touches: number | null;
  chances_created: number | null;
  aerial_duels_won: number | null;
  defensive_actions: number | null;
  dribbles_attempted: number | null;
  dribbles_completed: number | null;
  notes: string | null;
  source_import_batch_id: string | null;
  created_at: Date;
}

function mapMatchRow(r: MatchDbRow): MatchScoutRecord {
  return {
    id: r.id,
    athleteId: r.athlete_id,
    clubId: r.club_id,
    categoryId: r.category_id,
    teamPlayedName: r.team_played_name,
    matchDate: r.match_date.toISOString().slice(0, 10),
    seasonYear: r.season_year,
    competitionName: r.competition_name,
    matchContext: r.match_context,
    matchPhase: r.match_phase,
    isKnockout: r.is_knockout,
    opponentName: r.opponent_name,
    goalsFor: r.goals_for,
    goalsAgainst: r.goals_against,
    matchResult: r.match_result,
    isAggregated: r.is_aggregated,
    aggregatedMatchCount: r.aggregated_match_count,
    isWo: r.is_wo,
    woReason: r.wo_reason,
    minutesPlayed: r.minutes_played,
    isStarter: r.is_starter,
    positionPlayed: r.position_played,
    scoutRating: r.scout_rating !== null ? Number(r.scout_rating) : null,
    goals: r.goals,
    assists: r.assists,
    goalContributions: r.goals + r.assists,
    xg: r.xg !== null ? Number(r.xg) : null,
    xgot: r.xgot !== null ? Number(r.xgot) : null,
    xa: r.xa !== null ? Number(r.xa) : null,
    shotsTotal: r.shots_total,
    shotsOnTarget: r.shots_on_target,
    touches: r.touches,
    chancesCreated: r.chances_created,
    aerialDuelsWon: r.aerial_duels_won,
    defensiveActions: r.defensive_actions,
    dribblesAttempted: r.dribbles_attempted,
    dribblesCompleted: r.dribbles_completed,
    notes: r.notes,
    sourceImportBatchId: r.source_import_batch_id,
    createdAt: r.created_at.toISOString(),
  };
}

export async function listMatchesScout(
  filter: MatchScoutFilter,
  pagination: PaginationParams,
): Promise<PaginatedResult<MatchScoutRecord>> {
  const conditions: string[] = ['athlete_id = $1', 'club_id = $2'];
  const params: unknown[] = [filter.athleteId, filter.clubId];

  if (filter.seasonYear !== undefined) {
    params.push(filter.seasonYear);
    conditions.push(`season_year = $${params.length}`);
  }
  if (filter.categoryId) {
    params.push(filter.categoryId);
    conditions.push(`category_id = $${params.length}`);
  }
  if (filter.teamPlayedName) {
    params.push(filter.teamPlayedName);
    conditions.push(`team_played_name = $${params.length}`);
  }
  if (filter.competitionName) {
    params.push(filter.competitionName);
    conditions.push(`competition_name = $${params.length}`);
  }
  if (filter.matchContext) {
    params.push(filter.matchContext);
    conditions.push(`match_context = $${params.length}::public.match_context`);
  }
  if (filter.matchPhase) {
    params.push(filter.matchPhase);
    conditions.push(`match_phase = $${params.length}::public.match_phase`);
  }
  if (filter.isKnockout !== undefined) {
    params.push(filter.isKnockout);
    conditions.push(`is_knockout = $${params.length}`);
  }
  if (filter.isWo !== undefined) {
    params.push(filter.isWo);
    conditions.push(`is_wo = $${params.length}`);
  }
  if (filter.isAggregated !== undefined) {
    params.push(filter.isAggregated);
    conditions.push(`is_aggregated = $${params.length}`);
  }
  if (filter.fromDate) {
    params.push(filter.fromDate);
    conditions.push(`match_date >= $${params.length}::DATE`);
  }
  if (filter.toDate) {
    params.push(filter.toDate);
    conditions.push(`match_date <= $${params.length}::DATE`);
  }

  const whereClause = conditions.join(' AND ');
  const countRes = await dbQuery<{ total: string }>(
    `SELECT COUNT(*)::TEXT AS total FROM public.matches_scout WHERE ${whereClause}`,
    params,
  );
  const total = Number(countRes.rows[0]?.total ?? 0);

  const dataParams = [...params, pagination.limit, pagination.offset];
  const rowsRes = await dbQuery<MatchDbRow>(
    `
    SELECT
      id, athlete_id, club_id, category_id, team_played_name, match_date, season_year,
      competition_name, match_context, match_phase, is_knockout, opponent_name,
      goals_for, goals_against, match_result, is_aggregated, aggregated_match_count,
      is_wo, wo_reason, minutes_played, is_starter, position_played, scout_rating::TEXT,
      goals, assists, xg::TEXT, xgot::TEXT, xa::TEXT, shots_total, shots_on_target,
      touches, chances_created, aerial_duels_won, defensive_actions,
      dribbles_attempted, dribbles_completed, notes, source_import_batch_id, created_at
    FROM public.matches_scout
    WHERE ${whereClause}
    ORDER BY match_date DESC, created_at DESC
    LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}
    `,
    dataParams,
  );

  return buildPaginatedResult(rowsRes.rows.map(mapMatchRow), total, pagination);
}

export async function findMatchScoutById(
  matchId: string,
  clubId: string,
): Promise<MatchScoutRecord | null> {
  const res = await dbQuery<MatchDbRow>(
    `
    SELECT
      id, athlete_id, club_id, category_id, team_played_name, match_date, season_year,
      competition_name, match_context, match_phase, is_knockout, opponent_name,
      goals_for, goals_against, match_result, is_aggregated, aggregated_match_count,
      is_wo, wo_reason, minutes_played, is_starter, position_played, scout_rating::TEXT,
      goals, assists, xg::TEXT, xgot::TEXT, xa::TEXT, shots_total, shots_on_target,
      touches, chances_created, aerial_duels_won, defensive_actions,
      dribbles_attempted, dribbles_completed, notes, source_import_batch_id, created_at
    FROM public.matches_scout
    WHERE id = $1 AND club_id = $2
    LIMIT 1
    `,
    [matchId, clubId],
  );
  return res.rows[0] ? mapMatchRow(res.rows[0]) : null;
}

export interface CreateMatchScoutInput {
  athleteId: string;
  clubId: string;
  categoryId?: string | null;
  teamPlayedName: string;
  matchDate: string;
  seasonYear: number;
  competitionName: string;
  matchContext: MatchContext;
  matchPhase: MatchPhase;
  isKnockout: boolean;
  opponentName: string;
  goalsFor?: number | null;
  goalsAgainst?: number | null;
  matchResult?: MatchOutcome | null;
  isAggregated?: boolean;
  aggregatedMatchCount?: number;
  isWo?: boolean;
  woReason?: string | null;
  minutesPlayed?: number;
  isStarter?: boolean;
  positionPlayed?: TacticalPosition | null;
  scoutRating?: number | null;
  goals?: number;
  assists?: number;
  xg?: number | null;
  xgot?: number | null;
  xa?: number | null;
  shotsTotal?: number;
  shotsOnTarget?: number;
  touches?: number | null;
  chancesCreated?: number | null;
  aerialDuelsWon?: number | null;
  defensiveActions?: number | null;
  dribblesAttempted?: number | null;
  dribblesCompleted?: number | null;
  notes?: string | null;
  sourceImportBatchId?: string | null;
  recordedByUserId?: string | null;
}

export async function createMatchScout(
  input: CreateMatchScoutInput,
  client?: PoolClient,
): Promise<{ id: string }> {
  const isWo = input.isWo ?? false;
  const isAggregated = input.isAggregated ?? false;
  const aggregatedCount = isAggregated ? (input.aggregatedMatchCount ?? 2) : 1;

  const res = await dbQuery<{ id: string }>(
    `
    INSERT INTO public.matches_scout (
      athlete_id, club_id, category_id, team_played_name, match_date, season_year,
      competition_name, match_context, match_phase, is_knockout, opponent_name,
      goals_for, goals_against, match_result, is_aggregated, aggregated_match_count,
      is_wo, wo_reason, minutes_played, is_starter, position_played, scout_rating,
      goals, assists, xg, xgot, xa, shots_total, shots_on_target,
      touches, chances_created, aerial_duels_won, defensive_actions,
      dribbles_attempted, dribbles_completed, notes, source_import_batch_id, recorded_by_user_id
    )
    VALUES (
      $1, $2, $3, $4, $5::DATE, $6,
      $7, $8::public.match_context, $9::public.match_phase, $10, $11,
      $12, $13, $14::public.match_outcome, $15, $16,
      $17, $18, $19, $20, $21::public.tactical_position, $22,
      $23, $24, $25, $26, $27, $28, $29,
      $30, $31, $32, $33,
      $34, $35, $36, $37, $38
    )
    RETURNING id
    `,
    [
      input.athleteId,
      input.clubId,
      input.categoryId ?? null,
      input.teamPlayedName,
      input.matchDate,
      input.seasonYear,
      input.competitionName,
      input.matchContext,
      input.matchPhase,
      input.isKnockout,
      input.opponentName,
      input.goalsFor ?? null,
      input.goalsAgainst ?? null,
      isWo ? 'WO' : (input.matchResult ?? null),
      isAggregated,
      aggregatedCount,
      isWo,
      input.woReason ?? null,
      isWo ? 0 : (input.minutesPlayed ?? 0),
      input.isStarter ?? true,
      input.positionPlayed ?? null,
      input.scoutRating ?? null,
      input.goals ?? 0,
      input.assists ?? 0,
      input.xg ?? null,
      input.xgot ?? null,
      input.xa ?? null,
      input.shotsTotal ?? 0,
      input.shotsOnTarget ?? 0,
      input.touches ?? null,
      input.chancesCreated ?? null,
      input.aerialDuelsWon ?? null,
      input.defensiveActions ?? null,
      input.dribblesAttempted ?? null,
      input.dribblesCompleted ?? null,
      input.notes ?? null,
      input.sourceImportBatchId ?? null,
      input.recordedByUserId ?? null,
    ],
    client,
  );
  return { id: res.rows[0].id };
}

export async function deleteMatchScout(matchId: string, clubId: string): Promise<boolean> {
  const res = await dbQuery(
    `DELETE FROM public.matches_scout WHERE id = $1 AND club_id = $2`,
    [matchId, clubId],
  );
  return (res.rowCount ?? 0) > 0;
}

// --- Finishing / Shot Events ---

export async function listFinishingEventsByMatch(
  matchScoutId: string,
): Promise<FinishingEventRecord[]> {
  const res = await dbQuery<{
    id: string;
    match_scout_id: string;
    athlete_id: string;
    minute_of_match: number | null;
    extra_minute: number;
    finishing_type: FinishingType;
    pitch_zone: PitchZone;
    shooting_leg: ShootingLeg;
    outcome: ShotOutcome;
    pitch_x: string | null;
    pitch_y: string | null;
    goal_target_x: string | null;
    goal_target_y: string | null;
    xg: string | null;
    xgot: string | null;
    notes: string | null;
    created_at: Date;
  }>(
    `
    SELECT
      id, match_scout_id, athlete_id, minute_of_match, extra_minute,
      finishing_type, pitch_zone, shooting_leg, outcome,
      pitch_x::TEXT, pitch_y::TEXT, goal_target_x::TEXT, goal_target_y::TEXT,
      xg::TEXT, xgot::TEXT, notes, created_at
    FROM public.match_finishing_events
    WHERE match_scout_id = $1
    ORDER BY minute_of_match ASC NULLS LAST, extra_minute ASC, created_at ASC
    `,
    [matchScoutId],
  );

  return res.rows.map((r) => ({
    id: r.id,
    matchScoutId: r.match_scout_id,
    athleteId: r.athlete_id,
    minuteOfMatch: r.minute_of_match,
    extraMinute: r.extra_minute,
    finishingType: r.finishing_type,
    pitchZone: r.pitch_zone,
    shootingLeg: r.shooting_leg,
    outcome: r.outcome,
    pitchX: r.pitch_x !== null ? Number(r.pitch_x) : null,
    pitchY: r.pitch_y !== null ? Number(r.pitch_y) : null,
    goalTargetX: r.goal_target_x !== null ? Number(r.goal_target_x) : null,
    goalTargetY: r.goal_target_y !== null ? Number(r.goal_target_y) : null,
    xg: r.xg !== null ? Number(r.xg) : null,
    xgot: r.xgot !== null ? Number(r.xgot) : null,
    notes: r.notes,
    createdAt: r.created_at.toISOString(),
  }));
}

export async function createFinishingEvent(input: {
  matchScoutId: string;
  athleteId: string;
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
}): Promise<{ id: string }> {
  const res = await dbQuery<{ id: string }>(
    `
    INSERT INTO public.match_finishing_events (
      match_scout_id, athlete_id, minute_of_match, extra_minute,
      finishing_type, pitch_zone, shooting_leg, outcome,
      pitch_x, pitch_y, goal_target_x, goal_target_y, xg, xgot, notes
    )
    VALUES (
      $1, $2, $3, $4,
      $5::public.finishing_type, $6::public.pitch_zone, $7::public.shooting_leg, $8::public.shot_outcome,
      $9, $10, $11, $12, $13, $14, $15
    )
    RETURNING id
    `,
    [
      input.matchScoutId,
      input.athleteId,
      input.minuteOfMatch ?? null,
      input.extraMinute ?? 0,
      input.finishingType,
      input.pitchZone,
      input.shootingLeg,
      input.outcome,
      input.pitchX ?? null,
      input.pitchY ?? null,
      input.goalTargetX ?? null,
      input.goalTargetY ?? null,
      input.xg ?? null,
      input.xgot ?? null,
      input.notes ?? null,
    ],
  );
  return { id: res.rows[0].id };
}

export async function deleteFinishingEvent(
  eventId: string,
  matchScoutId: string,
): Promise<boolean> {
  const res = await dbQuery(
    `DELETE FROM public.match_finishing_events WHERE id = $1 AND match_scout_id = $2`,
    [eventId, matchScoutId],
  );
  return (res.rowCount ?? 0) > 0;
}

// --- Aggregated Scout Analytics ---

export interface ScoutMetricsFilters {
  seasonYear?: number;
  categoryId?: string;
  teamPlayedName?: string;
  competitionName?: string;
  matchContext?: MatchContext;
  isKnockout?: boolean;
  fromDate?: string;
  toDate?: string;
}

export interface AthleteScoutMetricsSummary {
  athleteId: string;
  seasonYear: number | null;
  scoutEntriesCount: number;
  realMatchesPlayed: number;
  aggregatedEntriesCount: number;
  woEntriesCount: number;
  minutesPlayed: number;
  goals: number;
  assists: number;
  goalContributions: number; // G+A
  winsWithScore: number;
  drawsWithScore: number;
  lossesWithScore: number;
  pointsEfficiencyPct: number | null; // Aproveitamento % (exclui W.O.)
  avgScoutRating: number | null;
  totalXg: number;
  totalXgot: number;
  totalXa: number;
  shotsTotal: number;
  shotsOnTarget: number;
  shotAccuracyPct: number | null;
  availableTeams: string[];
  availableCompetitions: string[];
  availableSeasons: number[];
  byTeam: Array<{
    teamPlayedName: string;
    matchesPlayed: number;
    goals: number;
    assists: number;
    goalContributions: number;
    avgPerMatch: number;
  }>;
  byMonth: Array<{
    monthKey: string;
    matchesPlayed: number;
    goals: number;
    assists: number;
    goalContributions: number;
    avgPerMatch: number;
  }>;
  byKnockoutPhase: Array<{
    matchPhase: MatchPhase;
    matchesPlayed: number;
    goals: number;
    assists: number;
    goalContributions: number;
    wins: number;
  }>;
  finishingBreakdown: {
    byType: Array<{ key: FinishingType; total: number; goals: number; onTarget: number }>;
    byZone: Array<{ key: PitchZone; total: number; goals: number }>;
    byLeg: Array<{ key: ShootingLeg; total: number; goals: number }>;
    byOutcome: Array<{ key: ShotOutcome; total: number }>;
    points: Array<{
      id: string;
      pitchX: number;
      pitchY: number;
      outcome: ShotOutcome;
      finishingType: FinishingType;
      shootingLeg: ShootingLeg;
      xg: number | null;
    }>;
  };
}

export async function getAthleteScoutMetrics(
  athleteId: string,
  clubId: string,
  filters?: ScoutMetricsFilters,
): Promise<AthleteScoutMetricsSummary> {
  const conditions: string[] = ['ms.athlete_id = $1', 'ms.club_id = $2'];
  const params: unknown[] = [athleteId, clubId];

  if (filters?.seasonYear !== undefined) {
    params.push(filters.seasonYear);
    conditions.push(`ms.season_year = $${params.length}`);
  }
  if (filters?.categoryId) {
    params.push(filters.categoryId);
    conditions.push(`ms.category_id = $${params.length}`);
  }
  if (filters?.teamPlayedName) {
    params.push(filters.teamPlayedName);
    conditions.push(`ms.team_played_name = $${params.length}`);
  }
  if (filters?.competitionName) {
    params.push(filters.competitionName);
    conditions.push(`ms.competition_name = $${params.length}`);
  }
  if (filters?.matchContext) {
    params.push(filters.matchContext);
    conditions.push(`ms.match_context = $${params.length}::public.match_context`);
  }
  if (filters?.isKnockout !== undefined) {
    params.push(filters.isKnockout);
    conditions.push(`ms.is_knockout = $${params.length}`);
  }
  if (filters?.fromDate) {
    params.push(filters.fromDate);
    conditions.push(`ms.match_date >= $${params.length}::DATE`);
  }
  if (filters?.toDate) {
    params.push(filters.toDate);
    conditions.push(`ms.match_date <= $${params.length}::DATE`);
  }

  const whereClause = conditions.join(' AND ');

  const summaryRes = await dbQuery<{
    scout_entries_count: string;
    real_matches_played: string;
    aggregated_entries_count: string;
    wo_entries_count: string;
    minutes_played: string;
    goals: string;
    assists: string;
    wins_with_score: string;
    draws_with_score: string;
    losses_with_score: string;
    points_efficiency_pct: string | null;
    avg_scout_rating: string | null;
    total_xg: string;
    total_xgot: string;
    total_xa: string;
    shots_total: string;
    shots_on_target: string;
  }>(
    `
    SELECT
      COUNT(*)::TEXT AS scout_entries_count,
      COALESCE(SUM(ms.aggregated_match_count) FILTER (WHERE ms.is_wo = FALSE), 0)::TEXT AS real_matches_played,
      COUNT(*) FILTER (WHERE ms.is_aggregated = TRUE)::TEXT AS aggregated_entries_count,
      COUNT(*) FILTER (WHERE ms.is_wo = TRUE)::TEXT AS wo_entries_count,
      COALESCE(SUM(ms.minutes_played), 0)::TEXT AS minutes_played,
      COALESCE(SUM(ms.goals), 0)::TEXT AS goals,
      COALESCE(SUM(ms.assists), 0)::TEXT AS assists,
      COUNT(*) FILTER (WHERE ms.match_result = 'V' AND ms.is_wo = FALSE)::TEXT AS wins_with_score,
      COUNT(*) FILTER (WHERE ms.match_result = 'E' AND ms.is_wo = FALSE)::TEXT AS draws_with_score,
      COUNT(*) FILTER (WHERE ms.match_result = 'D' AND ms.is_wo = FALSE)::TEXT AS losses_with_score,
      CASE
        WHEN COUNT(*) FILTER (WHERE ms.match_result IN ('V', 'E', 'D') AND ms.is_wo = FALSE) > 0
        THEN ROUND(
          (
            (
              COUNT(*) FILTER (WHERE ms.match_result = 'V' AND ms.is_wo = FALSE) * 3.0 +
              COUNT(*) FILTER (WHERE ms.match_result = 'E' AND ms.is_wo = FALSE) * 1.0
            ) /
            (COUNT(*) FILTER (WHERE ms.match_result IN ('V', 'E', 'D') AND ms.is_wo = FALSE) * 3.0)
          ) * 100.0,
          1
        )::TEXT
        ELSE NULL
      END AS points_efficiency_pct,
      ROUND(AVG(ms.scout_rating) FILTER (WHERE ms.scout_rating IS NOT NULL), 2)::TEXT AS avg_scout_rating,
      COALESCE(SUM(ms.xg), 0)::TEXT AS total_xg,
      COALESCE(SUM(ms.xgot), 0)::TEXT AS total_xgot,
      COALESCE(SUM(ms.xa), 0)::TEXT AS total_xa,
      COALESCE(SUM(ms.shots_total), 0)::TEXT AS shots_total,
      COALESCE(SUM(ms.shots_on_target), 0)::TEXT AS shots_on_target
    FROM public.matches_scout ms
    WHERE ${whereClause}
    `,
    params,
  );

  const s = summaryRes.rows[0];
  const shotsTotal = Number(s?.shots_total ?? 0);
  const shotsOnTarget = Number(s?.shots_on_target ?? 0);
  const goals = Number(s?.goals ?? 0);
  const assists = Number(s?.assists ?? 0);

  const [
    facetsRes,
    byTeamRes,
    byMonthRes,
    byKnockoutRes,
    byTypeRes,
    byZoneRes,
    byLegRes,
    byOutcomeRes,
    pointsRes,
  ] = await Promise.all([
    dbQuery<{
      teams: string[] | null;
      competitions: string[] | null;
      seasons: number[] | null;
    }>(
      `
      SELECT
        ARRAY_REMOVE(ARRAY_AGG(DISTINCT team_played_name ORDER BY team_played_name), NULL) AS teams,
        ARRAY_REMOVE(ARRAY_AGG(DISTINCT competition_name ORDER BY competition_name), NULL) AS competitions,
        ARRAY_REMOVE(ARRAY_AGG(DISTINCT season_year ORDER BY season_year DESC), NULL) AS seasons
      FROM public.matches_scout
      WHERE athlete_id = $1 AND club_id = $2
      `,
      [athleteId, clubId],
    ),
    dbQuery<{
      team_played_name: string;
      matches_played: string;
      goals: string;
      assists: string;
    }>(
      `
      SELECT
        ms.team_played_name,
        COALESCE(SUM(ms.aggregated_match_count) FILTER (WHERE ms.is_wo = FALSE), 0)::TEXT AS matches_played,
        COALESCE(SUM(ms.goals), 0)::TEXT AS goals,
        COALESCE(SUM(ms.assists), 0)::TEXT AS assists
      FROM public.matches_scout ms
      WHERE ${whereClause}
      GROUP BY ms.team_played_name
      ORDER BY (COALESCE(SUM(ms.goals), 0) + COALESCE(SUM(ms.assists), 0)) DESC, ms.team_played_name ASC
      `,
      params,
    ),
    dbQuery<{
      month_key: string;
      matches_played: string;
      goals: string;
      assists: string;
    }>(
      `
      SELECT
        TO_CHAR(DATE_TRUNC('month', ms.match_date), 'YYYY-MM') AS month_key,
        COALESCE(SUM(ms.aggregated_match_count) FILTER (WHERE ms.is_wo = FALSE), 0)::TEXT AS matches_played,
        COALESCE(SUM(ms.goals), 0)::TEXT AS goals,
        COALESCE(SUM(ms.assists), 0)::TEXT AS assists
      FROM public.matches_scout ms
      WHERE ${whereClause}
      GROUP BY DATE_TRUNC('month', ms.match_date)
      ORDER BY DATE_TRUNC('month', ms.match_date) ASC
      `,
      params,
    ),
    dbQuery<{
      match_phase: MatchPhase;
      matches_played: string;
      goals: string;
      assists: string;
      wins: string;
    }>(
      `
      SELECT
        ms.match_phase,
        COALESCE(SUM(ms.aggregated_match_count) FILTER (WHERE ms.is_wo = FALSE), 0)::TEXT AS matches_played,
        COALESCE(SUM(ms.goals), 0)::TEXT AS goals,
        COALESCE(SUM(ms.assists), 0)::TEXT AS assists,
        COUNT(*) FILTER (WHERE ms.match_result = 'V' AND ms.is_wo = FALSE)::TEXT AS wins
      FROM public.matches_scout ms
      WHERE ${whereClause} AND ms.is_knockout = TRUE
      GROUP BY ms.match_phase
      ORDER BY ms.match_phase ASC
      `,
      params,
    ),
    dbQuery<{ key: FinishingType; total: string; goals: string; on_target: string }>(
      `
      SELECT
        fe.finishing_type AS key,
        COUNT(*)::TEXT AS total,
        COUNT(*) FILTER (WHERE fe.outcome = 'gol')::TEXT AS goals,
        COUNT(*) FILTER (WHERE fe.outcome IN ('gol', 'no_gol'))::TEXT AS on_target
      FROM public.match_finishing_events fe
      JOIN public.matches_scout ms ON ms.id = fe.match_scout_id
      WHERE ${whereClause}
      GROUP BY fe.finishing_type
      ORDER BY COUNT(*) DESC
      `,
      params,
    ),
    dbQuery<{ key: PitchZone; total: string; goals: string }>(
      `
      SELECT
        fe.pitch_zone AS key,
        COUNT(*)::TEXT AS total,
        COUNT(*) FILTER (WHERE fe.outcome = 'gol')::TEXT AS goals
      FROM public.match_finishing_events fe
      JOIN public.matches_scout ms ON ms.id = fe.match_scout_id
      WHERE ${whereClause}
      GROUP BY fe.pitch_zone
      ORDER BY COUNT(*) DESC
      `,
      params,
    ),
    dbQuery<{ key: ShootingLeg; total: string; goals: string }>(
      `
      SELECT
        fe.shooting_leg AS key,
        COUNT(*)::TEXT AS total,
        COUNT(*) FILTER (WHERE fe.outcome = 'gol')::TEXT AS goals
      FROM public.match_finishing_events fe
      JOIN public.matches_scout ms ON ms.id = fe.match_scout_id
      WHERE ${whereClause}
      GROUP BY fe.shooting_leg
      ORDER BY COUNT(*) DESC
      `,
      params,
    ),
    dbQuery<{ key: ShotOutcome; total: string }>(
      `
      SELECT fe.outcome AS key, COUNT(*)::TEXT AS total
      FROM public.match_finishing_events fe
      JOIN public.matches_scout ms ON ms.id = fe.match_scout_id
      WHERE ${whereClause}
      GROUP BY fe.outcome
      ORDER BY COUNT(*) DESC
      `,
      params,
    ),
    dbQuery<{
      id: string;
      pitch_x: string;
      pitch_y: string;
      outcome: ShotOutcome;
      finishing_type: FinishingType;
      shooting_leg: ShootingLeg;
      xg: string | null;
    }>(
      `
      SELECT
        fe.id,
        fe.pitch_x::TEXT,
        fe.pitch_y::TEXT,
        fe.outcome,
        fe.finishing_type,
        fe.shooting_leg,
        fe.xg::TEXT
      FROM public.match_finishing_events fe
      JOIN public.matches_scout ms ON ms.id = fe.match_scout_id
      WHERE ${whereClause} AND fe.pitch_x IS NOT NULL AND fe.pitch_y IS NOT NULL
      ORDER BY fe.created_at DESC
      LIMIT 300
      `,
      params,
    ),
  ]);

  const facets = facetsRes.rows[0];

  return {
    athleteId,
    seasonYear: filters?.seasonYear ?? null,
    scoutEntriesCount: Number(s?.scout_entries_count ?? 0),
    realMatchesPlayed: Number(s?.real_matches_played ?? 0),
    aggregatedEntriesCount: Number(s?.aggregated_entries_count ?? 0),
    woEntriesCount: Number(s?.wo_entries_count ?? 0),
    minutesPlayed: Number(s?.minutes_played ?? 0),
    goals,
    assists,
    goalContributions: goals + assists,
    winsWithScore: Number(s?.wins_with_score ?? 0),
    drawsWithScore: Number(s?.draws_with_score ?? 0),
    lossesWithScore: Number(s?.losses_with_score ?? 0),
    pointsEfficiencyPct: s?.points_efficiency_pct !== null && s?.points_efficiency_pct !== undefined
      ? Number(s.points_efficiency_pct)
      : null,
    avgScoutRating: s?.avg_scout_rating !== null && s?.avg_scout_rating !== undefined
      ? Number(s.avg_scout_rating)
      : null,
    totalXg: Number(s?.total_xg ?? 0),
    totalXgot: Number(s?.total_xgot ?? 0),
    totalXa: Number(s?.total_xa ?? 0),
    shotsTotal,
    shotsOnTarget,
    shotAccuracyPct: shotsTotal > 0 ? Number(((shotsOnTarget / shotsTotal) * 100).toFixed(1)) : null,
    availableTeams: facets?.teams ?? [],
    availableCompetitions: facets?.competitions ?? [],
    availableSeasons: facets?.seasons ?? [],
    byTeam: byTeamRes.rows.map((r) => {
      const m = Number(r.matches_played);
      const g = Number(r.goals);
      const a = Number(r.assists);
      const ga = g + a;
      return {
        teamPlayedName: r.team_played_name,
        matchesPlayed: m,
        goals: g,
        assists: a,
        goalContributions: ga,
        avgPerMatch: m > 0 ? Number((ga / m).toFixed(2)) : 0,
      };
    }),
    byMonth: byMonthRes.rows.map((r) => {
      const m = Number(r.matches_played);
      const g = Number(r.goals);
      const a = Number(r.assists);
      const ga = g + a;
      return {
        monthKey: r.month_key,
        matchesPlayed: m,
        goals: g,
        assists: a,
        goalContributions: ga,
        avgPerMatch: m > 0 ? Number((ga / m).toFixed(2)) : 0,
      };
    }),
    byKnockoutPhase: byKnockoutRes.rows.map((r) => ({
      matchPhase: r.match_phase,
      matchesPlayed: Number(r.matches_played),
      goals: Number(r.goals),
      assists: Number(r.assists),
      goalContributions: Number(r.goals) + Number(r.assists),
      wins: Number(r.wins),
    })),
    finishingBreakdown: {
      byType: byTypeRes.rows.map((r) => ({
        key: r.key,
        total: Number(r.total),
        goals: Number(r.goals),
        onTarget: Number(r.on_target),
      })),
      byZone: byZoneRes.rows.map((r) => ({
        key: r.key,
        total: Number(r.total),
        goals: Number(r.goals),
      })),
      byLeg: byLegRes.rows.map((r) => ({
        key: r.key,
        total: Number(r.total),
        goals: Number(r.goals),
      })),
      byOutcome: byOutcomeRes.rows.map((r) => ({
        key: r.key,
        total: Number(r.total),
      })),
      points: pointsRes.rows.map((r) => ({
        id: r.id,
        pitchX: Number(r.pitch_x),
        pitchY: Number(r.pitch_y),
        outcome: r.outcome,
        finishingType: r.finishing_type,
        shootingLeg: r.shooting_leg,
        xg: r.xg !== null ? Number(r.xg) : null,
      })),
    },
  };
}
