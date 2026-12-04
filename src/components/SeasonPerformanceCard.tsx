import { useMemo, useState } from 'react';
import { Eye, EyeOff, HelpCircle, X } from 'lucide-react';
import { formatDecimalPtBr, formatIntegerPtBr, POSITION_LABELS } from '../lib/formatters';
import type {
  SeasonMetricGroupKey,
  SeasonPerformanceBreakdown,
  SeasonPerformanceGroup,
  SeasonPerformanceMetricItem,
} from '../types/api';

type ViewMode = 'total' | 'per90';

function formatMetricDisplay(
  metric: SeasonPerformanceMetricItem,
  mode: ViewMode,
): string {
  const val = mode === 'total' ? metric.totalValue : metric.per90Value;
  if (val === null || val === undefined || !Number.isFinite(val)) {
    return '—';
  }
  if (metric.format === 'pct1') {
    return `${formatDecimalPtBr(val, 1)}%`;
  }
  if (mode === 'per90' || metric.format === 'decimal2') {
    return formatDecimalPtBr(val, 2);
  }
  return formatIntegerPtBr(val);
}

function getBarColorClass(percentile: number | null): string {
  if (percentile === null) return 'bg-border-strong';
  if (percentile >= 65) return 'bg-emerald-600';
  if (percentile >= 35) return 'bg-amber-500';
  return 'bg-red-600';
}

