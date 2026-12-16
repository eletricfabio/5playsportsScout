import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckSquare,
  GitCompareArrows,
  Plus,
  Search,
  Square,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import { apiRequest, type ApiContextHeaders } from '../lib/apiClient';
import {
  FOOT_LABELS,
  formatCategoryOptionLabel,
  formatDatePtBr,
  formatDecimalPtBr,
} from '../lib/formatters';
import type {
  CategorySummary,
  SquadAptitudeFilter,
  SquadOverviewAthleteItem,
  SquadOverviewResponse,
} from '../types/api';
import { Modal } from './Modal';
import { AptitudeStatusBadge, AthleteAvatar } from './ScoutVisualPrimitives';
import { EmptyStateCard, ErrorAlertCard, LoadingCardGrid } from './StateFeedback';

export function SquadOverviewView({
  context,
  categories,
  activeAthleteId,
  canCreateAthlete,
  canDeleteAthlete,
  onSelectAthleteAndNavigate,
  onCompareAthletes,
  onOpenNewAthlete,
  onAthleteDeleted,
  refreshSignal,
}: {
  context: ApiContextHeaders;
  categories: CategorySummary[];
  activeAthleteId: string | null;
  canCreateAthlete: boolean;
  canDeleteAthlete: boolean;
  onSelectAthleteAndNavigate: (
    athleteId: string,
    tab: 'perfil_atleta' | 'hub_scout' | 'bio_anamnese',
  ) => void;
  onCompareAthletes: (athleteAId: string, athleteBId?: string) => void;
  onOpenNewAthlete: () => void;
  onAthleteDeleted?: (athleteId: string) => Promise<void> | void;
  refreshSignal: number;
}) {
  const [data, setData] = useState<SquadOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState(context.categoryId ?? '');
  const [aptitude, setAptitude] = useState<SquadAptitudeFilter | ''>('');
  const [seasonYear, setSeasonYear] = useState<string>('');
  const [compareSelection, setCompareSelection] = useState<string[]>([]);

  const [deleteTarget, setDeleteTarget] = useState<SquadOverviewAthleteItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<unknown>(null);
  const [deletedAlertMessage, setDeletedAlertMessage] = useState<string | null>(null);

  useEffect(() => {
    setCategoryId(context.categoryId ?? '');
  }, [context.categoryId]);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ data: SquadOverviewResponse }>('/squad/overview', {
        context,
        query: {
          categoryId: categoryId || undefined,
          search: search.trim() || undefined,
          aptitude: aptitude || undefined,
          seasonYear: seasonYear ? Number(seasonYear) : undefined,
        },
      });
      setData(res.data);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [context, categoryId, search, aptitude, seasonYear, refreshSignal]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  function toggleComparePick(athleteId: string) {
    setCompareSelection((prev) => {
      if (prev.includes(athleteId)) {
        return prev.filter((id) => id !== athleteId);
      }
      if (prev.length >= 2) {
        return [prev[1], athleteId];
      }
      return [...prev, athleteId];
    });
  }

  async function handleConfirmDeleteAthlete() {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setDeleteError(null);

    const targetId = deleteTarget.id;
    const targetName = deleteTarget.fullName;
    const targetCode = deleteTarget.externalCode;

    try {
      await apiRequest(`/athletes/${targetId}`, {
        method: 'DELETE',
        context,
      });
      setDeleteTarget(null);
      setCompareSelection((prev) => prev.filter((id) => id !== targetId));
      setDeletedAlertMessage(
        `Atleta "${targetName}" (${targetCode}) foi excluído do elenco ativo do clube.`,
      );
      await loadOverview();
      await onAthleteDeleted?.(targetId);
    } catch (err) {
      setDeleteError(err);
    } finally {
      setDeleting(false);
    }
  }

  if (loading && !data) {
    return <LoadingCardGrid cards={4} />;
  }

  const summary = data?.summary;
  const athletes = data?.athletes ?? [];
  const availableSeasons = data?.availableSeasons ?? [];
  const lgpdPct =
    summary && summary.totalAthletes > 0
      ? Math.round((summary.lgpdActiveCount / summary.totalAthletes) * 100)
      : 0;

  return (
    <div className="space-y-5">
      {deletedAlertMessage && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-md border border-warning/50 bg-warning-bg px-4 py-3 text-xs font-bold text-on-warning-bg shadow-sm"
        >
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0 text-warning" />
            <span>
              <strong>Alerta de Exclusão:</strong> {deletedAlertMessage}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setDeletedAlertMessage(null)}
            aria-label="Fechar alerta de exclusão"
            className="rounded p-1 hover:bg-card-surface/60"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {Boolean(error) && <ErrorAlertCard error={error} onRetry={() => void loadOverview()} />}

      {/* Executive KPI Row (4 cards matching 5Play reference) */}
      <section aria-label="Indicadores do Elenco" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <article className="flex flex-col gap-1 rounded-md border border-border-subtle bg-card-surface p-5 shadow-sm">
          <span className="text-[11px] font-bold uppercase tracking-wide text-text-muted">
            Atletas Monitorados
          </span>
          <span className="font-display text-3xl font-bold text-on-card-surface tabular-nums">
            {summary?.totalAthletes ?? 0}
          </span>
          <span className="text-xs text-success tabular-nums">
            {summary?.lgpdActiveCount ?? 0} LGPD ativo ({lgpdPct}%)
          </span>
        </article>

        <article className="flex flex-col gap-1 rounded-md border border-border-subtle bg-card-surface p-5 shadow-sm">
          <span className="text-[11px] font-bold uppercase tracking-wide text-text-muted">
            Aptos para Jogo
          </span>
          <span className="font-display text-3xl font-bold text-success tabular-nums">
            {summary?.aptosCount ?? 0}
          </span>
          <span className="text-xs text-text-muted tabular-nums">
            {summary?.restricaoCount ?? 0} Restrição · {summary?.reabilitacaoCount ?? 0} Reabilitação
            {(summary?.aptitudePendingCount ?? 0) > 0
              ? ` · ${summary?.aptitudePendingCount} Sem anamnese`
              : ''}
          </span>
        </article>

        <article className="flex flex-col gap-1 rounded-md border border-gold-accent bg-gold-soft p-5 shadow-sm">
          <span className="text-[11px] font-bold uppercase tracking-wide text-on-gold-soft">
            Média de Nota Scout
          </span>
          <span className="font-display text-3xl font-bold text-on-gold-soft tabular-nums">
            {summary?.avgClubScoutRating != null
              ? formatDecimalPtBr(summary.avgClubScoutRating, 1)
              : '—'}
          </span>
          <span className="truncate text-xs text-on-gold-soft tabular-nums">
            {summary?.topRatedAthlete
              ? `Destaque: ${summary.topRatedAthlete.fullName} (${formatDecimalPtBr(summary.topRatedAthlete.avgScoutRating, 1)})`
              : 'Sem notas registradas'}
          </span>
        </article>

        <article className="flex flex-col gap-1 rounded-md border border-border-subtle bg-card-surface p-5 shadow-sm">
          <span className="text-[11px] font-bold uppercase tracking-wide text-text-muted">
            Pendências Biométricas
          </span>
          <span className="font-display text-3xl font-bold text-on-warning-bg tabular-nums">
            {summary?.totalBiometricPendencies ?? 0}
          </span>
          <span className="truncate text-xs text-text-muted tabular-nums">
            {summary?.topPendingAthlete
              ? `${summary.topPendingAthlete.pendingFields} campo(s) em ${summary.topPendingAthlete.fullName}`
              : 'Nenhuma pendência biométrica'}
          </span>
        </article>
      </section>

      {/* Search & Filter Bar + Athlete Roster Table */}
      <article className="flex flex-col gap-4 rounded-md border border-border-subtle bg-card-surface p-5 shadow-sm">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border-subtle pb-4">
          <div className="flex items-center gap-2.5">
            <span className="h-6 w-1.5 rounded-full bg-gold-accent" aria-hidden="true" />
            <div>
              <h2 className="font-display text-lg font-bold text-on-card-surface">
                Base de Atletas &amp; Scouting
              </h2>
              <p className="text-xs text-text-muted">
                Selecione um atleta para abrir Perfil, Scout de Partidas ou Saúde, ou marque 2 atletas para comparar
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {compareSelection.length === 2 && (
              <button
                type="button"
                onClick={() => onCompareAthletes(compareSelection[0], compareSelection[1])}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded bg-header-dark px-3 py-1.5 text-xs font-bold text-white hover:bg-gray-800"
              >
                <GitCompareArrows className="h-3.5 w-3.5 text-gold-accent" />
                Comparar Selecionados (2)
              </button>
            )}
            {canCreateAthlete && (
              <button
                type="button"
                onClick={onOpenNewAthlete}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded bg-gold-accent px-3 py-1.5 text-xs font-bold text-on-gold-accent hover:opacity-90"
              >
                <Plus className="h-3.5 w-3.5" />
                Novo atleta
              </button>
            )}
          </div>
        </header>

        {/* Live Filters Row */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
            <input
              type="search"
              aria-label="Buscar atleta no elenco"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nome, matrícula ou posição..."
              className="w-full rounded border border-border-strong bg-surface-subtle py-1.5 pl-8 pr-3 text-xs text-on-surface-subtle focus:border-header-dark focus:outline-none"
            />
          </div>

          <select
            aria-label="Filtrar elenco por categoria"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="rounded border border-border-strong bg-card-surface px-2.5 py-1.5 text-xs text-on-card-surface"
          >
            <option value="">Todas as categorias</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {formatCategoryOptionLabel(c)}
              </option>
            ))}
          </select>

          <select
            aria-label="Filtrar elenco por aptidão"
            value={aptitude}
            onChange={(e) => setAptitude(e.target.value as SquadAptitudeFilter | '')}
            className="rounded border border-border-strong bg-card-surface px-2.5 py-1.5 text-xs text-on-card-surface"
          >
            <option value="">Todas aptidões</option>
            <option value="apto">Apto sem restrições</option>
            <option value="restricao_parcial">Restrição parcial</option>
            <option value="reabilitacao">Em reabilitação</option>
            <option value="pendente">Sem anamnese</option>
          </select>

          {availableSeasons.length > 0 && (
            <select
              aria-label="Filtrar estatísticas do elenco por temporada"
              value={seasonYear}
              onChange={(e) => setSeasonYear(e.target.value)}
              className="rounded border border-border-strong bg-card-surface px-2.5 py-1.5 text-xs text-on-card-surface"
            >
              <option value="">Todas temporadas</option>
              {availableSeasons.map((yr) => (
                <option key={yr} value={String(yr)}>
                  Temporada {yr}
                </option>
              ))}
            </select>
          )}
        </div>

        {athletes.length === 0 ? (
          <EmptyStateCard
            title="Nenhum atleta encontrado para os filtros aplicados"
            description="Ajuste a busca, categoria ou aptidão médica, ou cadastre um novo atleta para iniciar o monitoramento."
            icon={<Users className="h-5 w-5" />}
            action={
              canCreateAthlete && (
                <button
                  type="button"
                  onClick={onOpenNewAthlete}
                  className="inline-flex items-center gap-1.5 rounded bg-header-dark px-3.5 py-2 text-xs font-bold text-white"
                >
                  <Plus className="h-3.5 w-3.5 text-gold-accent" />
                  Cadastrar Atleta
                </button>
              )
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-border-strong text-[11px] font-bold uppercase tracking-wide text-text-muted">
                  <th className="w-8 px-2 py-2.5" title="Selecionar até 2 atletas para comparação">
                    Cmp
                  </th>
                  <th className="px-2.5 py-2.5">Atleta</th>
                  <th className="px-2.5 py-2.5">Cat. / Pos.</th>
                  <th className="px-2.5 py-2.5 text-right">Estatura</th>
                  <th className="px-2.5 py-2.5 text-right">G + A</th>
                  <th className="px-2.5 py-2.5 text-right">Nota</th>
                  <th className="px-2.5 py-2.5">Aptidão</th>
                  <th className="px-2.5 py-2.5 text-right">Acessos</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle text-xs">
                {athletes.map((item) => {
                  const isActiveRow = item.id === activeAthleteId;
                  const isComparePicked = compareSelection.includes(item.id);

                  return (
                    <tr
                      key={item.id}
                      className={
                        isActiveRow
                          ? 'bg-gold-soft/50 transition-colors'
                          : 'transition-colors hover:bg-surface-subtle/70'
                      }
                    >
                      <td className="px-2 py-2.5">
                        <button
                          type="button"
                          onClick={() => toggleComparePick(item.id)}
                          aria-label={`Selecionar ${item.fullName} para comparação`}
                          className="text-text-secondary hover:text-header-dark"
                        >
                          {isComparePicked ? (
                            <CheckSquare className="h-4 w-4 text-header-dark" />
                          ) : (
                            <Square className="h-4 w-4 text-text-muted" />
                          )}
                        </button>
                      </td>

                      <td className="px-2.5 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <AthleteAvatar
                            photoStorageKey={item.photoStorageKey}
                            fullName={item.fullName}
                            jerseyNumber={item.jerseyNumber}
                            size="sm"
                            shape="circle"
                            borderClassName="border-header-dark"
                            preferNumberFallback
                          />
                          <div className="min-w-0">
                            <span className="block font-bold text-on-card-surface">
                              {item.fullName}
                              {item.jerseyNumber != null ? ` (#${String(item.jerseyNumber).padStart(2, '0')})` : ''}
                            </span>
                            <span className="block text-[11px] text-text-muted tabular-nums">
                              {formatDatePtBr(item.birthDate)} · {FOOT_LABELS[item.dominantFoot]}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="px-2.5 py-2.5 text-text-secondary">
                        <span className="font-bold text-on-card-surface">
                          {item.primaryCategoryName || 'Sem categoria'}
                        </span>
                        {' · '}
                        <span>
                          {item.primaryPosition}
                          {item.secondaryPosition ? ` / ${item.secondaryPosition}` : ''}
                        </span>
                      </td>

                      <td className="px-2.5 py-2.5 text-right font-mono text-xs font-semibold tabular-nums text-on-card-surface">
                        {item.latestHeightCm != null
                          ? `${formatDecimalPtBr(item.latestHeightCm, 1)} cm`
                          : '—'}
                        {item.heightGainCm != null && item.heightGainCm !== 0 ? (
                          <span className="ml-1 text-[11px] text-success">
                            ({item.heightGainCm > 0 ? '+' : ''}
                            {formatDecimalPtBr(item.heightGainCm, 1)})
                          </span>
                        ) : null}
                      </td>

                      <td className="px-2.5 py-2.5 text-right font-mono text-xs font-semibold tabular-nums text-on-card-surface">
                        {item.matchesPlayed > 0
                          ? `${item.goals}G + ${item.assists}A`
                          : '—'}
                      </td>

                      <td className="px-2.5 py-2.5 text-right font-mono text-xs font-semibold tabular-nums text-on-card-surface">
                        {item.avgScoutRating != null
                          ? formatDecimalPtBr(item.avgScoutRating, 1)
                          : '—'}
                      </td>

                      <td className="px-2.5 py-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <AptitudeStatusBadge status={item.aptitudeStatus} />
                          {item.pendingBiometricFields > 0 && (
                            <span className="rounded bg-warning-bg px-1.5 py-0.5 text-[10px] font-bold text-on-warning-bg tabular-nums">
                              {item.pendingBiometricFields} pend.
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-2.5 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onSelectAthleteAndNavigate(item.id, 'perfil_atleta')}
                            className="inline-flex items-center gap-1 whitespace-nowrap rounded bg-header-dark px-2.5 py-1 text-[11px] font-bold text-white hover:bg-gray-800"
                          >
                            <User className="h-3 w-3 text-gold-accent" />
                            Perfil
                          </button>
                          <button
                            type="button"
                            onClick={() => onSelectAthleteAndNavigate(item.id, 'hub_scout')}
                            className="inline-flex items-center gap-1 whitespace-nowrap rounded border border-border-strong bg-card-surface px-2 py-1 text-[11px] font-bold text-on-card-surface hover:bg-surface-subtle"
                          >
                            <BarChart3 className="h-3 w-3" />
                            Scout
                          </button>
                          <button
                            type="button"
                            onClick={() => onSelectAthleteAndNavigate(item.id, 'bio_anamnese')}
                            className="inline-flex items-center gap-1 whitespace-nowrap rounded border border-border-strong bg-card-surface px-2 py-1 text-[11px] font-bold text-on-card-surface hover:bg-surface-subtle"
                          >
                            <Activity className="h-3 w-3" />
                            Saúde
                          </button>
                          <button
                            type="button"
                            onClick={() => onCompareAthletes(item.id)}
                            title="Comparar este atleta"
                            className="inline-flex items-center whitespace-nowrap rounded border border-border-strong bg-card-surface px-2 py-1 text-[11px] font-bold text-text-secondary hover:bg-surface-subtle"
                          >
                            <GitCompareArrows className="h-3 w-3" />
                          </button>
                          {canDeleteAthlete && (
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteError(null);
                                setDeleteTarget(item);
                              }}
                              title={`Excluir atleta ${item.fullName}`}
                              aria-label={`Excluir atleta ${item.fullName}`}
                              className="inline-flex items-center whitespace-nowrap rounded border border-danger/30 bg-card-surface px-2 py-1 text-[11px] font-bold text-danger hover:bg-danger-bg"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </article>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleting) {
            setDeleteTarget(null);
            setDeleteError(null);
          }
        }}
        title="Excluir Atleta do Elenco"
        subtitle={
          deleteTarget
            ? `${deleteTarget.fullName} · Matrícula ${deleteTarget.externalCode}`
            : undefined
        }
        maxWidthClass="max-w-md"
      >
        {deleteTarget && (
          <div className="space-y-4">
            {Boolean(deleteError) && <ErrorAlertCard error={deleteError} />}

            <div className="rounded-md border border-danger/30 bg-danger-bg p-4 text-xs text-on-card-surface">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
                <div className="space-y-1">
                  <p className="font-bold text-danger">
                    Deseja excluir o atleta {deleteTarget.fullName}?
                  </p>
                  <p className="text-text-secondary">
                    O atleta será removido da lista de elenco ativo e dos painéis do clube,
                    liberando sua matrícula ({deleteTarget.externalCode}) e preservando a
                    integridade dos registros de auditoria.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => {
                  setDeleteTarget(null);
                  setDeleteError(null);
                }}
                className="rounded border border-border-strong px-4 py-2 text-xs font-bold text-on-card-surface hover:bg-surface-subtle disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDeleteAthlete()}
                className="inline-flex items-center gap-1.5 rounded bg-danger px-4 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {deleting ? 'Excluindo...' : 'Confirmar Exclusão'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
