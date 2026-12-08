import { useEffect, useState } from 'react';
import { Bolt, CheckCircle2, Save, Sparkles } from 'lucide-react';
import { apiRequest, type ApiContextHeaders } from '../lib/apiClient';
import type {
  PhysicalPositionGroup,
  PhysicalReferenceCategoryEntry,
  PhysicalReferenceMatrix,
} from '../types/api';
import {
  PHYSICAL_METRIC_COLUMNS,
  PHYSICAL_POSITIONS,
  scaleMatrixClient,
} from './physicalHelpers';
import { ErrorAlertCard } from './StateFeedback';

interface PhysicalReferenceMatrixPanelProps {
  apiContext: ApiContextHeaders;
  categoryOrder: string[];
  references: Record<string, PhysicalReferenceCategoryEntry>;
  canEdit: boolean;
  onUpdated: () => void;
}

export function PhysicalReferenceMatrixPanel({
  apiContext,
  categoryOrder,
  references,
  canEdit,
  onUpdated,
}: PhysicalReferenceMatrixPanelProps) {
  const [activeCat, setActiveCat] = useState<string>(categoryOrder[0] ?? 'Profissional');
  const [draftStore, setDraftStore] =
    useState<Record<string, PhysicalReferenceCategoryEntry>>(references);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    setDraftStore(references);
    if (!categoryOrder.includes(activeCat) && categoryOrder.length > 0) {
      setActiveCat(categoryOrder[0]);
    }
  }, [references, categoryOrder, activeCat]);

  const current = draftStore[activeCat] ?? draftStore['Profissional'];

  function updateMetricValue(
    pos: PhysicalPositionGroup,
    metricKey: keyof PhysicalReferenceMatrix[PhysicalPositionGroup],
    boundIndex: 0 | 1,
    val: number,
  ) {
    setDraftStore((prev) => {
      const entry = prev[activeCat];
      if (!entry) return prev;
      const nextMatrix: PhysicalReferenceMatrix = {
        ...entry.matrix,
        [pos]: {
          ...entry.matrix[pos],
          [metricKey]:
            boundIndex === 0
              ? [val, entry.matrix[pos][metricKey][1]]
              : [entry.matrix[pos][metricKey][0], val],
        },
      };
      return {
        ...prev,
        [activeCat]: {
          ...entry,
          matrix: nextMatrix,
        },
      };
    });
  }

  async function saveCategoryEntry(entry: PhysicalReferenceCategoryEntry) {
    await apiRequest<PhysicalReferenceCategoryEntry>('/physical/references', {
      method: 'PUT',
      context: apiContext,
      body: {
        categoryKey: entry.categoryKey,
        sprintThresholdKmh: entry.sprintThresholdKmh,
        matrix: entry.matrix,
      },
    });
  }

  async function handleSaveActiveCategory() {
    if (!current || !canEdit) return;
    setError(null);
    setStatusMessage(null);
    setSaving(true);
    try {
      await saveCategoryEntry(current);
      setStatusMessage(
        `Parâmetros físicos da categoria ${activeCat} salvos e sincronizados com o semáforo do elenco.`,
      );
      onUpdated();
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  }

  async function handleApplyYouthFactor() {
    if (!canEdit) return;
    const proEntry = draftStore['Profissional'];
    if (!proEntry) return;

    setError(null);
    setStatusMessage(null);
    setSaving(true);
    try {
      const updatedTargets: PhysicalReferenceCategoryEntry[] = [];
      const nextStore = { ...draftStore };

      const applyTier = (key: string, factor: number) => {
        if (!nextStore[key]) return;
        const scaled: PhysicalReferenceCategoryEntry = {
          ...nextStore[key],
          sprintThresholdKmh: Number((proEntry.sprintThresholdKmh * factor).toFixed(1)),
          matrix: scaleMatrixClient(proEntry.matrix, factor),
        };
        nextStore[key] = scaled;
        updatedTargets.push(scaled);
      };

      applyTier('Sub-17', 0.92);
      applyTier('Sub-15', 0.85);
      // Scale younger tiers present in club dynamically too
      for (const k of categoryOrder) {
        if (k === 'Sub-13') applyTier(k, 0.78);
        else if (k === 'Sub-11') applyTier(k, 0.72);
        else if (k === 'Sub-9' || k === 'Sub-7' || k === 'Sub-6') applyTier(k, 0.66);
      }

      setDraftStore(nextStore);
      await Promise.all(updatedTargets.map((entry) => saveCategoryEntry(entry)));
      setStatusMessage(
        'Fator automático aplicado (-8% Sub-17 / -15% Sub-15 e base) e sincronizado com o Scout Físico.',
      );
      onUpdated();
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  }

  if (!current) return null;

  return (
    <div className="flex flex-col gap-5">
      {Boolean(error) && <ErrorAlertCard error={error} />}

      {statusMessage && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-md bg-pitch-turf px-4 py-3 text-sm font-bold text-white shadow-sm"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{statusMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-xs underline"
          >
            Fechar
          </button>
        </div>
      )}

      {/* Category Tabs + Sprint Threshold */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-border-subtle bg-card-surface p-5 shadow-sm">
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-bold uppercase text-text-muted">Categoria</span>
          <div className="inline-flex flex-wrap gap-1 rounded-md border border-border-subtle bg-surface-subtle p-1">
            {categoryOrder.map((cat) => {
              const active = cat === activeCat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCat(cat)}
                  className={`rounded px-3.5 py-1.5 text-sm font-bold transition-colors ${
                    active
                      ? 'bg-header-dark text-on-header-dark'
                      : 'text-text-secondary hover:bg-border-subtle'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-[11px] font-bold uppercase text-text-muted">
            Limite de Velocidade de Sprint (km/h)
          </label>
          <div className="flex items-center gap-2 rounded-md border border-border-subtle bg-surface-subtle px-3 py-1.5">
            <Bolt className="h-4 w-4 text-on-gold-soft" />
            <input
              type="number"
              step="0.1"
              min={12}
              max={42}
              disabled={!canEdit}
              value={current.sprintThresholdKmh}
              onChange={(e) => {
                const next = Number(e.target.value) || 0;
                setDraftStore((prev) => ({
                  ...prev,
                  [activeCat]: { ...prev[activeCat], sprintThresholdKmh: next },
                }));
              }}
              className="w-20 border-0 bg-transparent p-0 font-mono text-base font-bold tabular-nums text-on-card-surface focus:outline-none"
            />
            <span className="font-mono text-xs text-text-muted">km/h</span>
          </div>
        </div>
      </section>

      {/* Editable 6x5 Matrix Table */}
      <section className="flex flex-col gap-4 rounded-md border border-border-subtle bg-card-surface p-5 shadow-sm">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
          <div>
            <h2 className="font-headline text-lg font-bold text-on-card-surface">
              Matriz de Referência — {activeCat}
            </h2>
            <p className="text-xs text-text-muted">
              Edite os valores de Meta Ideal (Verde) e Mínimo Aceitável (Amarelo) para cada posição e métrica.
            </p>
          </div>
          <span className="rounded-full border border-border-subtle bg-surface-subtle px-3 py-0.5 font-mono text-xs font-semibold tabular-nums text-on-surface-subtle">
            6 posições × 5 métricas
          </span>
        </header>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-border-subtle text-[11px] font-bold uppercase text-text-muted">
                <th className="py-2 pr-4">Posição</th>
                {PHYSICAL_METRIC_COLUMNS.map((m) => (
                  <th key={m.key} className="px-2 py-2">
                    <span className="block text-on-card-surface">{m.label}</span>
                    <span className="text-[11px] font-normal lowercase text-text-muted">
                      {m.unit}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {PHYSICAL_POSITIONS.map((pos) => (
                <tr key={pos} className="hover:bg-surface-subtle">
                  <th
                    scope="row"
                    className="py-2.5 pr-4 align-middle text-sm font-bold text-on-card-surface"
                  >
                    {pos}
                  </th>
                  {PHYSICAL_METRIC_COLUMNS.map((m) => {
                    const pair = current.matrix[pos]?.[m.key] ?? [0, 0];
                    return (
                      <td key={m.key} className="px-2 py-2.5 align-middle">
                        <div className="flex flex-col gap-1">
                          <label className="flex items-center gap-1.5">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full bg-pitch-turf"
                              title="Meta Ideal (Verde)"
                            />
                            <input
                              type="number"
                              step={m.step}
                              disabled={!canEdit}
                              value={pair[0]}
                              aria-label={`${pos} ${m.label} Meta Ideal`}
                              onChange={(e) =>
                                updateMetricValue(pos, m.key, 0, Number(e.target.value) || 0)
                              }
                              className="w-20 rounded border border-border-subtle bg-surface-subtle px-1.5 py-1 text-right font-mono text-xs font-semibold tabular-nums text-on-card-surface focus:border-pitch-turf focus:outline-none"
                            />
                          </label>
                          <label className="flex items-center gap-1.5">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full bg-gold-accent"
                              title="Mínimo Aceitável (Amarelo)"
                            />
                            <input
                              type="number"
                              step={m.step}
                              disabled={!canEdit}
                              value={pair[1]}
                              aria-label={`${pos} ${m.label} Mínimo Aceitável`}
                              onChange={(e) =>
                                updateMetricValue(pos, m.key, 1, Number(e.target.value) || 0)
                              }
                              className="w-20 rounded border border-border-subtle bg-surface-subtle px-1.5 py-1 text-right font-mono text-xs font-semibold tabular-nums text-text-secondary focus:border-gold-accent focus:outline-none"
                            />
                          </label>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
          <button
            type="button"
            disabled={!canEdit || saving}
            onClick={() => void handleApplyYouthFactor()}
            className="inline-flex items-center gap-2 rounded-md border border-border-strong bg-card-surface px-4 py-2 text-xs font-bold text-on-card-surface hover:bg-surface-subtle disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4 text-on-gold-soft" />
            Aplicar Fator Automático de Base (-8% Sub-17 / -15% Sub-15)
          </button>

          <button
            type="button"
            disabled={!canEdit || saving}
            onClick={() => void handleSaveActiveCategory()}
            className="inline-flex items-center gap-2 rounded-md bg-gold-accent px-5 py-2 text-sm font-bold text-on-gold-accent hover:opacity-90 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Salvando...' : 'Salvar Parâmetros'}
          </button>
        </footer>
      </section>
    </div>
  );
}
