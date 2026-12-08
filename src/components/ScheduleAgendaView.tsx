import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Pencil,
  Plus,
  Stethoscope,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import { apiRequest, type ApiContextHeaders } from '../lib/apiClient';
import { formatCategoryOptionLabel } from '../lib/formatters';
import type {
  CategorySummary,
  ScheduleEventRecord,
  ScheduleEventStatus,
  ScheduleEventType,
  ScheduleOverviewResponse,
} from '../types/api';
import { Modal } from './Modal';
import { AthleteAvatar } from './ScoutVisualPrimitives';
import { EmptyStateCard, ErrorAlertCard, LoadingCardGrid } from './StateFeedback';

const WEEKDAY_SHORT = ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB', 'DOM'] as const;
const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
] as const;

const SUBTYPE_SUGGESTIONS: Record<ScheduleEventType, string[]> = {
  treino: ['Treino Técnico', 'Treino Tático', 'Bola Parada', 'Preparação Física'],
  jogo: ['Jogo Oficial', 'Amistoso', 'Copa / Torneio'],
  avaliacao: ['Bioimpedância', 'Escanometria MMII', 'Idade Óssea', 'Anamnese / ECG'],
};

const STATUS_LABELS: Record<ScheduleEventStatus, string> = {
  agendado: 'Agendado',
  confirmado: 'Confirmado',
  concluido: 'Concluído',
  cancelado: 'Cancelado',
};

const TYPE_LABELS: Record<ScheduleEventType, string> = {
  treino: 'Treino',
  jogo: 'Jogo Oficial',
  avaliacao: 'Avaliação Clínica',
};

function toDateOnlyString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseDateOnly(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function getMondayOfWeek(referenceDate: Date): string {
  const copy = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
  );
  const day = copy.getDay(); // 0=Sun, 1=Mon
  const diff = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diff);
  return toDateOnlyString(copy);
}

function addDays(iso: string, delta: number): string {
  const d = parseDateOnly(iso);
  d.setDate(d.getDate() + delta);
  return toDateOnlyString(d);
}

function buildWeekDays(mondayIso: string): Array<{
  iso: string;
  weekdayLabel: string;
  dayNumber: string;
  shortDate: string;
}> {
  return WEEKDAY_SHORT.map((label, idx) => {
    const iso = addDays(mondayIso, idx);
    const [, mm, dd] = iso.split('-');
    return {
      iso,
      weekdayLabel: label,
      dayNumber: dd,
      shortDate: `${dd}/${mm}`,
    };
  });
}

function formatWeekRangeTitle(fromIso: string, toIso: string): string {
  const start = parseDateOnly(fromIso);
  const end = parseDateOnly(toIso);
  const startDay = String(start.getDate()).padStart(2, '0');
  const endDay = String(end.getDate()).padStart(2, '0');
  if (start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear()) {
    return `${startDay} a ${endDay} de ${MONTH_NAMES[start.getMonth()]} de ${start.getFullYear()}`;
  }
  return `${startDay}/${String(start.getMonth() + 1).padStart(2, '0')} a ${endDay}/${String(
    end.getMonth() + 1,
  ).padStart(2, '0')}/${end.getFullYear()}`;
}

function formatDayShortBadge(iso: string): string {
  const d = parseDateOnly(iso);
  const jsDay = d.getDay(); // 0=Sun .. 6=Sat
  const mondayIdx = jsDay === 0 ? 6 : jsDay - 1;
  const [, mm, dd] = iso.split('-');
  return `${WEEKDAY_SHORT[mondayIdx]} ${dd}/${mm}`;
}

function getAptitudeBadgeStyle(status: string | null): { label: string; cls: string } {
  if (status === 'apto') return { label: 'Apto', cls: 'bg-success text-white' };
  if (status === 'restricao_parcial') {
    return { label: 'Restrição', cls: 'bg-warning-bg text-on-warning-bg' };
  }
  if (status === 'reabilitacao') return { label: 'DM / Reab.', cls: 'bg-danger text-white' };
  return { label: 'Sem anamnese', cls: 'bg-surface-subtle text-text-muted' };
}

