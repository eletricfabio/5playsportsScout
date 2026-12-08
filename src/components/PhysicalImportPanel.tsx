import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  FileText,
  PenLine,
  Upload,
} from 'lucide-react';
import { apiRequest, type ApiContextHeaders } from '../lib/apiClient';
import type {
  AthleteRecord,
  ParsedFitTelemetryResponse,
  ParsedSpreadsheetTelemetryResponse,
  PhysicalParseResponse,
  PhysicalPositionGroup,
  PhysicalReferenceCategoryEntry,
  PhysicalSessionType,
  PhysicalSystemField,
  ScheduleEventRecord,
} from '../types/api';
import {
  PHYSICAL_POSITIONS,
  PHYSICAL_SESSION_TYPES,
  SYSTEM_FIELD_OPTIONS,
  evalPhysicalMetricClient,
  mapTacticalToPhysicalPosition,
  normalizeCategoryTierKey,
  parsePtNumber,
  semaphoreLabel,
  semaphorePillClass,
} from './physicalHelpers';
import { ErrorAlertCard } from './StateFeedback';

interface PhysicalImportPanelProps {
  apiContext: ApiContextHeaders;
  athletes: AthleteRecord[];
  scheduleEvents: ScheduleEventRecord[];
  references: Record<string, PhysicalReferenceCategoryEntry>;
  canEdit: boolean;
  initialAthleteId?: string | null;
  onSaved: (athleteId: string) => void;
}

const CUSTOM_EVENT_VALUE = '__custom__';

