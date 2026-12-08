import { useCallback, useEffect, useState } from 'react';
import { Radio, Trash2, Upload } from 'lucide-react';
import { apiRequest, type ApiContextHeaders } from '../lib/apiClient';
import { formatDatePtBr } from '../lib/formatters';
import type {
  AthletePhysicalAnalysisResponse,
  AthleteRecord,
  PhysicalSessionType,
} from '../types/api';
import {
  PHYSICAL_SESSION_TYPES,
  semaphoreLabel,
  semaphorePillClass,
} from './physicalHelpers';
import { AthleteAvatar } from './ScoutVisualPrimitives';
import { EmptyStateCard, ErrorAlertCard, LoadingCardGrid } from './StateFeedback';

interface PhysicalAthleteAnalysisPanelProps {
  apiContext: ApiContextHeaders;
  athletes: AthleteRecord[];
  selectedAthleteId: string | null;
  onSelectAthleteId: (id: string) => void;
  canEdit: boolean;
  refreshSignal: number;
  onJumpToImport: (athleteId?: string | null) => void;
  onSessionDeleted: () => void;
}

type LineMetricTab = 'hsr' | 'mpm' | 'vmax';

export function PhysicalAthleteAnalysisPanel({
  apiContext,
  athletes,
  selectedAthleteId,
  onSelectAthleteId,
  canEdit,
  refreshSignal,
  onJumpToImport,
  onSessionDeleted,
}: PhysicalAthleteAnalysisPanelProps) {
  const [sessionFilter, setSessionFilter] = useState<string>('');
  const [lineTab, setLineTab] = useState<LineMetricTab>('hsr');
  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [analysis, setAnalysis] = useState<AthletePhysicalAnalysisResponse | null>(null);

  const loadAnalysis = useCallback(async () => {
    if (!selectedAthleteId) {
      setAnalysis(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<AthletePhysicalAnalysisResponse>(
        `/physical/athletes/${selectedAthleteId}`,
        {
          context: apiContext,
          query: {
            sessionType: (sessionFilter as PhysicalSessionType) || undefined,
            limit: 20,
          },
        },
      );
      setAnalysis(res);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [selectedAthleteId, apiContext, sessionFilter]);

  useEffect(() => {
    void loadAnalysis();
  }, [loadAnalysis, refreshSignal]);

  async function handleDeleteSession(sessionId: string) {
    if (!canEdit) return;
    setDeletingId(sessionId);
    setError(null);
    try {
      await apiRequest(`/physical/sessions/${sessionId}`, {
        method: 'DELETE',
        context: apiContext,
      });
      await loadAnalysis();
      onSessionDeleted();
    } catch (err) {
      setError(err);
    } finally {
      setDeletingId(null);
    }
  }

  if (athletes.length === 0) {
    return (
      <EmptyStateCard
        title="Nenhum atleta cadastrado"
        description="Cadastre atletas no elenco do clube para acompanhar telemetria GPS e carga externa."
      />
    );
  }

  const activeAthId = selectedAthleteId || athletes[0]?.id || '';

  return (
    <div className="flex flex-col gap-5">
      {/* Controls + Athlete Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border-subtle bg-card-surface px-4 py-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label className="text-[11px] font-bold uppercase text-text-muted">Atleta:</label>
            <select
              value={activeAthId}
              onChange={(e) => onSelectAthleteId(e.target.value)}
              className="rounded border border-border-subtle bg-surface-subtle px-2.5 py-1.5 text-sm font-bold text-on-card-surface"
            >
              {athletes.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.fullName}
                  {a.jerseyNumber !== null ? ` (#${String(a.jerseyNumber).padStart(2, '0')})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-[11px] font-bold uppercase text-text-muted">Sessão:</label>
            <select
              value={sessionFilter}
              onChange={(e) => setSessionFilter(e.target.value)}
              className="rounded border border-border-subtle bg-surface-subtle px-2.5 py-1.5 text-xs font-semibold text-on-card-surface"
            >
              <option value="">Todas as sessões</option>
              {PHYSICAL_SESSION_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={() => onJumpToImport(activeAthId)}
            className="inline-flex items-center gap-1.5 rounded bg-header-dark px-3.5 py-1.5 text-xs font-bold text-on-header-dark hover:opacity-90"
          >
            <Upload className="h-3.5 w-3.5 text-gold-accent" />
            Importar Sessão GPS
          </button>
        )}
      </div>

      {Boolean(error) && <ErrorAlertCard error={error} />}

      {loading && !analysis && <LoadingCardGrid cards={5} />}

      {analysis && (
        <>
          {/* Athlete Header Card */}
          <section className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-border-subtle bg-card-surface p-5 shadow-sm">
            <div className="flex items-center gap-4">
              <AthleteAvatar
                photoStorageKey={analysis.athlete.photoStorageKey}
                fullName={analysis.athlete.fullName}
                jerseyNumber={analysis.athlete.jerseyNumber}
                size="md"
              />
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-headline text-xl font-bold text-on-card-surface">
                    {analysis.athlete.fullName}
                    {analysis.athlete.jerseyNumber !== null
                      ? ` (#${String(analysis.athlete.jerseyNumber).padStart(2, '0')})`
                      : ''}
                  </h2>
                  <span className="rounded-full border border-border-subtle bg-surface-subtle px-2.5 py-0.5 text-xs font-bold text-on-surface-subtle">
                    {analysis.athlete.categoryName}
                  </span>
                  <span className="rounded-full border border-gold-accent bg-gold-soft px-2.5 py-0.5 text-xs font-bold text-on-gold-soft">
                    {analysis.athlete.positionGroup}
                  </span>
                </div>
                <p className="text-xs text-text-muted">
                  {analysis.sessionsCount > 0
                    ? `Média de ${Math.min(analysis.sessionsCount, 10)} sessão(ões) GPS registrada(s) · Comparativo contra referência da posição`
                    : 'Sem sessões GPS importadas ainda para este filtro · Envie um .FIT ou planilha para gerar indicadores'}
                </p>
              </div>
            </div>

            {analysis.sessionsCount > 0 ? (
              <div
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-bold ${
                  analysis.dominantSensorMode === '10hz'
                    ? 'bg-pitch-turf text-white'
                    : 'border border-warning bg-warning-bg text-on-warning-bg'
                }`}
              >
                <Radio className="h-3.5 w-3.5" />
                <span>{analysis.hardwareLabel}</span>
              </div>
            ) : (
              <span className="rounded-full border border-border-subtle bg-surface-subtle px-3 py-1 text-xs font-bold text-text-muted">
                Aguardando Telemetria GPS
              </span>
            )}
          </section>

          {analysis.sessionsCount === 0 ? (
            <EmptyStateCard
              title="Nenhuma sessão física GPS registrada"
              description="Importe um arquivo bruto .FIT (1Hz) ou planilha consolidada .CSV/.XLSX (10Hz+) para visualizar KPIs, Radar da Posição e Evolução Longitudinal."
              action={
                canEdit ? (
                  <button
                    type="button"
                    onClick={() => onJumpToImport(activeAthId)}
                    className="inline-flex items-center gap-1.5 rounded bg-gold-accent px-4 py-2 text-xs font-bold text-on-gold-accent"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Importar Dados Físicos
                  </button>
                ) : undefined
              }
            />
          ) : (
            <>
              {/* Row 1: 5 KPI Cards */}
              <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
                {[
                  {
                    title: 'Metros/Min',
                    val: analysis.kpis.metersPerMin !== null ? String(analysis.kpis.metersPerMin) : '—',
                    unit: 'm/min',
                    status: analysis.semaphores.mpm,
                    meta: `Meta ${analysis.athlete.positionGroup}: > ${analysis.target.mpm[0]} m/min`,
                  },
                  {
                    title: 'Vel. Máxima',
                    val: analysis.kpis.maxSpeedKmh !== null ? analysis.kpis.maxSpeedKmh.toFixed(1) : '—',
                    unit: 'km/h',
                    status: analysis.semaphores.vmax,
                    meta: `Meta ${analysis.athlete.positionGroup}: > ${analysis.target.vmax[0]} km/h`,
                  },
                  {
                    title: 'HSR p90',
                    val: analysis.kpis.hsrP90M !== null ? String(analysis.kpis.hsrP90M) : '—',
                    unit: 'm',
                    status: analysis.semaphores.hsr,
                    meta: `Meta ${analysis.athlete.positionGroup}: > ${analysis.target.hsr[0]} m`,
                  },
                  {
                    title: 'Sprints p90',
                    val: analysis.kpis.sprintsP90 !== null ? String(analysis.kpis.sprintsP90) : '—',
                    unit: 'ações',
                    status: analysis.semaphores.sprints,
                    meta: `Meta ${analysis.athlete.positionGroup}: > ${analysis.target.sprints[0]} ações`,
                  },
                  {
                    title: '% Alta Intensidade',
                    val:
                      analysis.kpis.highIntensityPct !== null
                        ? analysis.kpis.highIntensityPct.toFixed(1)
                        : '—',
                    unit: '%',
                    status: analysis.semaphores.hi,
                    meta: `Meta ${analysis.athlete.positionGroup}: > ${analysis.target.hi[0]}%`,
                  },
                ].map((kpi) => (
                  <article
                    key={kpi.title}
                    className="flex flex-col justify-between gap-2.5 rounded-md border border-border-subtle bg-card-surface p-4 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-1">
                      <span className="text-[11px] font-bold uppercase text-text-muted">
                        {kpi.title}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${semaphorePillClass(kpi.status)}`}
                      >
                        {semaphoreLabel(kpi.status)}
                      </span>
                    </div>
                    <div className="flex items-baseline gap-1">
                      <span className="font-headline text-3xl font-bold tabular-nums text-on-card-surface">
                        {kpi.val}
                      </span>
                      <span className="font-mono text-xs text-text-muted">{kpi.unit}</span>
                    </div>
                    <footer className="border-t border-border-subtle pt-2 text-xs text-text-secondary">
                      {kpi.meta}
                    </footer>
                  </article>
                ))}
              </section>

              {/* Row 2: Radar Chart (Left) + Evolution Line Chart (Right) */}
              <section className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
                {/* Left: Spider / Radar Chart */}
                <article className="flex flex-col gap-4 rounded-md border border-border-subtle bg-card-surface p-5 shadow-sm lg:col-span-5">
                  <header className="flex flex-wrap items-start justify-between gap-2 border-b border-border-subtle pb-3">
                    <div>
                      <h3 className="font-headline text-base font-bold text-on-card-surface">
                        Perfil Radar vs. Meta {analysis.athlete.positionGroup}
                      </h3>
                      <p className="text-xs text-text-muted">
                        {analysis.dominantSensorMode === '10hz'
                          ? 'Modo 10Hz · 8 eixos de carga externa e inercial'
                          : 'Modo 1Hz · 5 eixos de carga externa'}
                      </p>
                    </div>
                    <span className="rounded-full border border-border-subtle bg-surface-subtle px-2.5 py-0.5 font-mono text-xs font-semibold text-on-surface-subtle">
                      {analysis.radarAxes.length} eixos
                    </span>
                  </header>

                  <div className="flex flex-1 items-center justify-center">
                    <PhysicalRadarSvg axes={analysis.radarAxes} />
                  </div>

                  <footer className="flex flex-wrap items-center justify-center gap-5 border-t border-border-subtle pt-3 text-xs font-bold">
                    <div className="flex items-center gap-1.5">
                      <span className="inline-block h-0.5 w-3 bg-[#0284C7]" />
                      <span className="text-on-card-surface">
                        Atleta ({analysis.athlete.shirtName || analysis.athlete.fullName.split(' ')[0]})
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="inline-block h-3 w-3 rounded-sm border border-pitch-turf bg-pitch-turf/20" />
                      <span className="text-text-secondary">
                        Faixa Ideal ({analysis.athlete.positionGroup})
                      </span>
                    </div>
                  </footer>
                </article>

                {/* Right: 10-Session Longitudinal Line Chart */}
                <article className="flex flex-col gap-4 rounded-md border border-border-subtle bg-card-surface p-5 shadow-sm lg:col-span-7">
                  <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
                    <div>
                      <h3 className="font-headline text-base font-bold text-on-card-surface">
                        Evolução nas Últimas {analysis.trendSessions.length} Sessões
                      </h3>
                      <p className="text-xs text-text-muted">
                        Tendência longitudinal frente à linha de meta da posição
                      </p>
                    </div>
                    <div className="inline-flex gap-1 rounded border border-border-subtle bg-surface-subtle p-1">
                      {[
                        { id: 'hsr' as const, label: 'HSR p90' },
                        { id: 'mpm' as const, label: 'Metros/Min' },
                        { id: 'vmax' as const, label: 'Vel. Máx' },
                      ].map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setLineTab(tab.id)}
                          className={`rounded px-2.5 py-1 text-xs font-bold ${
                            lineTab === tab.id
                              ? 'bg-header-dark text-white'
                              : 'text-text-secondary hover:bg-border-subtle'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </header>

                  <PhysicalTrendLineSvg
                    sessions={analysis.trendSessions}
                    metric={lineTab}
                    target={
                      lineTab === 'hsr'
                        ? analysis.target.hsr[0]
                        : lineTab === 'mpm'
                          ? analysis.target.mpm[0]
                          : analysis.target.vmax[0]
                    }
                  />
                </article>
              </section>

              {/* Bottom Row: 3 High-Frequency Inertial Sensor Cards */}
              <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {[
                  {
                    key: 'acc',
                    label: 'Acelerações (> 3 m/s²)',
                    val: analysis.kpis.accelerationsP90,
                    unit: 'ações/90',
                    status: analysis.semaphores.acc,
                    noteActive: `Meta referencial: > 32 ações/90 · ${semaphoreLabel(analysis.semaphores.acc)}`,
                    noteInactive: 'Indisponível no hardware GPS 1Hz.',
                  },
                  {
                    key: 'dec',
                    label: 'Desacelerações (< -3 m/s²)',
                    val: analysis.kpis.decelerationsP90,
                    unit: 'ações/90',
                    status: analysis.semaphores.dec,
                    noteActive: `Meta referencial: > 28 ações/90 · ${semaphoreLabel(analysis.semaphores.dec)}`,
                    noteInactive: 'Indisponível no hardware GPS 1Hz.',
                  },
                  {
                    key: 'load',
                    label: 'Player Load',
                    val: analysis.kpis.playerLoad,
                    unit: 'u.a.',
                    status: analysis.semaphores.load,
                    noteActive: `Meta referencial: > 490 u.a. · ${semaphoreLabel(analysis.semaphores.load)}`,
                    noteInactive: 'Requer acelerômetro triaxial 10Hz.',
                  },
                ].map((card) => {
                  const hasData = card.val !== null;
                  return (
                    <article
                      key={card.key}
                      className={`flex flex-col justify-between gap-2.5 rounded-md p-4 ${
                        hasData
                          ? 'border border-border-subtle bg-card-surface shadow-sm'
                          : 'border border-dashed border-border-strong bg-surface-subtle'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-text-secondary">
                          {card.label}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            hasData
                              ? semaphorePillClass(card.status)
                              : 'border border-border-subtle bg-card-surface text-text-secondary'
                          }`}
                        >
                          {hasData ? `${semaphoreLabel(card.status)} • 10Hz` : 'N/D • Requer 10Hz'}
                        </span>
                      </div>
                      <div className="flex items-baseline gap-1">
                        <span
                          className={`font-headline text-3xl font-bold tabular-nums ${
                            hasData ? 'text-on-card-surface' : 'text-text-secondary'
                          }`}
                        >
                          {hasData ? card.val : '—'}
                        </span>
                        <span className="font-mono text-xs text-text-secondary">{card.unit}</span>
                      </div>
                      <p className="text-xs text-text-secondary">
                        {hasData ? card.noteActive : card.noteInactive}
                      </p>
                    </article>
                  );
                })}
              </section>

              {/* Historical Sessions Log Table */}
              <section className="rounded-md border border-border-subtle bg-card-surface p-5 shadow-sm">
                <header className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-2">
                  <div>
                    <h3 className="font-headline text-base font-bold text-on-card-surface">
                      Histórico de Sessões GPS Importadas
                    </h3>
                    <p className="text-xs text-text-muted">
                      Registros persistidos em banco por data, evento e hardware utilizado
                    </p>
                  </div>
                  <span className="font-mono text-xs text-text-muted">
                    {analysis.sessions.length} sessão(ões)
                  </span>
                </header>

                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-border-subtle text-[11px] font-bold uppercase text-text-muted">
                        <th className="py-2 pr-3">Data</th>
                        <th className="px-3 py-2">Evento / Sessão</th>
                        <th className="px-3 py-2">Tipo</th>
                        <th className="px-3 py-2">Sensor</th>
                        <th className="px-3 py-2 text-right">m/min</th>
                        <th className="px-3 py-2 text-right">Vel. Máx</th>
                        <th className="px-3 py-2 text-right">HSR p90</th>
                        <th className="px-3 py-2 text-right">Sprints p90</th>
                        <th className="px-3 py-2 text-right">Load</th>
                        {canEdit && <th className="py-2 pl-3 text-right">Ação</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-subtle">
                      {analysis.sessions.map((s) => (
                        <tr key={s.id} className="hover:bg-surface-subtle">
                          <td className="py-2 pr-3 font-mono text-text-secondary">
                            {formatDatePtBr(s.sessionDate)}
                          </td>
                          <td className="px-3 py-2 font-semibold text-on-card-surface">
                            {s.sessionLabel}
                            {s.originalFilename && (
                              <span className="block font-mono text-[10px] font-normal text-text-muted">
                                {s.originalFilename}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-text-secondary">{s.sessionType}</td>
                          <td className="px-3 py-2">
                            <span
                              className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                s.sensorMode === '10hz'
                                  ? 'bg-pitch-turf text-white'
                                  : 'border border-warning bg-warning-bg text-on-warning-bg'
                              }`}
                            >
                              {s.sensorMode.toUpperCase()}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums">
                            {s.metersPerMin}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums">
                            {s.maxSpeedKmh.toFixed(1)}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums">
                            {s.hsrP90M}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums">
                            {s.sprintsP90}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums text-text-muted">
                            {s.playerLoad !== null ? s.playerLoad : 'N/D'}
                          </td>
                          {canEdit && (
                            <td className="py-2 pl-3 text-right">
                              <button
                                type="button"
                                disabled={deletingId === s.id}
                                onClick={() => void handleDeleteSession(s.id)}
                                title="Excluir sessão GPS"
                                className="inline-flex items-center rounded p-1 text-text-muted hover:bg-danger/10 hover:text-danger disabled:opacity-40"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}
        </>
      )}
    </div>
  );
}

