import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { FileSpreadsheet, RefreshCw, UploadCloud } from 'lucide-react';
import { apiRequest, type ApiContextHeaders } from '../lib/apiClient';
import { formatDatePtBr, IMPORT_STATUS_LABELS, IMPORT_TYPE_LABELS } from '../lib/formatters';
import type {
  ImportBatchErrorRecord,
  ImportBatchRecord,
  ImportType,
  PaginatedResponse,
} from '../types/api';
import { Modal } from './Modal';
import { ErrorAlertCard } from './StateFeedback';

export function ImportBatchModal({
  open,
  onClose,
  context,
  defaultImportType = 'scout_partidas',
  onImportCompleted,
}: {
  open: boolean;
  onClose: () => void;
  context: ApiContextHeaders;
  defaultImportType?: ImportType;
  onImportCompleted: () => void;
}) {
  const [importType, setImportType] = useState<ImportType>(defaultImportType);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [batches, setBatches] = useState<ImportBatchRecord[]>([]);
  const [loadingBatches, setLoadingBatches] = useState(false);
  const [activeBatchErrors, setActiveBatchErrors] = useState<{
    batchId: string;
    rows: ImportBatchErrorRecord[];
  } | null>(null);

  const loadBatches = useCallback(async () => {
    setLoadingBatches(true);
    try {
      const res = await apiRequest<PaginatedResponse<ImportBatchRecord>>('/imports', {
        context,
        query: { page: 1, limit: 10 },
      });
      setBatches(res.data);
    } catch (err) {
      setError(err);
    } finally {
      setLoadingBatches(false);
    }
  }, [context]);

  useEffect(() => {
    if (!open) return;
    setImportType(defaultImportType);
    setError(null);
    setActiveBatchErrors(null);
    void loadBatches();
  }, [open, defaultImportType, loadBatches]);

  // Poll while any batch is genuinely active in Redis/BullMQ or actively processing
  useEffect(() => {
    if (!open) return;
    const hasPending = batches.some(
      (b) =>
        b.status === 'processando' ||
        (b.status === 'enfileirado' && Boolean(b.bullmqJobId)),
    );
    if (!hasPending) return;
    const timer = window.setInterval(() => {
      void loadBatches();
    }, 2500);
    return () => window.clearInterval(timer);
  }, [open, batches, loadBatches]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!selectedFile) {
      setError(new Error('Selecione um arquivo .csv ou .xlsx antes de enviar.'));
      return;
    }
    setSubmitting(true);
    setError(null);
    setActiveBatchErrors(null);
    try {
      const formData = new FormData();
      formData.append('importType', importType);
      formData.append('file', selectedFile);

      await apiRequest<{ data: ImportBatchRecord }>('/imports', {
        method: 'POST',
        context,
        formData,
      });
      setSelectedFile(null);
      await loadBatches();
      onImportCompleted();
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleInspectErrors(batchId: string) {
    try {
      const res = await apiRequest<PaginatedResponse<ImportBatchErrorRecord>>(
        `/imports/${batchId}/errors`,
        {
          context,
          query: { page: 1, limit: 25 },
        },
      );
      setActiveBatchErrors({ batchId, rows: res.data });
    } catch (err) {
      setError(err);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Importação em Lote (.csv / .xlsx)"
      subtitle="Envie planilhas reais (.csv ou .xlsx) para validação linha a linha, persistência e auditoria."
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-5">
        {Boolean(error) && <ErrorAlertCard error={error} onRetry={() => void loadBatches()} />}

        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded border border-border-subtle bg-surface-subtle p-4"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wide text-text-secondary">
                Tipo de Planilha
              </label>
              <select
                value={importType}
                onChange={(e) => setImportType(e.target.value as ImportType)}
                className="mt-1.5 w-full rounded border border-border-strong bg-card-surface px-3 py-2 text-sm text-on-card-surface"
              >
                {(Object.keys(IMPORT_TYPE_LABELS) as ImportType[]).map((k) => (
                  <option key={k} value={k}>
                    {IMPORT_TYPE_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wide text-text-secondary">
                Arquivo (.csv ou .xlsx, máx. 10 MB)
              </label>
              <input
                type="file"
                accept=".csv,.xlsx"
                onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                className="mt-1.5 block w-full rounded border border-border-strong bg-card-surface px-2.5 py-1.5 text-xs text-on-card-surface file:mr-3 file:rounded file:border-0 file:bg-header-dark file:px-2.5 file:py-1 file:text-xs file:font-bold file:text-white"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-text-muted">
              O arquivo é validado linha a linha via fila ou processamento imediato, gerando histórico
              de erros auditável.
            </p>
            <button
              type="submit"
              disabled={submitting || !selectedFile}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded bg-header-dark px-4 py-2 text-xs font-bold text-on-header-dark hover:bg-gray-800 disabled:opacity-50"
            >
              <UploadCloud className="h-4 w-4 text-gold-accent" />
              {submitting ? 'Processando...' : 'Importar Planilha'}
            </button>
          </div>
        </form>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-on-card-surface">
              Histórico Recente de Lotes
            </h3>
            <button
              type="button"
              onClick={() => void loadBatches()}
              className="inline-flex items-center gap-1 text-xs font-bold text-bi-blue hover:underline"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingBatches ? 'animate-spin' : ''}`} />
              Atualizar
            </button>
          </div>

          {batches.length === 0 ? (
            <div className="rounded border border-dashed border-border-strong py-6 text-center text-xs text-text-muted">
              Nenhum lote de importação registrado para este clube ainda.
            </div>
          ) : (
            <div className="overflow-x-auto rounded border border-border-subtle">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border-subtle bg-surface-subtle text-text-secondary">
                  <tr>
                    <th className="px-3 py-2 font-bold">Arquivo</th>
                    <th className="px-3 py-2 font-bold">Tipo</th>
                    <th className="px-3 py-2 font-bold">Status</th>
                    <th className="px-3 py-2 text-right font-bold tabular-nums">Linhas</th>
                    <th className="px-3 py-2 text-right font-bold tabular-nums">Erros</th>
                    <th className="px-3 py-2 font-bold">Data</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {batches.map((b) => {
                    const successCount =
                      b.successRows ?? (b.insertedRows ?? 0) + (b.updatedRows ?? 0);
                    const fatalNote =
                      b.errorSummary ??
                      (typeof b.summaryJson?.fatalError === 'string'
                        ? b.summaryJson.fatalError
                        : null);
                    return (
                      <tr key={b.id} className="hover:bg-surface-subtle/60">
                        <td className="px-3 py-2 font-medium text-on-card-surface">
                          <div className="flex items-center gap-1.5">
                            <FileSpreadsheet className="h-3.5 w-3.5 shrink-0 text-text-muted" />
                            <span className="max-w-[180px] truncate" title={b.originalFilename}>
                              {b.originalFilename}
                            </span>
                          </div>
                          {fatalNote && (
                            <p className="mt-0.5 max-w-[220px] truncate text-[11px] font-normal text-danger" title={fatalNote}>
                              {fatalNote}
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-2 text-text-secondary">
                          {IMPORT_TYPE_LABELS[b.importType]}
                        </td>
                        <td className="px-3 py-2 font-bold">
                          <span
                            className={
                              b.status === 'concluido'
                                ? 'text-success'
                                : b.status === 'falhou'
                                  ? 'text-danger'
                                  : b.status === 'concluido_com_erros'
                                    ? 'text-warning'
                                    : 'text-bi-blue'
                            }
                          >
                            {IMPORT_STATUS_LABELS[b.status]}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {successCount}/{b.totalRows ?? 0}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {b.errorRows > 0 ? (
                            <button
                              type="button"
                              onClick={() => void handleInspectErrors(b.id)}
                              className="font-bold text-danger underline"
                            >
                              {b.errorRows} ver
                            </button>
                          ) : (
                            '0'
                          )}
                        </td>
                        <td className="px-3 py-2 tabular-nums text-text-muted">
                          {formatDatePtBr(b.createdAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {activeBatchErrors && (
          <div className="rounded border border-danger/30 bg-danger-bg p-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-bold text-danger">
                Erros de Validação no Lote ({activeBatchErrors.rows.length} exibidos)
              </h4>
              <button
                type="button"
                onClick={() => setActiveBatchErrors(null)}
                className="text-xs font-bold text-text-secondary hover:underline"
              >
                Ocultar
              </button>
            </div>
            <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto font-mono text-xs text-on-card-surface">
              {activeBatchErrors.rows.map((r) => (
                <li key={r.id}>
                  Linha {r.rowNumber}: {r.errorMessage}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Modal>
  );
}
