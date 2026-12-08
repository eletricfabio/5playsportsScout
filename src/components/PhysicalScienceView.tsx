import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  GitCompareArrows,
  Radio,
  SlidersHorizontal,
  TrendingUp,
  Upload,
} from 'lucide-react';
import { apiRequest, type ApiContextHeaders } from '../lib/apiClient';
import type {
  AthleteRecord,
  CategorySummary,
  PhysicalPositionGroup,
  PhysicalReferenceStoreResponse,
  PhysicalSemaphore,
  PhysicalSessionType,
  PhysicalSquadAthleteRow,
  PhysicalSquadOverviewResponse,
  ScheduleOverviewResponse,
} from '../types/api';
import { PhysicalAthleteAnalysisPanel } from './PhysicalAthleteAnalysisPanel';
import { PhysicalImportPanel } from './PhysicalImportPanel';
import { PhysicalReferenceMatrixPanel } from './PhysicalReferenceMatrixPanel';
import {
  PHYSICAL_POSITIONS,
  PHYSICAL_SESSION_TYPES,
  semaphorePillClass,
} from './physicalHelpers';
import { AthleteAvatar } from './ScoutVisualPrimitives';
import { EmptyStateCard, ErrorAlertCard, LoadingCardGrid } from './StateFeedback';

export type PhysicalSubTab = 'scout' | 'analysis' | 'import' | 'references';

interface PhysicalScienceViewProps {
  apiContext: ApiContextHeaders;
  athletes: AthleteRecord[];
  categories: CategorySummary[];
  selectedAthleteId: string | null;
  onSelectAthleteId: (id: string) => void;
  canEdit: boolean;
}

function getBroadDateRange(): { fromDate: string; toDate: string; referenceDate: string } {
  const now = new Date();
  const fmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const from = new Date(now);
  from.setDate(now.getDate() - 30);
  const to = new Date(now);
  to.setDate(now.getDate() + 30);
  return { fromDate: fmt(from), toDate: fmt(to), referenceDate: fmt(now) };
}

