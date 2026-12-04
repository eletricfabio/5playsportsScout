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
  penaltyGoals: number | null;
  npxg: number | null;
  headedShots: number | null;
  passesCompleted: number | null;
  passesAttempted: number | null;
  longPassesCompleted: number | null;
  longPassesAttempted: number | null;
  lineBreakingPasses: number | null;
  bigChancesCreated: number | null;
  crossesCompleted: number | null;
  crossesAttempted: number | null;
  duelsWon: number | null;
  duelsAttempted: number | null;
  aerialDuelsAttempted: number | null;
  touchesInOppBox: number | null;
  dispossessed: number | null;
  foulsWon: number | null;
  penaltiesWon: number | null;
  tackles: number | null;
  interceptions: number | null;
  shotsBlocked: number | null;
  foulsCommitted: number | null;
  ballRecoveries: number | null;
  recoveriesFinalThird: number | null;
  dribbledPast: number | null;
  clearances: number | null;
  cleanSheets: number | null;
  goalsConceded: number | null;
  xgConceded: number | null;
  yellowCards: number | null;
  redCards: number | null;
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
  penalty_goals: number | null;
  npxg: string | null;
  headed_shots: number | null;
  passes_completed: number | null;
  passes_attempted: number | null;
  long_passes_completed: number | null;
  long_passes_attempted: number | null;
  line_breaking_passes: number | null;
  big_chances_created: number | null;
  crosses_completed: number | null;
  crosses_attempted: number | null;
  duels_won: number | null;
  duels_attempted: number | null;
  aerial_duels_attempted: number | null;
  touches_in_opp_box: number | null;
  dispossessed: number | null;
  fouls_won: number | null;
  penalties_won: number | null;
  tackles: number | null;
  interceptions: number | null;
  shots_blocked: number | null;
  fouls_committed: number | null;
  ball_recoveries: number | null;
  recoveries_final_third: number | null;
  dribbled_past: number | null;
  clearances: number | null;
  clean_sheets: number | null;
  goals_conceded: number | null;
  xg_conceded: string | null;
  yellow_cards: number | null;
  red_cards: number | null;
  notes: string | null;
  source_import_batch_id: string | null;
  created_at: Date;
}

