import { dbQuery, withTransaction } from '../db/pool.ts';
import type {
  PhysicalPositionGroup,
  PhysicalSensorMode,
  PhysicalSessionType,
  PhysicalSourceFormat,
  TacticalPosition,
} from '../types/domain.ts';
import { PHYSICAL_POSITIONS } from '../types/domain.ts';
import { NotFoundError, ValidationError } from '../utils/errors.ts';

export type PhysicalMetricKey = 'mpm' | 'vmax' | 'hsr' | 'sprints' | 'hi';
export type PhysicalSemaphore = 'green' | 'yellow' | 'red' | 'gray';

export interface PhysicalPositionTarget {
  mpm: [number, number];
  vmax: [number, number];
  hsr: [number, number];
  sprints: [number, number];
  hi: [number, number];
}

export type PhysicalReferenceMatrix = Record<PhysicalPositionGroup, PhysicalPositionTarget>;

export interface PhysicalReferenceCategoryEntry {
  categoryKey: string;
  sprintThresholdKmh: number;
  matrix: PhysicalReferenceMatrix;
  isCustomized: boolean;
  updatedAt: string | null;
}

export interface PhysicalSessionRecord {
  id: string;
  clubId: string;
  athleteId: string;
  categoryId: string | null;
  categoryName: string | null;
  scheduleEventId: string | null;
  sessionDate: string;
  sessionLabel: string;
  sessionType: PhysicalSessionType;
  positionGroup: PhysicalPositionGroup;
  sensorMode: PhysicalSensorMode;
  hardwareLabel: string | null;
  sourceFormat: PhysicalSourceFormat;
  originalFilename: string | null;
  durationMinutes: number | null;
  totalDistanceM: number | null;
  metersPerMin: number;
  maxSpeedKmh: number;
  hsrP90M: number;
  sprintsP90: number;
  highIntensityPct: number | null;
  accelerationsP90: number | null;
  decelerationsP90: number | null;
  playerLoad: number | null;
  notes: string | null;
  createdAt: string;
}

export interface PhysicalSquadAthleteRow {
  athleteId: string;
  fullName: string;
  shirtName: string | null;
  jerseyNumber: number | null;
  photoStorageKey: string | null;
  categoryId: string | null;
  categoryName: string;
  categoryTierKey: string;
  primaryPosition: TacticalPosition;
  positionGroup: PhysicalPositionGroup;
  sessionsCount: number;
  latestSessionDate: string;
  latestSessionType: PhysicalSessionType;
  sensorMode: PhysicalSensorMode;
  metersPerMin: number;
  maxSpeedKmh: number;
  hsrP90M: number;
  sprintsP90: number;
  highIntensityPct: number | null;
  accelerationsP90: number | null;
  decelerationsP90: number | null;
  playerLoad: number | null;
  semaphores: {
    mpm: PhysicalSemaphore;
    vmax: PhysicalSemaphore;
    hsr: PhysicalSemaphore;
    sprints: PhysicalSemaphore;
    hi: PhysicalSemaphore;
    load: PhysicalSemaphore;
    overall: PhysicalSemaphore;
  };
}

export interface PhysicalSquadOverviewData {
  athletes: PhysicalSquadAthleteRow[];
  totalSessionsCount: number;
  athletesWithDataCount: number;
  sensor10HzCount: number;
  sensor1HzCount: number;
  references: Record<string, PhysicalReferenceCategoryEntry>;
}

export interface AthletePhysicalAnalysisData {
  athlete: {
    id: string;
    fullName: string;
    shirtName: string | null;
    jerseyNumber: number | null;
    photoStorageKey: string | null;
    categoryId: string | null;
    categoryName: string;
    categoryTierKey: string;
    primaryPosition: TacticalPosition;
    positionGroup: PhysicalPositionGroup;
  };
  sessionsCount: number;
  dominantSensorMode: PhysicalSensorMode;
  hardwareLabel: string;
  sprintThresholdKmh: number;
  target: PhysicalPositionTarget;
  kpis: {
    metersPerMin: number | null;
    maxSpeedKmh: number | null;
    hsrP90M: number | null;
    sprintsP90: number | null;
    highIntensityPct: number | null;
    accelerationsP90: number | null;
    decelerationsP90: number | null;
    playerLoad: number | null;
  };
  semaphores: {
    mpm: PhysicalSemaphore;
    vmax: PhysicalSemaphore;
    hsr: PhysicalSemaphore;
    sprints: PhysicalSemaphore;
    hi: PhysicalSemaphore;
    acc: PhysicalSemaphore;
    dec: PhysicalSemaphore;
    load: PhysicalSemaphore;
  };
  radarAxes: Array<{
    label: string;
    idealNormalized: number;
    athleteNormalized: number;
  }>;
  trendSessions: Array<{
    id: string;
    label: string;
    sessionDate: string;
    sessionType: PhysicalSessionType;
    sensorMode: PhysicalSensorMode;
    hsrP90M: number;
    metersPerMin: number;
    maxSpeedKmh: number;
  }>;
  sessions: PhysicalSessionRecord[];
}

