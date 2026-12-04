import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, GitCompareArrows, Lock, Users } from 'lucide-react';
import { apiRequest, type ApiContextHeaders } from '../lib/apiClient';
import {
  FOOT_LABELS,
  formatDecimalPtBr,
} from '../lib/formatters';
import type { AthleteComparisonResponse, AthleteRecord } from '../types/api';
import { AptitudeStatusBadge, AthleteAvatar, HexagonRadarChart } from './ScoutVisualPrimitives';
import { EmptyStateCard, ErrorAlertCard, LoadingCardGrid } from './StateFeedback';

function firstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] || fullName;
}

export function AthleteComparisonView({
  athletes,
  initialAthleteAId,
  initialAthleteBId,
  context,
  onBackToSquad,
}: {
  athletes: AthleteRecord[];
  initialAthleteAId: string | null;
  initialAthleteBId: string | null;
  context: ApiContextHeaders;
  onBackToSquad: () => void;
}) {
  const [athleteAId, setAthleteAId] = useState<string>(
    initialAthleteAId ?? athletes[0]?.id ?? '',
  );
  const [athleteBId, setAthleteBId] = useState<string>(
    initialAthleteBId ?? athletes[1]?.id ?? athletes[0]?.id ?? '',
  );
  const [seasonYear, setSeasonYear] = useState<string>('');

  const [data, setData] = useState<AthleteComparisonResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    if (initialAthleteAId && athletes.some((a) => a.id === initialAthleteAId)) {
      setAthleteAId(initialAthleteAId);
    } else if (!athleteAId && athletes[0]) {
      setAthleteAId(athletes[0].id);
    }
  }, [initialAthleteAId, athletes, athleteAId]);

  useEffect(() => {
    if (initialAthleteBId && athletes.some((a) => a.id === initialAthleteBId)) {
      setAthleteBId(initialAthleteBId);
    } else if (!athleteBId || !athletes.some((a) => a.id === athleteBId)) {
      const candidate =
        athletes.find((a) => a.id !== (initialAthleteAId ?? athleteAId)) ?? athletes[0];
      if (candidate) setAthleteBId(candidate.id);
    }
  }, [initialAthleteBId, initialAthleteAId, athleteAId, athleteBId, athletes]);

  const loadComparison = useCallback(async () => {
    if (!athleteAId || !athleteBId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ data: AthleteComparisonResponse }>('/athletes/compare', {
        context,
        query: {
          athleteAId,
          athleteBId,
          seasonYear: seasonYear ? Number(seasonYear) : undefined,
        },
      });
      setData(res.data);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [athleteAId, athleteBId, seasonYear, context]);

  useEffect(() => {
    void loadComparison();
  }, [loadComparison]);

  if (athletes.length === 0) {
    return (
      <EmptyStateCard
        title="Nenhum atleta disponível para comparação"
        description="Cadastre atletas no elenco do clube para habilitar o comparativo técnico e biométrico lado a lado."
        icon={<Users className="h-5 w-5" />}
      />
    );
  }

  const a = data?.athleteA;
  const b = data?.athleteB;

  type MetricComparisonRow = {
    label: string;
    valA: number | null;
    valB: number | null;
    textA: string;
    textB: string;
    higherIsBetter?: boolean;
  };

  const comparisonRows: MetricComparisonRow[] =
    a && b
      ? [
          {
            label: 'Gols na Temporada',
            valA: a.scout.goals,
            valB: b.scout.goals,
            textA: `${a.scout.goals} gol(s)`,
            textB: `${b.scout.goals} gol(s)`,
            higherIsBetter: true,
          },
          {
            label: 'Assistências',
            valA: a.scout.assists,
            valB: b.scout.assists,
            textA: `${a.scout.assists} assist.`,
            textB: `${b.scout.assists} assist.`,
            higherIsBetter: true,
          },
          {
            label: 'Gols Esperados (xG)',
            valA: a.scout.totalXg,
            valB: b.scout.totalXg,
            textA: `${formatDecimalPtBr(a.scout.totalXg, 2)} xG`,
            textB: `${formatDecimalPtBr(b.scout.totalXg, 2)} xG`,
            higherIsBetter: true,
          },
          {
            label: 'Aproveitamento',
            valA: a.scout.pointsEfficiencyPct,
            valB: b.scout.pointsEfficiencyPct,
            textA:
              a.scout.pointsEfficiencyPct != null
                ? `${formatDecimalPtBr(a.scout.pointsEfficiencyPct, 1)}%`
                : '—',
            textB:
              b.scout.pointsEfficiencyPct != null
                ? `${formatDecimalPtBr(b.scout.pointsEfficiencyPct, 1)}%`
                : '—',
            higherIsBetter: true,
          },
          {
            label: 'Estatura & Ganho',
            valA: a.growth.latestHeightCm,
            valB: b.growth.latestHeightCm,
            textA:
              a.growth.latestHeightCm != null
                ? `${formatDecimalPtBr(a.growth.latestHeightCm, 1)} cm${
                    a.growth.heightGainCm != null
                      ? ` (${a.growth.heightGainCm > 0 ? '+' : ''}${formatDecimalPtBr(
                          a.growth.heightGainCm,
                          1,
                        )})`
                      : ''
                  }`
                : '—',
            textB:
              b.growth.latestHeightCm != null
                ? `${formatDecimalPtBr(b.growth.latestHeightCm, 1)} cm${
                    b.growth.heightGainCm != null
                      ? ` (${b.growth.heightGainCm > 0 ? '+' : ''}${formatDecimalPtBr(
                          b.growth.heightGainCm,
                          1,
                        )})`
                      : ''
                  }`
                : '—',
          },
        ]
      : [];

  return (
    <div className="space-y-5">
      {/* Contextual Top Sub-Bar */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border-subtle bg-card-surface px-4 py-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onBackToSquad}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded border border-border-strong bg-surface-subtle px-3 py-1.5 text-xs font-bold text-on-surface-subtle hover:bg-border-subtle"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Voltar ao Elenco
          </button>
          <div>
            <h2 className="font-display text-base font-bold text-on-card-surface">
              Comparação Lado a Lado de Atletas
            </h2>
            <p className="text-xs text-text-muted">
              Scout técnico, maturação e composição corporal sobre dados reais do clube
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Selecionar Atleta A"
            value={athleteAId}
            onChange={(e) => setAthleteAId(e.target.value)}
            className="rounded border-2 border-gold-accent bg-card-surface px-2.5 py-1.5 text-xs font-bold text-on-card-surface"
          >
            {athletes.map((item) => (
              <option key={item.id} value={item.id}>
                A: {item.jerseyNumber != null ? `#${item.jerseyNumber} · ` : ''}
                {item.fullName}
              </option>
            ))}
          </select>

          <GitCompareArrows className="h-4 w-4 text-text-muted" />

          <select
            aria-label="Selecionar Atleta B"
            value={athleteBId}
            onChange={(e) => setAthleteBId(e.target.value)}
            className="rounded border-2 border-success bg-card-surface px-2.5 py-1.5 text-xs font-bold text-on-card-surface"
          >
            {athletes.map((item) => (
              <option key={item.id} value={item.id}>
                B: {item.jerseyNumber != null ? `#${item.jerseyNumber} · ` : ''}
                {item.fullName}
              </option>
            ))}
          </select>

          {data && data.availableSeasons.length > 0 && (
            <select
              aria-label="Filtrar comparação por temporada"
              value={seasonYear}
              onChange={(e) => setSeasonYear(e.target.value)}
              className="rounded border border-border-strong bg-card-surface px-2.5 py-1.5 text-xs font-bold text-on-card-surface"
            >
              <option value="">Todas temporadas</option>
              {data.availableSeasons.map((yr) => (
                <option key={yr} value={String(yr)}>
                  Temporada {yr}
                </option>
              ))}
            </select>
          )}
        </div>
      </section>

      {athletes.length === 1 && (
        <div className="rounded-md border border-warning/40 bg-warning-bg px-4 py-2.5 text-xs text-on-warning-bg">
          Apenas 1 atleta está cadastrado neste contexto. Cadastre outro atleta no elenco para
          comparar dois perfis distintos lado a lado.
        </div>
      )}

      {Boolean(error) && <ErrorAlertCard error={error} onRetry={() => void loadComparison()} />}

      {loading && !data ? (
        <LoadingCardGrid cards={4} />
      ) : a && b ? (
        <>
          {/* Side-by-Side Summary Cards */}
          <section
            aria-label="Atletas selecionados"
            className="grid grid-cols-1 items-stretch gap-5 md:grid-cols-2"
          >
            {/* Atleta A */}
            <article className="flex flex-col gap-4 rounded-md border-2 border-gold-accent bg-card-surface p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  <AthleteAvatar
                    photoStorageKey={a.athlete.photoStorageKey}
                    fullName={a.athlete.fullName}
                    size="md"
                    borderClassName="border-gold-accent"
                  />
                  <div>
                    <span className="inline-block rounded-full bg-gold-accent px-2.5 py-0.5 text-[10px] font-bold text-on-gold-accent">
                      ATLETA A
                    </span>
                    <h3 className="pt-1 font-display text-lg font-bold text-on-card-surface">
                      {a.athlete.fullName}
                      {a.athlete.jerseyNumber != null
                        ? ` (#${String(a.athlete.jerseyNumber).padStart(2, '0')})`
                        : ''}
                    </h3>
                    <span className="text-xs text-text-muted">
                      {a.athlete.primaryCategoryName || 'Sem categoria'} ·{' '}
                      {a.athlete.primaryPosition}
                      {a.athlete.secondaryPosition ? ` / ${a.athlete.secondaryPosition}` : ''} ·{' '}
                      {FOOT_LABELS[a.athlete.dominantFoot]}
                    </span>
                  </div>
                </div>
                <AptitudeStatusBadge status={a.readiness.aptitudeStatus} />
              </div>

              <div className="grid grid-cols-4 gap-2 rounded bg-surface-subtle p-3 text-center">
                <div>
                  <span className="block text-[10px] font-bold uppercase text-text-muted">
                    Altura
                  </span>
                  <span className="text-sm font-bold tabular-nums text-on-card-surface">
                    {a.growth.latestHeightCm != null
                      ? `${formatDecimalPtBr(a.growth.latestHeightCm, 1)} cm`
                      : '—'}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] font-bold uppercase text-text-muted">
                    Peso
                  </span>
                  <span className="text-sm font-bold tabular-nums text-on-card-surface">
                    {a.growth.latestWeightKg != null
                      ? `${formatDecimalPtBr(a.growth.latestWeightKg, 1)} kg`
                      : '—'}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] font-bold uppercase text-text-muted">
                    G+A
                  </span>
                  <span className="text-sm font-bold tabular-nums text-on-card-surface">
                    {a.scout.goalContributions}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] font-bold uppercase text-text-muted">
                    Nota
                  </span>
                  <span className="text-sm font-bold tabular-nums text-on-gold-soft">
                    {a.scout.avgScoutRating != null
                      ? formatDecimalPtBr(a.scout.avgScoutRating, 1)
                      : '—'}
                  </span>
                </div>
              </div>
            </article>

            {/* Atleta B */}
            <article className="flex flex-col gap-4 rounded-md border border-border-subtle bg-card-surface p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  <AthleteAvatar
                    photoStorageKey={b.athlete.photoStorageKey}
                    fullName={b.athlete.fullName}
                    size="md"
                    borderClassName="border-success"
                  />
                  <div>
                    <span className="inline-block rounded-full bg-success px-2.5 py-0.5 text-[10px] font-bold text-white">
                      ATLETA B
                    </span>
                    <h3 className="pt-1 font-display text-lg font-bold text-on-card-surface">
                      {b.athlete.fullName}
                      {b.athlete.jerseyNumber != null
                        ? ` (#${String(b.athlete.jerseyNumber).padStart(2, '0')})`
                        : ''}
                    </h3>
                    <span className="text-xs text-text-muted">
                      {b.athlete.primaryCategoryName || 'Sem categoria'} ·{' '}
                      {b.athlete.primaryPosition}
                      {b.athlete.secondaryPosition ? ` / ${b.athlete.secondaryPosition}` : ''} ·{' '}
                      {FOOT_LABELS[b.athlete.dominantFoot]}
                    </span>
                  </div>
                </div>
                <AptitudeStatusBadge status={b.readiness.aptitudeStatus} />
              </div>

              <div className="grid grid-cols-4 gap-2 rounded bg-surface-subtle p-3 text-center">
                <div>
                  <span className="block text-[10px] font-bold uppercase text-text-muted">
                    Altura
                  </span>
                  <span className="text-sm font-bold tabular-nums text-on-card-surface">
                    {b.growth.latestHeightCm != null
                      ? `${formatDecimalPtBr(b.growth.latestHeightCm, 1)} cm`
                      : '—'}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] font-bold uppercase text-text-muted">
                    Peso
                  </span>
                  <span className="text-sm font-bold tabular-nums text-on-card-surface">
                    {b.growth.latestWeightKg != null
                      ? `${formatDecimalPtBr(b.growth.latestWeightKg, 1)} kg`
                      : '—'}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] font-bold uppercase text-text-muted">
                    G+A
                  </span>
                  <span className="text-sm font-bold tabular-nums text-on-card-surface">
                    {b.scout.goalContributions}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] font-bold uppercase text-text-muted">
                    Nota
                  </span>
                  <span className="text-sm font-bold tabular-nums text-on-card-surface">
                    {b.scout.avgScoutRating != null
                      ? formatDecimalPtBr(b.scout.avgScoutRating, 1)
                      : '—'}
                  </span>
                </div>
              </div>
            </article>
          </section>

          {/* Overlaid Radar (5 cols) + Head-to-Head Metrics Table (7 cols) */}
          <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
            <article className="flex flex-col justify-between gap-4 rounded-md border border-border-subtle bg-card-surface p-5 shadow-sm lg:col-span-5">
              <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
                <div>
                  <h3 className="font-display text-lg font-bold text-on-card-surface">
                    Radar Comparativo
                  </h3>
                  <p className="text-xs text-text-muted">{data?.benchmarkLabel}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-on-card-surface">
                    <span className="h-2.5 w-2.5 rounded-full border border-header-dark bg-gold-accent" />
                    {firstName(a.athlete.fullName)}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-success">
                    <span className="h-2.5 w-2.5 rounded-full bg-success" />
                    {firstName(b.athlete.fullName)}
                  </span>
                </div>
              </header>

              {a.scout.matchesPlayed === 0 && b.scout.matchesPlayed === 0 ? (
                <div className="flex flex-1 items-center justify-center py-10 text-center text-xs text-text-muted">
                  Sem partidas de scout lançadas para gerar o radar técnico comparativo.
                </div>
              ) : (
                <HexagonRadarChart
                  axes={a.radar.axes}
                  secondaryAxes={b.radar.axes}
                  secondaryMode="athleteB"
                  showPercentInLabels={false}
                  ariaLabel={`Gráfico radar comparando ${a.athlete.fullName} e ${b.athlete.fullName}`}
                />
              )}

              <div className="flex items-center justify-between border-t border-border-subtle pt-3 text-xs text-text-muted tabular-nums">
                <span>
                  IDX {firstName(a.athlete.fullName)}:{' '}
                  <strong className="text-on-card-surface">
                    {a.radar.idxPct != null ? `${formatDecimalPtBr(a.radar.idxPct, 1)}%` : '—'}
                  </strong>
                </span>
                <span>
                  IDX {firstName(b.athlete.fullName)}:{' '}
                  <strong className="text-success">
                    {b.radar.idxPct != null ? `${formatDecimalPtBr(b.radar.idxPct, 1)}%` : '—'}
                  </strong>
                </span>
              </div>
            </article>

            {/* Head-to-Head Technical & Biometric Comparison Table */}
            <article className="flex flex-col gap-4 rounded-md border border-border-subtle bg-card-surface p-5 shadow-sm lg:col-span-7">
              <header className="border-b border-border-subtle pb-3">
                <h3 className="font-display text-lg font-bold text-on-card-surface">
                  Comparativo Técnico &amp; Biométrico
                </h3>
                <p className="text-xs text-text-muted">
                  Indicadores diretos de produção ofensiva, maturação e composição corporal
                </p>
              </header>

              <div className="divide-y divide-border-subtle">
                {comparisonRows.map((row) => {
                  const aWins =
                    row.higherIsBetter &&
                    row.valA !== null &&
                    row.valB !== null &&
                    row.valA > row.valB;
                  const bWins =
                    row.higherIsBetter &&
                    row.valA !== null &&
                    row.valB !== null &&
                    row.valB > row.valA;

                  return (
                    <div
                      key={row.label}
                      className="grid grid-cols-3 items-center gap-2 py-2.5 text-center"
                    >
                      <span
                        className={`rounded py-1 font-mono text-xs font-semibold tabular-nums ${
                          aWins
                            ? 'bg-gold-soft text-on-gold-soft'
                            : 'text-on-card-surface'
                        }`}
                      >
                        {row.textA}
                      </span>
                      <span className="text-[11px] font-bold uppercase tracking-wide text-text-muted">
                        {row.label}
                      </span>
                      <span
                        className={`rounded py-1 font-mono text-xs font-semibold tabular-nums ${
                          bWins ? 'bg-success text-white' : 'text-on-card-surface'
                        }`}
                      >
                        {row.textB}
                      </span>
                    </div>
                  );
                })}

                {/* Bioimpedance Row (Strict Clinical RBAC Segregation) */}
                <div className="grid grid-cols-3 items-center gap-2 py-2.5 text-center">
                  {data?.clinicalAccessRestricted ? (
                    <span className="col-span-3 inline-flex items-center justify-center gap-1.5 rounded bg-surface-subtle px-3 py-1.5 text-xs text-text-muted">
                      <Lock className="h-3.5 w-3.5" />
                      % Gordura / MME restrito a Médico/Fisiologia ou Responsável Legal (LGPD Art. 11)
                    </span>
                  ) : (
                    <>
                      <span className="font-mono text-xs font-semibold tabular-nums text-on-card-surface">
                        {a.bioimpedance
                          ? `${formatDecimalPtBr(a.bioimpedance.bodyFatPct, 1)}% / ${formatDecimalPtBr(
                              a.bioimpedance.skeletalMuscleMassKg,
                              1,
                            )} kg`
                          : '—'}
                      </span>
                      <span className="text-[11px] font-bold uppercase tracking-wide text-text-muted">
                        % Gordura / MME
                      </span>
                      <span className="font-mono text-xs font-semibold tabular-nums text-on-card-surface">
                        {b.bioimpedance
                          ? `${formatDecimalPtBr(b.bioimpedance.bodyFatPct, 1)}% / ${formatDecimalPtBr(
                              b.bioimpedance.skeletalMuscleMassKg,
                              1,
                            )} kg`
                          : '—'}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </article>
          </div>
        </>
      ) : null}
    </div>
  );
}