const MATCH_SELECT_COLUMNS = `
  id, athlete_id, club_id, category_id, team_played_name, match_date, season_year,
  competition_name, match_context, match_phase, is_knockout, opponent_name,
  goals_for, goals_against, match_result, is_aggregated, aggregated_match_count,
  is_wo, wo_reason, minutes_played, is_starter, position_played, scout_rating::TEXT,
  goals, assists, xg::TEXT, xgot::TEXT, xa::TEXT, shots_total, shots_on_target,
  touches, chances_created, aerial_duels_won, defensive_actions,
  dribbles_attempted, dribbles_completed,
  penalty_goals, npxg::TEXT, headed_shots, passes_completed, passes_attempted,
  long_passes_completed, long_passes_attempted, line_breaking_passes,
  big_chances_created, crosses_completed, crosses_attempted,
  duels_won, duels_attempted, aerial_duels_attempted, touches_in_opp_box,
  dispossessed, fouls_won, penalties_won, tackles, interceptions, shots_blocked,
  fouls_committed, ball_recoveries, recoveries_final_third, dribbled_past,
  clearances, clean_sheets, goals_conceded, xg_conceded::TEXT,
  yellow_cards, red_cards, notes, source_import_batch_id, created_at
`;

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
    penaltyGoals: r.penalty_goals,
    npxg: r.npxg !== null ? Number(r.npxg) : null,
    headedShots: r.headed_shots,
    passesCompleted: r.passes_completed,
    passesAttempted: r.passes_attempted,
    longPassesCompleted: r.long_passes_completed,
    longPassesAttempted: r.long_passes_attempted,
    lineBreakingPasses: r.line_breaking_passes,
    bigChancesCreated: r.big_chances_created,
    crossesCompleted: r.crosses_completed,
    crossesAttempted: r.crosses_attempted,
    duelsWon: r.duels_won,
    duelsAttempted: r.duels_attempted,
    aerialDuelsAttempted: r.aerial_duels_attempted,
    touchesInOppBox: r.touches_in_opp_box,
    dispossessed: r.dispossessed,
    foulsWon: r.fouls_won,
    penaltiesWon: r.penalties_won,
    tackles: r.tackles,
    interceptions: r.interceptions,
    shotsBlocked: r.shots_blocked,
    foulsCommitted: r.fouls_committed,
    ballRecoveries: r.ball_recoveries,
    recoveriesFinalThird: r.recoveries_final_third,
    dribbledPast: r.dribbled_past,
    clearances: r.clearances,
    cleanSheets: r.clean_sheets,
    goalsConceded: r.goals_conceded,
    xgConceded: r.xg_conceded !== null ? Number(r.xg_conceded) : null,
    yellowCards: r.yellow_cards,
    redCards: r.red_cards,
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
    SELECT ${MATCH_SELECT_COLUMNS}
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
    SELECT ${MATCH_SELECT_COLUMNS}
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
  penaltyGoals?: number | null;
  npxg?: number | null;
  headedShots?: number | null;
  passesCompleted?: number | null;
  passesAttempted?: number | null;
  longPassesCompleted?: number | null;
  longPassesAttempted?: number | null;
  lineBreakingPasses?: number | null;
  bigChancesCreated?: number | null;
  crossesCompleted?: number | null;
  crossesAttempted?: number | null;
  duelsWon?: number | null;
  duelsAttempted?: number | null;
  aerialDuelsAttempted?: number | null;
  touchesInOppBox?: number | null;
  dispossessed?: number | null;
  foulsWon?: number | null;
  penaltiesWon?: number | null;
  tackles?: number | null;
  interceptions?: number | null;
  shotsBlocked?: number | null;
  foulsCommitted?: number | null;
  ballRecoveries?: number | null;
  recoveriesFinalThird?: number | null;
  dribbledPast?: number | null;
  clearances?: number | null;
  cleanSheets?: number | null;
  goalsConceded?: number | null;
  xgConceded?: number | null;
  yellowCards?: number | null;
  redCards?: number | null;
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
      dribbles_attempted, dribbles_completed,
      penalty_goals, npxg, headed_shots, passes_completed, passes_attempted,
      long_passes_completed, long_passes_attempted, line_breaking_passes,
      big_chances_created, crosses_completed, crosses_attempted,
      duels_won, duels_attempted, aerial_duels_attempted, touches_in_opp_box,
      dispossessed, fouls_won, penalties_won, tackles, interceptions, shots_blocked,
      fouls_committed, ball_recoveries, recoveries_final_third, dribbled_past,
      clearances, clean_sheets, goals_conceded, xg_conceded,
      yellow_cards, red_cards,
      notes, source_import_batch_id, recorded_by_user_id
    )
    VALUES (
      $1, $2, $3, $4, $5::DATE, $6,
      $7, $8::public.match_context, $9::public.match_phase, $10, $11,
      $12, $13, $14::public.match_outcome, $15, $16,
      $17, $18, $19, $20, $21::public.tactical_position, $22,
      $23, $24, $25, $26, $27, $28, $29,
      $30, $31, $32, $33,
      $34, $35,
      $36, $37, $38, $39, $40,
      $41, $42, $43,
      $44, $45, $46,
      $47, $48, $49, $50,
      $51, $52, $53, $54, $55, $56,
      $57, $58, $59, $60,
      $61, $62, $63, $64,
      $65, $66,
      $67, $68, $69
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
      input.penaltyGoals ?? null,
      input.npxg ?? null,
      input.headedShots ?? null,
      input.passesCompleted ?? null,
      input.passesAttempted ?? null,
      input.longPassesCompleted ?? null,
      input.longPassesAttempted ?? null,
      input.lineBreakingPasses ?? null,
      input.bigChancesCreated ?? null,
      input.crossesCompleted ?? null,
      input.crossesAttempted ?? null,
      input.duelsWon ?? null,
      input.duelsAttempted ?? null,
      input.aerialDuelsAttempted ?? null,
      input.touchesInOppBox ?? null,
      input.dispossessed ?? null,
      input.foulsWon ?? null,
      input.penaltiesWon ?? null,
      input.tackles ?? null,
      input.interceptions ?? null,
      input.shotsBlocked ?? null,
      input.foulsCommitted ?? null,
      input.ballRecoveries ?? null,
      input.recoveriesFinalThird ?? null,
      input.dribbledPast ?? null,
      input.clearances ?? null,
      input.cleanSheets ?? null,
      input.goalsConceded ?? null,
      input.xgConceded ?? null,
      input.yellowCards ?? null,
      input.redCards ?? null,
      input.notes ?? null,
      input.sourceImportBatchId ?? null,
      input.recordedByUserId ?? null,
    ],
    client,
  );
  return { id: res.rows[0].id };
}

export type UpdateMatchScoutInput = Partial<
  Omit<CreateMatchScoutInput, 'athleteId' | 'clubId' | 'sourceImportBatchId' | 'recordedByUserId'>
>;