function PhysicalRadarSvg({
  axes,
}: {
  axes: Array<{ label: string; idealNormalized: number; athleteNormalized: number }>;
}) {
  const n = axes.length;
  const cx = 180;
  const cy = 152;
  const rMax = 94;

  const polygonPoints = (vals: number[]) =>
    vals
      .map((v, i) => {
        const ang = (Math.PI * 2 * i) / n - Math.PI / 2;
        return `${(cx + rMax * v * Math.cos(ang)).toFixed(1)},${(cy + rMax * v * Math.sin(ang)).toFixed(1)}`;
      })
      .join(' ');

  return (
    <svg
      viewBox="0 0 360 304"
      className="h-auto w-full max-w-sm"
      role="img"
      aria-label="Gráfico radar de desempenho físico comparado à meta da posição"
    >
      {[0.25, 0.5, 0.75, 1.0].map((scale) => (
        <polygon
          key={scale}
          points={polygonPoints(axes.map(() => scale))}
          fill="none"
          stroke="#E1E2E4"
          strokeWidth={1}
        />
      ))}

      {axes.map((axis, i) => {
        const ang = (Math.PI * 2 * i) / n - Math.PI / 2;
        const x2 = cx + rMax * Math.cos(ang);
        const y2 = cy + rMax * Math.sin(ang);
        const lx = cx + (rMax + 22) * Math.cos(ang);
        const ly = cy + (rMax + 18) * Math.sin(ang);
        const anchor = Math.cos(ang) > 0.25 ? 'start' : Math.cos(ang) < -0.25 ? 'end' : 'middle';
        return (
          <g key={axis.label}>
            <line x1={cx} y1={cy} x2={x2} y2={y2} stroke="#E1E2E4" strokeWidth={1} />
            <text
              x={lx}
              y={ly + 4}
              textAnchor={anchor}
              fill="#444749"
              fontSize="11"
              fontWeight="700"
            >
              {axis.label}
            </text>
          </g>
        );
      })}

      <polygon
        points={polygonPoints(axes.map((a) => a.idealNormalized))}
        fill="rgba(21, 128, 61, 0.20)"
        stroke="#15803D"
        strokeWidth={2}
      />

      <polygon
        points={polygonPoints(axes.map((a) => a.athleteNormalized))}
        fill="rgba(2, 132, 199, 0.14)"
        stroke="#0284C7"
        strokeWidth={2.5}
      />

      {axes.map((axis, i) => {
        const ang = (Math.PI * 2 * i) / n - Math.PI / 2;
        const px = cx + rMax * axis.athleteNormalized * Math.cos(ang);
        const py = cy + rMax * axis.athleteNormalized * Math.sin(ang);
        return (
          <circle
            key={axis.label}
            cx={px}
            cy={py}
            r={3.5}
            fill="#0284C7"
            stroke="#FFFFFF"
            strokeWidth={1.5}
          />
        );
      })}
    </svg>
  );
}