function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function PhysicalImportPanel({
  apiContext,
  athletes,
  scheduleEvents,
  references,
  canEdit,
  initialAthleteId,
  onSaved,
}: PhysicalImportPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedEventId, setSelectedEventId] = useState<string>(
    scheduleEvents[0]?.id ?? CUSTOM_EVENT_VALUE,
  );
  const [customDate, setCustomDate] = useState<string>(todayIso());
  const [customLabel, setCustomLabel] = useState<string>('Sessão GPS de Campo');
  const [selectedAthleteId, setSelectedAthleteId] = useState<string>(
    initialAthleteId && athletes.some((a) => a.id === initialAthleteId)
      ? initialAthleteId
      : (athletes[0]?.id ?? ''),
  );
  const [positionGroup, setPositionGroup] = useState<PhysicalPositionGroup>('Ponta');
  const [sessionType, setSessionType] = useState<PhysicalSessionType>('Jogo Oficial');

  const [isDragging, setIsDragging] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const [parsedResult, setParsedResult] = useState<PhysicalParseResponse | null>(null);
  const [columnMappings, setColumnMappings] = useState<Record<string, PhysicalSystemField>>({});

  // Manual entry mode
  const [manualMode, setManualMode] = useState(false);
  const [mSensorMode, setMSensorMode] = useState<'1hz' | '10hz'>('10hz');
  const [mDuration, setMDuration] = useState('90');
  const [mDistance, setMDistance] = useState('10200');
  const [mMpm, setMMpm] = useState('113');
  const [mVmax, setMVmax] = useState('33.2');
  const [mHsr, setMHsr] = useState('840');
  const [mSprints, setMSprints] = useState('24');
  const [mHiPct, setMHiPct] = useState('11.4');
  const [mAcc, setMAcc] = useState('36');
  const [mDec, setMDec] = useState('31');
  const [mLoad, setMLoad] = useState('505');

  useEffect(() => {
    if (scheduleEvents.length > 0 && selectedEventId === CUSTOM_EVENT_VALUE) {
      // Keep user choice if explicitly set; only auto-init when list arrives empty->populated
    }
  }, [scheduleEvents, selectedEventId]);

  useEffect(() => {
    const ath = athletes.find((a) => a.id === selectedAthleteId);
    if (ath) {
      setPositionGroup(mapTacticalToPhysicalPosition(ath.primaryPosition));
    }
  }, [athletes, selectedAthleteId]);

  const selectedAthlete = useMemo(
    () => athletes.find((a) => a.id === selectedAthleteId) ?? null,
    [athletes, selectedAthleteId],
  );

  const activeCategoryTier = normalizeCategoryTierKey(selectedAthlete?.primaryCategoryName);
  const activeRef = references[activeCategoryTier] ?? references['Profissional'];
  const activeMatrix = activeRef?.matrix;

  const selectedEvent = useMemo(
    () => scheduleEvents.find((ev) => ev.id === selectedEventId) ?? null,
    [scheduleEvents, selectedEventId],
  );

  async function processFile(file: File) {
    setError(null);
    setSaveMessage(null);
    setManualMode(false);
    setParsing(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      if (activeRef?.sprintThresholdKmh) {
        formData.append('sprintThresholdKmh', String(activeRef.sprintThresholdKmh));
      }

      const res = await apiRequest<PhysicalParseResponse>('/physical/parse-file', {
        method: 'POST',
        context: apiContext,
        formData,
      });

      setParsedResult(res);
      if (res.mode === 'spreadsheet') {
        const initMap: Record<string, PhysicalSystemField> = {};
        for (const col of res.columns) {
          initMap[col.columnName] = col.suggestedField;
        }
        setColumnMappings(initMap);
      }
    } catch (err) {
      setError(err);
    } finally {
      setParsing(false);
    }
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  }

  function handleDownloadCsvTemplate() {
    const headers = [
      'Atleta',
      'Data',
      'Evento',
      'Duracao_Min',
      'Total_Dist_m',
      'Metros_Min',
      'Max_Speed_kmh',
      'HSR_Dist_m',
      'Sprint_Count',
      'Alta_Int_Pct',
      'Acc_gt3_Count',
      'Dec_lt3_Count',
      'Player_Load_AU',
    ].join(',');
    const sampleName = selectedAthlete?.fullName ?? 'Nome do Atleta';
    const sampleDate = selectedEvent?.eventDate ?? customDate;
    const sampleLabel = selectedEvent?.title ?? customLabel;
    const exampleRow = [
      `"${sampleName}"`,
      sampleDate,
      `"${sampleLabel}"`,
      '90',
      '10420',
      '115.8',
      '33.8',
      '880',
      '26',
      '12.1',
      '38',
      '33',
      '518',
    ].join(',');
    const blob = new Blob([`\uFEFF${headers}\n${exampleRow}\n`], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'modelo_telemetria_gps_10hz.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleConfirmSave() {
    if (!canEdit) return;
    setError(null);
    setSaveMessage(null);

    const sessionDate = selectedEvent?.eventDate ?? customDate;
    const sessionLabel = selectedEvent
      ? selectedEvent.opponentName
        ? `${selectedEvent.title} · vs ${selectedEvent.opponentName}`
        : selectedEvent.title
      : customLabel.trim() || 'Sessão GPS';

    if (!selectedAthleteId) {
      setError(new Error('Selecione um atleta para vincular os dados físicos.'));
      return;
    }

    setSaving(true);
    try {
      let payloadSessions: Array<{
        athleteId: string;
        categoryId?: string | null;
        scheduleEventId?: string | null;
        sessionDate: string;
        sessionLabel: string;
        sessionType: PhysicalSessionType;
        positionGroup: PhysicalPositionGroup;
        sensorMode: '1hz' | '10hz';
        hardwareLabel?: string | null;
        sourceFormat: 'fit' | 'csv' | 'xlsx' | 'manual';
        originalFilename?: string | null;
        durationMinutes?: number | null;
        totalDistanceM?: number | null;
        metersPerMin: number;
        maxSpeedKmh: number;
        hsrP90M: number;
        sprintsP90: number;
        highIntensityPct?: number | null;
        accelerationsP90?: number | null;
        decelerationsP90?: number | null;
        playerLoad?: number | null;
      }> = [];

      if (manualMode) {
        payloadSessions = [
          {
            athleteId: selectedAthleteId,
            categoryId: selectedAthlete?.primaryCategoryId ?? null,
            scheduleEventId: selectedEvent?.id ?? null,
            sessionDate,
            sessionLabel,
            sessionType,
            positionGroup,
            sensorMode: mSensorMode,
            hardwareLabel: mSensorMode === '10hz' ? 'GPS 10Hz • Manual' : 'GPS 1Hz • Manual',
            sourceFormat: 'manual',
            originalFilename: null,
            durationMinutes: parsePtNumber(mDuration),
            totalDistanceM: parsePtNumber(mDistance),
            metersPerMin: parsePtNumber(mMpm) ?? 0,
            maxSpeedKmh: parsePtNumber(mVmax) ?? 0,
            hsrP90M: parsePtNumber(mHsr) ?? 0,
            sprintsP90: parsePtNumber(mSprints) ?? 0,
            highIntensityPct: parsePtNumber(mHiPct),
            accelerationsP90: mSensorMode === '10hz' ? parsePtNumber(mAcc) : null,
            decelerationsP90: mSensorMode === '10hz' ? parsePtNumber(mDec) : null,
            playerLoad: mSensorMode === '10hz' ? parsePtNumber(mLoad) : null,
          },
        ];
      } else if (parsedResult?.mode === 'fit') {
        const fit: ParsedFitTelemetryResponse = parsedResult;
        payloadSessions = [
          {
            athleteId: selectedAthleteId,
            categoryId: selectedAthlete?.primaryCategoryId ?? null,
            scheduleEventId: selectedEvent?.id ?? null,
            sessionDate: fit.sessionDate ?? sessionDate,
            sessionLabel,
            sessionType,
            positionGroup,
            sensorMode: '1hz',
            hardwareLabel: fit.hardwareLabel,
            sourceFormat: 'fit',
            originalFilename: fit.originalFilename,
            durationMinutes: fit.durationMinutes,
            totalDistanceM: fit.totalDistanceM,
            metersPerMin: fit.metersPerMin,
            maxSpeedKmh: fit.maxSpeedKmh,
            hsrP90M: fit.hsrP90M,
            sprintsP90: fit.sprintsP90,
            highIntensityPct: fit.highIntensityPct,
            accelerationsP90: null,
            decelerationsP90: null,
            playerLoad: null,
          },
        ];
      } else if (parsedResult?.mode === 'spreadsheet') {
        const sheet: ParsedSpreadsheetTelemetryResponse = parsedResult;

        // Build reverse map field -> columnName
        const fieldCol: Partial<Record<PhysicalSystemField, string>> = {};
        for (const [colName, mappedField] of Object.entries(columnMappings)) {
          if (mappedField !== 'ignore' && !fieldCol[mappedField]) {
            fieldCol[mappedField] = colName;
          }
        }

        const pickField = (row: Record<string, string | null>, field: PhysicalSystemField) => {
          const col = fieldCol[field];
          return col ? row[col] ?? null : null;
        };

        payloadSessions = sheet.rows.map((row) => {
          // Match athlete by column if mapped, otherwise fallback to context athlete
          const rawAthlete = pickField(row, 'athlete_match');
          let targetAthlete = selectedAthlete;
          if (rawAthlete) {
            const norm = rawAthlete.trim().toLowerCase();
            const found = athletes.find(
              (a) =>
                a.fullName.toLowerCase().includes(norm) ||
                a.externalCode.toLowerCase() === norm ||
                (a.shirtName && a.shirtName.toLowerCase().includes(norm)),
            );
            if (found) targetAthlete = found;
          }

          const durationVal = parsePtNumber(pickField(row, 'duration_minutes'));
          const distVal = parsePtNumber(pickField(row, 'total_distance_m'));
          let mpmVal = parsePtNumber(pickField(row, 'meters_per_min'));
          if (mpmVal === null && distVal !== null && durationVal && durationVal > 0) {
            mpmVal = Number((distVal / durationVal).toFixed(1));
          } else if (mpmVal === null && distVal !== null) {
            mpmVal = Number((distVal / 90).toFixed(1));
          }

          const rowDateRaw = pickField(row, 'session_date');
          let rowDate = sessionDate;
          if (rowDateRaw && /^\d{4}-\d{2}-\d{2}/.test(rowDateRaw.trim())) {
            rowDate = rowDateRaw.trim().slice(0, 10);
          } else if (rowDateRaw && /^\d{2}\/\d{2}\/\d{4}$/.test(rowDateRaw.trim())) {
            const [dd, mm, yyyy] = rowDateRaw.trim().split('/');
            rowDate = `${yyyy}-${mm}-${dd}`;
          }

          const rowLabel = pickField(row, 'session_label')?.trim() || sessionLabel;
          const accVal = parsePtNumber(pickField(row, 'accelerations_p90'));
          const decVal = parsePtNumber(pickField(row, 'decelerations_p90'));
          const loadVal = parsePtNumber(pickField(row, 'player_load'));
          const is10HzRow = accVal !== null || decVal !== null || loadVal !== null;

          return {
            athleteId: targetAthlete?.id ?? selectedAthleteId,
            categoryId: targetAthlete?.primaryCategoryId ?? selectedAthlete?.primaryCategoryId ?? null,
            scheduleEventId: selectedEvent?.id ?? null,
            sessionDate: rowDate,
            sessionLabel: rowLabel,
            sessionType,
            positionGroup: targetAthlete
              ? mapTacticalToPhysicalPosition(targetAthlete.primaryPosition)
              : positionGroup,
            sensorMode: is10HzRow ? '10hz' : '1hz',
            hardwareLabel: sheet.hardwareLabel,
            sourceFormat: sheet.sourceFormat,
            originalFilename: sheet.originalFilename,
            durationMinutes: durationVal,
            totalDistanceM: distVal,
            metersPerMin: mpmVal ?? 0,
            maxSpeedKmh: parsePtNumber(pickField(row, 'max_speed_kmh')) ?? 0,
            hsrP90M: parsePtNumber(pickField(row, 'hsr_p90_m')) ?? 0,
            sprintsP90: parsePtNumber(pickField(row, 'sprints_p90')) ?? 0,
            highIntensityPct: parsePtNumber(pickField(row, 'high_intensity_pct')),
            accelerationsP90: accVal,
            decelerationsP90: decVal,
            playerLoad: loadVal,
          };
        });
      }

      if (payloadSessions.length === 0) {
        setError(new Error('Envie um arquivo GPS (.FIT / .CSV / .XLSX) ou preencha o lançamento manual.'));
        setSaving(false);
        return;
      }

      const savedRes = await apiRequest<{ insertedCount: number }>('/physical/sessions', {
        method: 'POST',
        context: apiContext,
        body: { sessions: payloadSessions },
      });

      setSaveMessage(
        `${savedRes.insertedCount} registro(s) físico(s) de ${selectedAthlete?.fullName ?? 'atleta'} salvo(s) no banco com sucesso.`,
      );
      setParsedResult(null);
      onSaved(selectedAthleteId);
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Page Header + 4-Select Context Form */}
      <section className="rounded-md border border-border-subtle bg-card-surface p-5 shadow-sm">
        <div>
          <h2 className="font-headline text-xl font-bold text-on-card-surface">
            Importação de Dados Físicos
          </h2>
          <p className="mt-1 text-sm text-text-muted">
            Associe o arquivo GPS ao atleta e ao evento para leitura automática (.FIT 1Hz) ou mapeamento de colunas (.CSV / .XLSX 10Hz+).
          </p>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 border-t border-border-subtle pt-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-bold uppercase text-text-muted">
              Evento / Partida
            </label>
            <select
              value={selectedEventId}
              onChange={(e) => setSelectedEventId(e.target.value)}
              className="rounded border border-border-subtle bg-surface-subtle px-2.5 py-2 text-sm text-on-card-surface focus:border-header-dark focus:outline-none"
            >
              {scheduleEvents.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title}
                  {ev.opponentName ? ` · vs ${ev.opponentName}` : ''} ({ev.eventDate})
                </option>
              ))}
              <option value={CUSTOM_EVENT_VALUE}>Sessão Avulsa / Sem Evento da Agenda</option>
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-bold uppercase text-text-muted">Atleta</label>
            <select
              value={selectedAthleteId}
              onChange={(e) => setSelectedAthleteId(e.target.value)}
              className="rounded border border-border-subtle bg-surface-subtle px-2.5 py-2 text-sm text-on-card-surface focus:border-header-dark focus:outline-none"
            >
              {athletes.length === 0 ? (
                <option value="">Nenhum atleta cadastrado</option>
              ) : (
                athletes.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.fullName}
                    {a.jerseyNumber !== null ? ` (#${String(a.jerseyNumber).padStart(2, '0')})` : ''}
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-bold uppercase text-text-muted">
              Posição em Campo
            </label>
            <select
              value={positionGroup}
              onChange={(e) => setPositionGroup(e.target.value as PhysicalPositionGroup)}
              className="rounded border border-border-subtle bg-surface-subtle px-2.5 py-2 text-sm text-on-card-surface focus:border-header-dark focus:outline-none"
            >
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
              value={sessionType}
              onChange={(e) => setSessionType(e.target.value as PhysicalSessionType)}
              className="rounded border border-border-subtle bg-surface-subtle px-2.5 py-2 text-sm text-on-card-surface focus:border-header-dark focus:outline-none"
            >
              {PHYSICAL_SESSION_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>

        {selectedEventId === CUSTOM_EVENT_VALUE && (
          <div className="mt-3 grid grid-cols-1 gap-3 border-t border-border-subtle pt-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-bold uppercase text-text-muted">
                Data da Sessão
              </label>
              <input
                type="date"
                value={customDate}
                onChange={(e) => setCustomDate(e.target.value)}
                className="rounded border border-border-subtle bg-surface-subtle px-2.5 py-1.5 text-sm text-on-card-surface"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-bold uppercase text-text-muted">
                Descrição da Sessão / Adversário
              </label>
              <input
                type="text"
                value={customLabel}
                onChange={(e) => setCustomLabel(e.target.value)}
                placeholder="Ex.: Treino Físico · CT Principal"
                className="rounded border border-border-subtle bg-surface-subtle px-2.5 py-1.5 text-sm text-on-card-surface"
              />
            </div>
          </div>
        )}
      </section>

      {/* Large Dashed Drag & Drop Zone */}
      <section
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`flex flex-col items-center justify-center gap-3 rounded-md border-2 border-dashed bg-card-surface p-6 text-center shadow-sm transition-colors ${
          isDragging ? 'border-header-dark bg-surface-subtle' : 'border-border-strong'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".fit,.csv,.xlsx"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void processFile(file);
          }}
        />
        <div className="flex h-12 w-12 items-center justify-center rounded-full border border-gold-accent bg-gold-soft">
          <Upload className="h-5 w-5 text-on-gold-soft" />
        </div>
        <div className="max-w-xl space-y-1">
          <h3 className="font-headline text-base font-bold text-on-card-surface">
            Arraste e solte seu arquivo GPS aqui
          </h3>
          <p className="text-xs text-text-muted">
            Suporte real para arquivos brutos <strong className="font-mono text-on-card-surface">.FIT</strong> (dispositivos GPS 1Hz) e planilhas{' '}
            <strong className="font-mono text-on-card-surface">.CSV / .XLSX</strong> (sistemas GPS de alta frequência 10Hz+).
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <button
            type="button"
            disabled={!canEdit || parsing}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded bg-header-dark px-4 py-2 text-xs font-bold text-on-header-dark hover:opacity-90 disabled:opacity-50"
          >
            <Upload className="h-3.5 w-3.5 text-gold-accent" />
            {parsing ? 'Processando arquivo...' : 'Selecionar Arquivo (.FIT / .CSV / .XLSX)'}
          </button>

          <button
            type="button"
            onClick={handleDownloadCsvTemplate}
            className="inline-flex items-center gap-1.5 rounded border border-border-strong bg-surface-subtle px-3 py-2 text-xs font-bold text-on-card-surface hover:bg-border-subtle"
          >
            <Download className="h-3.5 w-3.5" />
            Baixar Modelo .CSV (10Hz)
          </button>

          <button
            type="button"
            disabled={!canEdit}
            onClick={() => {
              setParsedResult(null);
              setManualMode((prev) => !prev);
            }}
            className={`inline-flex items-center gap-1.5 rounded border px-3 py-2 text-xs font-bold ${
              manualMode
                ? 'border-gold-accent bg-gold-soft text-on-gold-soft'
                : 'border-border-strong bg-card-surface text-text-secondary hover:bg-surface-subtle'
            }`}
          >
            <PenLine className="h-3.5 w-3.5" />
            Lançamento Manual
          </button>
        </div>
      </section>

      {Boolean(error) && <ErrorAlertCard error={error} />}

      {saveMessage && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-md bg-pitch-turf px-4 py-3 text-sm font-bold text-white shadow-sm"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{saveMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setSaveMessage(null)}
            className="text-xs underline"
          >
            Fechar
          </button>
        </div>
      )}

      {/* STATE 1: .FIT (1Hz Temporal Reading) */}
      {parsedResult?.mode === 'fit' && !manualMode && (
        <section className="flex flex-col gap-4 rounded-md border border-border-subtle bg-card-surface p-5 shadow-sm">
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
            <div className="flex items-center gap-2.5">
              <FileText className="h-5 w-5 text-on-gold-soft" />
              <div>
                <h3 className="font-headline text-base font-bold text-on-card-surface">
                  {parsedResult.originalFilename}
                </h3>
                <p className="text-xs text-text-muted">
                  Leitura Temporal 1Hz · {parsedResult.recordCount} registros · {parsedResult.durationMinutes} min · Semáforo calculado para {positionGroup}
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-warning bg-warning-bg px-3 py-1 text-xs font-bold text-on-warning-bg">
              <span className="h-2 w-2 rounded-full bg-warning" />
              GPS 1Hz Detectado
            </span>
          </header>

          {/* 5 Auto-Calculated Metrics */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {[
              {
                title: 'Distância Total',
                val: parsedResult.totalDistanceM.toLocaleString('pt-BR'),
                unit: 'm',
                status: evalPhysicalMetricClient(activeMatrix, positionGroup, 'mpm', parsedResult.metersPerMin),
              },
              {
                title: 'Vel. Máxima',
                val: parsedResult.maxSpeedKmh.toFixed(1),
                unit: 'km/h',
                status: evalPhysicalMetricClient(activeMatrix, positionGroup, 'vmax', parsedResult.maxSpeedKmh),
              },
              {
                title: 'HSR p90',
                val: parsedResult.hsrP90M.toLocaleString('pt-BR'),
                unit: 'm',
                status: evalPhysicalMetricClient(activeMatrix, positionGroup, 'hsr', parsedResult.hsrP90M),
              },
              {
                title: 'Sprints p90',
                val: String(parsedResult.sprintsP90),
                unit: 'ações',
                status: evalPhysicalMetricClient(activeMatrix, positionGroup, 'sprints', parsedResult.sprintsP90),
              },
              {
                title: 'Metros/Min',
                val: String(parsedResult.metersPerMin),
                unit: 'm/min',
                status: evalPhysicalMetricClient(activeMatrix, positionGroup, 'mpm', parsedResult.metersPerMin),
              },
            ].map((item) => (
              <div
                key={item.title}
                className="flex flex-col gap-1.5 rounded-md border border-border-subtle bg-surface-subtle p-3.5"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-bold uppercase text-text-muted">
                    {item.title}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${semaphorePillClass(item.status)}`}
                  >
                    {semaphoreLabel(item.status)}
                  </span>
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="font-headline text-2xl font-bold tabular-nums text-on-card-surface">
                    {item.val}
                  </span>
                  <span className="font-mono text-xs text-text-muted">{item.unit}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Inertial Metrics N/D Notice */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {[
              'Acelerações (> 3 m/s²)',
              'Desacelerações (< -3 m/s²)',
              'Player Load',
            ].map((label) => (
              <div
                key={label}
                className="flex items-center justify-between rounded border border-dashed border-border-strong bg-surface-subtle p-3"
              >
                <span className="text-xs text-text-secondary">{label}</span>
                <span className="rounded-full border border-border-subtle bg-card-surface px-2.5 py-0.5 font-mono text-xs font-semibold text-text-muted">
                  N/D
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* STATE 2: .CSV / .XLSX (10Hz+ Spreadsheet Column Mapping) */}
      {parsedResult?.mode === 'spreadsheet' && !manualMode && (
        <section className="flex flex-col gap-4 rounded-md border border-border-subtle bg-card-surface p-5 shadow-sm">
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
            <div className="flex items-center gap-2.5">
              <FileSpreadsheet className="h-5 w-5 text-pitch-turf" />
              <div>
                <h3 className="font-headline text-base font-bold text-on-card-surface">
                  {parsedResult.originalFilename}
                </h3>
                <p className="text-xs text-text-muted">
                  Planilha Consolidada 10Hz+ · {parsedResult.rowCount} linha(s) identificada(s) · Associe as colunas aos campos do sistema
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-pitch-turf px-3 py-1 text-xs font-bold text-white">
              <span className="h-2 w-2 rounded-full bg-white" />
              GPS Alta Frequência Detectado
            </span>
          </header>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-border-subtle text-[11px] font-bold uppercase text-text-muted">
                  <th className="py-2 pr-4">Coluna da Planilha</th>
                  <th className="px-4 py-2">Amostra (Linha 1)</th>
                  <th className="py-2 pl-4">Campo do Sistema</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle text-sm">
                {parsedResult.columns.map((col) => (
                  <tr key={col.columnName}>
                    <td className="py-2.5 pr-4 font-mono text-xs font-semibold text-on-card-surface">
                      {col.columnName}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-text-muted">
                      {col.sampleValue ?? '—'}
                    </td>
                    <td className="py-2.5 pl-4">
                      <select
                        value={columnMappings[col.columnName] ?? 'ignore'}
                        onChange={(e) =>
                          setColumnMappings((prev) => ({
                            ...prev,
                            [col.columnName]: e.target.value as PhysicalSystemField,
                          }))
                        }
                        className="w-full max-w-xs rounded border border-border-subtle bg-surface-subtle px-2.5 py-1.5 text-xs text-on-card-surface focus:border-header-dark focus:outline-none"
                      >
                        {SYSTEM_FIELD_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* MANUAL ENTRY MODE */}
      {manualMode && (
        <section className="flex flex-col gap-4 rounded-md border border-border-subtle bg-card-surface p-5 shadow-sm">
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
            <div>
              <h3 className="font-headline text-base font-bold text-on-card-surface">
                Lançamento Manual de Sessão GPS
              </h3>
              <p className="text-xs text-text-muted">
                Informe diretamente as métricas físicas resumidas da partida ou treino.
              </p>
            </div>
            <div className="inline-flex rounded border border-border-subtle bg-surface-subtle p-0.5 text-xs font-bold">
              <button
                type="button"
                onClick={() => setMSensorMode('1hz')}
                className={`rounded px-2.5 py-1 ${
                  mSensorMode === '1hz' ? 'bg-header-dark text-white' : 'text-text-secondary'
                }`}
              >
                GPS 1Hz
              </button>
              <button
                type="button"
                onClick={() => setMSensorMode('10hz')}
                className={`rounded px-2.5 py-1 ${
                  mSensorMode === '10hz' ? 'bg-pitch-turf text-white' : 'text-text-secondary'
                }`}
              >
                GPS 10Hz+
              </button>
            </div>
          </header>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {[
              { label: 'Duração (min)', val: mDuration, set: setMDuration },
              { label: 'Distância Total (m)', val: mDistance, set: setMDistance },
              { label: 'Metros/Min', val: mMpm, set: setMMpm },
              { label: 'Vel. Máxima (km/h)', val: mVmax, set: setMVmax },
              { label: 'HSR p90 (m)', val: mHsr, set: setMHsr },
              { label: 'Sprints p90 (ações)', val: mSprints, set: setMSprints },
              { label: '% Alta Intensidade', val: mHiPct, set: setMHiPct },
            ].map((field) => (
              <div key={field.label} className="flex flex-col gap-1">
                <label className="text-[11px] font-bold uppercase text-text-muted">
                  {field.label}
                </label>
                <input
                  type="text"
                  value={field.val}
                  onChange={(e) => field.set(e.target.value)}
                  className="rounded border border-border-subtle bg-surface-subtle px-2.5 py-1.5 font-mono text-sm text-on-card-surface"
                />
              </div>
            ))}

            {mSensorMode === '10hz' && (
              <>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-bold uppercase text-text-muted">
                    Acelerações (&gt; 3 m/s²)
                  </label>
                  <input
                    type="text"
                    value={mAcc}
                    onChange={(e) => setMAcc(e.target.value)}
                    className="rounded border border-border-subtle bg-surface-subtle px-2.5 py-1.5 font-mono text-sm text-on-card-surface"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-bold uppercase text-text-muted">
                    Desacelerações (&lt; -3 m/s²)
                  </label>
                  <input
                    type="text"
                    value={mDec}
                    onChange={(e) => setMDec(e.target.value)}
                    className="rounded border border-border-subtle bg-surface-subtle px-2.5 py-1.5 font-mono text-sm text-on-card-surface"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-bold uppercase text-text-muted">
                    Player Load (u.a.)
                  </label>
                  <input
                    type="text"
                    value={mLoad}
                    onChange={(e) => setMLoad(e.target.value)}
                    className="rounded border border-border-subtle bg-surface-subtle px-2.5 py-1.5 font-mono text-sm text-on-card-surface"
                  />
                </div>
              </>
            )}
          </div>
        </section>
      )}

      {/* Footer Actions */}
      {(parsedResult || manualMode) && (
        <footer className="flex flex-wrap items-center justify-end gap-3 pt-1">
          <button
            type="button"
            onClick={() => {
              setParsedResult(null);
              setManualMode(false);
              setError(null);
            }}
            className="rounded-md border border-border-strong bg-card-surface px-4 py-2 text-sm font-bold text-on-card-surface hover:bg-surface-subtle"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={!canEdit || saving}
            onClick={() => void handleConfirmSave()}
            className="inline-flex items-center gap-2 rounded-md bg-gold-accent px-5 py-2 text-sm font-bold text-on-gold-accent hover:opacity-90 disabled:opacity-50"
          >
            <Database className="h-4 w-4" />
            {saving ? 'Salvando no Banco...' : 'Confirmar e Salvar'}
          </button>
        </footer>
      )}
    </div>
  );
}