export async function updateMatchScout(
  matchId: string,
  clubId: string,
  patch: UpdateMatchScoutInput,
): Promise<MatchScoutRecord | null> {
  const fieldMap: Array<[keyof UpdateMatchScoutInput, string, string?]> = [
    ['categoryId', 'category_id'],
    ['teamPlayedName', 'team_played_name'],
    ['matchDate', 'match_date', '::DATE'],
    ['seasonYear', 'season_year'],
    ['competitionName', 'competition_name'],
    ['matchContext', 'match_context', '::public.match_context'],
    ['matchPhase', 'match_phase', '::public.match_phase'],
    ['isKnockout', 'is_knockout'],
    ['opponentName', 'opponent_name'],
    ['goalsFor', 'goals_for'],
    ['goalsAgainst', 'goals_against'],
    ['matchResult', 'match_result', '::public.match_outcome'],
    ['isAggregated', 'is_aggregated'],
    ['aggregatedMatchCount', 'aggregated_match_count'],
    ['isWo', 'is_wo'],
    ['woReason', 'wo_reason'],
    ['minutesPlayed', 'minutes_played'],
    ['isStarter', 'is_starter'],
    ['positionPlayed', 'position_played', '::public.tactical_position'],
    ['scoutRating', 'scout_rating'],
    ['goals', 'goals'],
    ['assists', 'assists'],
    ['xg', 'xg'],
    ['xgot', 'xgot'],
    ['xa', 'xa'],
    ['shotsTotal', 'shots_total'],
    ['shotsOnTarget', 'shots_on_target'],
    ['touches', 'touches'],
    ['chancesCreated', 'chances_created'],
    ['aerialDuelsWon', 'aerial_duels_won'],
    ['defensiveActions', 'defensive_actions'],
    ['dribblesAttempted', 'dribbles_attempted'],
    ['dribblesCompleted', 'dribbles_completed'],
    ['penaltyGoals', 'penalty_goals'],
    ['npxg', 'npxg'],
    ['headedShots', 'headed_shots'],
    ['passesCompleted', 'passes_completed'],
    ['passesAttempted', 'passes_attempted'],
    ['longPassesCompleted', 'long_passes_completed'],
    ['longPassesAttempted', 'long_passes_attempted'],
    ['lineBreakingPasses', 'line_breaking_passes'],
    ['bigChancesCreated', 'big_chances_created'],
    ['crossesCompleted', 'crosses_completed'],
    ['crossesAttempted', 'crosses_attempted'],
    ['duelsWon', 'duels_won'],
    ['duelsAttempted', 'duels_attempted'],
    ['aerialDuelsAttempted', 'aerial_duels_attempted'],
    ['touchesInOppBox', 'touches_in_opp_box'],
    ['dispossessed', 'dispossessed'],
    ['foulsWon', 'fouls_won'],
    ['penaltiesWon', 'penalties_won'],
    ['tackles', 'tackles'],
    ['interceptions', 'interceptions'],
    ['shotsBlocked', 'shots_blocked'],
    ['foulsCommitted', 'fouls_committed'],
    ['ballRecoveries', 'ball_recoveries'],
    ['recoveriesFinalThird', 'recoveries_final_third'],
    ['dribbledPast', 'dribbled_past'],
    ['clearances', 'clearances'],
    ['cleanSheets', 'clean_sheets'],
    ['goalsConceded', 'goals_conceded'],
    ['xgConceded', 'xg_conceded'],
    ['yellowCards', 'yellow_cards'],
    ['redCards', 'red_cards'],
    ['notes', 'notes'],
  ];

  const sets: string[] = [];
  const params: unknown[] = [];

  for (const [key, col, cast] of fieldMap) {
    if (patch[key] !== undefined) {
      params.push(patch[key]);
      sets.push(`${col} = $${params.length}${cast ?? ''}`);
    }
  }

  if (sets.length === 0) {
    return findMatchScoutById(matchId, clubId);
  }

  params.push(matchId, clubId);
  const res = await dbQuery<{ id: string }>(
    `
    UPDATE public.matches_scout
    SET ${sets.join(', ')}
    WHERE id = $${params.length - 1} AND club_id = $${params.length}
    RETURNING id
    `,
    params,
  );
  if (!res.rows[0]) return null;
  return findMatchScoutById(matchId, clubId);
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

export type SeasonMetricGroupKey =
  | 'lances'
  | 'passes'
  | 'posse'
  | 'defesa'
  | 'disciplina';

export interface SeasonPerformanceMetricItem {
  key: string;
  label: string;
  format: 'int' | 'decimal2' | 'pct1';
  higherIsBetter: boolean;
  totalValue: number | null;
  per90Value: number | null;
  percentile: number | null;
}

export interface SeasonPerformanceGroup {
  key: SeasonMetricGroupKey;
  label: string;
  metrics: SeasonPerformanceMetricItem[];
}

export interface SeasonPerformanceBreakdown {
  seasonYear: number | null;
  competitionName: string | null;
  position: TacticalPosition | null;
  minutesPlayed: number;
  peerCount: number;
  groups: SeasonPerformanceGroup[];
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
  seasonPerformance: SeasonPerformanceBreakdown;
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

interface RawSeasonAggRow {
  athlete_id: string;
  entries_count: string;
  minutes_played: string;
  goals: string;
  assists: string;
  xg_sum: string | null;
  xgot_sum: string | null;
  xa_sum: string | null;
  shots_total: string;
  shots_on_target: string;
  touches_sum: string | null;
  chances_created_sum: string | null;
  aerial_duels_won_sum: string | null;
  defensive_actions_sum: string | null;
  dribbles_attempted_sum: string | null;
  dribbles_completed_sum: string | null;
  penalty_goals_sum: string | null;
  npxg_sum: string | null;
  headed_shots_sum: string | null;
  passes_completed_sum: string | null;
  passes_attempted_sum: string | null;
  long_passes_completed_sum: string | null;
  long_passes_attempted_sum: string | null;
  line_breaking_passes_sum: string | null;
  big_chances_created_sum: string | null;
  crosses_completed_sum: string | null;
  crosses_attempted_sum: string | null;
  duels_won_sum: string | null;
  duels_attempted_sum: string | null;
  aerial_duels_attempted_sum: string | null;
  touches_in_opp_box_sum: string | null;
  dispossessed_sum: string | null;
  fouls_won_sum: string | null;
  penalties_won_sum: string | null;
  tackles_sum: string | null;
  interceptions_sum: string | null;
  shots_blocked_sum: string | null;
  fouls_committed_sum: string | null;
  ball_recoveries_sum: string | null;
  recoveries_final_third_sum: string | null;
  dribbled_past_sum: string | null;
  clearances_sum: string | null;
  clean_sheets_sum: string | null;
  goals_conceded_sum: string | null;
  xg_conceded_sum: string | null;
  yellow_cards_sum: string | null;
  red_cards_sum: string | null;
}

const SEASON_AGG_SELECT_COLUMNS = `
  ms.athlete_id,
  COUNT(*)::TEXT AS entries_count,
  COALESCE(SUM(ms.minutes_played), 0)::TEXT AS minutes_played,
  COALESCE(SUM(ms.goals), 0)::TEXT AS goals,
  COALESCE(SUM(ms.assists), 0)::TEXT AS assists,
  SUM(ms.xg)::TEXT AS xg_sum,
  SUM(ms.xgot)::TEXT AS xgot_sum,
  SUM(ms.xa)::TEXT AS xa_sum,
  COALESCE(SUM(ms.shots_total), 0)::TEXT AS shots_total,
  COALESCE(SUM(ms.shots_on_target), 0)::TEXT AS shots_on_target,
  SUM(ms.touches)::TEXT AS touches_sum,
  SUM(ms.chances_created)::TEXT AS chances_created_sum,
  SUM(ms.aerial_duels_won)::TEXT AS aerial_duels_won_sum,
  SUM(ms.defensive_actions)::TEXT AS defensive_actions_sum,
  SUM(ms.dribbles_attempted)::TEXT AS dribbles_attempted_sum,
  SUM(ms.dribbles_completed)::TEXT AS dribbles_completed_sum,
  SUM(ms.penalty_goals)::TEXT AS penalty_goals_sum,
  SUM(ms.npxg)::TEXT AS npxg_sum,
  SUM(ms.headed_shots)::TEXT AS headed_shots_sum,
  SUM(ms.passes_completed)::TEXT AS passes_completed_sum,
  SUM(ms.passes_attempted)::TEXT AS passes_attempted_sum,
  SUM(ms.long_passes_completed)::TEXT AS long_passes_completed_sum,
  SUM(ms.long_passes_attempted)::TEXT AS long_passes_attempted_sum,
  SUM(ms.line_breaking_passes)::TEXT AS line_breaking_passes_sum,
  SUM(ms.big_chances_created)::TEXT AS big_chances_created_sum,
  SUM(ms.crosses_completed)::TEXT AS crosses_completed_sum,
  SUM(ms.crosses_attempted)::TEXT AS crosses_attempted_sum,
  SUM(ms.duels_won)::TEXT AS duels_won_sum,
  SUM(ms.duels_attempted)::TEXT AS duels_attempted_sum,
  SUM(ms.aerial_duels_attempted)::TEXT AS aerial_duels_attempted_sum,
  SUM(ms.touches_in_opp_box)::TEXT AS touches_in_opp_box_sum,
  SUM(ms.dispossessed)::TEXT AS dispossessed_sum,
  SUM(ms.fouls_won)::TEXT AS fouls_won_sum,
  SUM(ms.penalties_won)::TEXT AS penalties_won_sum,
  SUM(ms.tackles)::TEXT AS tackles_sum,
  SUM(ms.interceptions)::TEXT AS interceptions_sum,
  SUM(ms.shots_blocked)::TEXT AS shots_blocked_sum,
  SUM(ms.fouls_committed)::TEXT AS fouls_committed_sum,
  SUM(ms.ball_recoveries)::TEXT AS ball_recoveries_sum,
  SUM(ms.recoveries_final_third)::TEXT AS recoveries_final_third_sum,
  SUM(ms.dribbled_past)::TEXT AS dribbled_past_sum,
  SUM(ms.clearances)::TEXT AS clearances_sum,
  SUM(ms.clean_sheets)::TEXT AS clean_sheets_sum,
  SUM(ms.goals_conceded)::TEXT AS goals_conceded_sum,
  SUM(ms.xg_conceded)::TEXT AS xg_conceded_sum,
  SUM(ms.yellow_cards)::TEXT AS yellow_cards_sum,
  SUM(ms.red_cards)::TEXT AS red_cards_sum
`;

function toNumOrNull(val: string | null | undefined): number | null {
  if (val === null || val === undefined) return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

interface MetricExtractor {
  key: string;
  label: string;
  format: 'int' | 'decimal2' | 'pct1';
  higherIsBetter: boolean;
  isPct?: boolean;
  extractTotal: (r: RawSeasonAggRow) => number | null;
}

function buildRate(row: RawSeasonAggRow, spec: MetricExtractor): { total: number | null; per90: number | null; rankValue: number | null } {
  const total = spec.extractTotal(row);
  if (total === null) {
    return { total: null, per90: null, rankValue: null };
  }
  const minutes = Number(row.minutes_played || 0);
  if (spec.isPct) {
    return {
      total: Number(total.toFixed(1)),
      per90: Number(total.toFixed(1)),
      rankValue: minutes > 0 ? total : null,
    };
  }
  const per90 = minutes > 0 ? Number(((total / minutes) * 90).toFixed(2)) : null;
  return {
    total: spec.format === 'decimal2' ? Number(total.toFixed(2)) : Math.round(total),
    per90,
    rankValue: per90,
  };
}

function computePct(numStr: string | null, denStr: string | null): number | null {
  const num = toNumOrNull(numStr);
  const den = toNumOrNull(denStr);
  if (num === null || den === null || den <= 0) return null;
  return Math.min(100, (num / den) * 100);
}

const SEASON_METRIC_GROUPS: ReadonlyArray<{
  key: SeasonMetricGroupKey;
  label: string;
  metrics: MetricExtractor[];
}> = [
  {
    key: 'lances',
    label: 'Lances',
    metrics: [
      {
        key: 'goals',
        label: 'Gols',
        format: 'int',
        higherIsBetter: true,
        extractTotal: (r) => (Number(r.entries_count) > 0 ? Number(r.goals) : null),
      },
      {
        key: 'xg',
        label: 'Gols esperados (xG)',
        format: 'decimal2',
        higherIsBetter: true,
        extractTotal: (r) => toNumOrNull(r.xg_sum),
      },
      {
        key: 'xgot',
        label: 'xG no alvo (xGOT)',
        format: 'decimal2',
        higherIsBetter: true,
        extractTotal: (r) => toNumOrNull(r.xgot_sum),
      },
      {
        key: 'penaltyGoals',
        label: 'Gols de pênalti',
        format: 'int',
        higherIsBetter: true,
        extractTotal: (r) => toNumOrNull(r.penalty_goals_sum),
      },
      {
        key: 'npxg',
        label: 'xG sem pênaltis',
        format: 'decimal2',
        higherIsBetter: true,
        extractTotal: (r) => toNumOrNull(r.npxg_sum),
      },
      {
        key: 'shotsTotal',
        label: 'Chutes',
        format: 'int',
        higherIsBetter: true,
        extractTotal: (r) => (Number(r.entries_count) > 0 ? Number(r.shots_total) : null),
      },
      {
        key: 'shotsOnTarget',
        label: 'Finalizações no gol',
        format: 'int',
        higherIsBetter: true,
        extractTotal: (r) => (Number(r.entries_count) > 0 ? Number(r.shots_on_target) : null),
      },
      {
        key: 'headedShots',
        label: 'Finalizações de cabeça',
        format: 'int',
        higherIsBetter: true,
        extractTotal: (r) => toNumOrNull(r.headed_shots_sum),
      },
    ],
  },
  {
    key: 'passes',
    label: 'Passes',
    metrics: [
      {
        key: 'assists',
        label: 'Assistências',
        format: 'int',
        higherIsBetter: true,
        extractTotal: (r) => (Number(r.entries_count) > 0 ? Number(r.assists) : null),
      },
      {
        key: 'xa',
        label: 'Assistências esperadas (xA)',
        format: 'decimal2',
        higherIsBetter: true,
        extractTotal: (r) => toNumOrNull(r.xa_sum),
      },
      {
        key: 'passesCompleted',
        label: 'Passes bem-sucedidos',
        format: 'int',
        higherIsBetter: true,
        extractTotal: (r) => toNumOrNull(r.passes_completed_sum),
      },
      {
        key: 'passesAccuracyPct',
        label: 'Passes bem-sucedidos %',
        format: 'pct1',
        higherIsBetter: true,
        isPct: true,
        extractTotal: (r) => computePct(r.passes_completed_sum, r.passes_attempted_sum),
      },
      {
        key: 'longPassesCompleted',
        label: 'Passes longos certos',
        format: 'int',
        higherIsBetter: true,
        extractTotal: (r) => toNumOrNull(r.long_passes_completed_sum),
      },
      {
        key: 'longPassesAccuracyPct',
        label: 'Passes longos certos %',
        format: 'pct1',
        higherIsBetter: true,
        isPct: true,
        extractTotal: (r) => computePct(r.long_passes_completed_sum, r.long_passes_attempted_sum),
      },
      {
        key: 'lineBreakingPasses',
        label: 'Passes que quebram linhas',
        format: 'int',
        higherIsBetter: true,
        extractTotal: (r) => toNumOrNull(r.line_breaking_passes_sum),
      },
      {
        key: 'chancesCreated',
        label: 'Chances criadas',
        format: 'int',
        higherIsBetter: true,
        extractTotal: (r) => toNumOrNull(r.chances_created_sum),
      },
      {
        key: 'bigChancesCreated',
        label: 'Grandes chances criadas',
        format: 'int',
        higherIsBetter: true,
        extractTotal: (r) => toNumOrNull(r.big_chances_created_sum),
      },
      {
        key: 'crossesCompleted',
        label: 'Cruzamentos bem-sucedidos',
        format: 'int',
        higherIsBetter: true,
        extractTotal: (r) => toNumOrNull(r.crosses_completed_sum),
      },
      {
        key: 'crossesAccuracyPct',
        label: 'Cruzamentos bem-sucedidos %',
        format: 'pct1',
        higherIsBetter: true,
        isPct: true,
        extractTotal: (r) => computePct(r.crosses_completed_sum, r.crosses_attempted_sum),
      },
    ],
  },
  {
    key: 'posse',
    label: 'Posse',
    metrics: [
      {
        key: 'dribblesCompleted',
        label: 'Dribles certos',
        format: 'int',
        higherIsBetter: true,
        extractTotal: (r) => toNumOrNull(r.dribbles_completed_sum),
      },
      {
        key: 'dribblesSuccessPct',
        label: 'Dribles certos %',
        format: 'pct1',
        higherIsBetter: true,
        isPct: true,
        extractTotal: (r) => computePct(r.dribbles_completed_sum, r.dribbles_attempted_sum),
      },
      {
        key: 'duelsWon',
        label: 'Disputas ganhas',
        format: 'int',
        higherIsBetter: true,
        extractTotal: (r) => toNumOrNull(r.duels_won_sum),
      },
      {
        key: 'duelsWonPct',
        label: 'Disputas ganhas %',
        format: 'pct1',
        higherIsBetter: true,
        isPct: true,
        extractTotal: (r) => computePct(r.duels_won_sum, r.duels_attempted_sum),
      },
      {
        key: 'aerialDuelsWon',
        label: 'Disputas aéreas vencidas',
        format: 'int',
        higherIsBetter: true,
        extractTotal: (r) => toNumOrNull(r.aerial_duels_won_sum),
      },
      {
        key: 'aerialDuelsWonPct',
        label: 'Duelos aéreos vencidos %',
        format: 'pct1',
        higherIsBetter: true,
        isPct: true,
        extractTotal: (r) => computePct(r.aerial_duels_won_sum, r.aerial_duels_attempted_sum),
      },
      {
        key: 'touches',
        label: 'Toques',
        format: 'int',
        higherIsBetter: true,
        extractTotal: (r) => toNumOrNull(r.touches_sum),
      },
      {
        key: 'touchesInOppBox',
        label: 'Toques na área adversária',
        format: 'int',
        higherIsBetter: true,
        extractTotal: (r) => toNumOrNull(r.touches_in_opp_box_sum),
      },
      {
        key: 'dispossessed',
        label: 'Bolas roubadas',
        format: 'int',
        higherIsBetter: false,
        extractTotal: (r) => toNumOrNull(r.dispossessed_sum),
      },
      {
        key: 'foulsWon',
        label: 'Faltas sofridas',
        format: 'int',
        higherIsBetter: true,
        extractTotal: (r) => toNumOrNull(r.fouls_won_sum),
      },
      {
        key: 'penaltiesWon',
        label: 'Pênaltis sofridos',
        format: 'int',
        higherIsBetter: true,
        extractTotal: (r) => toNumOrNull(r.penalties_won_sum),
      },
    ],
  },
  {
    key: 'defesa',
    label: 'Defesa',
    metrics: [
      {
        key: 'defensiveActions',
        label: 'Ações defensivas',
        format: 'int',
        higherIsBetter: true,
        extractTotal: (r) => toNumOrNull(r.defensive_actions_sum),
      },
      {
        key: 'tackles',
        label: 'Desarmes',
        format: 'int',
        higherIsBetter: true,
        extractTotal: (r) => toNumOrNull(r.tackles_sum),
      },
      {
        key: 'interceptions',
        label: 'Intercepções',
        format: 'int',
        higherIsBetter: true,
        extractTotal: (r) => toNumOrNull(r.interceptions_sum),
      },
      {
        key: 'shotsBlocked',
        label: 'Chutes bloqueados',
        format: 'int',
        higherIsBetter: true,
        extractTotal: (r) => toNumOrNull(r.shots_blocked_sum),
      },
      {
        key: 'foulsCommitted',
        label: 'Faltas',
        format: 'int',
        higherIsBetter: false,
        extractTotal: (r) => toNumOrNull(r.fouls_committed_sum),
      },
      {
        key: 'ballRecoveries',
        label: 'Recup. posse de bola',
        format: 'int',
        higherIsBetter: true,
        extractTotal: (r) => toNumOrNull(r.ball_recoveries_sum),
      },
      {
        key: 'recoveriesFinalThird',
        label: 'Posse recuperada no terço final',
        format: 'int',
        higherIsBetter: true,
        extractTotal: (r) => toNumOrNull(r.recoveries_final_third_sum),
      },
      {
        key: 'dribbledPast',
        label: 'Dribles sofridos',
        format: 'int',
        higherIsBetter: false,
        extractTotal: (r) => toNumOrNull(r.dribbled_past_sum),
      },
      {
        key: 'clearances',
        label: 'Bolas afastadas',
        format: 'int',
        higherIsBetter: true,
        extractTotal: (r) => toNumOrNull(r.clearances_sum),
      },
      {
        key: 'cleanSheets',
        label: 'Jogos sem sofrer gols',
        format: 'int',
        higherIsBetter: true,
        extractTotal: (r) => toNumOrNull(r.clean_sheets_sum),
      },
      {
        key: 'goalsConceded',
        label: 'Gols sofridos (em campo)',
        format: 'int',
        higherIsBetter: false,
        extractTotal: (r) => toNumOrNull(r.goals_conceded_sum),
      },
      {
        key: 'xgConceded',
        label: 'xG contra enquanto em campo',
        format: 'decimal2',
        higherIsBetter: false,
        extractTotal: (r) => toNumOrNull(r.xg_conceded_sum),
      },
    ],
  },
  {
    key: 'disciplina',
    label: 'Disciplina',
    metrics: [
      {
        key: 'yellowCards',
        label: 'Cartões amarelos',
        format: 'int',
        higherIsBetter: false,
        extractTotal: (r) => toNumOrNull(r.yellow_cards_sum),
      },
      {
        key: 'redCards',
        label: 'Cartões vermelhos',
        format: 'int',
        higherIsBetter: false,
        extractTotal: (r) => toNumOrNull(r.red_cards_sum),
      },
    ],
  },
];

function computePositionPercentile(
  targetRankValue: number | null,
  peerRows: RawSeasonAggRow[],
  spec: MetricExtractor,
): number | null {
  if (targetRankValue === null) return null;
  const eligibleValues: number[] = [];
  for (const peer of peerRows) {
    const { rankValue } = buildRate(peer, spec);
    if (rankValue !== null) {
      eligibleValues.push(rankValue);
    }
  }
  const n = eligibleValues.length;
  if (n < 2) return null;

  let strictlyBetterCount = 0;
  let equalCount = 0;
  for (const v of eligibleValues) {
    if (Math.abs(v - targetRankValue) < 1e-9) {
      equalCount += 1;
    } else if (spec.higherIsBetter ? v < targetRankValue : v > targetRankValue) {
      strictlyBetterCount += 1;
    }
  }

  const rawPct = ((strictlyBetterCount + 0.5 * Math.max(0, equalCount - 1)) / (n - 1)) * 100;
  return Math.max(0, Math.min(100, Math.round(rawPct)));
}

export async function getAthleteScoutMetrics(
  athleteId: string,
  clubId: string,
  filters?: ScoutMetricsFilters,
): Promise<AthleteScoutMetricsSummary> {
  const conditions: string[] = ['ms.athlete_id = $1', 'ms.club_id = $2'];
  const params: unknown[] = [athleteId, clubId];

  const peerConditions: string[] = ['ms.club_id = $1', 'a.is_active = TRUE'];
  const peerParams: unknown[] = [clubId];

  if (filters?.seasonYear !== undefined) {
    params.push(filters.seasonYear);
    conditions.push(`ms.season_year = $${params.length}`);

    peerParams.push(filters.seasonYear);
    peerConditions.push(`ms.season_year = $${peerParams.length}`);
  }
  if (filters?.categoryId) {
    params.push(filters.categoryId);
    conditions.push(`ms.category_id = $${params.length}`);

    peerParams.push(filters.categoryId);
    peerConditions.push(`ms.category_id = $${peerParams.length}`);
  }
  if (filters?.teamPlayedName) {
    params.push(filters.teamPlayedName);
    conditions.push(`ms.team_played_name = $${params.length}`);
  }
  if (filters?.competitionName) {
    params.push(filters.competitionName);
    conditions.push(`ms.competition_name = $${params.length}`);

    peerParams.push(filters.competitionName);
    peerConditions.push(`ms.competition_name = $${peerParams.length}`);
  }
  if (filters?.matchContext) {
    params.push(filters.matchContext);
    conditions.push(`ms.match_context = $${params.length}::public.match_context`);

    peerParams.push(filters.matchContext);
    peerConditions.push(`ms.match_context = $${peerParams.length}::public.match_context`);
  }
  if (filters?.isKnockout !== undefined) {
    params.push(filters.isKnockout);
    conditions.push(`ms.is_knockout = $${params.length}`);

    peerParams.push(filters.isKnockout);
    peerConditions.push(`ms.is_knockout = $${peerParams.length}`);
  }
  if (filters?.fromDate) {
    params.push(filters.fromDate);
    conditions.push(`ms.match_date >= $${params.length}::DATE`);

    peerParams.push(filters.fromDate);
    peerConditions.push(`ms.match_date >= $${peerParams.length}::DATE`);
  }
  if (filters?.toDate) {
    params.push(filters.toDate);
    conditions.push(`ms.match_date <= $${params.length}::DATE`);

    peerParams.push(filters.toDate);
    peerConditions.push(`ms.match_date <= $${peerParams.length}::DATE`);
  }

  const whereClause = conditions.join(' AND ');

  const [summaryRes, targetSeasonRes, athletePosRes] = await Promise.all([
    dbQuery<{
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
    ),
    dbQuery<RawSeasonAggRow>(
      `
      SELECT ${SEASON_AGG_SELECT_COLUMNS}
      FROM public.matches_scout ms
      WHERE ${whereClause}
      GROUP BY ms.athlete_id
      `,
      params,
    ),
    dbQuery<{ primary_position: TacticalPosition }>(
      `SELECT primary_position FROM public.athletes WHERE id = $1 AND club_id = $2 LIMIT 1`,
      [athleteId, clubId],
    ),
  ]);

  const targetPosition = athletePosRes.rows[0]?.primary_position ?? null;

  let peerRows: RawSeasonAggRow[] = [];
  if (targetPosition) {
    peerParams.push(targetPosition);
    peerConditions.push(`a.primary_position = $${peerParams.length}::public.tactical_position`);
    const peerRes = await dbQuery<RawSeasonAggRow>(
      `
      SELECT ${SEASON_AGG_SELECT_COLUMNS}
      FROM public.matches_scout ms
      JOIN public.athletes a ON a.id = ms.athlete_id
      WHERE ${peerConditions.join(' AND ')}
      GROUP BY ms.athlete_id
      HAVING COALESCE(SUM(ms.minutes_played), 0) > 0
      `,
      peerParams,
    );
    peerRows = peerRes.rows;
  }

  const targetSeasonRow: RawSeasonAggRow = targetSeasonRes.rows[0] ?? {
    athlete_id: athleteId,
    entries_count: '0',
    minutes_played: '0',
    goals: '0',
    assists: '0',
    xg_sum: null,
    xgot_sum: null,
    xa_sum: null,
    shots_total: '0',
    shots_on_target: '0',
    touches_sum: null,
    chances_created_sum: null,
    aerial_duels_won_sum: null,
    defensive_actions_sum: null,
    dribbles_attempted_sum: null,
    dribbles_completed_sum: null,
    penalty_goals_sum: null,
    npxg_sum: null,
    headed_shots_sum: null,
    passes_completed_sum: null,
    passes_attempted_sum: null,
    long_passes_completed_sum: null,
    long_passes_attempted_sum: null,
    line_breaking_passes_sum: null,
    big_chances_created_sum: null,
    crosses_completed_sum: null,
    crosses_attempted_sum: null,
    duels_won_sum: null,
    duels_attempted_sum: null,
    aerial_duels_attempted_sum: null,
    touches_in_opp_box_sum: null,
    dispossessed_sum: null,
    fouls_won_sum: null,
    penalties_won_sum: null,
    tackles_sum: null,
    interceptions_sum: null,
    shots_blocked_sum: null,
    fouls_committed_sum: null,
    ball_recoveries_sum: null,
    recoveries_final_third_sum: null,
    dribbled_past_sum: null,
    clearances_sum: null,
    clean_sheets_sum: null,
    goals_conceded_sum: null,
    xg_conceded_sum: null,
    yellow_cards_sum: null,
    red_cards_sum: null,
  };

  const seasonPerformanceGroups: SeasonPerformanceGroup[] = SEASON_METRIC_GROUPS.map((group) => ({
    key: group.key,
    label: group.label,
    metrics: group.metrics.map((spec) => {
      const { total, per90, rankValue } = buildRate(targetSeasonRow, spec);
      const percentile = computePositionPercentile(rankValue, peerRows, spec);
      return {
        key: spec.key,
        label: spec.label,
        format: spec.format,
        higherIsBetter: spec.higherIsBetter,
        totalValue: total,
        per90Value: per90,
        percentile,
      };
    }),
  }));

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
  const minutesPlayed = Number(s?.minutes_played ?? 0);

  return {
    athleteId,
    seasonYear: filters?.seasonYear ?? null,
    scoutEntriesCount: Number(s?.scout_entries_count ?? 0),
    realMatchesPlayed: Number(s?.real_matches_played ?? 0),
    aggregatedEntriesCount: Number(s?.aggregated_entries_count ?? 0),
    woEntriesCount: Number(s?.wo_entries_count ?? 0),
    minutesPlayed,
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
    seasonPerformance: {
      seasonYear: filters?.seasonYear ?? null,
      competitionName: filters?.competitionName ?? null,
      position: targetPosition,
      minutesPlayed,
      peerCount: peerRows.length,
      groups: seasonPerformanceGroups,
    },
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