function PhysicalTrendLineSvg({
  sessions,
  metric,
  target,
}: {
  sessions: AthletePhysicalAnalysisResponse['trendSessions'];
  metric: LineMetricTab;
  target: number;
}) {
  const values = sessions.map((s) =>
    metric === 'hsr' ? s.hsrP90M : metric === 'mpm' ? s.metersPerMin : s.maxSpeedKmh,
  );
  const unit = metric === 'hsr' ? 'm' : metric === 'mpm' ? 'm/min' : 'km/h';

  const rawMin = Math.min(...values, target);
  const rawMax = Math.max(...values, target);
  const span = Math.max(metric === 'vmax' ? 2 : 10, rawMax - rawMin);
  const minVal = Math.max(0, rawMin - span * 0.25);
  const maxVal = rawMax + span * 0.25;

  const padL = 48;
  const padR = 20;
  const padT = 18;
  const padB = 34;
  const w = 620 - padL - padR;
  const h = 250 - padT - padB;

  const points = values.map((v, idx) => {
    const x = values.length === 1 ? padL + w / 2 : padL + (w * idx) / (values.length - 1);
    const y = padT + h - ((v - minVal) / (maxVal - minVal || 1)) * h;
    return { x, y, v, idx, label: `S${idx + 1}`, date: sessions[idx].sessionDate };
  });

  const targetY = padT + h - ((target - minVal) / (maxVal - minVal || 1)) * h;
  const pathD = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');

  const avg = values.reduce((a, b) => a + b, 0) / (values.length || 1);
  const best = Math.max(...values);
  const bestIdx = values.indexOf(best) + 1;

  return (
    <div className="flex flex-1 flex-col justify-between gap-3">
      <div className="flex flex-1 items-center justify-center">
        <svg
          viewBox="0 0 620 250"
          className="h-auto w-full"
          role="img"
          aria-label="Gráfico de tendência longitudinal das sessões GPS"
        >
          {[0, 1, 2, 3, 4].map((g) => {
            const y = padT + (h * g) / 4;
            const labelVal = maxVal - ((maxVal - minVal) * g) / 4;
            return (
              <g key={g}>
                <line
                  x1={padL}
                  y1={y}
                  x2={padL + w}
                  y2={y}
                  stroke="#E1E2E4"
                  strokeWidth={1}
                  strokeDasharray="3 3"
                />
                <text
                  x={padL - 8}
                  y={y + 4}
                  textAnchor="end"
                  fill="#5C5F60"
                  fontSize="11"
                  fontFamily="monospace"
                >
                  {metric === 'vmax' ? labelVal.toFixed(1) : Math.round(labelVal)}
                </text>
              </g>
            );
          })}

          <line
            x1={padL}
            y1={targetY}
            x2={padL + w}
            y2={targetY}
            stroke="#15803D"
            strokeWidth={1.5}
            strokeDasharray="6 4"
          />

          {points.length > 1 && (
            <path
              d={pathD}
              fill="none"
              stroke="#0284C7"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {points.map((p) => (
            <g key={p.idx}>
              <circle
                cx={p.x}
                cy={p.y}
                r={4}
                fill="#0284C7"
                stroke="#FFFFFF"
                strokeWidth={1.5}
              >
                <title>
                  {`${sessions[p.idx].label} (${formatDatePtBr(p.date)}): ${
                    metric === 'vmax' ? p.v.toFixed(1) : Math.round(p.v)
                  } ${unit}`}
                </title>
              </circle>
              <text
                x={p.x}
                y={padT + h + 20}
                textAnchor="middle"
                fill="#444749"
                fontSize="11"
              >
                {p.label}
              </text>
            </g>
          ))}
        </svg>
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-3 text-xs text-text-secondary">
        <span>
          Média {sessions.length}S:{' '}
          <strong className="font-mono text-on-card-surface">
            {metric === 'vmax' ? avg.toFixed(1) : Math.round(avg)} {unit}
          </strong>{' '}
          · Melhor marca:{' '}
          <strong className="font-mono text-on-card-surface">
            {metric === 'vmax' ? best.toFixed(1) : Math.round(best)} {unit}
          </strong>{' '}
          (S{bestIdx})
        </span>
        <span className="rounded bg-pitch-turf px-2.5 py-0.5 font-mono text-xs font-semibold text-white">
          Meta Ideal: {target} {unit}
        </span>
      </footer>
    </div>
  );
}