function MetricGroupCard({
  group,
  mode,
  hideEmpty,
  onToggleRankHelp,
  rankHelpOpen,
  positionLabel,
}: {
  group: SeasonPerformanceGroup;
  mode: ViewMode;
  hideEmpty: boolean;
  onToggleRankHelp: () => void;
  rankHelpOpen: boolean;
  positionLabel: string;
}) {
  const filledCount = group.metrics.filter((m) => m.totalValue !== null).length;
  const visibleMetrics = hideEmpty
    ? group.metrics.filter((m) => m.totalValue !== null)
    : group.metrics;

  return (
    <article className="overflow-hidden rounded-md border border-border-subtle bg-card-surface">
      <header className="flex items-center justify-between gap-3 border-b border-border-subtle bg-surface-subtle/50 px-4 py-3">
        <div className="min-w-0">
          <div className="flex items-baseline gap-2">
            <h4 className="font-display text-sm font-bold text-on-card-surface">
              {group.label}
            </h4>
            <span className="text-[11px] font-medium text-text-muted tabular-nums">
              {filledCount}/{group.metrics.length} preenchidos
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-3 text-[11px] font-bold uppercase tracking-wider text-text-muted">
          <span className="w-16 text-right whitespace-nowrap">
            {mode === 'total' ? 'Total' : 'Por 90'}
          </span>
          <span className="h-3.5 w-px bg-border-subtle" aria-hidden="true" />
          <div className="flex w-24 items-center justify-end sm:w-28">
            <button
              type="button"
              onClick={onToggleRankHelp}
              aria-expanded={rankHelpOpen}
              className="inline-flex items-center gap-1 whitespace-nowrap font-bold uppercase tracking-wider text-text-muted transition-colors hover:text-on-card-surface"
              title="Como funciona o Rank de percentil por posição"
            >
              <span>Rank</span>
              <HelpCircle className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      {visibleMetrics.length === 0 ? (
        <div className="px-4 py-5 text-center text-xs text-text-muted">
          Nenhuma métrica de {group.label} preenchida nos filtros atuais.
        </div>
      ) : (
        <div className="divide-y divide-border-subtle/50">
          {visibleMetrics.map((metric) => {
            const displayVal = formatMetricDisplay(metric, mode);
            const hasValue = displayVal !== '—';
            const pct = metric.percentile;
            const barWidth =
              pct === null ? 0 : Math.max(8, Math.min(100, pct));
            const barTitle =
              pct !== null
                ? `${metric.label}: percentil ${pct} entre atletas (${positionLabel})${
                    metric.higherIsBetter
                      ? ''
                      : ' · menor incidência por 90 min gera melhor barra'
                  }`
                : !hasValue
                  ? 'Sem registros informados nos filtros atuais'
                  : 'São necessários ao menos 2 atletas da mesma posição com minutos neste filtro para calcular o rank';

            return (
              <div
                key={metric.key}
                className="flex items-center justify-between gap-3 px-4 py-2 transition-colors duration-150 hover:bg-surface-subtle/60"
              >
                <span
                  className={`min-w-0 flex-1 truncate text-[13px] ${
                    hasValue ? 'font-medium text-on-card-surface' : 'text-text-muted'
                  }`}
                  title={metric.label}
                >
                  {metric.label}
                </span>

                <div className="flex shrink-0 items-center gap-3">
                  <span
                    className={`w-16 text-right font-mono text-[13px] tabular-nums ${
                      hasValue
                        ? 'font-bold text-on-card-surface'
                        : 'font-normal text-text-muted'
                    }`}
                  >
                    {displayVal}
                  </span>

                  <span className="h-4 w-px bg-border-subtle" aria-hidden="true" />

                  <div
                    title={barTitle}
                    aria-label={barTitle}
                    className="h-2 w-24 overflow-hidden rounded-full bg-surface-subtle sm:w-28"
                  >
                    {pct !== null && (
                      <div
                        className={`h-full rounded-full transition-opacity duration-200 ${getBarColorClass(pct)}`}
                        style={{ width: `${barWidth}%` }}
                      />
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </article>
  );
}

export function SeasonPerformanceCard({
  performance,
}: {
  performance: SeasonPerformanceBreakdown;
}) {
  const [mode, setMode] = useState<ViewMode>('total');
  const [hideEmpty, setHideEmpty] = useState(false);
  const [rankHelpOpen, setRankHelpOpen] = useState(false);

  const byKey = useMemo(() => {
    const map = new Map<SeasonMetricGroupKey, SeasonPerformanceGroup>();
    for (const g of performance.groups) {
      map.set(g.key, g);
    }
    return map;
  }, [performance.groups]);

  const { totalCount, filledCount } = useMemo(() => {
    let total = 0;
    let filled = 0;
    for (const g of performance.groups) {
      for (const m of g.metrics) {
        total += 1;
        if (m.totalValue !== null) filled += 1;
      }
    }
    return { totalCount: total, filledCount: filled };
  }, [performance.groups]);

  // Balanced 2-column distribution matching the requested order:
  // Left: Lances (8) + Passes (11) + Disciplina (2) = 21 rows
  // Right: Posse (11) + Defesa (12) = 23 rows
  const leftKeys: SeasonMetricGroupKey[] = ['lances', 'passes', 'disciplina'];
  const rightKeys: SeasonMetricGroupKey[] = ['posse', 'defesa'];

  const positionLabel = performance.position
    ? POSITION_LABELS[performance.position] ?? performance.position
    : 'Posição não definida';

  return (
    <section className="space-y-4" aria-label="Desempenho na temporada">
      {/* Cabeçalho de controles (plano, sem aninhamento de cards) */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border-subtle bg-card-surface px-5 py-4">
        <div className="min-w-0">
          <h3 className="font-display text-base font-bold text-on-card-surface">
            Desempenho na temporada
            {performance.seasonYear ? ` ${performance.seasonYear}` : ''}
          </h3>
          <p className="mt-0.5 text-xs text-text-muted tabular-nums">
            Minutos jogados: {formatIntegerPtBr(performance.minutesPlayed)}
            {performance.competitionName ? ` · ${performance.competitionName}` : ''}
            {` · ${filledCount} de ${totalCount} indicadores preenchidos`}
            {performance.peerCount >= 2
              ? ` · Comparado a ${performance.peerCount} atletas (${positionLabel})`
              : ` · ${positionLabel}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setHideEmpty((v) => !v)}
            aria-pressed={hideEmpty}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border px-3 py-1.5 text-xs font-bold transition-colors ${
              hideEmpty
                ? 'border-header-dark bg-header-dark text-white'
                : 'border-border-strong bg-card-surface text-on-card-surface hover:bg-surface-subtle'
            }`}
          >
            {hideEmpty ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5 text-text-muted" />}
            {hideEmpty ? 'Mostrar todas (44)' : 'Ocultar sem dados'}
          </button>

          <div
            className="inline-flex items-center gap-1 rounded-md border border-border-subtle bg-surface-subtle p-1"
            role="group"
            aria-label="Modo de exibição dos valores"
          >
            <button
              type="button"
              onClick={() => setMode('total')}
              className={`whitespace-nowrap shrink-0 rounded px-3 py-1 text-xs font-bold transition-colors ${
                mode === 'total'
                  ? 'bg-header-dark text-white'
                  : 'text-text-secondary hover:text-on-card-surface'
              }`}
            >
              Total
            </button>
            <button
              type="button"
              onClick={() => setMode('per90')}
              className={`whitespace-nowrap shrink-0 rounded px-3 py-1 text-xs font-bold transition-colors ${
                mode === 'per90'
                  ? 'bg-header-dark text-white'
                  : 'text-text-secondary hover:text-on-card-surface'
              }`}
            >
              Por 90
            </button>
          </div>
        </div>
      </div>

      {/* Explicação do Rank de Percentil */}
      {rankHelpOpen && (
        <div className="rounded-md border border-border-subtle bg-card-surface p-4 text-xs text-text-secondary">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1.5">
              <p className="font-bold text-on-card-surface">
                Como funciona o Rank comparativo por posição
              </p>
              <p>
                As barras comparam o rendimento <strong>por 90 minutos</strong> (e os percentuais de acerto) deste atleta com outros jogadores da mesma posição (<strong>{positionLabel}</strong>) nos filtros selecionados.
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-0.5">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
                  <strong>Verde:</strong> entre os melhores da posição (≥ 65º percentil)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                  <strong>Laranja:</strong> faixa intermediária (35º–64º)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-red-600" />
                  <strong>Vermelho:</strong> abaixo da média da posição (&lt; 35º)
                </span>
              </div>
              <p className="text-[11px] text-text-muted">
                Estatísticas negativas (faltas cometidas, dribles sofridos, bolas perdidas, gols/xG sofridos e cartões) são invertidas automaticamente: quanto menor a taxa por 90 minutos, mais verde é a barra.
                {performance.peerCount < 2 &&
                  ' Atualmente há menos de 2 atletas dessa posição com minutos neste recorte para gerar o rank comparativo.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRankHelpOpen(false)}
              aria-label="Fechar explicação do Rank"
              className="rounded p-1 text-text-muted hover:bg-surface-subtle hover:text-on-card-surface"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* 5 Cards separados: Lances, Posse, Passes, Defesa e Disciplina */}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          {leftKeys.map((key) => {
            const group = byKey.get(key);
            if (!group) return null;
            return (
              <MetricGroupCard
                key={key}
                group={group}
                mode={mode}
                hideEmpty={hideEmpty}
                onToggleRankHelp={() => setRankHelpOpen((v) => !v)}
                rankHelpOpen={rankHelpOpen}
                positionLabel={positionLabel}
              />
            );
          })}
        </div>

        <div className="space-y-4">
          {rightKeys.map((key) => {
            const group = byKey.get(key);
            if (!group) return null;
            return (
              <MetricGroupCard
                key={key}
                group={group}
                mode={mode}
                hideEmpty={hideEmpty}
                onToggleRankHelp={() => setRankHelpOpen((v) => !v)}
                rankHelpOpen={rankHelpOpen}
                positionLabel={positionLabel}
              />
            );
          })}
        </div>
      </div>
    </section>
  );
}