export function ScheduleAgendaView({
  context,
  categories,
  canEdit,
  onNavigateAthleteTab,
  onNavigateClubTab,
}: {
  context: ApiContextHeaders;
  categories: CategorySummary[];
  canEdit: boolean;
  onNavigateAthleteTab: (
    athleteId: string,
    tab: 'cadastro_crescimento' | 'bio_anamnese' | 'hub_scout',
  ) => void;
  onNavigateClubTab: (tab: 'bio_anamnese' | 'hub_scout' | 'cadastro_crescimento') => void;
}) {
  const todayIso = useMemo(() => toDateOnlyString(new Date()), []);
  const [weekStartIso, setWeekStartIso] = useState<string>(() => getMondayOfWeek(new Date()));
  const weekEndIso = useMemo(() => addDays(weekStartIso, 6), [weekStartIso]);
  const weekDays = useMemo(() => buildWeekDays(weekStartIso), [weekStartIso]);

  const [typeFilter, setTypeFilter] = useState<'all' | ScheduleEventType>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [selectedDayFilter, setSelectedDayFilter] = useState<string>('all');

  const [overview, setOverview] = useState<ScheduleOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<ScheduleEventRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<unknown>(null);

  const [fTitle, setFTitle] = useState('');
  const [fType, setFType] = useState<ScheduleEventType>('treino');
  const [fSubtype, setFSubtype] = useState('Treino Técnico');
  const [fCategoryId, setFCategoryId] = useState<string>('');
  const [fDate, setFDate] = useState<string>(todayIso);
  const [fStartTime, setFStartTime] = useState('15:00');
  const [fEndTime, setFEndTime] = useState('');
  const [fLocation, setFLocation] = useState('');
  const [fResponsible, setFResponsible] = useState('');
  const [fCompetition, setFCompetition] = useState('');
  const [fOpponent, setFOpponent] = useState('');
  const [fExpected, setFExpected] = useState('');
  const [fConfirmed, setFConfirmed] = useState('');
  const [fStatus, setFStatus] = useState<ScheduleEventStatus>('agendado');
  const [fNotes, setFNotes] = useState('');

  // Inline delete confirmation state (no window.confirm)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<unknown>(null);

  const loadSchedule = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ data: ScheduleOverviewResponse }>('/schedule/overview', {
        context,
        query: {
          fromDate: weekStartIso,
          toDate: weekEndIso,
          referenceDate: todayIso,
          eventType: typeFilter === 'all' ? undefined : typeFilter,
          categoryId: categoryFilter === 'all' ? undefined : categoryFilter,
        },
      });
      setOverview(res.data);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [context, weekStartIso, weekEndIso, todayIso, typeFilter, categoryFilter]);

  useEffect(() => {
    void loadSchedule();
  }, [loadSchedule]);

  function openCreateModal(presetType: ScheduleEventType = 'treino', presetDate?: string) {
    setEditingEvent(null);
    setSaveError(null);
    setFTitle('');
    setFType(presetType);
    setFSubtype(SUBTYPE_SUGGESTIONS[presetType][0]);
    setFCategoryId(
      categoryFilter !== 'all'
        ? categoryFilter
        : categories.length === 1
          ? categories[0].id
          : '',
    );
    setFDate(
      presetDate ||
        (selectedDayFilter !== 'all'
          ? selectedDayFilter
          : todayIso >= weekStartIso && todayIso <= weekEndIso
            ? todayIso
            : weekStartIso),
    );
    setFStartTime(presetType === 'avaliacao' ? '08:00' : presetType === 'jogo' ? '09:30' : '15:00');
    setFEndTime('');
    setFLocation('');
    setFResponsible('');
    setFCompetition('');
    setFOpponent('');
    setFExpected('');
    setFConfirmed('');
    setFStatus(presetType === 'jogo' ? 'confirmado' : 'agendado');
    setFNotes('');
    setModalOpen(true);
  }

  function openEditModal(ev: ScheduleEventRecord) {
    setEditingEvent(ev);
    setSaveError(null);
    setFTitle(ev.title);
    setFType(ev.eventType);
    setFSubtype(ev.subtypeLabel || SUBTYPE_SUGGESTIONS[ev.eventType][0]);
    setFCategoryId(ev.categoryId || '');
    setFDate(ev.eventDate);
    setFStartTime(ev.startTime);
    setFEndTime(ev.endTime || '');
    setFLocation(ev.location);
    setFResponsible(ev.responsibleName || '');
    setFCompetition(ev.competitionOrContext || '');
    setFOpponent(ev.opponentName || '');
    setFExpected(ev.expectedAthletes != null ? String(ev.expectedAthletes) : '');
    setFConfirmed(ev.confirmedAthletes != null ? String(ev.confirmedAthletes) : '');
    setFStatus(ev.status);
    setFNotes(ev.notes || '');
    setModalOpen(true);
  }

  async function handleSaveEvent(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      const payload = {
        categoryId: fCategoryId || null,
        eventType: fType,
        subtypeLabel: fSubtype.trim() || null,
        title: fTitle.trim(),
        eventDate: fDate,
        startTime: fStartTime.trim(),
        endTime: fEndTime.trim() || null,
        location: fLocation.trim(),
        responsibleName: fResponsible.trim() || null,
        competitionOrContext: fCompetition.trim() || null,
        opponentName: fType === 'jogo' ? fOpponent.trim() || null : null,
        expectedAthletes: fExpected ? Number(fExpected) : null,
        confirmedAthletes: fConfirmed ? Number(fConfirmed) : null,
        status: fStatus,
        notes: fNotes.trim() || null,
      };

      if (editingEvent) {
        await apiRequest(`/schedule/events/${editingEvent.id}`, {
          method: 'PATCH',
          context,
          body: payload,
        });
      } else {
        await apiRequest('/schedule/events', {
          method: 'POST',
          context,
          body: payload,
        });
      }

      setModalOpen(false);
      setEditingEvent(null);
      await loadSchedule();
    } catch (err) {
      setSaveError(err);
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete(eventId: string) {
    if (deletingId) return;
    setDeletingId(eventId);
    setDeleteError(null);
    try {
      await apiRequest(`/schedule/events/${eventId}`, {
        method: 'DELETE',
        context,
      });
      setConfirmDeleteId(null);
      await loadSchedule();
    } catch (err) {
      setDeleteError(err);
    } finally {
      setDeletingId(null);
    }
  }

  const allWeekEvents = overview?.events ?? [];
  const visibleEvents = useMemo(() => {
    if (selectedDayFilter === 'all') return allWeekEvents;
    return allWeekEvents.filter((ev) => ev.eventDate === selectedDayFilter);
  }, [allWeekEvents, selectedDayFilter]);

  const eventCountByDay = useMemo(() => {
    const map = new Map<string, number>();
    for (const ev of allWeekEvents) {
      map.set(ev.eventDate, (map.get(ev.eventDate) ?? 0) + 1);
    }
    return map;
  }, [allWeekEvents]);

  if (loading && !overview) {
    return <LoadingCardGrid cards={4} />;
  }

  const kpis = overview?.kpis;
  const nextMatch = overview?.nextOfficialMatch ?? null;
  const upcomingEvals = overview?.upcomingEvaluations ?? [];
  const pendingBiometricAlerts = overview?.pendingBiometricAlerts ?? [];

  return (
    <div className="space-y-5">
      {Boolean(error) && <ErrorAlertCard error={error} onRetry={() => void loadSchedule()} />}
      {Boolean(deleteError) && <ErrorAlertCard error={deleteError} />}

      {/* KPI Summary Strip */}
      <section aria-label="Resumo da semana" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <article className="flex flex-col gap-1 rounded-md border border-border-subtle bg-card-surface p-4">
          <span className="text-[11px] font-bold uppercase tracking-wide text-text-muted">
            Treinos na Semana
          </span>
          <span className="font-display text-2xl font-bold text-on-card-surface tabular-nums">
            {kpis?.treinosCount ?? 0}
          </span>
          <span className="text-xs text-success">
            {(() => {
              if (categoryFilter === 'all') return 'Todas as categorias';
              const matched = categories.find((c) => c.id === categoryFilter);
              return matched ? formatCategoryOptionLabel(matched) : 'Categoria filtrada';
            })()}
          </span>
        </article>

        <article className="flex flex-col gap-1 rounded-md border border-gold-accent bg-gold-soft p-4">
          <span className="text-[11px] font-bold uppercase tracking-wide text-on-gold-soft">
            Jogos Oficiais
          </span>
          <span className="font-display text-2xl font-bold text-on-gold-soft tabular-nums">
            {kpis?.jogosCount ?? 0}
          </span>
          <span className="text-xs text-on-gold-soft">
            {nextMatch ? `Próximo: ${formatDayShortBadge(nextMatch.event.eventDate)}` : 'Nenhum jogo na semana'}
          </span>
        </article>

        <article className="flex flex-col gap-1 rounded-md border border-border-subtle bg-card-surface p-4">
          <span className="text-[11px] font-bold uppercase tracking-wide text-text-muted">
            Avaliações Clínicas
          </span>
          <span className="font-display text-2xl font-bold text-on-card-surface tabular-nums">
            {kpis?.avaliacoesCount ?? 0}
          </span>
          <span className="text-xs text-text-secondary">
            {pendingBiometricAlerts.length > 0
              ? `${pendingBiometricAlerts.length} alerta(s) biométrico(s)`
              : 'Bioimpedância & Escanometria'}
          </span>
        </article>

        <article className="flex flex-col gap-1 rounded-md border border-border-subtle bg-card-surface p-4">
          <span className="text-[11px] font-bold uppercase tracking-wide text-text-muted">
            Presença Média
          </span>
          <span className="font-display text-2xl font-bold text-success tabular-nums">
            {kpis?.avgAttendancePct != null ? `${kpis.avgAttendancePct}%` : '—'}
          </span>
          <span className="text-xs text-text-muted tabular-nums">
            {kpis && kpis.totalExpectedAthletes > 0
              ? `${kpis.totalConfirmedAthletes} de ${kpis.totalExpectedAthletes} convocações`
              : `${kpis?.activeAthletesCount ?? 0} atletas ativos no elenco`}
          </span>
        </article>
      </section>

      {/* Interactive Filter Bar */}
      <section
        aria-label="Filtros da agenda"
        className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border-subtle bg-card-surface p-3.5"
      >
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar por tipo">
          {(
            [
              { id: 'all', label: 'Todos' },
              { id: 'treino', label: 'Treinos' },
              { id: 'jogo', label: 'Jogos' },
              { id: 'avaliacao', label: 'Avaliações' },
            ] as const
          ).map((item) => {
            const active = typeFilter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTypeFilter(item.id)}
                className={`rounded px-3 py-1.5 text-xs font-bold transition ${
                  active
                    ? 'bg-header-dark text-white'
                    : 'bg-surface-subtle text-text-secondary hover:bg-border-subtle'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar por categoria">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`rounded px-3 py-1.5 text-xs font-bold transition ${
              categoryFilter === 'all'
                ? 'bg-gold-accent text-on-gold-accent'
                : 'bg-surface-subtle text-text-secondary hover:bg-border-subtle'
            }`}
          >
            Todas
          </button>
          {categories.map((cat) => {
            const active = categoryFilter === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={`rounded px-3 py-1.5 text-xs font-bold transition ${
                  active
                    ? 'bg-gold-accent text-on-gold-accent'
                    : 'bg-surface-subtle text-text-secondary hover:bg-border-subtle'
                }`}
              >
                {cat.name}
              </button>
            );
          })}
        </div>
      </section>

      {/* Main 12-Col Schedule Grid */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* Left 8 Cols: Programação Semanal */}
        <section className="flex flex-col gap-4 rounded-md border border-border-subtle bg-card-surface p-5 lg:col-span-8">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-3">
            <div>
              <h2 className="font-display text-base font-bold text-on-card-surface">
                Programação Semanal · {formatWeekRangeTitle(weekStartIso, weekEndIso)}
              </h2>
              <p className="text-xs text-text-muted">
                Horários, campos de treinamento, avaliações médicas e jogos oficiais
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center overflow-hidden rounded border border-border-strong bg-surface-subtle">
                <button
                  type="button"
                  aria-label="Semana anterior"
                  onClick={() => {
                    setWeekStartIso((prev) => addDays(prev, -7));
                    setSelectedDayFilter('all');
                  }}
                  className="px-2 py-1.5 text-text-secondary hover:bg-border-subtle"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setWeekStartIso(getMondayOfWeek(new Date()));
                    setSelectedDayFilter('all');
                  }}
                  className="border-x border-border-strong px-2.5 py-1.5 text-xs font-bold text-on-card-surface hover:bg-border-subtle"
                >
                  Hoje
                </button>
                <button
                  type="button"
                  aria-label="Próxima semana"
                  onClick={() => {
                    setWeekStartIso((prev) => addDays(prev, 7));
                    setSelectedDayFilter('all');
                  }}
                  className="px-2 py-1.5 text-text-secondary hover:bg-border-subtle"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setSelectedDayFilter('all')}
                className={`rounded px-3 py-1.5 text-xs font-bold transition ${
                  selectedDayFilter === 'all'
                    ? 'bg-gold-soft text-on-gold-soft border border-gold-accent'
                    : 'bg-surface-subtle text-text-secondary hover:bg-border-subtle'
                }`}
              >
                Ver semana toda
              </button>

              {canEdit && (
                <button
                  type="button"
                  onClick={() => openCreateModal('treino')}
                  className="inline-flex items-center gap-1.5 rounded bg-header-dark px-3.5 py-1.5 text-xs font-bold text-white hover:opacity-90"
                >
                  <Plus className="h-3.5 w-3.5 text-gold-accent" />
                  Novo Evento
                </button>
              )}
            </div>
          </header>

          {/* 7-Day Selector Strip */}
          <div
            className="grid grid-cols-7 gap-1.5 text-center"
            role="group"
            aria-label="Selecionar dia da semana"
          >
            {weekDays.map((day) => {
              const isSelected = selectedDayFilter === day.iso;
              const isToday = day.iso === todayIso;
              const count = eventCountByDay.get(day.iso) ?? 0;
              return (
                <button
                  key={day.iso}
                  type="button"
                  onClick={() =>
                    setSelectedDayFilter((prev) => (prev === day.iso ? 'all' : day.iso))
                  }
                  className={`relative rounded border py-2 transition ${
                    isSelected
                      ? 'border-2 border-gold-accent bg-gold-soft'
                      : isToday
                        ? 'border-bi-blue bg-bi-blue-soft/60 hover:bg-bi-blue-soft'
                        : 'border-border-subtle bg-surface-subtle hover:bg-border-subtle'
                  }`}
                >
                  <span
                    className={`block text-[10px] font-bold uppercase ${
                      isSelected ? 'text-on-gold-soft' : 'text-text-muted'
                    }`}
                  >
                    {day.weekdayLabel}
                  </span>
                  <span
                    className={`font-display text-base font-bold tabular-nums ${
                      isSelected ? 'text-on-gold-soft' : 'text-on-card-surface'
                    }`}
                  >
                    {day.dayNumber}
                  </span>
                  {count > 0 && (
                    <span className="mt-0.5 block font-mono text-[10px] font-semibold text-bi-blue tabular-nums">
                      {count} {count === 1 ? 'evento' : 'eventos'}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Event List */}
          {visibleEvents.length === 0 ? (
            <EmptyStateCard
              title="Nenhum evento programado neste filtro"
              description={
                canEdit
                  ? 'Clique em "Novo Evento" para agendar treinos, jogos oficiais ou avaliações clínicas para o elenco.'
                  : 'Não há treinos, jogos ou avaliações registradas para esta semana ou categoria.'
              }
              icon={<Calendar className="h-5 w-5" />}
              action={
                canEdit && (
                  <button
                    type="button"
                    onClick={() =>
                      openCreateModal(
                        typeFilter === 'all' ? 'treino' : typeFilter,
                        selectedDayFilter === 'all' ? undefined : selectedDayFilter,
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded bg-header-dark px-4 py-2 text-xs font-bold text-white"
                  >
                    <Plus className="h-3.5 w-3.5 text-gold-accent" />
                    Agendar Primeiro Evento
                  </button>
                )
              }
            />
          ) : (
            <div className="flex flex-col gap-2.5">
              {visibleEvents.map((ev) => {
                const isFeaturedMatch =
                  ev.eventType === 'jogo' &&
                  ev.status !== 'cancelado' &&
                  ev.status !== 'concluido';
                const isEval = ev.eventType === 'avaliacao';
                const isCancelled = ev.status === 'cancelado';

                return (
                  <article
                    key={ev.id}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-md p-3.5 transition ${
                      isFeaturedMatch
                        ? 'border-2 border-gold-accent bg-gold-soft'
                        : 'border border-border-subtle bg-card-surface'
                    } ${isCancelled ? 'opacity-65' : ''}`}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3.5">
                      <div
                        className={`w-24 shrink-0 rounded p-2 text-center ${
                          isFeaturedMatch
                            ? 'bg-header-dark text-white'
                            : isEval
                              ? 'bg-warning-bg text-on-warning-bg'
                              : 'bg-surface-subtle text-on-card-surface'
                        }`}
                      >
                        <span
                          className={`block text-[10px] font-bold uppercase ${
                            isFeaturedMatch
                              ? 'text-gold-accent'
                              : isEval
                                ? 'text-on-warning-bg'
                                : 'text-text-muted'
                          }`}
                        >
                          {formatDayShortBadge(ev.eventDate)}
                        </span>
                        <span className="font-mono text-xs font-bold tabular-nums">
                          {ev.startTime}
                          {ev.endTime ? `–${ev.endTime}` : ''}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                              ev.eventType === 'jogo'
                                ? 'bg-gold-accent text-on-gold-accent'
                                : ev.eventType === 'avaliacao'
                                  ? 'bg-warning-bg text-on-warning-bg'
                                  : 'bg-pitch-turf text-white'
                            }`}
                          >
                            {ev.subtypeLabel || TYPE_LABELS[ev.eventType]}
                          </span>
                          <span
                            className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                              isFeaturedMatch
                                ? 'bg-card-surface text-on-card-surface'
                                : 'bg-surface-subtle text-on-surface-subtle'
                            }`}
                          >
                            {ev.categoryName || 'Geral do Clube'}
                          </span>
                          {ev.competitionOrContext && (
                            <span className="text-[11px] font-semibold text-text-secondary">
                              · {ev.competitionOrContext}
                            </span>
                          )}
                        </div>

                        <h3
                          className={`mt-1 font-display text-sm font-bold ${
                            isFeaturedMatch ? 'text-on-gold-soft' : 'text-on-card-surface'
                          } ${isCancelled ? 'line-through' : ''}`}
                        >
                          {ev.title}
                        </h3>

                        <div
                          className={`mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs ${
                            isFeaturedMatch ? 'text-on-gold-soft' : 'text-text-muted'
                          }`}
                        >
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3 shrink-0" />
                            {ev.location}
                          </span>
                          {ev.responsibleName && (
                            <span className="inline-flex items-center gap-1">
                              <Users className="h-3 w-3 shrink-0" />
                              {ev.responsibleName}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {ev.expectedAthletes != null && ev.expectedAthletes > 0 ? (
                        <span className="rounded bg-success px-2 py-0.5 font-mono text-[11px] font-bold text-white tabular-nums">
                          {ev.confirmedAthletes ?? 0}/{ev.expectedAthletes} atletas
                        </span>
                      ) : (
                        <span
                          className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                            ev.status === 'confirmado'
                              ? 'bg-header-dark text-gold-accent'
                              : ev.status === 'concluido'
                                ? 'bg-success-bg text-success'
                                : ev.status === 'cancelado'
                                  ? 'bg-danger-bg text-danger'
                                  : 'bg-surface-subtle text-text-secondary'
                          }`}
                        >
                          {STATUS_LABELS[ev.status]}
                        </span>
                      )}

                      {ev.eventType === 'avaliacao' && (
                        <button
                          type="button"
                          onClick={() => onNavigateClubTab('bio_anamnese')}
                          className="rounded border border-border-strong bg-surface-subtle px-2.5 py-1 text-[11px] font-bold text-on-surface-subtle hover:bg-border-subtle"
                        >
                          Ver fichas
                        </button>
                      )}

                      {ev.eventType === 'jogo' && (
                        <button
                          type="button"
                          onClick={() => onNavigateClubTab('hub_scout')}
                          className="rounded border border-border-strong bg-card-surface px-2.5 py-1 text-[11px] font-bold text-on-card-surface hover:bg-surface-subtle"
                        >
                          Scout
                        </button>
                      )}

                      {canEdit && confirmDeleteId === ev.id ? (
                        <div className="flex items-center gap-1 rounded border border-danger/40 bg-danger-bg px-2 py-1">
                          <button
                            type="button"
                            disabled={deletingId === ev.id}
                            onClick={() => void handleConfirmDelete(ev.id)}
                            className="text-[11px] font-bold text-danger hover:underline disabled:opacity-50"
                          >
                            {deletingId === ev.id ? 'Excluindo...' : 'Confirmar'}
                          </button>
                          <span className="text-border-strong">|</span>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="text-[11px] font-bold text-text-secondary hover:underline"
                          >
                            Não
                          </button>
                        </div>
                      ) : (
                        canEdit && (
                          <>
                            <button
                              type="button"
                              aria-label="Editar evento"
                              title="Editar evento"
                              onClick={() => openEditModal(ev)}
                              className={`rounded p-1.5 ${
                                isFeaturedMatch
                                  ? 'bg-card-surface text-on-card-surface hover:bg-surface-subtle'
                                  : 'bg-surface-subtle text-on-surface-subtle hover:bg-border-subtle'
                              }`}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label="Excluir evento"
                              title="Excluir evento"
                              onClick={() => setConfirmDeleteId(ev.id)}
                              className={`rounded p-1.5 text-danger ${
                                isFeaturedMatch
                                  ? 'bg-card-surface hover:bg-surface-subtle'
                                  : 'bg-surface-subtle hover:bg-border-subtle'
                              }`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Right 4 Cols: Próximo Jogo Oficial & Avaliações Agendadas */}
        <aside className="flex flex-col gap-5 lg:col-span-4">
          {/* Next Official Match Highlight Card */}
          <article className="flex flex-col gap-4 rounded-md border-2 border-gold-accent bg-header-dark p-5 text-white">
            <div className="flex items-center justify-between gap-2">
              <span className="rounded bg-gold-accent px-2.5 py-0.5 text-[11px] font-bold uppercase text-on-gold-accent">
                Próximo Jogo
              </span>
              {nextMatch && (
                <span className="font-mono text-xs font-bold text-gold-accent tabular-nums">
                  {formatDayShortBadge(nextMatch.event.eventDate)} · {nextMatch.event.startTime}
                </span>
              )}
            </div>

            {nextMatch ? (
              <>
                <div>
                  <span className="block text-[11px] font-bold uppercase tracking-wide text-gray-300">
                    {nextMatch.event.competitionOrContext ||
                      nextMatch.event.categoryName ||
                      'Jogo Oficial'}
                  </span>
                  <h3 className="mt-1 font-display text-lg font-bold text-white">
                    {nextMatch.event.title}
                  </h3>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-gray-300">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-gold-accent" />
                    {nextMatch.event.location}
                  </p>
                </div>

                {nextMatch.featuredAthletes.length > 0 && (
                  <div className="space-y-2">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-gray-300">
                      Atletas de Referência no Elenco
                    </span>
                    {nextMatch.featuredAthletes.map((ath) => {
                      const apt = getAptitudeBadgeStyle(ath.aptitudeStatus);
                      return (
                        <button
                          key={ath.id}
                          type="button"
                          onClick={() => onNavigateAthleteTab(ath.id, 'hub_scout')}
                          className="flex w-full items-center gap-2.5 rounded bg-gold-soft p-2.5 text-left transition hover:opacity-95"
                        >
                          <AthleteAvatar
                            photoStorageKey={ath.photoStorageKey}
                            fullName={ath.shirtName || ath.fullName}
                            jerseyNumber={ath.jerseyNumber}
                            size="sm"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-bold text-on-gold-soft">
                              {ath.shirtName || ath.fullName}
                              {ath.jerseyNumber != null ? ` (#${ath.jerseyNumber})` : ''}
                            </p>
                            <p className="text-[11px] text-on-gold-soft/85">
                              Posição: {ath.primaryPosition}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 rounded px-2 py-0.5 text-[10px] font-bold ${apt.cls}`}
                          >
                            {apt.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => onNavigateClubTab('hub_scout')}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded bg-gold-accent py-2 text-xs font-bold text-on-gold-accent hover:opacity-90"
                >
                  <Trophy className="h-3.5 w-3.5" />
                  Abrir Hub / Scout de Partidas
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </>
            ) : (
              <div className="space-y-3 py-2">
                <p className="text-xs text-gray-300">
                  Nenhum jogo oficial futuro agendado no calendário do clube.
                </p>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => openCreateModal('jogo')}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded bg-gold-accent py-2 text-xs font-bold text-on-gold-accent hover:opacity-90"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Agendar Próximo Jogo
                  </button>
                )}
              </div>
            )}
          </article>

          {/* Scheduled Evaluations & Pending Biometric Alerts */}
          <article className="flex flex-col gap-3 rounded-md border border-border-subtle bg-card-surface p-5">
            <header className="flex items-center justify-between border-b border-border-subtle pb-2.5">
              <div className="flex items-center gap-2">
                <Stethoscope className="h-4 w-4 text-bi-blue" />
                <h3 className="font-display text-sm font-bold text-on-card-surface">
                  Avaliações Agendadas
                </h3>
              </div>
              <span className="rounded bg-warning-bg px-2 py-0.5 text-[11px] font-bold text-on-warning-bg tabular-nums">
                {upcomingEvals.length + pendingBiometricAlerts.length} itens
              </span>
            </header>

            <div className="flex flex-col gap-2">
              {upcomingEvals.map((ev) => (
                <div
                  key={ev.id}
                  className="rounded border border-border-subtle bg-surface-subtle p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-on-card-surface">{ev.title}</span>
                    <span className="font-mono text-[11px] font-bold text-bi-blue tabular-nums">
                      {formatDayShortBadge(ev.eventDate)}
                    </span>
                  </div>
                  <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-text-muted">
                    <Clock className="h-3 w-3 shrink-0" />
                    {ev.startTime} · {ev.location}
                  </p>
                </div>
              ))}

              {pendingBiometricAlerts.map((alert) => (
                <button
                  key={alert.athleteId}
                  type="button"
                  onClick={() => onNavigateAthleteTab(alert.athleteId, 'cadastro_crescimento')}
                  className="rounded border border-warning/50 bg-warning-bg p-3 text-left transition hover:opacity-90"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-on-warning-bg">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      {alert.athleteName}
                      {alert.jerseyNumber != null ? ` (#${alert.jerseyNumber})` : ''}
                    </span>
                    <span className="text-[11px] font-bold text-on-warning-bg">Pendente</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-on-warning-bg">
                    {alert.summaryLabel}
                    {alert.categoryName ? ` · ${alert.categoryName}` : ''}
                  </p>
                </button>
              ))}

              {upcomingEvals.length === 0 && pendingBiometricAlerts.length === 0 && (
                <div className="rounded border border-border-subtle bg-surface-subtle p-3 text-xs text-text-muted">
                  Nenhuma avaliação clínica pendente ou agendada no momento.
                </div>
              )}

              <button
                type="button"
                onClick={() => onNavigateClubTab('bio_anamnese')}
                className="mt-1 inline-flex w-full items-center justify-center gap-1.5 rounded border border-border-strong bg-surface-subtle py-2 text-xs font-bold text-on-surface-subtle hover:bg-border-subtle"
              >
                <Activity className="h-3.5 w-3.5 text-bi-blue" />
                Abrir Bioimpedância &amp; Anamnese
              </button>
            </div>
          </article>
        </aside>
      </div>

      {/* CRUD Modal: Criar / Editar Evento ou Treino */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingEvent ? 'Editar Evento / Treino' : 'Novo Evento / Treino'}
        subtitle="Programação integrada à agenda oficial do clube e categorias."
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSaveEvent} className="space-y-4">
          {Boolean(saveError) && <ErrorAlertCard error={saveError} />}

          <div>
            <label className="block text-xs font-bold text-text-secondary">
              Título da Atividade *
            </label>
            <input
              type="text"
              required
              minLength={2}
              value={fTitle}
              onChange={(e) => setFTitle(e.target.value)}
              placeholder="Ex.: Finalização Rápida & Duelos 1x1"
              className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 text-sm text-on-card-surface focus:border-header-dark focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-bold text-text-secondary">Tipo *</label>
              <select
                value={fType}
                onChange={(e) => {
                  const next = e.target.value as ScheduleEventType;
                  setFType(next);
                  setFSubtype(SUBTYPE_SUGGESTIONS[next][0]);
                }}
                className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 text-sm text-on-card-surface"
              >
                <option value="treino">Treino</option>
                <option value="jogo">Jogo Oficial</option>
                <option value="avaliacao">Avaliação Clínica</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-text-secondary">Subtipo</label>
              <input
                type="text"
                list="schedule-subtypes"
                value={fSubtype}
                onChange={(e) => setFSubtype(e.target.value)}
                placeholder="Ex.: Treino Técnico"
                className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 text-sm text-on-card-surface"
              />
              <datalist id="schedule-subtypes">
                {SUBTYPE_SUGGESTIONS[fType].map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-bold text-text-secondary">Categoria</label>
              <select
                value={fCategoryId}
                onChange={(e) => setFCategoryId(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 text-sm text-on-card-surface"
              >
                <option value="">Geral do Clube</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {formatCategoryOptionLabel(cat)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-bold text-text-secondary">Data *</label>
              <input
                type="date"
                required
                value={fDate}
                onChange={(e) => setFDate(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 text-sm text-on-card-surface"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-text-secondary">Início *</label>
              <input
                type="time"
                required
                value={fStartTime}
                onChange={(e) => setFStartTime(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 font-mono text-sm text-on-card-surface"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-text-secondary">Término</label>
              <input
                type="time"
                value={fEndTime}
                onChange={(e) => setFEndTime(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 font-mono text-sm text-on-card-surface"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-text-secondary">Local / Campo *</label>
              <input
                type="text"
                required
                minLength={2}
                value={fLocation}
                onChange={(e) => setFLocation(e.target.value)}
                placeholder="Ex.: Campo 01 (CT 5Play)"
                className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 text-sm text-on-card-surface"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-text-secondary">Responsável</label>
              <input
                type="text"
                value={fResponsible}
                onChange={(e) => setFResponsible(e.target.value)}
                placeholder="Ex.: Prof. Ricardo Lima / Dra. Camila"
                className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 text-sm text-on-card-surface"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-text-secondary">
                Competição / Protocolo
              </label>
              <input
                type="text"
                value={fCompetition}
                onChange={(e) => setFCompetition(e.target.value)}
                placeholder="Ex.: Copa Metropolitana · Semifinal"
                className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 text-sm text-on-card-surface"
              />
            </div>

            {fType === 'jogo' ? (
              <div>
                <label className="block text-xs font-bold text-text-secondary">Adversário</label>
                <input
                  type="text"
                  value={fOpponent}
                  onChange={(e) => setFOpponent(e.target.value)}
                  placeholder="Ex.: EC Bahia"
                  className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 text-sm text-on-card-surface"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-bold text-text-secondary">Status</label>
                <select
                  value={fStatus}
                  onChange={(e) => setFStatus(e.target.value as ScheduleEventStatus)}
                  className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 text-sm text-on-card-surface"
                >
                  <option value="agendado">Agendado</option>
                  <option value="confirmado">Confirmado</option>
                  <option value="concluido">Concluído</option>
                  <option value="cancelado">Cancelado</option>
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {fType === 'jogo' && (
              <div>
                <label className="block text-xs font-bold text-text-secondary">Status</label>
                <select
                  value={fStatus}
                  onChange={(e) => setFStatus(e.target.value as ScheduleEventStatus)}
                  className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 text-sm text-on-card-surface"
                >
                  <option value="agendado">Agendado</option>
                  <option value="confirmado">Confirmado</option>
                  <option value="concluido">Concluído</option>
                  <option value="cancelado">Cancelado</option>
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-text-secondary">
                Atletas Previstos
              </label>
              <input
                type="number"
                min={0}
                max={500}
                value={fExpected}
                onChange={(e) => setFExpected(e.target.value)}
                placeholder="Ex.: 20"
                className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 font-mono text-sm text-on-card-surface"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-text-secondary">
                Atletas Confirmados
              </label>
              <input
                type="number"
                min={0}
                max={500}
                value={fConfirmed}
                onChange={(e) => setFConfirmed(e.target.value)}
                placeholder="Ex.: 18"
                className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 font-mono text-sm text-on-card-surface"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-text-secondary">Observações</label>
            <textarea
              rows={2}
              value={fNotes}
              onChange={(e) => setFNotes(e.target.value)}
              placeholder="Detalhes de chegada, material, protocolo clínico ou convocação..."
              className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 text-sm text-on-card-surface"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-border-subtle pt-3">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded border border-border-strong px-4 py-2 text-xs font-bold text-text-secondary hover:bg-surface-subtle"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded bg-gold-accent px-5 py-2 text-xs font-bold text-on-gold-accent hover:opacity-90 disabled:opacity-60"
            >
              {saving ? 'Salvando...' : editingEvent ? 'Salvar Alterações' : 'Salvar na Agenda'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