export function PhysicalScienceView({
  apiContext,
  athletes,
  categories,
  selectedAthleteId,
  onSelectAthleteId,
  canEdit,
}: PhysicalScienceViewProps) {
  const [activeSubTab, setActiveSubTab] = useState<PhysicalSubTab>('scout');
  const [importAthletePreset, setImportAthletePreset] = useState<string | null>(null);
  const [refreshSignal, setRefreshSignal] = useState(0);

  // Squad overview + references + schedule events
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [overview, setOverview] = useState<PhysicalSquadOverviewResponse | null>(null);
  const [refStore, setRefStore] = useState<PhysicalReferenceStoreResponse | null>(null);
  const [scheduleEvents, setScheduleEvents] = useState<ScheduleOverviewResponse['events']>([]);

  // Scout Físico Filters
  const [filterCatId, setFilterCatId] = useState<string>('all');
  const [filterPos, setFilterPos] = useState<string>('all');
  const [filterSessionType, setFilterSessionType] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'green' | 'yellow' | 'red'>('all');
  const [minVmax, setMinVmax] = useState<number>(20.0);
  const [minSprints, setMinSprints] = useState<number>(0);

  // Up to 3 side-by-side comparison
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [comparePanelOpen, setComparePanelOpen] = useState(false);

  const loadWorkspaceData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const range = getBroadDateRange();
      const [ovRes, refRes, schedRes] = await Promise.all([
        apiRequest<PhysicalSquadOverviewResponse>('/physical/overview', {
          context: apiContext,
          query: {
            categoryId: filterCatId !== 'all' ? filterCatId : undefined,
            positionGroup: filterPos !== 'all' ? (filterPos as PhysicalPositionGroup) : undefined,
            sessionType:
              filterSessionType !== 'all'
                ? (filterSessionType as PhysicalSessionType)
                : undefined,
          },
        }),
        apiRequest<PhysicalReferenceStoreResponse>('/physical/references', {
          context: apiContext,
        }),
        apiRequest<ScheduleOverviewResponse>('/schedule/overview', {
          context: apiContext,
          query: range,
        }).catch(() => ({ events: [] }) as Pick<ScheduleOverviewResponse, 'events'>),
      ]);
      setOverview(ovRes);
      setRefStore(refRes);
      setScheduleEvents(schedRes.events ?? []);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [apiContext, filterCatId, filterPos, filterSessionType]);

  useEffect(() => {
    void loadWorkspaceData();
  }, [loadWorkspaceData, refreshSignal]);

  const filteredAthletes = useMemo(() => {
    if (!overview) return [];
    return overview.athletes.filter((row) => {
      if (filterStatus !== 'all' && row.semaphores.overall !== filterStatus) return false;
      if (row.maxSpeedKmh < minVmax) return false;
      if (row.sprintsP90 < minSprints) return false;
      return true;
    });
  }, [overview, filterStatus, minVmax, minSprints]);

  const comparedRows = useMemo(() => {
    if (!overview) return [];
    return overview.athletes.filter((a) => compareIds.includes(a.athleteId));
  }, [overview, compareIds]);

  function toggleCompare(athleteId: string) {
    setCompareIds((prev) => {
      if (prev.includes(athleteId)) {
        const next = prev.filter((id) => id !== athleteId);
        if (next.length < 2) setComparePanelOpen(false);
        return next;
      }
      if (prev.length >= 3) return prev;
      return [...prev, athleteId];
    });
  }

  function handleClearFilters() {
    setFilterCatId('all');
    setFilterPos('all');
    setFilterSessionType('all');
    setFilterStatus('all');
    setMinVmax(20.0);
    setMinSprints(0);
  }

  function openAthleteAnalysis(athleteId: string) {
    onSelectAthleteId(athleteId);
    setActiveSubTab('analysis');
  }

  function openImportForAthlete(athleteId?: string | null) {
    setImportAthletePreset(athleteId ?? selectedAthleteId ?? athletes[0]?.id ?? null);
    setActiveSubTab('import');
  }

  const triggerRefresh = () => setRefreshSignal((v) => v + 1);

  return (
    <div className="space-y-5">
      {/* Unified Sports Science Sub-Navigation & Traffic-Light Legend */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-border-subtle bg-card-surface p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex flex-wrap gap-1 rounded-md border border-border-subtle bg-surface-subtle p-1">
            {[
              { id: 'scout' as const, label: 'Scout Físico do Elenco', icon: Activity },
              { id: 'analysis' as const, label: 'Análise Física do Atleta', icon: TrendingUp },
              ...(canEdit
                ? [
                    {
                      id: 'import' as const,
                      label: 'Importar GPS (.FIT / Planilha)',
                      icon: Upload,
                    },
                  ]
                : []),
              {
                id: 'references' as const,
                label: 'Configurações de Referência',
                icon: SlidersHorizontal,
              },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeSubTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveSubTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-bold transition-colors ${
                    active
                      ? 'bg-header-dark text-on-header-dark'
                      : 'text-text-secondary hover:bg-border-subtle'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs font-bold">
          <span className="inline-flex items-center gap-1.5 text-on-card-surface">
            <span className="h-2.5 w-2.5 rounded-full bg-pitch-turf" />
            Ideal
          </span>
          <span className="inline-flex items-center gap-1.5 text-on-card-surface">
            <span className="h-2.5 w-2.5 rounded-full bg-gold-accent" />
            Mínimo / Média
          </span>
          <span className="inline-flex items-center gap-1.5 text-on-card-surface">
            <span className="h-2.5 w-2.5 rounded-full bg-danger" />
            Abaixo
          </span>
          <span className="inline-flex items-center gap-1 rounded border border-border-subtle bg-surface-subtle px-2 py-0.5 font-mono text-[11px] font-semibold text-on-surface-subtle">
            <Radio className="h-3 w-3 text-pitch-turf" />
            1Hz &amp; 10Hz+
          </span>
        </div>
      </section>

      {Boolean(error) && <ErrorAlertCard error={error} />}

      {/* SUB-TAB 1: SCOUT FÍSICO DO ELENCO */}
      {activeSubTab === 'scout' && (
        <>
          {loading && !overview ? (
            <LoadingCardGrid cards={4} />
          ) : (
            <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
              {/* Left Filter Sidebar */}
              <aside className="flex flex-col gap-4 rounded-md border border-border-subtle bg-card-surface p-4 shadow-sm lg:col-span-3">
                <header className="flex items-center justify-between border-b border-border-subtle pb-2.5">
                  <h2 className="font-headline text-base font-bold text-on-card-surface">
                    Filtros
                  </h2>
                  <button
                    type="button"
                    onClick={handleClearFilters}
                    className="text-xs font-bold text-text-secondary hover:underline"
                  >
                    Limpar
                  </button>
                </header>

                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-bold uppercase text-text-muted">
                    Categoria
                  </label>
                  <select
                    value={filterCatId}
                    onChange={(e) => setFilterCatId(e.target.value)}
                    className="rounded border border-border-subtle bg-surface-subtle px-2.5 py-1.5 text-sm text-on-card-surface"
                  >
                    <option value="all">Todas</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-bold uppercase text-text-muted">
                    Posição
                  </label>
                  <select
                    value={filterPos}
                    onChange={(e) => setFilterPos(e.target.value)}
                    className="rounded border border-border-subtle bg-surface-subtle px-2.5 py-1.5 text-sm text-on-card-surface"
                  >
                    <option value="all">Todas</option>
                    {PHYSICAL_POSITIONS.map((pos) => (
                      <option key={pos} value={pos}>
                        {pos}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-bold uppercase text-text-muted">
                    Tipo de Sessão
                  </label>
                  <select
                    value={filterSessionType}
                    onChange={(e) => setFilterSessionType(e.target.value)}
                    className="rounded border border-border-subtle bg-surface-subtle px-2.5 py-1.5 text-sm text-on-card-surface"
                  >
                    <option value="all">Todas</option>
                    {PHYSICAL_SESSION_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Status do Semáforo */}
                <div className="flex flex-col gap-1.5 border-t border-border-subtle pt-3">
                  <span className="text-[11px] font-bold uppercase text-text-muted">
                    Status do Semáforo
                  </span>
                  <div className="grid grid-cols-1 gap-1.5">
                    {[
                      { key: 'all' as const, label: 'Todos', dot: null },
                      { key: 'green' as const, label: 'Acima da Meta', dot: 'bg-pitch-turf' },
                      { key: 'yellow' as const, label: 'Na Média', dot: 'bg-gold-accent' },
                      { key: 'red' as const, label: 'Abaixo', dot: 'bg-danger' },
                    ].map((st) => {
                      const active = filterStatus === st.key;
                      return (
                        <button
                          key={st.key}
                          type="button"
                          onClick={() => setFilterStatus(st.key)}
                          className={`flex items-center gap-2 rounded px-2.5 py-1.5 text-left text-xs font-bold transition-colors ${
                            active
                              ? 'bg-header-dark text-on-header-dark'
                              : 'border border-border-subtle bg-surface-subtle text-on-card-surface hover:border-border-strong'
                          }`}
                        >
                          {st.dot && (
                            <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${st.dot}`} />
                          )}
                          <span>{st.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Sliders */}
                <div className="flex flex-col gap-3 border-t border-border-subtle pt-3">
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[11px] font-bold uppercase text-text-muted">
                        Velocidade Máxima
                      </span>
                      <span className="font-mono font-semibold tabular-nums text-on-card-surface">
                        ≥ {minVmax.toFixed(1)} km/h
                      </span>
                    </div>
                    <input
                      type="range"
                      min={20}
                      max={36}
                      step={0.5}
                      value={minVmax}
                      onChange={(e) => setMinVmax(Number(e.target.value))}
                      className="w-full accent-header-dark"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[11px] font-bold uppercase text-text-muted">
                        Sprints p90
                      </span>
                      <span className="font-mono font-semibold tabular-nums text-on-card-surface">
                        ≥ {minSprints}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={35}
                      step={1}
                      value={minSprints}
                      onChange={(e) => setMinSprints(Number(e.target.value))}
                      className="w-full accent-header-dark"
                    />
                  </div>
                </div>
              </aside>

              {/* Main Table + Side-by-Side Comparison */}
              <section className="flex flex-col gap-4 lg:col-span-9">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border-subtle bg-card-surface px-4 py-3 shadow-sm">
                  <div>
                    <h2 className="font-headline text-base font-bold text-on-card-surface">
                      Scout Físico do Elenco
                    </h2>
                    <p className="text-xs text-text-muted">
                      Exibindo {filteredAthletes.length} atleta(s) com dados GPS · Selecione até 3 para comparar lado a lado
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded border border-border-subtle bg-surface-subtle px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-on-surface-subtle">
                      {compareIds.length} / 3 selecionados
                    </span>
                    <button
                      type="button"
                      disabled={compareIds.length < 2}
                      onClick={() => setComparePanelOpen((v) => !v)}
                      className="inline-flex items-center gap-1.5 rounded bg-gold-accent px-3 py-1.5 text-xs font-bold text-on-gold-accent disabled:opacity-40"
                    >
                      <GitCompareArrows className="h-3.5 w-3.5" />
                      Comparar Lado a Lado
                    </button>
                  </div>
                </div>

                {/* Comparison Panel */}
                {comparePanelOpen && comparedRows.length >= 2 && (
                  <section className="flex flex-col gap-3 rounded-md border-2 border-gold-accent bg-card-surface p-4 shadow-sm">
                    <header className="flex items-center justify-between border-b border-border-subtle pb-2">
                      <h3 className="text-sm font-bold text-on-card-surface">
                        Comparação Lado a Lado (Até 3 Jogadores)
                      </h3>
                      <button
                        type="button"
                        onClick={() => setComparePanelOpen(false)}
                        className="text-xs font-bold text-text-secondary hover:underline"
                      >
                        Fechar Comparação
                      </button>
                    </header>

                    <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                      {comparedRows.map((a) => (
                        <div
                          key={a.athleteId}
                          className="flex flex-col gap-2 rounded-md border border-border-subtle bg-surface-subtle p-3"
                        >
                          <div className="flex items-center justify-between border-b border-border-subtle pb-2">
                            <div>
                              <div className="text-sm font-bold text-on-card-surface">
                                {a.fullName}
                              </div>
                              <div className="text-xs text-text-muted">
                                {a.categoryName} · {a.positionGroup}
                              </div>
                            </div>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                                a.sensorMode === '10hz'
                                  ? 'bg-pitch-turf text-white'
                                  : 'border border-warning bg-warning-bg text-on-warning-bg'
                              }`}
                            >
                              {a.sensorMode.toUpperCase()}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-1.5 text-xs text-text-secondary">
                            <div>
                              Metros/Min:{' '}
                              <strong className="font-mono text-on-card-surface">
                                {a.metersPerMin}
                              </strong>
                            </div>
                            <div>
                              Vel. Máx:{' '}
                              <strong className="font-mono text-on-card-surface">
                                {a.maxSpeedKmh.toFixed(1)}
                              </strong>
                            </div>
                            <div>
                              HSR p90:{' '}
                              <strong className="font-mono text-on-card-surface">
                                {a.hsrP90M}
                              </strong>
                            </div>
                            <div>
                              Sprints p90:{' '}
                              <strong className="font-mono text-on-card-surface">
                                {a.sprintsP90}
                              </strong>
                            </div>
                            <div className="col-span-2">
                              Player Load:{' '}
                              <strong className="font-mono text-on-card-surface">
                                {a.playerLoad !== null ? a.playerLoad : 'N/D'}
                              </strong>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {filteredAthletes.length === 0 ? (
                  <EmptyStateCard
                    title="Nenhum registro físico GPS encontrado"
                    description={
                      overview && overview.totalSessionsCount > 0
                        ? 'Ajuste os filtros laterais (Categoria, Posição, Semáforo ou Sliders) para exibir atletas.'
                        : 'Este clube ainda não possui sessões GPS (.FIT 1Hz ou Planilha 10Hz+) importadas. Envie o primeiro arquivo para alimentar o semáforo do elenco.'
                    }
                    action={
                      canEdit ? (
                        <button
                          type="button"
                          onClick={() => openImportForAthlete()}
                          className="inline-flex items-center gap-1.5 rounded bg-gold-accent px-4 py-2 text-xs font-bold text-on-gold-accent"
                        >
                          <Upload className="h-3.5 w-3.5" />
                          Importar Dados Físicos
                        </button>
                      ) : undefined
                    }
                  />
                ) : (
                  <article className="rounded-md border border-border-subtle bg-card-surface p-4 shadow-sm">
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-left">
                        <thead>
                          <tr className="border-b border-border-subtle text-[11px] font-bold uppercase text-text-muted">
                            <th className="w-10 py-2 pr-2">Comp.</th>
                            <th className="py-2 pr-4">Atleta</th>
                            <th className="px-2 py-2">Sensor</th>
                            <th className="px-2 py-2 text-center">Metros/Min</th>
                            <th className="px-2 py-2 text-center">Vel. Máx</th>
                            <th className="px-2 py-2 text-center">HSR p90</th>
                            <th className="px-2 py-2 text-center">Sprints p90</th>
                            <th className="py-2 pl-2 text-center">Player Load</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border-subtle text-sm">
                          {filteredAthletes.map((row: PhysicalSquadAthleteRow) => {
                            const checked = compareIds.includes(row.athleteId);
                            const disabled = !checked && compareIds.length >= 3;
                            return (
                              <tr key={row.athleteId} className="hover:bg-surface-subtle">
                                <td className="py-2.5 pr-2">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    disabled={disabled}
                                    onChange={() => toggleCompare(row.athleteId)}
                                    aria-label={`Selecionar ${row.fullName} para comparação`}
                                    className="rounded border-border-strong text-header-dark focus:ring-0"
                                  />
                                </td>
                                <td className="py-2.5 pr-4">
                                  <button
                                    type="button"
                                    onClick={() => openAthleteAnalysis(row.athleteId)}
                                    className="flex items-center gap-2.5 text-left hover:underline"
                                  >
                                    <AthleteAvatar
                                      photoStorageKey={row.photoStorageKey}
                                      fullName={row.fullName}
                                      jerseyNumber={row.jerseyNumber}
                                      size="sm"
                                    />
                                    <div>
                                      <div className="text-sm font-bold text-on-card-surface">
                                        {row.fullName}
                                        {row.jerseyNumber !== null
                                          ? ` (#${String(row.jerseyNumber).padStart(2, '0')})`
                                          : ''}
                                      </div>
                                      <div className="text-xs text-text-muted">
                                        {row.categoryName} · {row.positionGroup} · {row.latestSessionType} ({row.sessionsCount}x)
                                      </div>
                                    </div>
                                  </button>
                                </td>
                                <td className="px-2 py-2.5">
                                  <span
                                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                      row.sensorMode === '10hz'
                                        ? 'bg-pitch-turf text-white'
                                        : 'border border-warning bg-warning-bg text-on-warning-bg'
                                    }`}
                                  >
                                    <Radio className="h-3 w-3" />
                                    {row.sensorMode.toUpperCase()}
                                  </span>
                                </td>
                                <MetricCell
                                  val={String(row.metersPerMin)}
                                  status={row.semaphores.mpm}
                                />
                                <MetricCell
                                  val={row.maxSpeedKmh.toFixed(1)}
                                  status={row.semaphores.vmax}
                                />
                                <MetricCell
                                  val={String(row.hsrP90M)}
                                  status={row.semaphores.hsr}
                                />
                                <MetricCell
                                  val={String(row.sprintsP90)}
                                  status={row.semaphores.sprints}
                                />
                                <MetricCell
                                  val={row.playerLoad !== null ? String(row.playerLoad) : 'N/D'}
                                  status={row.semaphores.load}
                                />
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </article>
                )}
              </section>
            </div>
          )}
        </>
      )}

      {/* SUB-TAB 2: ANÁLISE FÍSICA DO ATLETA */}
      {activeSubTab === 'analysis' && (
        <PhysicalAthleteAnalysisPanel
          apiContext={apiContext}
          athletes={athletes}
          selectedAthleteId={selectedAthleteId}
          onSelectAthleteId={onSelectAthleteId}
          canEdit={canEdit}
          refreshSignal={refreshSignal}
          onJumpToImport={(athId) => openImportForAthlete(athId)}
          onSessionDeleted={triggerRefresh}
        />
      )}

      {/* SUB-TAB 3: IMPORTAÇÃO DE DADOS FÍSICOS */}
      {activeSubTab === 'import' && canEdit && (
        <PhysicalImportPanel
          apiContext={apiContext}
          athletes={athletes}
          scheduleEvents={scheduleEvents}
          references={refStore?.references ?? overview?.references ?? {}}
          canEdit={canEdit}
          initialAthleteId={importAthletePreset ?? selectedAthleteId}
          onSaved={(savedAthId) => {
            onSelectAthleteId(savedAthId);
            triggerRefresh();
          }}
        />
      )}

      {/* SUB-TAB 4: CONFIGURAÇÕES DE REFERÊNCIA FÍSICA */}
      {activeSubTab === 'references' && refStore && (
        <PhysicalReferenceMatrixPanel
          apiContext={apiContext}
          categoryOrder={refStore.categoryOrder}
          references={refStore.references}
          canEdit={canEdit}
          onUpdated={triggerRefresh}
        />
      )}
    </div>
  );
}

function MetricCell({ val, status }: { val: string; status: PhysicalSemaphore }) {
  return (
    <td className="px-2 py-2.5 text-center">
      <span
        className={`inline-block min-w-12 rounded-full px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums ${semaphorePillClass(status)}`}
      >
        {val}
      </span>
    </td>
  );
}
