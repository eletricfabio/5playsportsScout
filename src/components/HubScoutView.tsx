import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  BarChart3,
  Crosshair,
  FileSpreadsheet,
  Filter,
  Flame,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { apiRequest, type ApiContextHeaders } from '../lib/apiClient';
import {
  FINISHING_TYPE_LABELS,
  formatDatePtBr,
  formatDecimalPtBr,
  formatMonthPtBr,
  MATCH_CONTEXT_LABELS,
  MATCH_PHASE_LABELS,
  OUTCOME_LABELS,
  PITCH_ZONE_LABELS,
  POSITION_LABELS,
  SHOOTING_LEG_LABELS,
  SHOT_OUTCOME_LABELS,
} from '../lib/formatters';
import type {
  AthleteRecord,
  AthleteScoutMetricsSummary,
  CategorySummary,
  FinishingEventRecord,
  FinishingType,
  MatchContext,
  MatchOutcome,
  MatchPhase,
  MatchScoutRecord,
  PaginatedResponse,
  PitchZone,
  RbacRole,
  ShootingLeg,
  ShotOutcome,
  TacticalPosition,
} from '../types/api';
import { ImportBatchModal } from './ImportBatchModal';
import { Modal } from './Modal';
import { SeasonPerformanceCard } from './SeasonPerformanceCard';
import { EmptyStateCard, ErrorAlertCard, LoadingCardGrid } from './StateFeedback';

const ALL_POSITIONS = Object.keys(POSITION_LABELS) as TacticalPosition[];
const ALL_CONTEXTS = Object.keys(MATCH_CONTEXT_LABELS) as MatchContext[];
const ALL_PHASES = Object.keys(MATCH_PHASE_LABELS) as MatchPhase[];
const ALL_FINISHING_TYPES = Object.keys(FINISHING_TYPE_LABELS) as FinishingType[];
const ALL_PITCH_ZONES = Object.keys(PITCH_ZONE_LABELS) as PitchZone[];
const ALL_LEGS = Object.keys(SHOOTING_LEG_LABELS) as ShootingLeg[];
const ALL_SHOT_OUTCOMES = Object.keys(SHOT_OUTCOME_LABELS) as ShotOutcome[];

type DetailStatsTab = 'lances' | 'passes' | 'posse' | 'defesa';

interface DetailedStatsFormState {
  xgot: string;
  penaltyGoals: string;
  npxg: string;
  headedShots: string;
  xa: string;
  passesCompleted: string;
  passesAttempted: string;
  longPassesCompleted: string;
  longPassesAttempted: string;
  lineBreakingPasses: string;
  chancesCreated: string;
  bigChancesCreated: string;
  crossesCompleted: string;
  crossesAttempted: string;
  dribblesCompleted: string;
  dribblesAttempted: string;
  duelsWon: string;
  duelsAttempted: string;
  aerialDuelsWon: string;
  aerialDuelsAttempted: string;
  touches: string;
  touchesInOppBox: string;
  dispossessed: string;
  foulsWon: string;
  penaltiesWon: string;
  defensiveActions: string;
  tackles: string;
  interceptions: string;
  shotsBlocked: string;
  foulsCommitted: string;
  ballRecoveries: string;
  recoveriesFinalThird: string;
  dribbledPast: string;
  clearances: string;
  cleanSheets: string;
  goalsConceded: string;
  xgConceded: string;
  yellowCards: string;
  redCards: string;
}

const EMPTY_DETAILED_STATS: DetailedStatsFormState = {
  xgot: '',
  penaltyGoals: '',
  npxg: '',
  headedShots: '',
  xa: '',
  passesCompleted: '',
  passesAttempted: '',
  longPassesCompleted: '',
  longPassesAttempted: '',
  lineBreakingPasses: '',
  chancesCreated: '',
  bigChancesCreated: '',
  crossesCompleted: '',
  crossesAttempted: '',
  dribblesCompleted: '',
  dribblesAttempted: '',
  duelsWon: '',
  duelsAttempted: '',
  aerialDuelsWon: '',
  aerialDuelsAttempted: '',
  touches: '',
  touchesInOppBox: '',
  dispossessed: '',
  foulsWon: '',
  penaltiesWon: '',
  defensiveActions: '',
  tackles: '',
  interceptions: '',
  shotsBlocked: '',
  foulsCommitted: '',
  ballRecoveries: '',
  recoveriesFinalThird: '',
  dribbledPast: '',
  clearances: '',
  cleanSheets: '',
  goalsConceded: '',
  xgConceded: '',
  yellowCards: '',
  redCards: '',
};

function numToInput(v: number | null | undefined): string {
  return v === null || v === undefined ? '' : String(v);
}

function parseOptionalIntInput(raw: string): number | null {
  const t = raw.trim();
  if (!t) return null;
  const n = Number.parseInt(t, 10);
  return Number.isFinite(n) ? Math.max(0, n) : null;
}

function parseNonNegativeInt(raw: string, fallback = 0): number {
  const parsed = parseOptionalIntInput(raw);
  return parsed === null ? fallback : parsed;
}

function parseOptionalFloatInput(raw: string): number | null {
  const t = raw.trim().replace(',', '.');
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? Math.max(0, n) : null;
}

function evaluateStatPair(
  label: string,
  completedRaw: string,
  attemptedRaw: string,
  completedLabel: string,
  attemptedLabel: string,
): {
  active: boolean;
  pctText: string | null;
  warningText: string | null;
  errorText: string | null;
} {
  const c = parseOptionalIntInput(completedRaw);
  const a = parseOptionalIntInput(attemptedRaw);
  if (c === null && a === null) {
    return { active: false, pctText: null, warningText: null, errorText: null };
  }
  if (c !== null && a === null) {
    return {
      active: true,
      pctText: null,
      warningText: `Informe "${attemptedLabel}" para calcular ${label} %.`,
      errorText: null,
    };
  }
  if (c === null && a !== null) {
    return {
      active: true,
      pctText: null,
      warningText: `Informe "${completedLabel}" para calcular ${label} %.`,
      errorText: null,
    };
  }
  if (c !== null && a !== null && c > a) {
    return {
      active: true,
      pctText: null,
      warningText: null,
      errorText: `"${completedLabel}" (${c}) não pode exceder "${attemptedLabel}" (${a}).`,
    };
  }
  if (c !== null && a !== null && a === 0) {
    return {
      active: true,
      pctText: '0,0% (0/0)',
      warningText: null,
      errorText: null,
    };
  }
  if (c !== null && a !== null && a > 0) {
    return {
      active: true,
      pctText: `${formatDecimalPtBr((c / a) * 100, 1)}% (${c}/${a})`,
      warningText: null,
      errorText: null,
    };
  }
  return { active: false, pctText: null, warningText: null, errorText: null };
}

