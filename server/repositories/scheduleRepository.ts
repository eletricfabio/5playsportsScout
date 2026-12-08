import { dbQuery } from '../db/pool.ts';
import type {
  AptitudeStatus,
  ScheduleEventStatus,
  ScheduleEventType,
  TacticalPosition,
} from '../types/domain.ts';
import { NotFoundError, ValidationError } from '../utils/errors.ts';

export interface ScheduleEventRecord {
  id: string;
  clubId: string;
  categoryId: string | null;
  categoryName: string | null;
  eventType: ScheduleEventType;
  subtypeLabel: string | null;
  title: string;
  eventDate: string;
  startTime: string;
  endTime: string | null;
  location: string;
  responsibleName: string | null;
  competitionOrContext: string | null;
  opponentName: string | null;
  expectedAthletes: number | null;
  confirmedAthletes: number | null;
  status: ScheduleEventStatus;
  notes: string | null;
  createdByUserId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ScheduleFeaturedAthlete {
  id: string;
  fullName: string;
  shirtName: string | null;
  jerseyNumber: number | null;
  primaryPosition: TacticalPosition;
  photoStorageKey: string | null;
  aptitudeStatus: AptitudeStatus | null;
}

export interface SchedulePendingBiometricAlert {
  athleteId: string;
  athleteName: string;
  jerseyNumber: number | null;
  categoryName: string | null;
  pendingFieldsCount: number;
  summaryLabel: string;
}

export interface ScheduleOverviewData {
  range: {
    fromDate: string;
    toDate: string;
  };
  kpis: {
    treinosCount: number;
    jogosCount: number;
    avaliacoesCount: number;
    avgAttendancePct: number | null;
    totalConfirmedAthletes: number;
    totalExpectedAthletes: number;
    activeAthletesCount: number;
  };
  events: ScheduleEventRecord[];
  nextOfficialMatch: {
    event: ScheduleEventRecord;
    featuredAthletes: ScheduleFeaturedAthlete[];
  } | null;
  upcomingEvaluations: ScheduleEventRecord[];
  pendingBiometricAlerts: SchedulePendingBiometricAlert[];
}

interface ScheduleEventRow {
  id: string;
  club_id: string;
  category_id: string | null;
  category_name: string | null;
  event_type: ScheduleEventType;
  subtype_label: string | null;
  title: string;
  event_date: string;
  start_time: string;
  end_time: string | null;
  location: string;
  responsible_name: string | null;
  competition_or_context: string | null;
  opponent_name: string | null;
  expected_athletes: number | null;
  confirmed_athletes: number | null;
  status: ScheduleEventStatus;
  notes: string | null;
  created_by_user_id: string | null;
  created_at: Date;
  updated_at: Date;
}

let tableReadyPromise: Promise<void> | null = null;

export async function ensureScheduleTableReady(): Promise<void> {
  if (!tableReadyPromise) {
    tableReadyPromise = (async () => {
      await dbQuery(`
        CREATE TABLE IF NOT EXISTS public.club_schedule_events (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          club_id UUID NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
          category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
          event_type VARCHAR(20) NOT NULL,
          subtype_label VARCHAR(60),
          title VARCHAR(180) NOT NULL,
          event_date DATE NOT NULL,
          start_time VARCHAR(5) NOT NULL,
          end_time VARCHAR(5),
          location VARCHAR(180) NOT NULL,
          responsible_name VARCHAR(120),
          competition_or_context VARCHAR(120),
          opponent_name VARCHAR(120),
          expected_athletes INTEGER,
          confirmed_athletes INTEGER,
          status VARCHAR(30) NOT NULL DEFAULT 'agendado',
          notes TEXT,
          created_by_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          CONSTRAINT chk_schedule_event_type CHECK (event_type IN ('treino', 'jogo', 'avaliacao')),
          CONSTRAINT chk_schedule_event_status CHECK (status IN ('agendado', 'confirmado', 'concluido', 'cancelado')),
          CONSTRAINT chk_schedule_event_title_not_blank CHECK (length(btrim(title)) >= 2),
          CONSTRAINT chk_schedule_event_location_not_blank CHECK (length(btrim(location)) >= 2),
          CONSTRAINT chk_schedule_event_time_fmt CHECK (start_time ~ '^\\d{2}:\\d{2}$' AND (end_time IS NULL OR end_time ~ '^\\d{2}:\\d{2}$')),
          CONSTRAINT chk_schedule_event_attendance_nonneg CHECK (
            (expected_athletes IS NULL OR expected_athletes >= 0) AND
            (confirmed_athletes IS NULL OR confirmed_athletes >= 0) AND
            (expected_athletes IS NULL OR confirmed_athletes IS NULL OR confirmed_athletes <= expected_athletes)
          )
        );
      `);
    })().catch((err) => {
      tableReadyPromise = null;
      throw err;
    });
  }
  await tableReadyPromise;
}

function mapEventRow(row: ScheduleEventRow): ScheduleEventRecord {
  return {
    id: row.id,
    clubId: row.club_id,
    categoryId: row.category_id,
    categoryName: row.category_name,
    eventType: row.event_type,
    subtypeLabel: row.subtype_label,
    title: row.title,
    eventDate: row.event_date,
    startTime: row.start_time,
    endTime: row.end_time,
    location: row.location,
    responsibleName: row.responsible_name,
    competitionOrContext: row.competition_or_context,
    opponentName: row.opponent_name,
    expectedAthletes: row.expected_athletes,
    confirmedAthletes: row.confirmed_athletes,
    status: row.status,
    notes: row.notes,
    createdByUserId: row.created_by_user_id,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

export async function assertCategoryBelongsToClub(
  clubId: string,
  categoryId: string,
): Promise<void> {
  const res = await dbQuery<{ id: string }>(
    `SELECT id FROM public.categories WHERE id = $1 AND club_id = $2 LIMIT 1`,
    [categoryId, clubId],
  );
  if (res.rowCount === 0) {
    throw new ValidationError('Categoria informada não pertence ao clube ativo.');
  }
}

export async function findScheduleEventById(
  eventId: string,
  clubId: string,
): Promise<ScheduleEventRecord | null> {
  await ensureScheduleTableReady();
  const res = await dbQuery<ScheduleEventRow>(
    `
    SELECT e.id, e.club_id, e.category_id, c.name AS category_name,
           e.event_type, e.subtype_label, e.title, e.event_date::TEXT AS event_date,
           e.start_time, e.end_time, e.location, e.responsible_name,
           e.competition_or_context, e.opponent_name,
           e.expected_athletes, e.confirmed_athletes, e.status, e.notes,
           e.created_by_user_id, e.created_at, e.updated_at
    FROM public.club_schedule_events e
    LEFT JOIN public.categories c ON c.id = e.category_id
    WHERE e.id = $1 AND e.club_id = $2
    LIMIT 1
    `,
    [eventId, clubId],
  );
  return res.rows[0] ? mapEventRow(res.rows[0]) : null;
}

export async function getScheduleOverview(params: {
  clubId: string;
  fromDate: string;
  toDate: string;
  referenceDate?: string;
  scopedCategoryIds: string[];
  guardianUserId?: string;
  eventType?: ScheduleEventType;
  categoryId?: string;
}): Promise<ScheduleOverviewData> {
  await ensureScheduleTableReady();

  const conditions: string[] = [
    'e.club_id = $1',
    'e.event_date >= $2::DATE',
    'e.event_date <= $3::DATE',
  ];
  const queryParams: unknown[] = [params.clubId, params.fromDate, params.toDate];

  if (params.scopedCategoryIds.length > 0) {
    queryParams.push(params.scopedCategoryIds);
    conditions.push(`(e.category_id = ANY($${queryParams.length}::UUID[]) OR e.category_id IS NULL)`);
  }

  if (params.categoryId) {
    queryParams.push(params.categoryId);
    conditions.push(`e.category_id = $${queryParams.length}`);
  }

  if (params.eventType) {
    queryParams.push(params.eventType);
    conditions.push(`e.event_type = $${queryParams.length}`);
  }

  const eventsRes = await dbQuery<ScheduleEventRow>(
    `
    SELECT e.id, e.club_id, e.category_id, c.name AS category_name,
           e.event_type, e.subtype_label, e.title, e.event_date::TEXT AS event_date,
           e.start_time, e.end_time, e.location, e.responsible_name,
           e.competition_or_context, e.opponent_name,
           e.expected_athletes, e.confirmed_athletes, e.status, e.notes,
           e.created_by_user_id, e.created_at, e.updated_at
    FROM public.club_schedule_events e
    LEFT JOIN public.categories c ON c.id = e.category_id
    WHERE ${conditions.join(' AND ')}
    ORDER BY e.event_date ASC, e.start_time ASC, e.created_at ASC
    `,
    queryParams,
  );

  const events = eventsRes.rows.map(mapEventRow);

  // KPIs over all events in the week (respecting category scope & selected categoryId, not eventType pill)
  const kpiConditions: string[] = [
    'club_id = $1',
    'event_date >= $2::DATE',
    'event_date <= $3::DATE',
    "status <> 'cancelado'",
  ];
  const kpiParams: unknown[] = [params.clubId, params.fromDate, params.toDate];

  if (params.scopedCategoryIds.length > 0) {
    kpiParams.push(params.scopedCategoryIds);
    kpiConditions.push(`(category_id = ANY($${kpiParams.length}::UUID[]) OR category_id IS NULL)`);
  }
  if (params.categoryId) {
    kpiParams.push(params.categoryId);
    kpiConditions.push(`category_id = $${kpiParams.length}`);
  }

  const kpiRes = await dbQuery<{
    treinos_count: string;
    jogos_count: string;
    avaliacoes_count: string;
    confirmed_sum: string;
    expected_sum: string;
  }>(
    `
    SELECT
      COUNT(*) FILTER (WHERE event_type = 'treino')::TEXT AS treinos_count,
      COUNT(*) FILTER (WHERE event_type = 'jogo')::TEXT AS jogos_count,
      COUNT(*) FILTER (WHERE event_type = 'avaliacao')::TEXT AS avaliacoes_count,
      COALESCE(SUM(confirmed_athletes) FILTER (WHERE expected_athletes > 0 AND confirmed_athletes IS NOT NULL), 0)::TEXT AS confirmed_sum,
      COALESCE(SUM(expected_athletes) FILTER (WHERE expected_athletes > 0 AND confirmed_athletes IS NOT NULL), 0)::TEXT AS expected_sum
    FROM public.club_schedule_events
    WHERE ${kpiConditions.join(' AND ')}
    `,
    kpiParams,
  );

  const athleteCountConditions: string[] = ['club_id = $1', 'is_active = TRUE'];
  const athleteCountParams: unknown[] = [params.clubId];
  if (params.scopedCategoryIds.length > 0) {
    athleteCountParams.push(params.scopedCategoryIds);
    athleteCountConditions.push(`primary_category_id = ANY($${athleteCountParams.length}::UUID[])`);
  }
  if (params.categoryId) {
    athleteCountParams.push(params.categoryId);
    athleteCountConditions.push(`primary_category_id = $${athleteCountParams.length}`);
  }
  if (params.guardianUserId) {
    athleteCountParams.push(params.guardianUserId);
    athleteCountConditions.push(
      `EXISTS (SELECT 1 FROM public.athlete_guardians ag WHERE ag.athlete_id = athletes.id AND ag.user_id = $${athleteCountParams.length})`,
    );
  }

  const activeAthletesRes = await dbQuery<{ cnt: string }>(
    `SELECT COUNT(*)::TEXT AS cnt FROM public.athletes WHERE ${athleteCountConditions.join(' AND ')}`,
    athleteCountParams,
  );

  const kpiRow = kpiRes.rows[0];
  const confirmedSum = Number(kpiRow?.confirmed_sum ?? 0);
  const expectedSum = Number(kpiRow?.expected_sum ?? 0);
  const avgAttendancePct =
    expectedSum > 0 ? Math.round((confirmedSum / expectedSum) * 100) : null;

  const refDateExpr = params.referenceDate
    ? '$2::DATE'
    : "(NOW() AT TIME ZONE 'America/Sao_Paulo')::DATE";

  // Next official match (earliest upcoming 'jogo' >= referenceDate or within selected week)
  const nextMatchParams: unknown[] = params.referenceDate
    ? [params.clubId, params.referenceDate]
    : [params.clubId];
  const nextMatchConditions: string[] = [
    'e.club_id = $1',
    "e.event_type = 'jogo'",
    `e.event_date >= ${refDateExpr}`,
    "e.status NOT IN ('cancelado', 'concluido')",
  ];
  if (params.scopedCategoryIds.length > 0) {
    nextMatchParams.push(params.scopedCategoryIds);
    nextMatchConditions.push(`(e.category_id = ANY($${nextMatchParams.length}::UUID[]) OR e.category_id IS NULL)`);
  }
  if (params.categoryId) {
    nextMatchParams.push(params.categoryId);
    nextMatchConditions.push(`e.category_id = $${nextMatchParams.length}`);
  }

  const nextMatchRes = await dbQuery<ScheduleEventRow>(
    `
    SELECT e.id, e.club_id, e.category_id, c.name AS category_name,
           e.event_type, e.subtype_label, e.title, e.event_date::TEXT AS event_date,
           e.start_time, e.end_time, e.location, e.responsible_name,
           e.competition_or_context, e.opponent_name,
           e.expected_athletes, e.confirmed_athletes, e.status, e.notes,
           e.created_by_user_id, e.created_at, e.updated_at
    FROM public.club_schedule_events e
    LEFT JOIN public.categories c ON c.id = e.category_id
    WHERE ${nextMatchConditions.join(' AND ')}
    ORDER BY e.event_date ASC, e.start_time ASC
    LIMIT 1
    `,
    nextMatchParams,
  );

  let nextOfficialMatch: ScheduleOverviewData['nextOfficialMatch'] = null;
  if (nextMatchRes.rows[0]) {
    const matchEvent = mapEventRow(nextMatchRes.rows[0]);
    const featuredConds: string[] = ['a.club_id = $1', 'a.is_active = TRUE'];
    const featuredParams: unknown[] = [params.clubId];
    if (matchEvent.categoryId) {
      featuredParams.push(matchEvent.categoryId);
      featuredConds.push(`a.primary_category_id = $${featuredParams.length}`);
    } else if (params.scopedCategoryIds.length > 0) {
      featuredParams.push(params.scopedCategoryIds);
      featuredConds.push(`a.primary_category_id = ANY($${featuredParams.length}::UUID[])`);
    }
    if (params.guardianUserId) {
      featuredParams.push(params.guardianUserId);
      featuredConds.push(
        `EXISTS (SELECT 1 FROM public.athlete_guardians ag WHERE ag.athlete_id = a.id AND ag.user_id = $${featuredParams.length})`,
      );
    }

    const featuredRes = await dbQuery<{
      id: string;
      full_name: string;
      shirt_name: string | null;
      jersey_number: number | null;
      primary_position: TacticalPosition;
      photo_storage_key: string | null;
      aptitude_status: AptitudeStatus | null;
    }>(
      `
      SELECT a.id, a.full_name, a.shirt_name, a.jersey_number, a.primary_position, a.photo_storage_key,
             an.aptitude_status
      FROM public.athletes a
      LEFT JOIN LATERAL (
        SELECT aptitude_status
        FROM public.athlete_anamnesis
        WHERE athlete_id = a.id
        ORDER BY evaluated_at DESC, created_at DESC
        LIMIT 1
      ) an ON TRUE
      WHERE ${featuredConds.join(' AND ')}
      ORDER BY a.is_followed DESC, (an.aptitude_status = 'apto') DESC NULLS LAST, a.jersey_number ASC NULLS LAST, a.full_name ASC
      LIMIT 3
      `,
      featuredParams,
    );

    nextOfficialMatch = {
      event: matchEvent,
      featuredAthletes: featuredRes.rows.map((r) => ({
        id: r.id,
        fullName: r.full_name,
        shirtName: r.shirt_name,
        jerseyNumber: r.jersey_number,
        primaryPosition: r.primary_position,
        photoStorageKey: r.photo_storage_key,
        aptitudeStatus: r.aptitude_status,
      })),
    };
  }

  // Pending / upcoming scheduled evaluations (upcoming from referenceDate OR pending in selected week)
  const evalParams: unknown[] = params.referenceDate
    ? [params.clubId, params.fromDate, params.toDate, params.referenceDate]
    : [params.clubId, params.fromDate, params.toDate];
  const evalRefExpr = params.referenceDate
    ? '$4::DATE'
    : "(NOW() AT TIME ZONE 'America/Sao_Paulo')::DATE";
  const evalConds: string[] = [
    'e.club_id = $1',
    "e.event_type = 'avaliacao'",
    `(e.event_date >= ${evalRefExpr} OR (e.event_date >= $2::DATE AND e.event_date <= $3::DATE))`,
    "e.status NOT IN ('cancelado', 'concluido')",
  ];
  if (params.scopedCategoryIds.length > 0) {
    evalParams.push(params.scopedCategoryIds);
    evalConds.push(`(e.category_id = ANY($${evalParams.length}::UUID[]) OR e.category_id IS NULL)`);
  }
  if (params.categoryId) {
    evalParams.push(params.categoryId);
    evalConds.push(`e.category_id = $${evalParams.length}`);
  }

  const upcomingEvalRes = await dbQuery<ScheduleEventRow>(
    `
    SELECT e.id, e.club_id, e.category_id, c.name AS category_name,
           e.event_type, e.subtype_label, e.title, e.event_date::TEXT AS event_date,
           e.start_time, e.end_time, e.location, e.responsible_name,
           e.competition_or_context, e.opponent_name,
           e.expected_athletes, e.confirmed_athletes, e.status, e.notes,
           e.created_by_user_id, e.created_at, e.updated_at
    FROM public.club_schedule_events e
    LEFT JOIN public.categories c ON c.id = e.category_id
    WHERE ${evalConds.join(' AND ')}
    ORDER BY e.event_date ASC, e.start_time ASC
    LIMIT 4
    `,
    evalParams,
  );

  // Real pending biometric/growth records projection (reusing existing v_athlete_growth_governance)
  const pendingConds: string[] = [
    'a.club_id = $1',
    'a.is_active = TRUE',
    '(gg.pending_date_records + gg.pending_weight_records + gg.pending_tanner_records + gg.pending_professional_records) > 0',
  ];
  const pendingParams: unknown[] = [params.clubId];
  if (params.scopedCategoryIds.length > 0) {
    pendingParams.push(params.scopedCategoryIds);
    pendingConds.push(`a.primary_category_id = ANY($${pendingParams.length}::UUID[])`);
  }
  if (params.categoryId) {
    pendingParams.push(params.categoryId);
    pendingConds.push(`a.primary_category_id = $${pendingParams.length}`);
  }
  if (params.guardianUserId) {
    pendingParams.push(params.guardianUserId);
    pendingConds.push(
      `EXISTS (SELECT 1 FROM public.athlete_guardians ag WHERE ag.athlete_id = a.id AND ag.user_id = $${pendingParams.length})`,
    );
  }

  const pendingRes = await dbQuery<{
    athlete_id: string;
    full_name: string;
    jersey_number: number | null;
    category_name: string | null;
    pending_date_records: number;
    pending_weight_records: number;
    pending_tanner_records: number;
    pending_professional_records: number;
  }>(
    `
    SELECT a.id AS athlete_id, a.full_name, a.jersey_number, c.name AS category_name,
           gg.pending_date_records::INT, gg.pending_weight_records::INT,
           gg.pending_tanner_records::INT, gg.pending_professional_records::INT
    FROM public.v_athlete_growth_governance gg
    JOIN public.athletes a ON a.id = gg.athlete_id
    LEFT JOIN public.categories c ON c.id = a.primary_category_id
    WHERE ${pendingConds.join(' AND ')}
    ORDER BY (gg.pending_date_records + gg.pending_weight_records + gg.pending_tanner_records + gg.pending_professional_records) DESC,
             a.full_name ASC
    LIMIT 4
    `,
    pendingParams,
  );

  const pendingBiometricAlerts: SchedulePendingBiometricAlert[] = pendingRes.rows.map((r) => {
    const parts: string[] = [];
    if (r.pending_date_records > 0) parts.push(`${r.pending_date_records} data(s)`);
    if (r.pending_weight_records > 0) parts.push(`${r.pending_weight_records} peso(s)`);
    if (r.pending_tanner_records > 0) parts.push(`${r.pending_tanner_records} Tanner`);
    if (r.pending_professional_records > 0) parts.push(`${r.pending_professional_records} resp.`);

    const total =
      r.pending_date_records +
      r.pending_weight_records +
      r.pending_tanner_records +
      r.pending_professional_records;

    return {
      athleteId: r.athlete_id,
      athleteName: r.full_name,
      jerseyNumber: r.jersey_number,
      categoryName: r.category_name,
      pendingFieldsCount: total,
      summaryLabel: `Pendência biométrica: ${parts.join(', ')}`,
    };
  });

  return {
    range: {
      fromDate: params.fromDate,
      toDate: params.toDate,
    },
    kpis: {
      treinosCount: Number(kpiRow?.treinos_count ?? 0),
      jogosCount: Number(kpiRow?.jogos_count ?? 0),
      avaliacoesCount: Number(kpiRow?.avaliacoes_count ?? 0),
      avgAttendancePct,
      totalConfirmedAthletes: confirmedSum,
      totalExpectedAthletes: expectedSum,
      activeAthletesCount: Number(activeAthletesRes.rows[0]?.cnt ?? 0),
    },
    events,
    nextOfficialMatch,
    upcomingEvaluations: upcomingEvalRes.rows.map(mapEventRow),
    pendingBiometricAlerts,
  };
}

export async function createScheduleEvent(input: {
  clubId: string;
  categoryId: string | null;
  eventType: ScheduleEventType;
  subtypeLabel?: string | null;
  title: string;
  eventDate: string;
  startTime: string;
  endTime?: string | null;
  location: string;
  responsibleName?: string | null;
  competitionOrContext?: string | null;
  opponentName?: string | null;
  expectedAthletes?: number | null;
  confirmedAthletes?: number | null;
  status: ScheduleEventStatus;
  notes?: string | null;
  createdByUserId: string | null;
}): Promise<ScheduleEventRecord> {
  await ensureScheduleTableReady();

  if (input.categoryId) {
    await assertCategoryBelongsToClub(input.clubId, input.categoryId);
  }

  const res = await dbQuery<{ id: string }>(
    `
    INSERT INTO public.club_schedule_events (
      club_id, category_id, event_type, subtype_label, title,
      event_date, start_time, end_time, location, responsible_name,
      competition_or_context, opponent_name, expected_athletes,
      confirmed_athletes, status, notes, created_by_user_id
    )
    VALUES ($1, $2, $3, $4, $5, $6::DATE, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
    RETURNING id
    `,
    [
      input.clubId,
      input.categoryId,
      input.eventType,
      input.subtypeLabel ?? null,
      input.title,
      input.eventDate,
      input.startTime,
      input.endTime ?? null,
      input.location,
      input.responsibleName ?? null,
      input.competitionOrContext ?? null,
      input.opponentName ?? null,
      input.expectedAthletes ?? null,
      input.confirmedAthletes ?? null,
      input.status,
      input.notes ?? null,
      input.createdByUserId,
    ],
  );

  const created = await findScheduleEventById(res.rows[0].id, input.clubId);
  if (!created) {
    throw new NotFoundError('Evento criado não encontrado.');
  }
  return created;
}

export async function updateScheduleEvent(
  eventId: string,
  clubId: string,
  patch: {
    categoryId?: string | null;
    eventType?: ScheduleEventType;
    subtypeLabel?: string | null;
    title?: string;
    eventDate?: string;
    startTime?: string;
    endTime?: string | null;
    location?: string;
    responsibleName?: string | null;
    competitionOrContext?: string | null;
    opponentName?: string | null;
    expectedAthletes?: number | null;
    confirmedAthletes?: number | null;
    status?: ScheduleEventStatus;
    notes?: string | null;
  },
): Promise<ScheduleEventRecord | null> {
  await ensureScheduleTableReady();

  const existing = await findScheduleEventById(eventId, clubId);
  if (!existing) return null;

  if (patch.categoryId) {
    await assertCategoryBelongsToClub(clubId, patch.categoryId);
  }

  const nextExpected =
    patch.expectedAthletes !== undefined ? patch.expectedAthletes : existing.expectedAthletes;
  const nextConfirmed =
    patch.confirmedAthletes !== undefined ? patch.confirmedAthletes : existing.confirmedAthletes;

  if (nextExpected != null && nextConfirmed != null && nextConfirmed > nextExpected) {
    throw new ValidationError(
      'Quantidade de atletas confirmados não pode superar o total previsto.',
    );
  }

  const sets: string[] = [];
  const params: unknown[] = [];

  const fieldMap: Array<[keyof typeof patch, string, string?]> = [
    ['categoryId', 'category_id'],
    ['eventType', 'event_type'],
    ['subtypeLabel', 'subtype_label'],
    ['title', 'title'],
    ['eventDate', 'event_date', '::DATE'],
    ['startTime', 'start_time'],
    ['endTime', 'end_time'],
    ['location', 'location'],
    ['responsibleName', 'responsible_name'],
    ['competitionOrContext', 'competition_or_context'],
    ['opponentName', 'opponent_name'],
    ['expectedAthletes', 'expected_athletes'],
    ['confirmedAthletes', 'confirmed_athletes'],
    ['status', 'status'],
    ['notes', 'notes'],
  ];

  for (const [key, col, cast = ''] of fieldMap) {
    if (patch[key] !== undefined) {
      params.push(patch[key]);
      sets.push(`${col} = $${params.length}${cast}`);
    }
  }

  if (sets.length === 0) return existing;

  params.push(eventId, clubId);
  await dbQuery(
    `UPDATE public.club_schedule_events SET ${sets.join(', ')} WHERE id = $${params.length - 1} AND club_id = $${params.length}`,
    params,
  );

  return findScheduleEventById(eventId, clubId);
}

export async function deleteScheduleEvent(eventId: string, clubId: string): Promise<boolean> {
  await ensureScheduleTableReady();
  const res = await dbQuery(
    `DELETE FROM public.club_schedule_events WHERE id = $1 AND club_id = $2`,
    [eventId, clubId],
  );
  return (res.rowCount ?? 0) > 0;
}