export const BASE_PRO_REFERENCE_MATRIX: PhysicalReferenceMatrix = {
  Zagueiro: { mpm: [106, 98], vmax: [31.5, 29.8], hsr: [480, 390], sprints: [14, 10], hi: [8.5, 7.0] },
  Lateral: { mpm: [114, 105], vmax: [33.2, 31.4], hsr: [820, 690], sprints: [26, 20], hi: [12.0, 10.2] },
  Volante: { mpm: [118, 109], vmax: [31.0, 29.4], hsr: [740, 620], sprints: [20, 15], hi: [11.2, 9.5] },
  Meia: { mpm: [116, 107], vmax: [31.8, 30.0], hsr: [780, 650], sprints: [22, 17], hi: [11.5, 9.8] },
  Ponta: { mpm: [112, 103], vmax: [34.0, 32.0], hsr: [890, 740], sprints: [28, 22], hi: [12.8, 10.8] },
  Centroavante: { mpm: [104, 96], vmax: [32.6, 30.8], hsr: [620, 510], sprints: [21, 16], hi: [9.8, 8.2] },
};

const METRIC_DECIMALS: Record<PhysicalMetricKey, number> = {
  mpm: 0,
  vmax: 1,
  hsr: 0,
  sprints: 0,
  hi: 1,
};

export function scalePhysicalMatrix(
  source: PhysicalReferenceMatrix,
  factor: number,
): PhysicalReferenceMatrix {
  const result = {} as PhysicalReferenceMatrix;
  for (const pos of PHYSICAL_POSITIONS) {
    const row = source[pos];
    result[pos] = {
      mpm: [
        Number((row.mpm[0] * factor).toFixed(METRIC_DECIMALS.mpm)),
        Number((row.mpm[1] * factor).toFixed(METRIC_DECIMALS.mpm)),
      ],
      vmax: [
        Number((row.vmax[0] * factor).toFixed(METRIC_DECIMALS.vmax)),
        Number((row.vmax[1] * factor).toFixed(METRIC_DECIMALS.vmax)),
      ],
      hsr: [
        Number((row.hsr[0] * factor).toFixed(METRIC_DECIMALS.hsr)),
        Number((row.hsr[1] * factor).toFixed(METRIC_DECIMALS.hsr)),
      ],
      sprints: [
        Number((row.sprints[0] * factor).toFixed(METRIC_DECIMALS.sprints)),
        Number((row.sprints[1] * factor).toFixed(METRIC_DECIMALS.sprints)),
      ],
      hi: [
        Number((row.hi[0] * factor).toFixed(METRIC_DECIMALS.hi)),
        Number((row.hi[1] * factor).toFixed(METRIC_DECIMALS.hi)),
      ],
    };
  }
  return result;
}

export function mapTacticalToPhysicalPosition(pos: TacticalPosition): PhysicalPositionGroup {
  switch (pos) {
    case 'GK':
    case 'ZAG':
      return 'Zagueiro';
    case 'LD':
    case 'LE':
    case 'ALA':
      return 'Lateral';
    case 'VOL':
      return 'Volante';
    case 'MC':
    case 'MEI':
      return 'Meia';
    case 'MD':
    case 'ME':
    case 'PD':
    case 'PE':
      return 'Ponta';
    case 'CA':
    case 'SA':
      return 'Centroavante';
    default:
      return 'Meia';
  }
}

export function normalizeCategoryTierKey(categoryName: string | null | undefined): string {
  const raw = (categoryName ?? '').trim();
  if (!raw) return 'Profissional';
  const lower = raw.toLowerCase();
  if (lower.includes('prof') || lower.includes('principal') || lower.includes('adult')) {
    return 'Profissional';
  }
  const subMatch = lower.match(/sub[\s-]*(\d+)/) ?? lower.match(/\bu[\s-]*(\d+)\b/);
  if (subMatch) {
    const age = Number(subMatch[1]);
    if (age >= 19) return 'Sub-20';
    if (age >= 16) return 'Sub-17';
    if (age >= 14) return 'Sub-15';
    return `Sub-${age}`;
  }
  return raw;
}

function defaultFactorAndThreshold(categoryKey: string): { factor: number; threshold: number } {
  const lower = categoryKey.toLowerCase();
  if (lower === 'profissional') return { factor: 1.0, threshold: 25.2 };
  if (lower === 'sub-20') return { factor: 0.96, threshold: 24.5 };
  if (lower === 'sub-17') return { factor: 0.92, threshold: 23.5 };
  if (lower === 'sub-15') return { factor: 0.85, threshold: 22.0 };
  const subMatch = lower.match(/sub-(\d+)/);
  if (subMatch) {
    const age = Number(subMatch[1]);
    if (age >= 12) return { factor: 0.78, threshold: 20.5 };
    if (age >= 10) return { factor: 0.72, threshold: 19.0 };
    return { factor: 0.66, threshold: 18.0 };
  }
  return { factor: 0.92, threshold: 23.5 };
}

export function evalPhysicalMetric(
  matrix: PhysicalReferenceMatrix,
  positionGroup: PhysicalPositionGroup,
  key: PhysicalMetricKey,
  value: number | null | undefined,
): PhysicalSemaphore {
  if (value === null || value === undefined || Number.isNaN(value)) return 'gray';
  const pair = matrix[positionGroup]?.[key];
  if (!pair) return 'yellow';
  if (value >= pair[0]) return 'green';
  if (value >= pair[1]) return 'yellow';
  return 'red';
}

export function computeOverallSemaphore(
  matrix: PhysicalReferenceMatrix,
  positionGroup: PhysicalPositionGroup,
  metrics: { mpm: number; vmax: number; hsr: number; sprints: number },
): PhysicalSemaphore {
  const statuses = [
    evalPhysicalMetric(matrix, positionGroup, 'mpm', metrics.mpm),
    evalPhysicalMetric(matrix, positionGroup, 'vmax', metrics.vmax),
    evalPhysicalMetric(matrix, positionGroup, 'hsr', metrics.hsr),
    evalPhysicalMetric(matrix, positionGroup, 'sprints', metrics.sprints),
  ];
  if (statuses.filter((s) => s === 'red').length >= 2) return 'red';
  if (statuses.every((s) => s === 'green')) return 'green';
  return 'yellow';
}