export function HubScoutView({
  athlete,
  categories,
  context,
  activeRoles,
}: {
  athlete: AthleteRecord;
  categories: CategorySummary[];
  context: ApiContextHeaders;
  activeRoles: RbacRole[];
}) {
  const canWriteScout = activeRoles.some((r) =>
    ['coordenador_tecnico', 'diretor', 'scout_analista'].includes(r),
  );

  // Filters
  const [filterTeam, setFilterTeam] = useState('');
  const [filterCompetition, setFilterCompetition] = useState('');
  const [filterCategoryId, setFilterCategoryId] = useState('');
  const [filterSeasonYear, setFilterSeasonYear] = useState('');
  const [filterContext, setFilterContext] = useState('');
  const [filterKnockoutOnly, setFilterKnockoutOnly] = useState(false);
  const [filterFromDate, setFilterFromDate] = useState('');
  const [filterToDate, setFilterToDate] = useState('');
  const [page, setPage] = useState(1);

  const [metrics, setMetrics] = useState<AthleteScoutMetricsSummary | null>(null);
  const [matchesPage, setMatchesPage] = useState<PaginatedResponse<MatchScoutRecord> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  // Modals
  const [newMatchOpen, setNewMatchOpen] = useState(false);
  const [editingMatchId, setEditingMatchId] = useState<string | null>(null);
  const [modalError, setModalError] = useState<unknown>(null);
  const [detailModalError, setDetailModalError] = useState<unknown>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [detailMatch, setDetailMatch] = useState<{
    match: MatchScoutRecord;
    finishingEvents: FinishingEventRecord[];
  } | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [recalculating, setRecalculating] = useState(false);
  const [detailStatsOpen, setDetailStatsOpen] = useState(false);
  const [detailStatsTab, setDetailStatsTab] = useState<DetailStatsTab>('lances');

  // Match create / edit form state
  const [mTeam, setMTeam] = useState('');
  const [mDate, setMDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [mCompetition, setMCompetition] = useState('');
  const [mCategoryId, setMCategoryId] = useState(athlete.primaryCategoryId ?? '');
  const [mContext, setMContext] = useState<MatchContext>('competicao');
  const [mPhase, setMPhase] = useState<MatchPhase>('fase_grupos');
  const [mIsKnockout, setMIsKnockout] = useState(false);
  const [mOpponent, setMOpponent] = useState('');
  const [mGoalsFor, setMGoalsFor] = useState('');
  const [mGoalsAgainst, setMGoalsAgainst] = useState('');
  const [mResult, setMResult] = useState<MatchOutcome>('V');
  const [mIsAggregated, setMIsAggregated] = useState(false);
  const [mAggregatedCount, setMAggregatedCount] = useState('2');
  const [mIsWo, setMIsWo] = useState(false);
  const [mWoReason, setMWoReason] = useState('');
  const [mMinutes, setMMinutes] = useState('70');
  const [mIsStarter, setMIsStarter] = useState(true);
  const [mPosition, setMPosition] = useState<TacticalPosition>(athlete.primaryPosition);
  const [mRating, setMRating] = useState('');
  const [mGoals, setMGoals] = useState('0');
  const [mAssists, setMAssists] = useState('0');
  const [mShotsTotal, setMShotsTotal] = useState('0');
  const [mShotsOnTarget, setMShotsOnTarget] = useState('0');
  const [mXg, setMXg] = useState('');
  const [mNotes, setMNotes] = useState('');
  const [mDetailed, setMDetailed] = useState<DetailedStatsFormState>(EMPTY_DETAILED_STATS);

  // New finishing event form state
  const [fMinute, setFMinute] = useState('25');
  const [fType, setFType] = useState<FinishingType>('bola_rolando');
  const [fZone, setFZone] = useState<PitchZone>('grande_area_centro');
  const [fLeg, setFLeg] = useState<ShootingLeg>('direito');
  const [fOutcome, setFOutcome] = useState<ShotOutcome>('gol');
  const [fPitchX, setFPitchX] = useState<number>(84);
  const [fPitchY, setFPitchY] = useState<number>(50);
  const [fXg, setFXg] = useState('');

  useEffect(() => {
    setPage(1);
    setMCategoryId(athlete.primaryCategoryId ?? '');
    setMPosition(athlete.primaryPosition);
  }, [athlete.id, athlete.primaryCategoryId, athlete.primaryPosition]);

  const loadScoutData = useCallback(async () => {
    setLoading(true);
    setError(null);
    const commonQuery: Record<string, string | number | boolean | undefined> = {
      seasonYear: filterSeasonYear ? Number(filterSeasonYear) : undefined,
      categoryId: filterCategoryId || undefined,
      teamPlayedName: filterTeam || undefined,
      competitionName: filterCompetition || undefined,
      matchContext: filterContext || undefined,
      isKnockout: filterKnockoutOnly ? true : undefined,
      fromDate: filterFromDate || undefined,
      toDate: filterToDate || undefined,
    };

    try {
      const [metricsRes, matchesRes] = await Promise.all([
        apiRequest<{ data: AthleteScoutMetricsSummary }>(
          `/athletes/${athlete.id}/scout-metrics`,
          { context, query: commonQuery },
        ),
        apiRequest<PaginatedResponse<MatchScoutRecord>>(
          `/athletes/${athlete.id}/matches`,
          { context, query: { ...commonQuery, page, limit: 12 } },
        ),
      ]);
      setMetrics(metricsRes.data);
      setMatchesPage(matchesRes);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [
    athlete.id,
    context,
    filterTeam,
    filterCompetition,
    filterCategoryId,
    filterSeasonYear,
    filterContext,
    filterKnockoutOnly,
    filterFromDate,
    filterToDate,
    page,
  ]);

  useEffect(() => {
    void loadScoutData();
  }, [loadScoutData]);

  async function openMatchDetail(matchId: string) {
    setLoadingDetail(true);
    setDetailModalError(null);
    setError(null);
    try {
      const res = await apiRequest<{
        data: { match: MatchScoutRecord; finishingEvents: FinishingEventRecord[] };
      }>(`/matches/${matchId}`, { context });
      setDetailMatch(res.data);
    } catch (err) {
      setError(err);
    } finally {
      setLoadingDetail(false);
    }
  }

  function openCreateMatchModal() {
    setEditingMatchId(null);
    setModalError(null);
    setMTeam('');
    setMDate(new Date().toISOString().slice(0, 10));
    setMCompetition('');
    setMCategoryId(athlete.primaryCategoryId ?? '');
    setMContext('competicao');
    setMPhase('fase_grupos');
    setMIsKnockout(false);
    setMOpponent('');
    setMGoalsFor('');
    setMGoalsAgainst('');
    setMResult('V');
    setMIsAggregated(false);
    setMAggregatedCount('2');
    setMIsWo(false);
    setMWoReason('');
    setMMinutes('70');
    setMIsStarter(true);
    setMPosition(athlete.primaryPosition);
    setMRating('');
    setMGoals('0');
    setMAssists('0');
    setMShotsTotal('0');
    setMShotsOnTarget('0');
    setMXg('');
    setMNotes('');
    setMDetailed(EMPTY_DETAILED_STATS);
    setDetailStatsOpen(false);
    setDetailStatsTab('lances');
    setNewMatchOpen(true);
  }

  function openEditMatchModal(m: MatchScoutRecord) {
    setEditingMatchId(m.id);
    setModalError(null);
    setMTeam(m.teamPlayedName);
    setMDate(m.matchDate.slice(0, 10));
    setMCompetition(m.competitionName);
    setMCategoryId(m.categoryId ?? '');
    setMContext(m.matchContext);
    setMPhase(m.matchPhase);
    setMIsKnockout(m.isKnockout);
    setMOpponent(m.opponentName);
    setMGoalsFor(numToInput(m.goalsFor));
    setMGoalsAgainst(numToInput(m.goalsAgainst));
    setMResult(m.matchResult && m.matchResult !== 'WO' ? m.matchResult : 'V');
    setMIsAggregated(m.isAggregated);
    setMAggregatedCount(String(Math.max(2, m.aggregatedMatchCount || 2)));
    setMIsWo(m.isWo);
    setMWoReason(m.woReason ?? '');
    setMMinutes(String(m.minutesPlayed));
    setMIsStarter(m.isStarter);
    setMPosition(m.positionPlayed ?? athlete.primaryPosition);
    setMRating(numToInput(m.scoutRating));
    setMGoals(String(m.goals));
    setMAssists(String(m.assists));
    setMShotsTotal(String(m.shotsTotal));
    setMShotsOnTarget(String(m.shotsOnTarget));
    setMXg(numToInput(m.xg));
    setMNotes(m.notes ?? '');
    setMDetailed({
      xgot: numToInput(m.xgot),
      penaltyGoals: numToInput(m.penaltyGoals),
      npxg: numToInput(m.npxg),
      headedShots: numToInput(m.headedShots),
      xa: numToInput(m.xa),
      passesCompleted: numToInput(m.passesCompleted),
      passesAttempted: numToInput(m.passesAttempted),
      longPassesCompleted: numToInput(m.longPassesCompleted),
      longPassesAttempted: numToInput(m.longPassesAttempted),
      lineBreakingPasses: numToInput(m.lineBreakingPasses),
      chancesCreated: numToInput(m.chancesCreated),
      bigChancesCreated: numToInput(m.bigChancesCreated),
      crossesCompleted: numToInput(m.crossesCompleted),
      crossesAttempted: numToInput(m.crossesAttempted),
      dribblesCompleted: numToInput(m.dribblesCompleted),
      dribblesAttempted: numToInput(m.dribblesAttempted),
      duelsWon: numToInput(m.duelsWon),
      duelsAttempted: numToInput(m.duelsAttempted),
      aerialDuelsWon: numToInput(m.aerialDuelsWon),
      aerialDuelsAttempted: numToInput(m.aerialDuelsAttempted),
      touches: numToInput(m.touches),
      touchesInOppBox: numToInput(m.touchesInOppBox),
      dispossessed: numToInput(m.dispossessed),
      foulsWon: numToInput(m.foulsWon),
      penaltiesWon: numToInput(m.penaltiesWon),
      defensiveActions: numToInput(m.defensiveActions),
      tackles: numToInput(m.tackles),
      interceptions: numToInput(m.interceptions),
      shotsBlocked: numToInput(m.shotsBlocked),
      foulsCommitted: numToInput(m.foulsCommitted),
      ballRecoveries: numToInput(m.ballRecoveries),
      recoveriesFinalThird: numToInput(m.recoveriesFinalThird),
      dribbledPast: numToInput(m.dribbledPast),
      clearances: numToInput(m.clearances),
      cleanSheets: numToInput(m.cleanSheets),
      goalsConceded: numToInput(m.goalsConceded),
      xgConceded: numToInput(m.xgConceded),
      yellowCards: numToInput(m.yellowCards),
      redCards: numToInput(m.redCards),
    });
    setDetailStatsOpen(true);
    setDetailStatsTab('lances');
    setNewMatchOpen(true);
  }

  async function handleSaveMatch(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setModalError(null);
    try {
      const year = Number(mDate.slice(0, 4)) || new Date().getFullYear();
      const minutesPlayed = mIsWo ? 0 : parseNonNegativeInt(mMinutes, 0);
      const goals = mIsWo ? 0 : parseNonNegativeInt(mGoals, 0);
      const assists = mIsWo ? 0 : parseNonNegativeInt(mAssists, 0);
      const shotsTotal = mIsWo ? 0 : parseNonNegativeInt(mShotsTotal, 0);
      const shotsOnTarget = mIsWo ? 0 : parseNonNegativeInt(mShotsOnTarget, 0);
      const aggregatedMatchCount = mIsAggregated
        ? Math.max(2, parseNonNegativeInt(mAggregatedCount, 2))
        : 1;

      if (!mIsAggregated && minutesPlayed > 600) {
        throw new Error(
          'Partida unitária não pode exceder 600 minutos. Para temporada/bloco de jogos, marque Registro Agregado.',
        );
      }

      if (shotsOnTarget > shotsTotal) {
        throw new Error(
          `Chutes no Gol (${shotsOnTarget}) não pode exceder Chutes Totais (${shotsTotal}).`,
        );
      }

      const detailedPayload = {
        xgot: parseOptionalFloatInput(mDetailed.xgot),
        penaltyGoals: parseOptionalIntInput(mDetailed.penaltyGoals),
        npxg: parseOptionalFloatInput(mDetailed.npxg),
        headedShots: parseOptionalIntInput(mDetailed.headedShots),
        xa: parseOptionalFloatInput(mDetailed.xa),
        passesCompleted: parseOptionalIntInput(mDetailed.passesCompleted),
        passesAttempted: parseOptionalIntInput(mDetailed.passesAttempted),
        longPassesCompleted: parseOptionalIntInput(mDetailed.longPassesCompleted),
        longPassesAttempted: parseOptionalIntInput(mDetailed.longPassesAttempted),
        lineBreakingPasses: parseOptionalIntInput(mDetailed.lineBreakingPasses),
        chancesCreated: parseOptionalIntInput(mDetailed.chancesCreated),
        bigChancesCreated: parseOptionalIntInput(mDetailed.bigChancesCreated),
        crossesCompleted: parseOptionalIntInput(mDetailed.crossesCompleted),
        crossesAttempted: parseOptionalIntInput(mDetailed.crossesAttempted),
        dribblesCompleted: parseOptionalIntInput(mDetailed.dribblesCompleted),
        dribblesAttempted: parseOptionalIntInput(mDetailed.dribblesAttempted),
        duelsWon: parseOptionalIntInput(mDetailed.duelsWon),
        duelsAttempted: parseOptionalIntInput(mDetailed.duelsAttempted),
        aerialDuelsWon: parseOptionalIntInput(mDetailed.aerialDuelsWon),
        aerialDuelsAttempted: parseOptionalIntInput(mDetailed.aerialDuelsAttempted),
        touches: parseOptionalIntInput(mDetailed.touches),
        touchesInOppBox: parseOptionalIntInput(mDetailed.touchesInOppBox),
        dispossessed: parseOptionalIntInput(mDetailed.dispossessed),
        foulsWon: parseOptionalIntInput(mDetailed.foulsWon),
        penaltiesWon: parseOptionalIntInput(mDetailed.penaltiesWon),
        defensiveActions: parseOptionalIntInput(mDetailed.defensiveActions),
        tackles: parseOptionalIntInput(mDetailed.tackles),
        interceptions: parseOptionalIntInput(mDetailed.interceptions),
        shotsBlocked: parseOptionalIntInput(mDetailed.shotsBlocked),
        foulsCommitted: parseOptionalIntInput(mDetailed.foulsCommitted),
        ballRecoveries: parseOptionalIntInput(mDetailed.ballRecoveries),
        recoveriesFinalThird: parseOptionalIntInput(mDetailed.recoveriesFinalThird),
        dribbledPast: parseOptionalIntInput(mDetailed.dribbledPast),
        clearances: parseOptionalIntInput(mDetailed.clearances),
        cleanSheets: parseOptionalIntInput(mDetailed.cleanSheets),
        goalsConceded: parseOptionalIntInput(mDetailed.goalsConceded),
        xgConceded: parseOptionalFloatInput(mDetailed.xgConceded),
        yellowCards: parseOptionalIntInput(mDetailed.yellowCards),
        redCards: parseOptionalIntInput(mDetailed.redCards),
      };

      const pairConflicts: Array<[number | null, number | null, string]> = [
        [detailedPayload.passesCompleted, detailedPayload.passesAttempted, 'Passes certos não pode exceder Passes tentados.'],
        [detailedPayload.longPassesCompleted, detailedPayload.longPassesAttempted, 'Passes longos certos não pode exceder Passes longos tentados.'],
        [detailedPayload.crossesCompleted, detailedPayload.crossesAttempted, 'Cruzamentos certos não pode exceder Cruzamentos tentados.'],
        [detailedPayload.dribblesCompleted, detailedPayload.dribblesAttempted, 'Dribles certos não pode exceder Dribles tentados.'],
        [detailedPayload.duelsWon, detailedPayload.duelsAttempted, 'Disputas ganhas não pode exceder Disputas tentadas.'],
        [detailedPayload.aerialDuelsWon, detailedPayload.aerialDuelsAttempted, 'Duelos aéreos vencidos não pode exceder Aéreos tentados.'],
      ];

      for (const [completed, attempted, msg] of pairConflicts) {
        if (completed !== null && attempted !== null && completed > attempted) {
          throw new Error(msg);
        }
      }

      const fullPayload = {
        categoryId: mCategoryId || null,
        teamPlayedName: mTeam.trim(),
        matchDate: mDate,
        seasonYear: year,
        competitionName: mCompetition.trim(),
        matchContext: mContext,
        matchPhase: mPhase,
        isKnockout: mIsKnockout,
        opponentName: mOpponent.trim(),
        goalsFor: parseOptionalIntInput(mGoalsFor),
        goalsAgainst: parseOptionalIntInput(mGoalsAgainst),
        matchResult: mIsWo ? 'WO' : mResult,
        isAggregated: mIsAggregated,
        aggregatedMatchCount,
        isWo: mIsWo,
        woReason: mIsWo ? mWoReason.trim() || 'W.O. oficial' : null,
        minutesPlayed,
        isStarter: mIsStarter,
        positionPlayed: mPosition,
        scoutRating: parseOptionalFloatInput(mRating),
        goals,
        assists,
        shotsTotal,
        shotsOnTarget,
        xg: parseOptionalFloatInput(mXg),
        notes: mNotes.trim() || null,
        ...detailedPayload,
      };

      if (editingMatchId) {
        await apiRequest(`/matches/${editingMatchId}`, {
          method: 'PATCH',
          context,
          body: fullPayload,
        });
        if (detailMatch?.match.id === editingMatchId) {
          await openMatchDetail(editingMatchId);
        }
      } else {
        await apiRequest(`/athletes/${athlete.id}/matches`, {
          method: 'POST',
          context,
          body: fullPayload,
        });
      }

      setNewMatchOpen(false);
      setEditingMatchId(null);
      setModalError(null);
      setMOpponent('');
      setMNotes('');
      setMDetailed(EMPTY_DETAILED_STATS);
      await loadScoutData();
    } catch (err) {
      setModalError(err);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteMatch(matchId: string) {
    try {
      await apiRequest(`/matches/${matchId}`, { method: 'DELETE', context });
      if (detailMatch?.match.id === matchId) {
        setDetailMatch(null);
      }
      await loadScoutData();
    } catch (err) {
      setError(err);
    }
  }

  async function handleAddFinishingEvent(e: FormEvent) {
    e.preventDefault();
    if (!detailMatch) return;
    setSubmitting(true);
    setDetailModalError(null);
    try {
      await apiRequest(`/matches/${detailMatch.match.id}/finishing-events`, {
        method: 'POST',
        context,
        body: {
          minuteOfMatch: fMinute !== '' ? Number(fMinute) : null,
          finishingType: fType,
          pitchZone: fZone,
          shootingLeg: fLeg,
          outcome: fOutcome,
          pitchX: fPitchX,
          pitchY: fPitchY,
          xg: fXg !== '' ? Number(fXg) : null,
        },
      });
      await openMatchDetail(detailMatch.match.id);
      await loadScoutData();
    } catch (err) {
      setDetailModalError(err);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteFinishingEvent(eventId: string) {
    if (!detailMatch) return;
    setDetailModalError(null);
    try {
      await apiRequest(`/matches/${detailMatch.match.id}/finishing-events/${eventId}`, {
        method: 'DELETE',
        context,
      });
      await openMatchDetail(detailMatch.match.id);
      await loadScoutData();
    } catch (err) {
      setDetailModalError(err);
    }
  }

  async function handleRecalculate() {
    setRecalculating(true);
    setError(null);
    try {
      await apiRequest('/analytics/recalculate', {
        method: 'POST',
        context,
        body: { athleteId: athlete.id, reason: 'Solicitado pelo painel Power BI' },
      });
      await loadScoutData();
    } catch (err) {
      setError(err);
    } finally {
      setRecalculating(false);
    }
  }

  function clearFilters() {
    setFilterTeam('');
    setFilterCompetition('');
    setFilterCategoryId('');
    setFilterSeasonYear('');
    setFilterContext('');
    setFilterKnockoutOnly(false);
    setFilterFromDate('');
    setFilterToDate('');
    setPage(1);
  }

  // Donut calculations
  const totalOutcomeMatches =
    (metrics?.winsWithScore ?? 0) +
    (metrics?.drawsWithScore ?? 0) +
    (metrics?.lossesWithScore ?? 0);
  const winPct = totalOutcomeMatches
    ? ((metrics?.winsWithScore ?? 0) / totalOutcomeMatches) * 100
    : 0;
  const drawPct = totalOutcomeMatches
    ? ((metrics?.drawsWithScore ?? 0) / totalOutcomeMatches) * 100
    : 0;
  const lossPct = totalOutcomeMatches
    ? ((metrics?.lossesWithScore ?? 0) / totalOutcomeMatches) * 100
    : 0;

  const avgGaPerMatch =
    metrics && metrics.realMatchesPlayed > 0
      ? metrics.goalContributions / metrics.realMatchesPlayed
      : null;

  const maxTeamGa = Math.max(
    1,
    ...(metrics?.byTeam?.map((t) => t.goalContributions) ?? [1]),
  );
  const maxMonthGa = Math.max(
    1,
    ...(metrics?.byMonth?.map((m) => m.goalContributions) ?? [1]),
  );
  const maxMonthAvg = Math.max(
    1,
    ...(metrics?.byMonth?.map((m) => m.avgPerMatch) ?? [1]),
  );
  const matchesMeta = matchesPage?.meta ?? matchesPage?.pagination ?? null;

  return (
    <div className="space-y-4">
      {/* Barra de Filtros Estilo Power BI Slicers */}
      <section className="rounded-md border border-border-subtle bg-card-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-3">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-bi-blue" />
            <h2 className="font-display text-sm font-bold text-on-card-surface">
              Filtros Analíticos de Scout
            </h2>
            {(filterTeam ||
              filterCompetition ||
              filterCategoryId ||
              filterSeasonYear ||
              filterContext ||
              filterKnockoutOnly ||
              filterFromDate ||
              filterToDate) && (
              <button
                type="button"
                onClick={clearFilters}
                className="text-xs font-bold text-bi-blue hover:underline"
              >
                Limpar filtros
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canWriteScout && (
              <>
                <button
                  type="button"
                  onClick={() => void handleRecalculate()}
                  disabled={recalculating}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded border border-border-strong bg-card-surface px-3 py-1.5 text-xs font-bold text-on-card-surface hover:bg-surface-subtle disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${recalculating ? 'animate-spin' : ''}`} />
                  Recalcular KPIs
                </button>
                <button
                  type="button"
                  onClick={() => setImportOpen(true)}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded border border-border-strong bg-card-surface px-3 py-1.5 text-xs font-bold text-on-card-surface hover:bg-surface-subtle"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-success" />
                  Importar Planilha
                </button>
                <button
                  type="button"
                  onClick={openCreateMatchModal}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded bg-header-dark px-3 py-1.5 text-xs font-bold text-white hover:bg-gray-800"
                >
                  <Plus className="h-3.5 w-3.5 text-gold-accent" />
                  Lançar Partida
                </button>
              </>
            )}
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
          <div>
            <label className="block text-[11px] font-bold uppercase text-text-muted">Equipe</label>
            <select
              value={filterTeam}
              onChange={(e) => {
                setFilterTeam(e.target.value);
                setPage(1);
              }}
              className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1.5 text-xs"
            >
              <option value="">Todas equipes</option>
              {(metrics?.availableTeams ?? []).map((team) => (
                <option key={team} value={team}>
                  {team}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase text-text-muted">
              Competição
            </label>
            <select
              value={filterCompetition}
              onChange={(e) => {
                setFilterCompetition(e.target.value);
                setPage(1);
              }}
              className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1.5 text-xs"
            >
              <option value="">Todas competições</option>
              {(metrics?.availableCompetitions ?? []).map((comp) => (
                <option key={comp} value={comp}>
                  {comp}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase text-text-muted">
              Categoria
            </label>
            <select
              value={filterCategoryId}
              onChange={(e) => {
                setFilterCategoryId(e.target.value);
                setPage(1);
              }}
              className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1.5 text-xs"
            >
              <option value="">Todas categorias</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase text-text-muted">
              Temporada
            </label>
            <select
              value={filterSeasonYear}
              onChange={(e) => {
                setFilterSeasonYear(e.target.value);
                setPage(1);
              }}
              className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1.5 text-xs"
            >
              <option value="">Todas</option>
              {(metrics?.availableSeasons ?? []).map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase text-text-muted">Contexto</label>
            <select
              value={filterContext}
              onChange={(e) => {
                setFilterContext(e.target.value);
                setPage(1);
              }}
              className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1.5 text-xs"
            >
              <option value="">Todos contextos</option>
              {ALL_CONTEXTS.map((ctx) => (
                <option key={ctx} value={ctx}>
                  {MATCH_CONTEXT_LABELS[ctx]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase text-text-muted">
              De (Data)
            </label>
            <input
              type="date"
              value={filterFromDate}
              onChange={(e) => {
                setFilterFromDate(e.target.value);
                setPage(1);
              }}
              className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase text-text-muted">
              Até (Data) &amp; Mata-Mata
            </label>
            <div className="mt-1 flex items-center gap-1.5">
              <input
                type="date"
                value={filterToDate}
                onChange={(e) => {
                  setFilterToDate(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  setFilterKnockoutOnly((prev) => !prev);
                  setPage(1);
                }}
                title="Filtrar apenas jogos eliminatórios / mata-mata"
                className={`shrink-0 whitespace-nowrap rounded border px-2 py-1 text-[11px] font-bold ${
                  filterKnockoutOnly
                    ? 'border-header-dark bg-gold-accent text-on-gold-accent'
                    : 'border-border-strong bg-card-surface text-text-secondary'
                }`}
              >
                Mata-Mata
              </button>
            </div>
          </div>
        </div>
      </section>

      {Boolean(error) && <ErrorAlertCard error={error} onRetry={() => void loadScoutData()} />}

      {loading ? (
        <LoadingCardGrid cards={6} />
      ) : (
        <>
          {/* 6 KPI Cards estilo Power BI */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-md border border-border-subtle border-t-2 border-t-header-dark bg-card-surface p-4">
              <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
                Partidas Reais
              </span>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-on-card-surface">
                {metrics?.realMatchesPlayed ?? 0}
              </p>
              <p className="mt-1 text-xs text-text-secondary tabular-nums">
                {metrics?.minutesPlayed ?? 0} min · {metrics?.woEntriesCount ?? 0} W.O.
              </p>
            </div>

            <div className="rounded-md border border-border-subtle border-t-2 border-t-success bg-card-surface p-4">
              <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
                Gols Marcados
              </span>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-success">
                {metrics?.goals ?? 0}
              </p>
              <p className="mt-1 text-xs text-text-secondary tabular-nums">
                xG total: {formatDecimalPtBr(metrics?.totalXg ?? 0, 2)}
              </p>
            </div>

            <div className="rounded-md border border-border-subtle border-t-2 border-t-bi-blue bg-card-surface p-4">
              <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
                Assistências
              </span>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-bi-blue">
                {metrics?.assists ?? 0}
              </p>
              <p className="mt-1 text-xs text-text-secondary tabular-nums">
                xA total: {formatDecimalPtBr(metrics?.totalXa ?? 0, 2)}
              </p>
            </div>

            <div className="rounded-md border border-border-subtle border-t-2 border-t-gold-accent bg-card-surface p-4">
              <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
                Participações (G+A)
              </span>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-on-card-surface">
                {metrics?.goalContributions ?? 0}
              </p>
              <p className="mt-1 text-xs text-text-secondary tabular-nums">
                Média: {avgGaPerMatch != null ? formatDecimalPtBr(avgGaPerMatch, 2) : '—'} / jogo
              </p>
            </div>

            <div className="rounded-md border border-border-subtle border-t-2 border-t-success bg-card-surface p-4">
              <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
                Aproveitamento
              </span>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-on-card-surface">
                {metrics?.pointsEfficiencyPct != null
                  ? `${formatDecimalPtBr(metrics.pointsEfficiencyPct, 1)}%`
                  : '—'}
              </p>
              <p className="mt-1 text-xs text-text-secondary tabular-nums">
                {metrics?.winsWithScore ?? 0}V · {metrics?.drawsWithScore ?? 0}E ·{' '}
                {metrics?.lossesWithScore ?? 0}D
              </p>
            </div>

            <div className="rounded-md border border-border-subtle border-t-2 border-t-warning bg-card-surface p-4">
              <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
                Chutes &amp; Nota
              </span>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-on-card-surface">
                {metrics?.shotAccuracyPct != null
                  ? `${formatDecimalPtBr(metrics.shotAccuracyPct, 1)}%`
                  : '—'}
              </p>
              <p className="mt-1 text-xs text-text-secondary tabular-nums">
                {metrics?.shotsOnTarget ?? 0}/{metrics?.shotsTotal ?? 0} no gol · Nota{' '}
                {metrics?.avgScoutRating != null
                  ? formatDecimalPtBr(metrics.avgScoutRating, 2)
                  : '—'}
              </p>
            </div>
          </div>

          {!metrics || metrics.scoutEntriesCount === 0 ? (
            <EmptyStateCard
              title="Nenhuma partida de scout registrada para estes filtros"
              description="Lance partidas individuais ou agregadas, ou importe sua planilha oficial de scout via fila Redis/BullMQ."
              icon={<BarChart3 className="h-5 w-5" />}
              action={
                canWriteScout && (
                  <div className="flex flex-wrap justify-center gap-2">
                    <button
                      type="button"
                      onClick={openCreateMatchModal}
                      className="inline-flex items-center gap-1.5 rounded bg-header-dark px-3.5 py-2 text-xs font-bold text-white"
                    >
                      <Plus className="h-3.5 w-3.5 text-gold-accent" />
                      Lançar Primeira Partida
                    </button>
                    <button
                      type="button"
                      onClick={() => setImportOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded border border-border-strong bg-card-surface px-3.5 py-2 text-xs font-bold text-on-card-surface"
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5 text-success" />
                      Importar Planilha (.csv/.xlsx)
                    </button>
                  </div>
                )
              }
            />
          ) : (
            <>
              {/* Desempenho na temporada (44 estatísticas em 5 grupos + Rank por posição) */}
              {metrics.seasonPerformance && (
                <SeasonPerformanceCard performance={metrics.seasonPerformance} />
              )}

              {/* Linha 1 de Gráficos: Por Equipe + Evolução Mensal */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <section className="rounded-md border border-border-subtle bg-card-surface p-5 lg:col-span-5">
                  <div className="border-b border-border-subtle pb-3">
                    <h3 className="font-display text-sm font-bold text-on-card-surface">
                      Gols &amp; Assistências por Equipe
                    </h3>
                    <p className="text-xs text-text-muted">
                      Participações diretas (G+A) e média por jogo real disputado
                    </p>
                  </div>

                  <div className="mt-4 space-y-3">
                    {metrics.byTeam.map((t) => {
                      const goalsPct = (t.goals / maxTeamGa) * 100;
                      const assistsPct = (t.assists / maxTeamGa) * 100;
                      return (
                        <div key={t.teamPlayedName}>
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-on-card-surface">
                              {t.teamPlayedName}
                            </span>
                            <span className="font-mono tabular-nums text-text-secondary">
                              {t.goals}G + {t.assists}A = <strong>{t.goalContributions}</strong> (
                              {formatDecimalPtBr(t.avgPerMatch, 2)}/j em {t.matchesPlayed}j)
                            </span>
                          </div>
                          <div className="mt-1.5 flex h-3 w-full overflow-hidden rounded bg-surface-subtle">
                            <div
                              className="bg-bi-blue"
                              style={{ width: `${goalsPct}%` }}
                              title={`Gols: ${t.goals}`}
                            />
                            <div
                              className="bg-gold-accent"
                              style={{ width: `${assistsPct}%` }}
                              title={`Assistências: ${t.assists}`}
                            />
                          </div>
                        </div>
                      );
                    })}
                    <div className="flex gap-4 pt-1 text-[11px] text-text-muted">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-sm bg-bi-blue" />
                        Gols
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-sm bg-gold-accent" />
                        Assistências
                      </span>
                    </div>
                  </div>
                </section>

                {/* Evolução Mensal: Barras G+A + Linha Média/Jogo */}
                <section className="rounded-md border border-border-subtle bg-card-surface p-5 lg:col-span-7">
                  <div className="border-b border-border-subtle pb-3">
                    <h3 className="font-display text-sm font-bold text-on-card-surface">
                      Evolução Mensal — G+A (Colunas) &amp; Média/Jogo (Linha)
                    </h3>
                    <p className="text-xs text-text-muted">
                      Série temporal agrupada por mês de competição
                    </p>
                  </div>

                  {metrics.byMonth.length === 0 ? (
                    <p className="py-10 text-center text-xs text-text-muted">
                      Sem dados mensais suficientes.
                    </p>
                  ) : (
                    <div className="mt-4">
                      <svg viewBox="0 0 620 215" className="h-52 w-full overflow-visible">
                        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                          const y = 20 + t * 150;
                          return (
                            <line
                              key={t}
                              x1="36"
                              y1={y}
                              x2="600"
                              y2={y}
                              stroke="#E1E2E4"
                              strokeDasharray="3 3"
                            />
                          );
                        })}

                        {metrics.byMonth.map((m, i) => {
                          const slotW = (600 - 44) / Math.max(1, metrics.byMonth.length);
                          const barW = Math.min(34, slotW * 0.52);
                          const x = 44 + i * slotW + (slotW - barW) / 2;
                          const h = (m.goalContributions / maxMonthGa) * 150;
                          const y = 170 - h;
                          return (
                            <g key={m.monthKey}>
                              <rect
                                x={x}
                                y={y}
                                width={barW}
                                height={Math.max(2, h)}
                                rx="2"
                                fill="#1D4ED8"
                              />
                              <text
                                x={x + barW / 2}
                                y={y - 5}
                                textAnchor="middle"
                                className="fill-on-card-surface text-[10px] font-bold font-mono"
                              >
                                {m.goalContributions}
                              </text>
                              <text
                                x={x + barW / 2}
                                y="192"
                                textAnchor="middle"
                                className="fill-text-muted text-[9px] font-mono"
                              >
                                {formatMonthPtBr(m.monthKey)}
                              </text>
                            </g>
                          );
                        })}

                        {metrics.byMonth.length > 1 && (
                          <polyline
                            fill="none"
                            stroke="#D97706"
                            strokeWidth="2.5"
                            points={metrics.byMonth
                              .map((m, i) => {
                                const slotW = (600 - 44) / metrics.byMonth.length;
                                const cx = 44 + i * slotW + slotW / 2;
                                const cy = 170 - (m.avgPerMatch / maxMonthAvg) * 140;
                                return `${cx},${cy}`;
                              })
                              .join(' ')}
                          />
                        )}
                      </svg>
                    </div>
                  )}
                </section>
              </div>

              {/* Linha 2 de Gráficos: Donut V/E/D + Desempenho em Mata-Matas */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <section className="rounded-md border border-border-subtle bg-card-surface p-5 lg:col-span-5">
                  <div className="border-b border-border-subtle pb-3">
                    <h3 className="font-display text-sm font-bold text-on-card-surface">
                      Resultados com Placar (Exclui W.O.)
                    </h3>
                    <p className="text-xs text-text-muted">
                      Vitórias, empates e derrotas apurados em campo
                    </p>
                  </div>

                  {totalOutcomeMatches === 0 ? (
                    <p className="py-8 text-center text-xs text-text-muted">
                      Nenhuma partida com placar (V/E/D) registrada no filtro atual.
                    </p>
                  ) : (
                    <div className="mt-4 flex flex-wrap items-center justify-around gap-4">
                      <svg viewBox="0 0 120 120" className="h-32 w-32">
                        <circle
                          cx="60"
                          cy="60"
                          r="44"
                          fill="transparent"
                          stroke="#006D30"
                          strokeWidth="18"
                          strokeDasharray={`${winPct * 2.764} 276.4`}
                          transform="rotate(-90 60 60)"
                        />
                        <circle
                          cx="60"
                          cy="60"
                          r="44"
                          fill="transparent"
                          stroke="#F2C811"
                          strokeWidth="18"
                          strokeDasharray={`${drawPct * 2.764} 276.4`}
                          strokeDashoffset={-(winPct * 2.764)}
                          transform="rotate(-90 60 60)"
                        />
                        <circle
                          cx="60"
                          cy="60"
                          r="44"
                          fill="transparent"
                          stroke="#BF0715"
                          strokeWidth="18"
                          strokeDasharray={`${lossPct * 2.764} 276.4`}
                          strokeDashoffset={-((winPct + drawPct) * 2.764)}
                          transform="rotate(-90 60 60)"
                        />
                        <text
                          x="60"
                          y="58"
                          textAnchor="middle"
                          className="fill-on-card-surface font-display text-sm font-bold tabular-nums"
                        >
                          {metrics.pointsEfficiencyPct != null
                            ? `${formatDecimalPtBr(metrics.pointsEfficiencyPct, 0)}%`
                            : '—'}
                        </text>
                        <text
                          x="60"
                          y="72"
                          textAnchor="middle"
                          className="fill-text-muted text-[8px]"
                        >
                          aprov.
                        </text>
                      </svg>

                      <div className="space-y-2 text-xs tabular-nums">
                        <div className="flex items-center justify-between gap-6">
                          <span className="inline-flex items-center gap-1.5 font-bold text-success">
                            <span className="h-2.5 w-2.5 rounded-full bg-success" />
                            Vitórias
                          </span>
                          <span className="font-mono font-bold">
                            {metrics.winsWithScore} ({formatDecimalPtBr(winPct, 1)}%)
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-6">
                          <span className="inline-flex items-center gap-1.5 font-bold text-warning">
                            <span className="h-2.5 w-2.5 rounded-full bg-gold-accent" />
                            Empates
                          </span>
                          <span className="font-mono font-bold">
                            {metrics.drawsWithScore} ({formatDecimalPtBr(drawPct, 1)}%)
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-6">
                          <span className="inline-flex items-center gap-1.5 font-bold text-danger">
                            <span className="h-2.5 w-2.5 rounded-full bg-danger" />
                            Derrotas
                          </span>
                          <span className="font-mono font-bold">
                            {metrics.lossesWithScore} ({formatDecimalPtBr(lossPct, 1)}%)
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </section>

                {/* Desempenho em Mata-Matas */}
                <section className="rounded-md border border-border-subtle bg-card-surface p-5 lg:col-span-7">
                  <div className="border-b border-border-subtle pb-3">
                    <h3 className="font-display text-sm font-bold text-on-card-surface">
                      BI de Decisões &amp; Mata-Matas
                    </h3>
                    <p className="text-xs text-text-muted">
                      Rendimento específico em oitavas, quartas, semifinais e finais
                    </p>
                  </div>

                  {metrics.byKnockoutPhase.length === 0 ? (
                    <p className="py-8 text-center text-xs text-text-muted">
                      Nenhuma partida eliminatória (mata-mata) registrada nos filtros atuais.
                    </p>
                  ) : (
                    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {metrics.byKnockoutPhase.map((ko) => (
                        <div
                          key={ko.matchPhase}
                          className="rounded border border-border-subtle bg-surface-subtle p-3.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-display text-xs font-bold text-on-card-surface">
                              {MATCH_PHASE_LABELS[ko.matchPhase]}
                            </span>
                            <span className="font-mono text-xs font-bold text-bi-blue tabular-nums">
                              {ko.matchesPlayed} J · {ko.wins} V
                            </span>
                          </div>
                          <p className="mt-2 font-display text-xl font-bold tabular-nums text-on-card-surface">
                            {ko.goalContributions} G+A{' '}
                            <span className="text-xs font-normal text-text-secondary">
                              ({ko.goals} gols · {ko.assists} assist.)
                            </span>
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>

              {/* Mapa de Calor / Chutes e Breakdown de Finalizações */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <section className="rounded-md border border-border-subtle bg-card-surface p-5 lg:col-span-5">
                  <div className="flex items-center gap-2 border-b border-border-subtle pb-3">
                    <Flame className="h-4 w-4 text-danger" />
                    <div>
                      <h3 className="font-display text-sm font-bold text-on-card-surface">
                        Mapa de Chutes &amp; Zonas Ofensivas
                      </h3>
                      <p className="text-xs text-text-muted">
                        {metrics.finishingBreakdown.points.length} finalizações georreferenciadas
                      </p>
                    </div>
                  </div>

                  <div className="mt-4">
                    <svg
                      viewBox="0 0 260 180"
                      className="w-full rounded border border-border-subtle bg-pitch-turf"
                    >
                      {/* Meio-campo ofensivo horizontal: gol à direita */}
                      <rect
                        x="8"
                        y="8"
                        width="244"
                        height="164"
                        fill="none"
                        stroke="rgba(255,255,255,0.65)"
                        strokeWidth="1.5"
                      />
                      {/* Grande área à direita */}
                      <rect
                        x="176"
                        y="32"
                        width="76"
                        height="116"
                        fill="none"
                        stroke="rgba(255,255,255,0.65)"
                        strokeWidth="1.5"
                      />
                      {/* Pequena área */}
                      <rect
                        x="224"
                        y="60"
                        width="28"
                        height="60"
                        fill="none"
                        stroke="rgba(255,255,255,0.65)"
                        strokeWidth="1.5"
                      />
                      {/* Trave */}
                      <line
                        x1="252"
                        y1="72"
                        x2="252"
                        y2="108"
                        stroke="#F2C811"
                        strokeWidth="3.5"
                      />

                      {metrics.finishingBreakdown.points.map((pt) => {
                        const cx = 8 + (pt.pitchX / 100) * 244;
                        const cy = 8 + (pt.pitchY / 100) * 164;
                        const fill =
                          pt.outcome === 'gol'
                            ? '#F2C811'
                            : pt.outcome === 'no_gol'
                              ? '#3B82F6'
                              : pt.outcome === 'trave'
                                ? '#F97316'
                                : '#EF4444';
                        return (
                          <g key={pt.id}>
                            <circle cx={cx} cy={cy} r="9" fill={fill} fillOpacity="0.22" />
                            <circle
                              cx={cx}
                              cy={cy}
                              r="4.5"
                              fill={fill}
                              stroke="#111827"
                              strokeWidth="1"
                            />
                          </g>
                        );
                      })}
                    </svg>

                    <div className="mt-2.5 flex flex-wrap gap-3 text-[11px] text-text-secondary">
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2.5 w-2.5 rounded-full bg-gold-accent" />
                        Gol
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2.5 w-2.5 rounded-full bg-bi-blue" />
                        No Gol
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2.5 w-2.5 rounded-full bg-warning" />
                        Trave
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2.5 w-2.5 rounded-full bg-danger" />
                        Fora / Bloqueado
                      </span>
                    </div>
                  </div>
                </section>

                {/* Estatísticas Detalhadas de Finalizações */}
                <section className="rounded-md border border-border-subtle bg-card-surface p-5 lg:col-span-7">
                  <div className="flex items-center gap-2 border-b border-border-subtle pb-3">
                    <Crosshair className="h-4 w-4 text-bi-blue" />
                    <div>
                      <h3 className="font-display text-sm font-bold text-on-card-surface">
                        Detalhamento de Finalizações (Tipo, Zona &amp; Perna)
                      </h3>
                      <p className="text-xs text-text-muted">
                        Agregado dos eventos granulares registrados por partida
                      </p>
                    </div>
                  </div>

                  {metrics.finishingBreakdown.byType.length === 0 &&
                  metrics.finishingBreakdown.byLeg.length === 0 ? (
                    <p className="py-10 text-center text-xs text-text-muted">
                      Nenhum evento granular de finalização cadastrado ainda. Clique em
                      &ldquo;Detalhar&rdquo; em qualquer partida abaixo para registrar chutes.
                    </p>
                  ) : (
                    <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2">
                      <div>
                        <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                          Por Tipo de Finalização
                        </h4>
                        <div className="space-y-2 text-xs">
                          {metrics.finishingBreakdown.byType.map((item) => (
                            <div key={item.key} className="flex justify-between">
                              <span className="text-on-card-surface">
                                {FINISHING_TYPE_LABELS[item.key]}
                              </span>
                              <span className="font-mono font-bold tabular-nums">
                                {item.total} ({item.goals} gol)
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-4">
                        <div>
                          <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                            Por Zona do Campo
                          </h4>
                          <div className="space-y-1.5 text-xs">
                            {metrics.finishingBreakdown.byZone.map((z) => (
                              <div key={z.key} className="flex justify-between">
                                <span className="text-on-card-surface">
                                  {PITCH_ZONE_LABELS[z.key]}
                                </span>
                                <span className="font-mono font-bold tabular-nums">
                                  {z.total} ({z.goals} gol)
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div>
                          <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-text-muted">
                            Por Perna / Cabeça
                          </h4>
                          <div className="space-y-1.5 text-xs">
                            {metrics.finishingBreakdown.byLeg.map((leg) => (
                              <div key={leg.key} className="flex justify-between">
                                <span className="text-on-card-surface">
                                  {SHOOTING_LEG_LABELS[leg.key]}
                                </span>
                                <span className="font-mono font-bold tabular-nums">
                                  {leg.total} ({leg.goals} gol)
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </section>
              </div>
            </>
          )}

          {/* Tabela Paginada de Histórico de Partidas */}
          <section className="rounded-md border border-border-subtle bg-card-surface p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-bold text-on-card-surface">
                  Histórico de Partidas &amp; Lançamentos de Scout
                </h3>
                <p className="text-xs text-text-muted tabular-nums">
                  {matchesMeta?.total ?? matchesPage?.data?.length ?? 0} registro(s) encontrados
                </p>
              </div>
              {matchesMeta && matchesMeta.totalPages > 1 && (
                <div className="flex items-center gap-2 text-xs tabular-nums">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="rounded border border-border-strong px-2.5 py-1 font-bold disabled:opacity-40"
                  >
                    Anterior
                  </button>
                  <span>
                    Página {matchesMeta.page} de {matchesMeta.totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= matchesMeta.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    className="rounded border border-border-strong px-2.5 py-1 font-bold disabled:opacity-40"
                  >
                    Próxima
                  </button>
                </div>
              )}
            </div>

            {!matchesPage || !Array.isArray(matchesPage.data) || matchesPage.data.length === 0 ? (
              <p className="py-6 text-center text-xs text-text-muted">
                Nenhuma partida registrada para exibição nesta página.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border-subtle bg-surface-subtle text-text-secondary">
                    <tr>
                      <th className="px-3 py-2 font-bold">Data</th>
                      <th className="px-3 py-2 font-bold">Equipe / Competição</th>
                      <th className="px-3 py-2 font-bold">Adversário</th>
                      <th className="px-3 py-2 font-bold">Fase</th>
                      <th className="px-3 py-2 text-center font-bold">Placar</th>
                      <th className="px-3 py-2 text-right font-bold">Min</th>
                      <th className="px-3 py-2 text-right font-bold">G</th>
                      <th className="px-3 py-2 text-right font-bold">A</th>
                      <th className="px-3 py-2 text-right font-bold">Chutes</th>
                      <th className="px-3 py-2 text-right font-bold">Nota</th>
                      <th className="px-3 py-2 text-right font-bold">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle tabular-nums">
                    {matchesPage.data.map((m) => (
                      <tr key={m.id} className="hover:bg-surface-subtle/50">
                        <td className="px-3 py-2 font-medium">{formatDatePtBr(m.matchDate)}</td>
                        <td className="px-3 py-2">
                          <p className="font-bold text-on-card-surface">{m.teamPlayedName}</p>
                          <p className="text-text-secondary">
                            {m.competitionName}
                            {m.isAggregated ? ` · Agregado (${m.aggregatedMatchCount} jogos)` : ''}
                          </p>
                        </td>
                        <td className="px-3 py-2 text-on-card-surface">{m.opponentName}</td>
                        <td className="px-3 py-2 text-text-secondary">
                          {MATCH_PHASE_LABELS[m.matchPhase]}
                          {m.isKnockout ? ' (Elim.)' : ''}
                        </td>
                        <td className="px-3 py-2 text-center font-bold">
                          {m.isWo ? (
                            <span className="text-warning">W.O.</span>
                          ) : m.goalsFor != null && m.goalsAgainst != null ? (
                            <span>
                              {m.goalsFor}–{m.goalsAgainst}{' '}
                              {m.matchResult ? `(${m.matchResult})` : ''}
                            </span>
                          ) : m.matchResult ? (
                            OUTCOME_LABELS[m.matchResult]
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="px-3 py-2 text-right">{m.minutesPlayed}&rsquo;</td>
                        <td className="px-3 py-2 text-right font-bold text-success">{m.goals}</td>
                        <td className="px-3 py-2 text-right font-bold text-bi-blue">{m.assists}</td>
                        <td className="px-3 py-2 text-right">
                          {m.shotsOnTarget}/{m.shotsTotal}
                        </td>
                        <td className="px-3 py-2 text-right font-mono">
                          {m.scoutRating != null ? formatDecimalPtBr(m.scoutRating, 1) : '—'}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void openMatchDetail(m.id)}
                              className="font-bold text-bi-blue hover:underline"
                            >
                              {loadingDetail ? '...' : 'Detalhar'}
                            </button>
                            {canWriteScout && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEditMatchModal(m)}
                                  aria-label="Editar estatísticas da partida"
                                  title="Editar estatísticas"
                                  className="rounded p-1 text-text-muted hover:bg-surface-subtle hover:text-on-card-surface"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteMatch(m.id)}
                                  aria-label="Excluir partida"
                                  className="rounded p-1 text-text-muted hover:bg-danger-bg hover:text-danger"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {/* Modal: Lançar ou Editar Registro de Scout de Partida */}
      <Modal
        open={newMatchOpen}
        onClose={() => {
          setNewMatchOpen(false);
          setEditingMatchId(null);
          setModalError(null);
        }}
        title={
          editingMatchId
            ? 'Editar Registro & Estatísticas de Scout'
            : 'Lançar Registro de Scout de Partida'
        }
        subtitle={`Atleta: ${athlete.fullName}`}
        maxWidthClass="max-w-4xl"
      >
        <form onSubmit={handleSaveMatch} className="space-y-4">
          {Boolean(modalError) && <ErrorAlertCard error={modalError} />}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-bold text-text-secondary">
                Equipe Jogada *
              </label>
              <input
                type="text"
                required
                value={mTeam}
                onChange={(e) => setMTeam(e.target.value)}
                placeholder="Ex.: Sub-15 A"
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">Competição *</label>
              <input
                type="text"
                required
                value={mCompetition}
                onChange={(e) => setMCompetition(e.target.value)}
                placeholder="Ex.: Gauchão Sub-15"
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">Data *</label>
              <input
                type="date"
                required
                value={mDate}
                onChange={(e) => setMDate(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">Adversário *</label>
              <input
                type="text"
                required
                value={mOpponent}
                onChange={(e) => setMOpponent(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">Categoria</label>
              <select
                value={mCategoryId}
                onChange={(e) => setMCategoryId(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              >
                <option value="">Sem categoria</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">Contexto</label>
              <select
                value={mContext}
                onChange={(e) => setMContext(e.target.value as MatchContext)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              >
                {ALL_CONTEXTS.map((ctx) => (
                  <option key={ctx} value={ctx}>
                    {MATCH_CONTEXT_LABELS[ctx]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">Fase</label>
              <select
                value={mPhase}
                onChange={(e) => setMPhase(e.target.value as MatchPhase)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              >
                {ALL_PHASES.map((ph) => (
                  <option key={ph} value={ph}>
                    {MATCH_PHASE_LABELS[ph]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">Posição Jogada</label>
              <select
                value={mPosition}
                onChange={(e) => setMPosition(e.target.value as TacticalPosition)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              >
                {ALL_POSITIONS.map((p) => (
                  <option key={p} value={p}>
                    {POSITION_LABELS[p]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">Resultado</label>
              <select
                disabled={mIsWo}
                value={mIsWo ? 'WO' : mResult}
                onChange={(e) => setMResult(e.target.value as MatchOutcome)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm disabled:bg-surface-subtle"
              >
                <option value="V">Vitória (V)</option>
                <option value="E">Empate (E)</option>
                <option value="D">Derrota (D)</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-5 rounded border border-border-subtle bg-surface-subtle px-3 py-2 text-xs font-bold">
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={mIsKnockout}
                onChange={(e) => setMIsKnockout(e.target.checked)}
              />
              Jogo Eliminatório (Mata-Mata)
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={mIsStarter}
                onChange={(e) => setMIsStarter(e.target.checked)}
              />
              Titular
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={mIsAggregated}
                onChange={(e) => setMIsAggregated(e.target.checked)}
              />
              Registro Agregado (Bloco de Jogos)
            </label>
            <label className="flex items-center gap-1.5 text-warning">
              <input
                type="checkbox"
                checked={mIsWo}
                onChange={(e) => setMIsWo(e.target.checked)}
              />
              Partida W.O.
            </label>
          </div>

          {mIsAggregated && (
            <div>
              <label className="block text-xs font-bold text-text-secondary">
                Quantidade de Partidas no Bloco Agregado (&ge; 2)
              </label>
              <input
                type="number"
                min={2}
                max={200}
                value={mAggregatedCount}
                onChange={(e) => setMAggregatedCount(e.target.value)}
                className="mt-1 w-40 rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
          )}

          {mIsWo && (
            <div>
              <label className="block text-xs font-bold text-text-secondary">Motivo do W.O.</label>
              <input
                type="text"
                value={mWoReason}
                onChange={(e) => setMWoReason(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="block text-xs font-bold text-text-secondary">Gols Pró</label>
              <input
                type="number"
                min={0}
                value={mGoalsFor}
                onChange={(e) => setMGoalsFor(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">Gols Contra</label>
              <input
                type="number"
                min={0}
                value={mGoalsAgainst}
                onChange={(e) => setMGoalsAgainst(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">
                Minutos Jogados {mIsAggregated ? '(Agregado até 30.000)' : '(até 600)'}
              </label>
              <input
                type="number"
                min={0}
                max={mIsAggregated ? 30000 : 600}
                disabled={mIsWo}
                value={mIsWo ? '0' : mMinutes}
                onChange={(e) => setMMinutes(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">Nota (0–10)</label>
              <input
                type="number"
                step="0.1"
                min={0}
                max={10}
                value={mRating}
                onChange={(e) => setMRating(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">Gols do Atleta</label>
              <input
                type="number"
                min={0}
                value={mGoals}
                onChange={(e) => setMGoals(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">Assistências</label>
              <input
                type="number"
                min={0}
                value={mAssists}
                onChange={(e) => setMAssists(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">Chutes Totais</label>
              <input
                type="number"
                min={0}
                value={mShotsTotal}
                onChange={(e) => setMShotsTotal(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">Chutes no Gol</label>
              <input
                type="number"
                min={0}
                value={mShotsOnTarget}
                onChange={(e) => setMShotsOnTarget(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
          </div>

          {!mIsWo && parseNonNegativeInt(mShotsOnTarget, 0) > parseNonNegativeInt(mShotsTotal, 0) && (
            <p className="rounded border border-danger/30 bg-danger-bg px-3 py-1.5 text-xs font-medium text-danger">
              Chutes no Gol ({parseNonNegativeInt(mShotsOnTarget, 0)}) não pode exceder Chutes Totais ({parseNonNegativeInt(mShotsTotal, 0)}).
            </p>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-bold text-text-secondary">xG</label>
              <input
                type="number"
                step="0.01"
                min={0}
                value={mXg}
                onChange={(e) => setMXg(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-text-secondary">Observações</label>
              <input
                type="text"
                value={mNotes}
                onChange={(e) => setMNotes(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
          </div>

          {/* Estatísticas Detalhadas (Lances, Passes, Posse, Defesa & Disciplina) */}
          {(() => {
            const countFilled = (keys: Array<keyof DetailedStatsFormState>) =>
              keys.filter((k) => mDetailed[k].trim() !== '').length;
            const lancesFilled = countFilled(['xgot', 'penaltyGoals', 'npxg', 'headedShots']);
            const passesFilled = countFilled([
              'xa',
              'passesCompleted',
              'passesAttempted',
              'longPassesCompleted',
              'longPassesAttempted',
              'lineBreakingPasses',
              'chancesCreated',
              'bigChancesCreated',
              'crossesCompleted',
              'crossesAttempted',
            ]);
            const posseFilled = countFilled([
              'dribblesCompleted',
              'dribblesAttempted',
              'duelsWon',
              'duelsAttempted',
              'aerialDuelsWon',
              'aerialDuelsAttempted',
              'touches',
              'touchesInOppBox',
              'dispossessed',
              'foulsWon',
              'penaltiesWon',
            ]);
            const defesaFilled = countFilled([
              'defensiveActions',
              'tackles',
              'interceptions',
              'shotsBlocked',
              'foulsCommitted',
              'ballRecoveries',
              'recoveriesFinalThird',
              'dribbledPast',
              'clearances',
              'cleanSheets',
              'goalsConceded',
              'xgConceded',
              'yellowCards',
              'redCards',
            ]);
            const totalDetailedFilled = lancesFilled + passesFilled + posseFilled + defesaFilled;
            const passPairs = [
              evaluateStatPair(
                'Passes bem-sucedidos',
                mDetailed.passesCompleted,
                mDetailed.passesAttempted,
                'Passes certos',
                'Passes tentados',
              ),
              evaluateStatPair(
                'Passes longos certos',
                mDetailed.longPassesCompleted,
                mDetailed.longPassesAttempted,
                'Passes longos certos',
                'Passes longos tent.',
              ),
              evaluateStatPair(
                'Cruzamentos bem-sucedidos',
                mDetailed.crossesCompleted,
                mDetailed.crossesAttempted,
                'Cruzamentos certos',
                'Cruzamentos tent.',
              ),
            ].filter((p) => p.active);

            const possePairs = [
              evaluateStatPair(
                'Dribles certos',
                mDetailed.dribblesCompleted,
                mDetailed.dribblesAttempted,
                'Dribles certos',
                'Dribles tentados',
              ),
              evaluateStatPair(
                'Disputas ganhas',
                mDetailed.duelsWon,
                mDetailed.duelsAttempted,
                'Disputas ganhas',
                'Disputas tentadas',
              ),
              evaluateStatPair(
                'Duelos aéreos vencidos',
                mDetailed.aerialDuelsWon,
                mDetailed.aerialDuelsAttempted,
                'Aéreos vencidos',
                'Aéreos tentados',
              ),
            ].filter((p) => p.active);

            const tabs: Array<{ id: DetailStatsTab; label: string; filled: number; total: number }> = [
              { id: 'lances', label: 'Lances & xG', filled: lancesFilled, total: 4 },
              { id: 'passes', label: 'Passes & Criação', filled: passesFilled, total: 10 },
              { id: 'posse', label: 'Posse & Duelos', filled: posseFilled, total: 11 },
              { id: 'defesa', label: 'Defesa & Disciplina', filled: defesaFilled, total: 14 },
            ];

            return (
              <div className="rounded border border-border-subtle bg-surface-subtle p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-display text-xs font-bold text-on-card-surface">
                      Estatísticas Detalhadas da Temporada ({totalDetailedFilled}/39 preenchidos)
                    </p>
                    <p className="text-[11px] text-text-muted">
                      Alimente xGOT, passes, dribles, disputas, desarmes, cartões e demais indicadores. Deixe vazio para apagar um valor.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDetailStatsOpen((v) => !v)}
                    className="rounded border border-border-strong bg-card-surface px-2.5 py-1 text-xs font-bold text-on-card-surface hover:bg-surface-subtle"
                  >
                    {detailStatsOpen ? 'Ocultar métricas detalhadas' : 'Expandir métricas detalhadas'}
                  </button>
                </div>

                {detailStatsOpen && (
                  <div className="mt-3 space-y-3 border-t border-border-subtle pt-3">
                    <div className="flex flex-wrap gap-1.5">
                      {tabs.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setDetailStatsTab(t.id)}
                          className={`rounded px-2.5 py-1 text-xs font-bold transition-colors ${
                            detailStatsTab === t.id
                              ? 'bg-header-dark text-white'
                              : 'border border-border-strong bg-card-surface text-text-secondary hover:text-on-card-surface'
                          }`}
                        >
                          {t.label}{' '}
                          <span className="ml-1 font-mono text-[10px] opacity-75">
                            ({t.filled}/{t.total})
                          </span>
                        </button>
                      ))}
                    </div>

                    {detailStatsTab === 'lances' && (
                      <div className="space-y-2.5">
                        <p className="text-[11px] text-text-muted">
                          Gols, xG, Chutes e Finalizações no gol ficam nos campos principais acima e integram o card Lances automaticamente.
                        </p>
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div>
                      <label className="block text-[11px] font-bold text-text-secondary">xG no alvo (xGOT)</label>
                      <input
                        type="number"
                        step="0.01"
                        min={0}
                        value={mDetailed.xgot}
                        onChange={(e) => setMDetailed((s) => ({ ...s, xgot: e.target.value }))}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-text-secondary">Gols de pênalti</label>
                      <input
                        type="number"
                        min={0}
                        value={mDetailed.penaltyGoals}
                        onChange={(e) => setMDetailed((s) => ({ ...s, penaltyGoals: e.target.value }))}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-text-secondary">xG sem pênaltis</label>
                      <input
                        type="number"
                        step="0.01"
                        min={0}
                        value={mDetailed.npxg}
                        onChange={(e) => setMDetailed((s) => ({ ...s, npxg: e.target.value }))}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-text-secondary">Finaliz. de cabeça</label>
                      <input
                        type="number"
                        min={0}
                        value={mDetailed.headedShots}
                        onChange={(e) => setMDetailed((s) => ({ ...s, headedShots: e.target.value }))}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      />
                    </div>
                  </div>
                </div>
                )}

                {detailStatsTab === 'passes' && (
                  <div className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                    <div>
                      <label className="block text-[11px] font-bold text-text-secondary">xA</label>
                      <input
                        type="number"
                        step="0.01"
                        min={0}
                        value={mDetailed.xa}
                        onChange={(e) => setMDetailed((s) => ({ ...s, xa: e.target.value }))}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-text-secondary">Passes certos</label>
                      <input
                        type="number"
                        min={0}
                        value={mDetailed.passesCompleted}
                        onChange={(e) => setMDetailed((s) => ({ ...s, passesCompleted: e.target.value }))}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-text-secondary">Passes tentados</label>
                      <input
                        type="number"
                        min={0}
                        value={mDetailed.passesAttempted}
                        onChange={(e) => setMDetailed((s) => ({ ...s, passesAttempted: e.target.value }))}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-text-secondary">Passes longos certos</label>
                      <input
                        type="number"
                        min={0}
                        value={mDetailed.longPassesCompleted}
                        onChange={(e) => setMDetailed((s) => ({ ...s, longPassesCompleted: e.target.value }))}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-text-secondary">Passes longos tent.</label>
                      <input
                        type="number"
                        min={0}
                        value={mDetailed.longPassesAttempted}
                        onChange={(e) => setMDetailed((s) => ({ ...s, longPassesAttempted: e.target.value }))}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-text-secondary">Quebram linhas</label>
                      <input
                        type="number"
                        min={0}
                        value={mDetailed.lineBreakingPasses}
                        onChange={(e) => setMDetailed((s) => ({ ...s, lineBreakingPasses: e.target.value }))}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-text-secondary">Chances criadas</label>
                      <input
                        type="number"
                        min={0}
                        value={mDetailed.chancesCreated}
                        onChange={(e) => setMDetailed((s) => ({ ...s, chancesCreated: e.target.value }))}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-text-secondary">Grandes chances</label>
                      <input
                        type="number"
                        min={0}
                        value={mDetailed.bigChancesCreated}
                        onChange={(e) => setMDetailed((s) => ({ ...s, bigChancesCreated: e.target.value }))}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-text-secondary">Cruzamentos certos</label>
                      <input
                        type="number"
                        min={0}
                        value={mDetailed.crossesCompleted}
                        onChange={(e) => setMDetailed((s) => ({ ...s, crossesCompleted: e.target.value }))}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-text-secondary">Cruzamentos tent.</label>
                      <input
                        type="number"
                        min={0}
                        value={mDetailed.crossesAttempted}
                        onChange={(e) => setMDetailed((s) => ({ ...s, crossesAttempted: e.target.value }))}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      />
                    </div>
                  </div>
                  {passPairs.length > 0 && (
                    <div className="space-y-1 rounded border border-border-subtle bg-card-surface px-2.5 py-2 text-[11px]">
                      {passPairs.map((pair, idx) => (
                        <p
                          key={idx}
                          className={
                            pair.errorText
                              ? 'font-semibold text-danger'
                              : pair.warningText
                                ? 'text-warning'
                                : 'font-medium text-emerald-700 tabular-nums'
                          }
                        >
                          {pair.errorText ?? pair.warningText ?? `Taxa calculada: ${pair.pctText}`}
                        </p>
                      ))}
                    </div>
                  )}
                  </div>
                )}

                {detailStatsTab === 'posse' && (
                  <div className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div>
                      <label className="block text-[11px] font-bold text-text-secondary">Dribles certos</label>
                      <input
                        type="number"
                        min={0}
                        value={mDetailed.dribblesCompleted}
                        onChange={(e) => setMDetailed((s) => ({ ...s, dribblesCompleted: e.target.value }))}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-text-secondary">Dribles tentados</label>
                      <input
                        type="number"
                        min={0}
                        value={mDetailed.dribblesAttempted}
                        onChange={(e) => setMDetailed((s) => ({ ...s, dribblesAttempted: e.target.value }))}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-text-secondary">Disputas ganhas</label>
                      <input
                        type="number"
                        min={0}
                        value={mDetailed.duelsWon}
                        onChange={(e) => setMDetailed((s) => ({ ...s, duelsWon: e.target.value }))}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-text-secondary">Disputas tentadas</label>
                      <input
                        type="number"
                        min={0}
                        value={mDetailed.duelsAttempted}
                        onChange={(e) => setMDetailed((s) => ({ ...s, duelsAttempted: e.target.value }))}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-text-secondary">Aéreos vencidos</label>
                      <input
                        type="number"
                        min={0}
                        value={mDetailed.aerialDuelsWon}
                        onChange={(e) => setMDetailed((s) => ({ ...s, aerialDuelsWon: e.target.value }))}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-text-secondary">Aéreos tentados</label>
                      <input
                        type="number"
                        min={0}
                        value={mDetailed.aerialDuelsAttempted}
                        onChange={(e) => setMDetailed((s) => ({ ...s, aerialDuelsAttempted: e.target.value }))}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-text-secondary">Toques</label>
                      <input
                        type="number"
                        min={0}
                        value={mDetailed.touches}
                        onChange={(e) => setMDetailed((s) => ({ ...s, touches: e.target.value }))}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-text-secondary">Toques área adv.</label>
                      <input
                        type="number"
                        min={0}
                        value={mDetailed.touchesInOppBox}
                        onChange={(e) => setMDetailed((s) => ({ ...s, touchesInOppBox: e.target.value }))}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-text-secondary">Bolas roubadas (perd.)</label>
                      <input
                        type="number"
                        min={0}
                        value={mDetailed.dispossessed}
                        onChange={(e) => setMDetailed((s) => ({ ...s, dispossessed: e.target.value }))}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-text-secondary">Faltas sofridas</label>
                      <input
                        type="number"
                        min={0}
                        value={mDetailed.foulsWon}
                        onChange={(e) => setMDetailed((s) => ({ ...s, foulsWon: e.target.value }))}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-text-secondary">Pênaltis sofridos</label>
                      <input
                        type="number"
                        min={0}
                        value={mDetailed.penaltiesWon}
                        onChange={(e) => setMDetailed((s) => ({ ...s, penaltiesWon: e.target.value }))}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      />
                    </div>
                  </div>
                  {possePairs.length > 0 && (
                    <div className="space-y-1 rounded border border-border-subtle bg-card-surface px-2.5 py-2 text-[11px]">
                      {possePairs.map((pair, idx) => (
                        <p
                          key={idx}
                          className={
                            pair.errorText
                              ? 'font-semibold text-danger'
                              : pair.warningText
                                ? 'text-warning'
                                : 'font-medium text-emerald-700 tabular-nums'
                          }
                        >
                          {pair.errorText ?? pair.warningText ?? `Taxa calculada: ${pair.pctText}`}
                        </p>
                      ))}
                    </div>
                  )}
                  </div>
                )}

                {detailStatsTab === 'defesa' && (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div>
                      <label className="block text-[11px] font-bold text-text-secondary">Ações defensivas</label>
                      <input
                        type="number"
                        min={0}
                        value={mDetailed.defensiveActions}
                        onChange={(e) => setMDetailed((s) => ({ ...s, defensiveActions: e.target.value }))}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-text-secondary">Desarmes</label>
                      <input
                        type="number"
                        min={0}
                        value={mDetailed.tackles}
                        onChange={(e) => setMDetailed((s) => ({ ...s, tackles: e.target.value }))}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-text-secondary">Intercepções</label>
                      <input
                        type="number"
                        min={0}
                        value={mDetailed.interceptions}
                        onChange={(e) => setMDetailed((s) => ({ ...s, interceptions: e.target.value }))}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-text-secondary">Chutes bloqueados</label>
                      <input
                        type="number"
                        min={0}
                        value={mDetailed.shotsBlocked}
                        onChange={(e) => setMDetailed((s) => ({ ...s, shotsBlocked: e.target.value }))}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-text-secondary">Faltas cometidas</label>
                      <input
                        type="number"
                        min={0}
                        value={mDetailed.foulsCommitted}
                        onChange={(e) => setMDetailed((s) => ({ ...s, foulsCommitted: e.target.value }))}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-text-secondary">Recup. posse de bola</label>
                      <input
                        type="number"
                        min={0}
                        value={mDetailed.ballRecoveries}
                        onChange={(e) => setMDetailed((s) => ({ ...s, ballRecoveries: e.target.value }))}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-text-secondary">Recup. terço final</label>
                      <input
                        type="number"
                        min={0}
                        value={mDetailed.recoveriesFinalThird}
                        onChange={(e) => setMDetailed((s) => ({ ...s, recoveriesFinalThird: e.target.value }))}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-text-secondary">Dribles sofridos</label>
                      <input
                        type="number"
                        min={0}
                        value={mDetailed.dribbledPast}
                        onChange={(e) => setMDetailed((s) => ({ ...s, dribbledPast: e.target.value }))}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-text-secondary">Bolas afastadas</label>
                      <input
                        type="number"
                        min={0}
                        value={mDetailed.clearances}
                        onChange={(e) => setMDetailed((s) => ({ ...s, clearances: e.target.value }))}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-text-secondary">Jogos sem sofrer gols</label>
                      <input
                        type="number"
                        min={0}
                        value={mDetailed.cleanSheets}
                        onChange={(e) => setMDetailed((s) => ({ ...s, cleanSheets: e.target.value }))}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-text-secondary">Gols sofridos (campo)</label>
                      <input
                        type="number"
                        min={0}
                        value={mDetailed.goalsConceded}
                        onChange={(e) => setMDetailed((s) => ({ ...s, goalsConceded: e.target.value }))}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-text-secondary">xG contra (em campo)</label>
                      <input
                        type="number"
                        step="0.01"
                        min={0}
                        value={mDetailed.xgConceded}
                        onChange={(e) => setMDetailed((s) => ({ ...s, xgConceded: e.target.value }))}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-text-secondary">Cartões amarelos</label>
                      <input
                        type="number"
                        min={0}
                        value={mDetailed.yellowCards}
                        onChange={(e) => setMDetailed((s) => ({ ...s, yellowCards: e.target.value }))}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-text-secondary">Cartões vermelhos</label>
                      <input
                        type="number"
                        min={0}
                        value={mDetailed.redCards}
                        onChange={(e) => setMDetailed((s) => ({ ...s, redCards: e.target.value }))}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
            );
          })()}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setNewMatchOpen(false);
                setEditingMatchId(null);
                setModalError(null);
              }}
              className="rounded border border-border-strong px-4 py-2 text-xs font-bold"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded bg-header-dark px-4 py-2 text-xs font-bold text-white"
            >
              {submitting
                ? 'Salvando...'
                : editingMatchId
                  ? 'Atualizar Estatísticas'
                  : 'Salvar Partida'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Detalhe da Partida + Cadastro de Finalizações */}
      <Modal
        open={detailMatch !== null}
        onClose={() => {
          setDetailMatch(null);
          setDetailModalError(null);
        }}
        title={
          detailMatch
            ? `${detailMatch.match.teamPlayedName} vs ${detailMatch.match.opponentName}`
            : 'Detalhe da Partida'
        }
        subtitle={
          detailMatch
            ? `${formatDatePtBr(detailMatch.match.matchDate)} · ${detailMatch.match.competitionName} · ${MATCH_PHASE_LABELS[detailMatch.match.matchPhase]}`
            : ''
        }
        maxWidthClass="max-w-4xl"
      >
        {detailMatch && (
          <div className="space-y-5">
            {Boolean(detailModalError) && <ErrorAlertCard error={detailModalError} />}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 text-center tabular-nums">
              <div className="rounded border border-border-subtle bg-surface-subtle p-2.5">
                <span className="text-[11px] text-text-muted">Minutos</span>
                <p className="font-display text-base font-bold">
                  {detailMatch.match.minutesPlayed}&rsquo;
                </p>
              </div>
              <div className="rounded border border-border-subtle bg-surface-subtle p-2.5">
                <span className="text-[11px] text-text-muted">Gols / Assist.</span>
                <p className="font-display text-base font-bold">
                  {detailMatch.match.goals}G · {detailMatch.match.assists}A
                </p>
              </div>
              <div className="rounded border border-border-subtle bg-surface-subtle p-2.5">
                <span className="text-[11px] text-text-muted">Chutes</span>
                <p className="font-display text-base font-bold">
                  {detailMatch.match.shotsOnTarget}/{detailMatch.match.shotsTotal}
                </p>
              </div>
              <div className="rounded border border-border-subtle bg-surface-subtle p-2.5">
                <span className="text-[11px] text-text-muted">xG</span>
                <p className="font-display text-base font-bold">
                  {detailMatch.match.xg != null ? formatDecimalPtBr(detailMatch.match.xg, 2) : '—'}
                </p>
              </div>
              <div className="rounded border border-border-subtle bg-surface-subtle p-2.5">
                <span className="text-[11px] text-text-muted">Nota Scout</span>
                <p className="font-display text-base font-bold">
                  {detailMatch.match.scoutRating != null
                    ? formatDecimalPtBr(detailMatch.match.scoutRating, 1)
                    : '—'}
                </p>
              </div>
            </div>

            {canWriteScout && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    const m = detailMatch.match;
                    setDetailMatch(null);
                    openEditMatchModal(m);
                  }}
                  className="inline-flex items-center gap-1.5 rounded border border-border-strong bg-card-surface px-3 py-1.5 text-xs font-bold text-on-card-surface hover:bg-surface-subtle"
                >
                  <Pencil className="h-3.5 w-3.5 text-bi-blue" />
                  Editar Estatísticas Completas desta Partida
                </button>
              </div>
            )}

            {canWriteScout && (
              <form
                onSubmit={handleAddFinishingEvent}
                className="space-y-3 rounded border border-border-subtle bg-surface-subtle p-4"
              >
                <h4 className="font-display text-xs font-bold uppercase tracking-wider text-on-card-surface">
                  Registrar Evento de Finalização (Clique no campo para marcar a posição)
                </h4>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                  <div className="sm:col-span-5">
                    <svg
                      viewBox="0 0 260 170"
                      onClick={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        const px = Math.min(
                          100,
                          Math.max(0, Math.round(((e.clientX - rect.left) / rect.width) * 100)),
                        );
                        const py = Math.min(
                          100,
                          Math.max(0, Math.round(((e.clientY - rect.top) / rect.height) * 100)),
                        );
                        setFPitchX(px);
                        setFPitchY(py);
                      }}
                      className="w-full cursor-crosshair rounded border border-border-subtle bg-pitch-turf"
                    >
                      <rect
                        x="8"
                        y="8"
                        width="244"
                        height="154"
                        fill="none"
                        stroke="rgba(255,255,255,0.65)"
                        strokeWidth="1.5"
                      />
                      <rect
                        x="176"
                        y="30"
                        width="76"
                        height="110"
                        fill="none"
                        stroke="rgba(255,255,255,0.65)"
                        strokeWidth="1.5"
                      />
                      <circle
                        cx={8 + (fPitchX / 100) * 244}
                        cy={8 + (fPitchY / 100) * 154}
                        r="6"
                        fill="#F2C811"
                        stroke="#111827"
                        strokeWidth="1.5"
                      />
                    </svg>
                    <p className="mt-1 font-mono text-[11px] text-text-muted tabular-nums">
                      Coordenada selecionada: X={fPitchX}% · Y={fPitchY}%
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 sm:col-span-7">
                    <div>
                      <label className="block text-[11px] font-bold">Minuto</label>
                      <input
                        type="number"
                        min={0}
                        max={130}
                        value={fMinute}
                        onChange={(e) => setFMinute(e.target.value)}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold">Desfecho</label>
                      <select
                        value={fOutcome}
                        onChange={(e) => setFOutcome(e.target.value as ShotOutcome)}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      >
                        {ALL_SHOT_OUTCOMES.map((o) => (
                          <option key={o} value={o}>
                            {SHOT_OUTCOME_LABELS[o]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold">Tipo Finalização</label>
                      <select
                        value={fType}
                        onChange={(e) => setFType(e.target.value as FinishingType)}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      >
                        {ALL_FINISHING_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {FINISHING_TYPE_LABELS[t]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold">Zona</label>
                      <select
                        value={fZone}
                        onChange={(e) => setFZone(e.target.value as PitchZone)}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      >
                        {ALL_PITCH_ZONES.map((z) => (
                          <option key={z} value={z}>
                            {PITCH_ZONE_LABELS[z]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold">Perna / Parte</label>
                      <select
                        value={fLeg}
                        onChange={(e) => setFLeg(e.target.value as ShootingLeg)}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      >
                        {ALL_LEGS.map((l) => (
                          <option key={l} value={l}>
                            {SHOOTING_LEG_LABELS[l]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold">xG do Chute</label>
                      <input
                        type="number"
                        step="0.01"
                        min={0}
                        max={1}
                        value={fXg}
                        onChange={(e) => setFXg(e.target.value)}
                        className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                      />
                    </div>
                    <div className="col-span-2 flex justify-end pt-1">
                      <button
                        type="submit"
                        disabled={submitting}
                        className="rounded bg-header-dark px-3.5 py-1.5 text-xs font-bold text-white"
                      >
                        + Adicionar Finalização
                      </button>
                    </div>
                  </div>
                </div>
              </form>
            )}

            <div>
              <h4 className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-text-muted">
                Finalizações Registradas na Partida ({detailMatch.finishingEvents.length})
              </h4>
              {detailMatch.finishingEvents.length === 0 ? (
                <p className="text-xs text-text-muted">
                  Nenhuma finalização individual cadastrada nesta partida.
                </p>
              ) : (
                <div className="divide-y divide-border-subtle rounded border border-border-subtle text-xs">
                  {detailMatch.finishingEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
                    >
                      <div className="tabular-nums">
                        <span className="font-mono font-bold">
                          {ev.minuteOfMatch != null ? `${ev.minuteOfMatch}'` : '—'}
                        </span>{' '}
                        · <strong>{SHOT_OUTCOME_LABELS[ev.outcome]}</strong> ·{' '}
                        {FINISHING_TYPE_LABELS[ev.finishingType]} ·{' '}
                        {PITCH_ZONE_LABELS[ev.pitchZone]} · {SHOOTING_LEG_LABELS[ev.shootingLeg]}
                      </div>
                      {canWriteScout && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteFinishingEvent(ev.id)}
                          className="text-danger hover:underline"
                        >
                          Remover
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ImportBatchModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        context={context}
        defaultImportType="scout_partidas"
        onImportCompleted={() => void loadScoutData()}
      />
    </div>
  );
}
