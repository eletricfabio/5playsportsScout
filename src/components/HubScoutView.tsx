import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  BarChart3,
  Crosshair,
  FileSpreadsheet,
  Filter,
  Flame,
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
import { EmptyStateCard, ErrorAlertCard, LoadingCardGrid } from './StateFeedback';

const ALL_POSITIONS = Object.keys(POSITION_LABELS) as TacticalPosition[];
const ALL_CONTEXTS = Object.keys(MATCH_CONTEXT_LABELS) as MatchContext[];
const ALL_PHASES = Object.keys(MATCH_PHASE_LABELS) as MatchPhase[];
const ALL_FINISHING_TYPES = Object.keys(FINISHING_TYPE_LABELS) as FinishingType[];
const ALL_PITCH_ZONES = Object.keys(PITCH_ZONE_LABELS) as PitchZone[];
const ALL_LEGS = Object.keys(SHOOTING_LEG_LABELS) as ShootingLeg[];
const ALL_SHOT_OUTCOMES = Object.keys(SHOT_OUTCOME_LABELS) as ShotOutcome[];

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
  const [importOpen, setImportOpen] = useState(false);
  const [detailMatch, setDetailMatch] = useState<{
    match: MatchScoutRecord;
    finishingEvents: FinishingEventRecord[];
  } | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [recalculating, setRecalculating] = useState(false);

  // New match form state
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

  async function handleCreateMatch(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const year = Number(mDate.slice(0, 4)) || new Date().getFullYear();
      await apiRequest(`/athletes/${athlete.id}/matches`, {
        method: 'POST',
        context,
        body: {
          categoryId: mCategoryId || null,
          teamPlayedName: mTeam.trim(),
          matchDate: mDate,
          seasonYear: year,
          competitionName: mCompetition.trim(),
          matchContext: mContext,
          matchPhase: mPhase,
          isKnockout: mIsKnockout,
          opponentName: mOpponent.trim(),
          goalsFor: mGoalsFor !== '' ? Number(mGoalsFor) : null,
          goalsAgainst: mGoalsAgainst !== '' ? Number(mGoalsAgainst) : null,
          matchResult: mIsWo ? 'WO' : mResult,
          isAggregated: mIsAggregated,
          aggregatedMatchCount: mIsAggregated ? Math.max(2, Number(mAggregatedCount) || 2) : 1,
          isWo: mIsWo,
          woReason: mIsWo ? mWoReason.trim() || 'W.O. oficial' : null,
          minutesPlayed: mIsWo ? 0 : Number(mMinutes) || 0,
          isStarter: mIsStarter,
          positionPlayed: mPosition,
          scoutRating: mRating !== '' ? Number(mRating) : null,
          goals: mIsWo ? 0 : Number(mGoals) || 0,
          assists: mIsWo ? 0 : Number(mAssists) || 0,
          shotsTotal: mIsWo ? 0 : Number(mShotsTotal) || 0,
          shotsOnTarget: mIsWo ? 0 : Number(mShotsOnTarget) || 0,
          xg: mXg !== '' ? Number(mXg) : null,
          notes: mNotes.trim() || null,
        },
      });
      setNewMatchOpen(false);
      setMOpponent('');
      setMNotes('');
      await loadScoutData();
    } catch (err) {
      setError(err);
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
    setError(null);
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
      setError(err);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteFinishingEvent(eventId: string) {
    if (!detailMatch) return;
    try {
      await apiRequest(`/matches/${detailMatch.match.id}/finishing-events/${eventId}`, {
        method: 'DELETE',
        context,
      });
      await openMatchDetail(detailMatch.match.id);
      await loadScoutData();
    } catch (err) {
      setError(err);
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
                  onClick={() => setNewMatchOpen(true)}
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
                      onClick={() => setNewMatchOpen(true)}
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
                              <button
                                type="button"
                                onClick={() => void handleDeleteMatch(m.id)}
                                aria-label="Excluir partida"
                                className="rounded p-1 text-text-muted hover:bg-danger-bg hover:text-danger"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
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

      {/* Modal: Lançar Nova Partida */}
      <Modal
        open={newMatchOpen}
        onClose={() => setNewMatchOpen(false)}
        title="Lançar Registro de Scout de Partida"
        subtitle={`Atleta: ${athlete.fullName}`}
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={handleCreateMatch} className="space-y-4">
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
              <label className="block text-xs font-bold text-text-secondary">Minutos Jogados</label>
              <input
                type="number"
                min={0}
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

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-bold text-text-secondary">xG</label>
              <input
                type="number"
                step="0.01"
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

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setNewMatchOpen(false)}
              className="rounded border border-border-strong px-4 py-2 text-xs font-bold"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded bg-header-dark px-4 py-2 text-xs font-bold text-white"
            >
              {submitting ? 'Salvando...' : 'Salvar Partida'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Detalhe da Partida + Cadastro de Finalizações */}
      <Modal
        open={detailMatch !== null}
        onClose={() => setDetailMatch(null)}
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