let physicalTablesPromise: Promise<void> | null = null;

async function ensurePhysicalTablesReady(): Promise<void> {
  if (!physicalTablesPromise) {
    physicalTablesPromise = (async () => {
      await dbQuery(`
        CREATE TABLE IF NOT EXISTS public.physical_reference_matrices (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          club_id UUID NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
          category_key VARCHAR(60) NOT NULL,
          sprint_threshold_kmh NUMERIC(5,2) NOT NULL DEFAULT 25.2,
          matrix_json JSONB NOT NULL,
          updated_by_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          CONSTRAINT uq_physical_ref_club_cat UNIQUE (club_id, category_key),
          CONSTRAINT chk_physical_ref_cat_not_blank CHECK (length(btrim(category_key)) >= 2),
          CONSTRAINT chk_physical_ref_sprint_range CHECK (sprint_threshold_kmh >= 12 AND sprint_threshold_kmh <= 42)
        );
      `);
      await dbQuery(`
        CREATE TABLE IF NOT EXISTS public.physical_telemetry_sessions (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          club_id UUID NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
          athlete_id UUID NOT NULL REFERENCES public.athletes(id) ON DELETE CASCADE,
          category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
          schedule_event_id UUID REFERENCES public.club_schedule_events(id) ON DELETE SET NULL,
          session_date DATE NOT NULL,
          session_label VARCHAR(180) NOT NULL,
          session_type VARCHAR(40) NOT NULL,
          position_group VARCHAR(30) NOT NULL,
          sensor_mode VARCHAR(10) NOT NULL,
          hardware_label VARCHAR(80),
          source_format VARCHAR(15) NOT NULL,
          original_filename VARCHAR(255),
          duration_minutes NUMERIC(6,2),
          total_distance_m NUMERIC(10,2),
          meters_per_min NUMERIC(6,2) NOT NULL,
          max_speed_kmh NUMERIC(5,2) NOT NULL,
          hsr_p90_m NUMERIC(8,2) NOT NULL,
          sprints_p90 NUMERIC(6,2) NOT NULL,
          high_intensity_pct NUMERIC(5,2),
          accelerations_p90 NUMERIC(6,2),
          decelerations_p90 NUMERIC(6,2),
          player_load NUMERIC(8,2),
          notes TEXT,
          created_by_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
    })().catch((err) => {
      physicalTablesPromise = null;
      throw err;
    });
  }
  await physicalTablesPromise;
}

export async function getPhysicalReferencesForClub(
  clubId: string,
): Promise<{
  categoryOrder: string[];
  references: Record<string, PhysicalReferenceCategoryEntry>;
}> {
  await ensurePhysicalTablesReady();

  const [catsRes, savedRes] = await Promise.all([
    dbQuery<{ name: string }>(
      `SELECT name FROM public.categories WHERE club_id = $1 AND is_active = TRUE ORDER BY name ASC`,
      [clubId],
    ),
    dbQuery<{
      category_key: string;
      sprint_threshold_kmh: string | number;
      matrix_json: PhysicalReferenceMatrix;
      updated_at: Date;
    }>(
      `SELECT category_key, sprint_threshold_kmh, matrix_json, updated_at
       FROM public.physical_reference_matrices
       WHERE club_id = $1`,
      [clubId],
    ),
  ]);

  const keySet = new Set<string>(['Profissional', 'Sub-20', 'Sub-17', 'Sub-15']);
  for (const cat of catsRes.rows) {
    keySet.add(normalizeCategoryTierKey(cat.name));
  }
  for (const row of savedRes.rows) {
    keySet.add(row.category_key);
  }

  const savedMap = new Map(savedRes.rows.map((r) => [r.category_key, r]));
  const references: Record<string, PhysicalReferenceCategoryEntry> = {};

  const orderedKeys = Array.from(keySet).sort((a, b) => {
    const order = ['Profissional', 'Sub-20', 'Sub-17', 'Sub-15', 'Sub-13', 'Sub-11', 'Sub-9', 'Sub-7', 'Sub-6'];
    const ia = order.indexOf(a);
    const ib = order.indexOf(b);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.localeCompare(b, 'pt-BR');
  });

  for (const key of orderedKeys) {
    const saved = savedMap.get(key);
    if (saved) {
      references[key] = {
        categoryKey: key,
        sprintThresholdKmh: Number(saved.sprint_threshold_kmh),
        matrix: saved.matrix_json,
        isCustomized: true,
        updatedAt: saved.updated_at.toISOString(),
      };
    } else {
      const { factor, threshold } = defaultFactorAndThreshold(key);
      references[key] = {
        categoryKey: key,
        sprintThresholdKmh: threshold,
        matrix: scalePhysicalMatrix(BASE_PRO_REFERENCE_MATRIX, factor),
        isCustomized: false,
        updatedAt: null,
      };
    }
  }

  return { categoryOrder: orderedKeys, references };
}

export async function upsertPhysicalReferenceForClub(params: {
  clubId: string;
  categoryKey: string;
  sprintThresholdKmh: number;
  matrix: PhysicalReferenceMatrix;
  updatedByUserId: string;
}): Promise<PhysicalReferenceCategoryEntry> {
  await ensurePhysicalTablesReady();

  const res = await dbQuery<{
    category_key: string;
    sprint_threshold_kmh: string | number;
    matrix_json: PhysicalReferenceMatrix;
    updated_at: Date;
  }>(
    `INSERT INTO public.physical_reference_matrices (
       club_id, category_key, sprint_threshold_kmh, matrix_json, updated_by_user_id
     ) VALUES ($1, $2, $3, $4::jsonb, $5)
     ON CONFLICT (club_id, category_key)
     DO UPDATE SET
       sprint_threshold_kmh = EXCLUDED.sprint_threshold_kmh,
       matrix_json = EXCLUDED.matrix_json,
       updated_by_user_id = EXCLUDED.updated_by_user_id,
       updated_at = NOW()
     RETURNING category_key, sprint_threshold_kmh, matrix_json, updated_at`,
    [
      params.clubId,
      params.categoryKey.trim(),
      params.sprintThresholdKmh,
      JSON.stringify(params.matrix),
      params.updatedByUserId,
    ],
  );

  const row = res.rows[0];
  return {
    categoryKey: row.category_key,
    sprintThresholdKmh: Number(row.sprint_threshold_kmh),
    matrix: row.matrix_json,
    isCustomized: true,
    updatedAt: row.updated_at.toISOString(),
  };
}

export async function createPhysicalSessionsBatch(params: {
  clubId: string;
  createdByUserId: string;
  scopedCategoryIds: string[];
  sessions: Array<{
    athleteId: string;
    categoryId?: string | null;
    scheduleEventId?: string | null;
    sessionDate: string;
    sessionLabel: string;
    sessionType: PhysicalSessionType;
    positionGroup: PhysicalPositionGroup;
    sensorMode: PhysicalSensorMode;
    hardwareLabel?: string | null;
    sourceFormat: PhysicalSourceFormat;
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
    notes?: string | null;
  }>;
}): Promise<PhysicalSessionRecord[]> {
  await ensurePhysicalTablesReady();

  return withTransaction(async (client) => {
    const created: PhysicalSessionRecord[] = [];
    const athleteIds = Array.from(new Set(params.sessions.map((s) => s.athleteId)));

    const athletesRes = await client.query<{
      id: string;
      primary_category_id: string | null;
    }>(
      `SELECT id, primary_category_id
       FROM public.athletes
       WHERE club_id = $1 AND is_active = TRUE AND id = ANY($2::uuid[])`,
      [params.clubId, athleteIds],
    );

    const athleteCatMap = new Map(athletesRes.rows.map((a) => [a.id, a.primary_category_id]));
    for (const id of athleteIds) {
      if (!athleteCatMap.has(id)) {
        throw new NotFoundError('Um ou mais atletas informados não pertencem ao clube.', 'ATHLETE_NOT_FOUND');
      }
      const athCat = athleteCatMap.get(id);
      if (
        params.scopedCategoryIds.length > 0 &&
        athCat &&
        !params.scopedCategoryIds.includes(athCat)
      ) {
        throw new ValidationError('Atleta fora do escopo de categoria autorizado.');
      }
    }

    const eventIds = Array.from(
      new Set(params.sessions.map((s) => s.scheduleEventId).filter((v): v is string => Boolean(v))),
    );
    const validEvents = new Set<string>();
    if (eventIds.length > 0) {
      const evRes = await client.query<{ id: string }>(
        `SELECT id FROM public.club_schedule_events WHERE club_id = $1 AND id = ANY($2::uuid[])`,
        [params.clubId, eventIds],
      );
      evRes.rows.forEach((r) => validEvents.add(r.id));
    }

    for (const s of params.sessions) {
      const resolvedCategoryId = s.categoryId ?? athleteCatMap.get(s.athleteId) ?? null;
      const resolvedEventId =
        s.scheduleEventId && validEvents.has(s.scheduleEventId) ? s.scheduleEventId : null;

      // 1Hz sensors do not measure triaxial accelerometer metrics reliably
      const accel = s.sensorMode === '10hz' ? (s.accelerationsP90 ?? null) : null;
      const decel = s.sensorMode === '10hz' ? (s.decelerationsP90 ?? null) : null;
      const load = s.sensorMode === '10hz' ? (s.playerLoad ?? null) : null;

      const ins = await client.query<{
        id: string;
        club_id: string;
        athlete_id: string;
        category_id: string | null;
        schedule_event_id: string | null;
        session_date: Date | string;
        session_label: string;
        session_type: PhysicalSessionType;
        position_group: PhysicalPositionGroup;
        sensor_mode: PhysicalSensorMode;
        hardware_label: string | null;
        source_format: PhysicalSourceFormat;
        original_filename: string | null;
        duration_minutes: string | null;
        total_distance_m: string | null;
        meters_per_min: string;
        max_speed_kmh: string;
        hsr_p90_m: string;
        sprints_p90: string;
        high_intensity_pct: string | null;
        accelerations_p90: string | null;
        decelerations_p90: string | null;
        player_load: string | null;
        notes: string | null;
        created_at: Date;
      }>(
        `INSERT INTO public.physical_telemetry_sessions (
           club_id, athlete_id, category_id, schedule_event_id,
           session_date, session_label, session_type, position_group,
           sensor_mode, hardware_label, source_format, original_filename,
           duration_minutes, total_distance_m, meters_per_min, max_speed_kmh,
           hsr_p90_m, sprints_p90, high_intensity_pct,
           accelerations_p90, decelerations_p90, player_load, notes, created_by_user_id
         ) VALUES (
           $1, $2, $3, $4,
           $5::date, $6, $7, $8,
           $9, $10, $11, $12,
           $13, $14, $15, $16,
           $17, $18, $19,
           $20, $21, $22, $23, $24
         )
         RETURNING *`,
        [
          params.clubId,
          s.athleteId,
          resolvedCategoryId,
          resolvedEventId,
          s.sessionDate,
          s.sessionLabel.trim(),
          s.sessionType,
          s.positionGroup,
          s.sensorMode,
          s.hardwareLabel?.trim() || (s.sensorMode === '10hz' ? 'GPS 10Hz • Planilha' : 'GPS 1Hz • .FIT'),
          s.sourceFormat,
          s.originalFilename ?? null,
          s.durationMinutes ?? null,
          s.totalDistanceM ?? null,
          s.metersPerMin,
          s.maxSpeedKmh,
          s.hsrP90M,
          s.sprintsP90,
          s.highIntensityPct ?? null,
          accel,
          decel,
          load,
          s.notes ?? null,
          params.createdByUserId,
        ],
      );

      const r = ins.rows[0];
      created.push({
        id: r.id,
        clubId: r.club_id,
        athleteId: r.athlete_id,
        categoryId: r.category_id,
        categoryName: null,
        scheduleEventId: r.schedule_event_id,
        sessionDate:
          r.session_date instanceof Date
            ? r.session_date.toISOString().slice(0, 10)
            : String(r.session_date).slice(0, 10),
        sessionLabel: r.session_label,
        sessionType: r.session_type,
        positionGroup: r.position_group,
        sensorMode: r.sensor_mode,
        hardwareLabel: r.hardware_label,
        sourceFormat: r.source_format,
        originalFilename: r.original_filename,
        durationMinutes: r.duration_minutes !== null ? Number(r.duration_minutes) : null,
        totalDistanceM: r.total_distance_m !== null ? Number(r.total_distance_m) : null,
        metersPerMin: Number(r.meters_per_min),
        maxSpeedKmh: Number(r.max_speed_kmh),
        hsrP90M: Number(r.hsr_p90_m),
        sprintsP90: Number(r.sprints_p90),
        highIntensityPct: r.high_intensity_pct !== null ? Number(r.high_intensity_pct) : null,
        accelerationsP90: r.accelerations_p90 !== null ? Number(r.accelerations_p90) : null,
        decelerationsP90: r.decelerations_p90 !== null ? Number(r.decelerations_p90) : null,
        playerLoad: r.player_load !== null ? Number(r.player_load) : null,
        notes: r.notes,
        createdAt: r.created_at.toISOString(),
      });
    }

    return created;
  });
}

export async function deletePhysicalSession(
  clubId: string,
  sessionId: string,
  scopedCategoryIds: string[],
): Promise<{ id: string; athleteId: string }> {
  await ensurePhysicalTablesReady();

  const existing = await dbQuery<{
    id: string;
    athlete_id: string;
    category_id: string | null;
  }>(
    `SELECT id, athlete_id, category_id
     FROM public.physical_telemetry_sessions
     WHERE id = $1 AND club_id = $2`,
    [sessionId, clubId],
  );

  if (existing.rows.length === 0) {
    throw new NotFoundError('Sessão física GPS não encontrada.');
  }

  const row = existing.rows[0];
  if (
    scopedCategoryIds.length > 0 &&
    row.category_id &&
    !scopedCategoryIds.includes(row.category_id)
  ) {
    throw new ValidationError('Sessão fora do escopo de categoria autorizado.');
  }

  await dbQuery(`DELETE FROM public.physical_telemetry_sessions WHERE id = $1 AND club_id = $2`, [
    sessionId,
    clubId,
  ]);

  return { id: row.id, athleteId: row.athlete_id };
}

export async function getPhysicalSquadOverview(
  clubId: string,
  options: {
    categoryId?: string;
    positionGroup?: PhysicalPositionGroup;
    sessionType?: PhysicalSessionType;
    scopedCategoryIds: string[];
    guardianUserId?: string;
  },
): Promise<PhysicalSquadOverviewData> {
  await ensurePhysicalTablesReady();

  const { references } = await getPhysicalReferencesForClub(clubId);

  const values: unknown[] = [clubId];
  const conditions: string[] = ['s.club_id = $1', 'a.is_active = TRUE'];

  if (options.categoryId) {
    values.push(options.categoryId);
    conditions.push(`COALESCE(s.category_id, a.primary_category_id) = $${values.length}`);
  }
  if (options.scopedCategoryIds.length > 0) {
    values.push(options.scopedCategoryIds);
    conditions.push(
      `(COALESCE(s.category_id, a.primary_category_id) IS NULL OR COALESCE(s.category_id, a.primary_category_id) = ANY($${values.length}::uuid[]))`,
    );
  }
  if (options.guardianUserId) {
    values.push(options.guardianUserId);
    conditions.push(
      `EXISTS (SELECT 1 FROM public.guardians g WHERE g.athlete_id = a.id AND g.user_id = $${values.length})`,
    );
  }
  if (options.positionGroup) {
    values.push(options.positionGroup);
    conditions.push(`s.position_group = $${values.length}`);
  }
  if (options.sessionType) {
    values.push(options.sessionType);
    conditions.push(`s.session_type = $${values.length}`);
  }

  const rowsRes = await dbQuery<{
    athlete_id: string;
    full_name: string;
    shirt_name: string | null;
    jersey_number: number | null;
    photo_storage_key: string | null;
    category_id: string | null;
    category_name: string | null;
    primary_position: TacticalPosition;
    position_group: PhysicalPositionGroup;
    session_date: Date | string;
    session_type: PhysicalSessionType;
    sensor_mode: PhysicalSensorMode;
    meters_per_min: string;
    max_speed_kmh: string;
    hsr_p90_m: string;
    sprints_p90: string;
    high_intensity_pct: string | null;
    accelerations_p90: string | null;
    decelerations_p90: string | null;
    player_load: string | null;
  }>(
    `SELECT
       a.id AS athlete_id,
       a.full_name,
       a.shirt_name,
       a.jersey_number,
       a.photo_storage_key,
       COALESCE(s.category_id, a.primary_category_id) AS category_id,
       c.name AS category_name,
       a.primary_position,
       s.position_group,
       s.session_date,
       s.session_type,
       s.sensor_mode,
       s.meters_per_min,
       s.max_speed_kmh,
       s.hsr_p90_m,
       s.sprints_p90,
       s.high_intensity_pct,
       s.accelerations_p90,
       s.decelerations_p90,
       s.player_load
     FROM public.physical_telemetry_sessions s
     INNER JOIN public.athletes a ON a.id = s.athlete_id
     LEFT JOIN public.categories c ON c.id = COALESCE(s.category_id, a.primary_category_id)
     WHERE ${conditions.join(' AND ')}
     ORDER BY s.session_date DESC, s.created_at DESC`,
    values,
  );

  // Aggregate per athlete (latest up to 10 sessions)
  const grouped = new Map<string, typeof rowsRes.rows>();
  for (const r of rowsRes.rows) {
    const arr = grouped.get(r.athlete_id) ?? [];
    arr.push(r);
    grouped.set(r.athlete_id, arr);
  }

  const athletes: PhysicalSquadAthleteRow[] = [];
  let sensor10HzCount = 0;
  let sensor1HzCount = 0;

  for (const [, list] of grouped) {
    const latest = list[0];
    const recent = list.slice(0, 10);
    const n = recent.length;

    const avg = (nums: number[]) =>
      nums.length > 0 ? nums.reduce((acc, v) => acc + v, 0) / nums.length : 0;

    const metersPerMin = Number(avg(recent.map((x) => Number(x.meters_per_min))).toFixed(1));
    const maxSpeedKmh = Number(
      Math.max(...recent.map((x) => Number(x.max_speed_kmh))).toFixed(1),
    );
    const hsrP90M = Number(avg(recent.map((x) => Number(x.hsr_p90_m))).toFixed(0));
    const sprintsP90 = Number(avg(recent.map((x) => Number(x.sprints_p90))).toFixed(1));

    const hiVals = recent
      .map((x) => (x.high_intensity_pct !== null ? Number(x.high_intensity_pct) : null))
      .filter((v): v is number => v !== null);
    const highIntensityPct =
      hiVals.length > 0 ? Number(avg(hiVals).toFixed(1)) : null;

    const accVals = recent
      .map((x) => (x.accelerations_p90 !== null ? Number(x.accelerations_p90) : null))
      .filter((v): v is number => v !== null);
    const decVals = recent
      .map((x) => (x.decelerations_p90 !== null ? Number(x.decelerations_p90) : null))
      .filter((v): v is number => v !== null);
    const loadVals = recent
      .map((x) => (x.player_load !== null ? Number(x.player_load) : null))
      .filter((v): v is number => v !== null);

    const sensorMode: PhysicalSensorMode = loadVals.length > 0 || accVals.length > 0 ? '10hz' : '1hz';
    if (sensorMode === '10hz') sensor10HzCount += 1;
    else sensor1HzCount += 1;

    const accelerationsP90 =
      accVals.length > 0 ? Number(avg(accVals).toFixed(1)) : null;
    const decelerationsP90 =
      decVals.length > 0 ? Number(avg(decVals).toFixed(1)) : null;
    const playerLoad =
      loadVals.length > 0 ? Number(avg(loadVals).toFixed(0)) : null;

    const categoryName = latest.category_name ?? 'Profissional';
    const categoryTierKey = normalizeCategoryTierKey(categoryName);
    const refEntry = references[categoryTierKey] ?? references['Profissional'];
    const matrix = refEntry.matrix;
    const pos = latest.position_group;

    const semaphores = {
      mpm: evalPhysicalMetric(matrix, pos, 'mpm', metersPerMin),
      vmax: evalPhysicalMetric(matrix, pos, 'vmax', maxSpeedKmh),
      hsr: evalPhysicalMetric(matrix, pos, 'hsr', hsrP90M),
      sprints: evalPhysicalMetric(matrix, pos, 'sprints', sprintsP90),
      hi: evalPhysicalMetric(matrix, pos, 'hi', highIntensityPct),
      load: (playerLoad === null
        ? 'gray'
        : playerLoad >= 490
          ? 'green'
          : playerLoad >= 400
            ? 'yellow'
            : 'red') as PhysicalSemaphore,
      overall: computeOverallSemaphore(matrix, pos, {
        mpm: metersPerMin,
        vmax: maxSpeedKmh,
        hsr: hsrP90M,
        sprints: sprintsP90,
      }),
    };

    athletes.push({
      athleteId: latest.athlete_id,
      fullName: latest.full_name,
      shirtName: latest.shirt_name,
      jerseyNumber: latest.jersey_number,
      photoStorageKey: latest.photo_storage_key,
      categoryId: latest.category_id,
      categoryName,
      categoryTierKey,
      primaryPosition: latest.primary_position,
      positionGroup: pos,
      sessionsCount: n,
      latestSessionDate:
        latest.session_date instanceof Date
          ? latest.session_date.toISOString().slice(0, 10)
          : String(latest.session_date).slice(0, 10),
      latestSessionType: latest.session_type,
      sensorMode,
      metersPerMin,
      maxSpeedKmh,
      hsrP90M,
      sprintsP90,
      highIntensityPct,
      accelerationsP90,
      decelerationsP90,
      playerLoad,
      semaphores,
    });
  }

  return {
    athletes,
    totalSessionsCount: rowsRes.rows.length,
    athletesWithDataCount: athletes.length,
    sensor10HzCount,
    sensor1HzCount,
    references,
  };
}

export async function getAthletePhysicalAnalysis(
  clubId: string,
  athleteId: string,
  options: { sessionType?: PhysicalSessionType; limit?: number },
): Promise<AthletePhysicalAnalysisData> {
  await ensurePhysicalTablesReady();

  const athRes = await dbQuery<{
    id: string;
    full_name: string;
    shirt_name: string | null;
    jersey_number: number | null;
    photo_storage_key: string | null;
    primary_category_id: string | null;
    category_name: string | null;
    primary_position: TacticalPosition;
  }>(
    `SELECT a.id, a.full_name, a.shirt_name, a.jersey_number, a.photo_storage_key,
            a.primary_category_id, c.name AS category_name, a.primary_position
     FROM public.athletes a
     LEFT JOIN public.categories c ON c.id = a.primary_category_id
     WHERE a.id = $1 AND a.club_id = $2 AND a.is_active = TRUE`,
    [athleteId, clubId],
  );

  if (athRes.rows.length === 0) {
    throw new NotFoundError('Atleta não encontrado no clube.');
  }

  const ath = athRes.rows[0];
  const categoryName = ath.category_name ?? 'Profissional';
  const categoryTierKey = normalizeCategoryTierKey(categoryName);
  const { references } = await getPhysicalReferencesForClub(clubId);
  const refEntry = references[categoryTierKey] ?? references['Profissional'];

  const paramsList: unknown[] = [clubId, athleteId];
  let typeClause = '';
  if (options.sessionType) {
    paramsList.push(options.sessionType);
    typeClause = `AND s.session_type = $${paramsList.length}`;
  }

  const limit = options.limit ?? 20;
  paramsList.push(limit);

  const sessRes = await dbQuery<{
    id: string;
    club_id: string;
    athlete_id: string;
    category_id: string | null;
    category_name: string | null;
    schedule_event_id: string | null;
    session_date: Date | string;
    session_label: string;
    session_type: PhysicalSessionType;
    position_group: PhysicalPositionGroup;
    sensor_mode: PhysicalSensorMode;
    hardware_label: string | null;
    source_format: PhysicalSourceFormat;
    original_filename: string | null;
    duration_minutes: string | null;
    total_distance_m: string | null;
    meters_per_min: string;
    max_speed_kmh: string;
    hsr_p90_m: string;
    sprints_p90: string;
    high_intensity_pct: string | null;
    accelerations_p90: string | null;
    decelerations_p90: string | null;
    player_load: string | null;
    notes: string | null;
    created_at: Date;
  }>(
    `SELECT s.*, c.name AS category_name
     FROM public.physical_telemetry_sessions s
     LEFT JOIN public.categories c ON c.id = s.category_id
     WHERE s.club_id = $1 AND s.athlete_id = $2 ${typeClause}
     ORDER BY s.session_date DESC, s.created_at DESC
     LIMIT $${paramsList.length}`,
    paramsList,
  );

  const sessions: PhysicalSessionRecord[] = sessRes.rows.map((r) => ({
    id: r.id,
    clubId: r.club_id,
    athleteId: r.athlete_id,
    categoryId: r.category_id,
    categoryName: r.category_name,
    scheduleEventId: r.schedule_event_id,
    sessionDate:
      r.session_date instanceof Date
        ? r.session_date.toISOString().slice(0, 10)
        : String(r.session_date).slice(0, 10),
    sessionLabel: r.session_label,
    sessionType: r.session_type,
    positionGroup: r.position_group,
    sensorMode: r.sensor_mode,
    hardwareLabel: r.hardware_label,
    sourceFormat: r.source_format,
    originalFilename: r.original_filename,
    durationMinutes: r.duration_minutes !== null ? Number(r.duration_minutes) : null,
    totalDistanceM: r.total_distance_m !== null ? Number(r.total_distance_m) : null,
    metersPerMin: Number(r.meters_per_min),
    maxSpeedKmh: Number(r.max_speed_kmh),
    hsrP90M: Number(r.hsr_p90_m),
    sprintsP90: Number(r.sprints_p90),
    highIntensityPct: r.high_intensity_pct !== null ? Number(r.high_intensity_pct) : null,
    accelerationsP90: r.accelerations_p90 !== null ? Number(r.accelerations_p90) : null,
    decelerationsP90: r.decelerations_p90 !== null ? Number(r.decelerations_p90) : null,
    playerLoad: r.player_load !== null ? Number(r.player_load) : null,
    notes: r.notes,
    createdAt: r.created_at.toISOString(),
  }));

  const positionGroup = sessions[0]?.positionGroup ?? mapTacticalToPhysicalPosition(ath.primary_position);
  const target = refEntry.matrix[positionGroup];
  const recent10 = sessions.slice(0, 10);

  const avgOrNull = (arr: number[], decimals: number): number | null =>
    arr.length > 0 ? Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(decimals)) : null;

  const metersPerMin = avgOrNull(recent10.map((s) => s.metersPerMin), 1);
  const maxSpeedKmh =
    recent10.length > 0 ? Number(Math.max(...recent10.map((s) => s.maxSpeedKmh)).toFixed(1)) : null;
  const hsrP90M = avgOrNull(recent10.map((s) => s.hsrP90M), 0);
  const sprintsP90 = avgOrNull(recent10.map((s) => s.sprintsP90), 1);
  const highIntensityPct = avgOrNull(
    recent10.map((s) => s.highIntensityPct).filter((v): v is number => v !== null),
    1,
  );
  const accelerationsP90 = avgOrNull(
    recent10.map((s) => s.accelerationsP90).filter((v): v is number => v !== null),
    1,
  );
  const decelerationsP90 = avgOrNull(
    recent10.map((s) => s.decelerationsP90).filter((v): v is number => v !== null),
    1,
  );
  const playerLoad = avgOrNull(
    recent10.map((s) => s.playerLoad).filter((v): v is number => v !== null),
    0,
  );

  const has10Hz = accelerationsP90 !== null || decelerationsP90 !== null || playerLoad !== null;
  const dominantSensorMode: PhysicalSensorMode = has10Hz ? '10hz' : '1hz';
  const hardwareLabel =
    sessions[0]?.hardwareLabel ?? (has10Hz ? 'GPS 10Hz • Pro' : 'GPS 1Hz • .FIT');

  const matrix = refEntry.matrix;
  const semaphores = {
    mpm: evalPhysicalMetric(matrix, positionGroup, 'mpm', metersPerMin),
    vmax: evalPhysicalMetric(matrix, positionGroup, 'vmax', maxSpeedKmh),
    hsr: evalPhysicalMetric(matrix, positionGroup, 'hsr', hsrP90M),
    sprints: evalPhysicalMetric(matrix, positionGroup, 'sprints', sprintsP90),
    hi: evalPhysicalMetric(matrix, positionGroup, 'hi', highIntensityPct),
    acc: (accelerationsP90 === null ? 'gray' : accelerationsP90 >= 32 ? 'green' : accelerationsP90 >= 25 ? 'yellow' : 'red') as PhysicalSemaphore,
    dec: (decelerationsP90 === null ? 'gray' : decelerationsP90 >= 28 ? 'green' : decelerationsP90 >= 22 ? 'yellow' : 'red') as PhysicalSemaphore,
    load: (playerLoad === null ? 'gray' : playerLoad >= 490 ? 'green' : playerLoad >= 400 ? 'yellow' : 'red') as PhysicalSemaphore,
  };

  // Normalize radar values relative to ideal target (0.85 represents ideal 100%, capped [0.15, 1.0])
  const norm = (val: number | null, ideal: number): number => {
    if (val === null || ideal <= 0) return 0;
    return Number(Math.min(1.0, Math.max(0.15, (val / ideal) * 0.85)).toFixed(2));
  };

  const radarAxes: AthletePhysicalAnalysisData['radarAxes'] = [
    { label: 'Metros/Min', idealNormalized: 0.85, athleteNormalized: norm(metersPerMin, target.mpm[0]) },
    { label: 'Vel. Máx', idealNormalized: 0.85, athleteNormalized: norm(maxSpeedKmh, target.vmax[0]) },
    { label: 'HSR p90', idealNormalized: 0.85, athleteNormalized: norm(hsrP90M, target.hsr[0]) },
    { label: 'Sprints p90', idealNormalized: 0.85, athleteNormalized: norm(sprintsP90, target.sprints[0]) },
    { label: '% Alta Int.', idealNormalized: 0.85, athleteNormalized: norm(highIntensityPct, target.hi[0]) },
  ];

  if (dominantSensorMode === '10hz') {
    radarAxes.push(
      { label: 'Acelerações', idealNormalized: 0.85, athleteNormalized: norm(accelerationsP90, 35) },
      { label: 'Desacel.', idealNormalized: 0.85, athleteNormalized: norm(decelerationsP90, 32) },
      { label: 'Player Load', idealNormalized: 0.85, athleteNormalized: norm(playerLoad, 490) },
    );
  }

  const trendSessions = recent10
    .slice()
    .reverse()
    .map((s) => ({
      id: s.id,
      label: s.sessionLabel,
      sessionDate: s.sessionDate,
      sessionType: s.sessionType,
      sensorMode: s.sensorMode,
      hsrP90M: s.hsrP90M,
      metersPerMin: s.metersPerMin,
      maxSpeedKmh: s.maxSpeedKmh,
    }));

  return {
    athlete: {
      id: ath.id,
      fullName: ath.full_name,
      shirtName: ath.shirt_name,
      jerseyNumber: ath.jersey_number,
      photoStorageKey: ath.photo_storage_key,
      categoryId: ath.primary_category_id,
      categoryName,
      categoryTierKey,
      primaryPosition: ath.primary_position,
      positionGroup,
    },
    sessionsCount: sessions.length,
    dominantSensorMode,
    hardwareLabel,
    sprintThresholdKmh: refEntry.sprintThresholdKmh,
    target,
    kpis: {
      metersPerMin,
      maxSpeedKmh,
      hsrP90M,
      sprintsP90,
      highIntensityPct,
      accelerationsP90,
      decelerationsP90,
      playerLoad,
    },
    semaphores,
    radarAxes,
    trendSessions,
    sessions,
  };
}
