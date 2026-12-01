import { dbQuery } from '../db/pool.ts';
import type { AptitudeStatus, InjuryDischargeStatus } from '../types/domain.ts';
import { buildPaginatedResult, type PaginatedResult, type PaginationParams } from '../utils/pagination.ts';

export interface AnamnesisRecord {
  id: string;
  athleteId: string;
  clubId: string;
  evaluatedAt: string;
  aptitudeStatus: AptitudeStatus;
  aptitudeNotes: string | null;
  cardiacErgometricCleared: boolean;
  ecgEchoDate: string | null;
  ecgEchoSummary: string | null;
  familyHistory: string | null;
  priorSurgeries: string | null;
  allergies: string | null;
  currentComplaints: string | null;
  preventionPhysioPlan: string | null;
  avgSleepHours: number | null;
  sleepQualityPct: number | null;
  schoolTrainingRoutine: string | null;
  dailyHydrationLiters: number | null;
  recoveryProtocol: string | null;
  evaluatedByUserId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReadinessProjection {
  athleteId: string;
  aptitudeStatus: AptitudeStatus | null;
  evaluatedAt: string | null;
  cardiacErgometricCleared: boolean | null;
  activeInjuriesCount: number;
}

export interface InjuryRecord {
  id: string;
  athleteId: string;
  anamnesisId: string | null;
  clubId: string;
  injuryDescription: string;
  anatomicalRegion: string | null;
  injuryDate: string;
  daysOut: number;
  dischargeStatus: InjuryDischargeStatus;
  dischargeDate: string | null;
  clinicalNotes: string | null;
  createdAt: string;
  updatedAt: string;
}

export async function listAnamnesis(
  athleteId: string,
  clubId: string,
  pagination: PaginationParams,
): Promise<PaginatedResult<AnamnesisRecord>> {
  const countRes = await dbQuery<{ total: string }>(
    `SELECT COUNT(*)::TEXT AS total FROM public.athlete_anamnesis WHERE athlete_id = $1 AND club_id = $2`,
    [athleteId, clubId],
  );
  const total = Number(countRes.rows[0]?.total ?? 0);

  const res = await dbQuery<{
    id: string;
    athlete_id: string;
    club_id: string;
    evaluated_at: Date;
    aptitude_status: AptitudeStatus;
    aptitude_notes: string | null;
    cardiac_ergometric_cleared: boolean;
    ecg_echo_date: Date | null;
    ecg_echo_summary: string | null;
    family_history: string | null;
    prior_surgeries: string | null;
    allergies: string | null;
    current_complaints: string | null;
    prevention_physio_plan: string | null;
    avg_sleep_hours: string | null;
    sleep_quality_pct: number | null;
    school_training_routine: string | null;
    daily_hydration_liters: string | null;
    recovery_protocol: string | null;
    evaluated_by_user_id: string | null;
    created_at: Date;
    updated_at: Date;
  }>(
    `
    SELECT
      id, athlete_id, club_id, evaluated_at, aptitude_status, aptitude_notes,
      cardiac_ergometric_cleared, ecg_echo_date, ecg_echo_summary, family_history,
      prior_surgeries, allergies, current_complaints, prevention_physio_plan,
      avg_sleep_hours::TEXT, sleep_quality_pct, school_training_routine,
      daily_hydration_liters::TEXT, recovery_protocol, evaluated_by_user_id,
      created_at, updated_at
    FROM public.athlete_anamnesis
    WHERE athlete_id = $1 AND club_id = $2
    ORDER BY evaluated_at DESC, created_at DESC
    LIMIT $3 OFFSET $4
    `,
    [athleteId, clubId, pagination.limit, pagination.offset],
  );

  const data: AnamnesisRecord[] = res.rows.map((r) => ({
    id: r.id,
    athleteId: r.athlete_id,
    clubId: r.club_id,
    evaluatedAt: r.evaluated_at.toISOString().slice(0, 10),
    aptitudeStatus: r.aptitude_status,
    aptitudeNotes: r.aptitude_notes,
    cardiacErgometricCleared: r.cardiac_ergometric_cleared,
    ecgEchoDate: r.ecg_echo_date ? r.ecg_echo_date.toISOString().slice(0, 10) : null,
    ecgEchoSummary: r.ecg_echo_summary,
    familyHistory: r.family_history,
    priorSurgeries: r.prior_surgeries,
    allergies: r.allergies,
    currentComplaints: r.current_complaints,
    preventionPhysioPlan: r.prevention_physio_plan,
    avgSleepHours: r.avg_sleep_hours !== null ? Number(r.avg_sleep_hours) : null,
    sleepQualityPct: r.sleep_quality_pct,
    schoolTrainingRoutine: r.school_training_routine,
    dailyHydrationLiters: r.daily_hydration_liters !== null ? Number(r.daily_hydration_liters) : null,
    recoveryProtocol: r.recovery_protocol,
    evaluatedByUserId: r.evaluated_by_user_id,
    createdAt: r.created_at.toISOString(),
    updatedAt: r.updated_at.toISOString(),
  }));

  return buildPaginatedResult(data, total, pagination);
}

export async function getNonClinicalReadiness(
  athleteId: string,
  clubId: string,
): Promise<ReadinessProjection> {
  const [anamRes, injuryRes] = await Promise.all([
    dbQuery<{
      aptitude_status: AptitudeStatus;
      evaluated_at: Date;
      cardiac_ergometric_cleared: boolean;
    }>(
      `
      SELECT aptitude_status, evaluated_at, cardiac_ergometric_cleared
      FROM public.athlete_anamnesis
      WHERE athlete_id = $1 AND club_id = $2
      ORDER BY evaluated_at DESC, created_at DESC
      LIMIT 1
      `,
      [athleteId, clubId],
    ),
    dbQuery<{ active_count: string }>(
      `
      SELECT COUNT(*)::TEXT AS active_count
      FROM public.athlete_injuries
      WHERE athlete_id = $1 AND club_id = $2 AND discharge_status <> 'alta'
      `,
      [athleteId, clubId],
    ),
  ]);

  const latest = anamRes.rows[0];
  return {
    athleteId,
    aptitudeStatus: latest?.aptitude_status ?? null,
    evaluatedAt: latest ? latest.evaluated_at.toISOString().slice(0, 10) : null,
    cardiacErgometricCleared: latest ? latest.cardiac_ergometric_cleared : null,
    activeInjuriesCount: Number(injuryRes.rows[0]?.active_count ?? 0),
  };
}

export async function createAnamnesis(input: {
  athleteId: string;
  clubId: string;
  evaluatedAt: string;
  aptitudeStatus: AptitudeStatus;
  aptitudeNotes?: string | null;
  cardiacErgometricCleared?: boolean;
  ecgEchoDate?: string | null;
  ecgEchoSummary?: string | null;
  familyHistory?: string | null;
  priorSurgeries?: string | null;
  allergies?: string | null;
  currentComplaints?: string | null;
  preventionPhysioPlan?: string | null;
  avgSleepHours?: number | null;
  sleepQualityPct?: number | null;
  schoolTrainingRoutine?: string | null;
  dailyHydrationLiters?: number | null;
  recoveryProtocol?: string | null;
  evaluatedByUserId: string;
}): Promise<{ id: string }> {
  const res = await dbQuery<{ id: string }>(
    `
    INSERT INTO public.athlete_anamnesis (
      athlete_id, club_id, evaluated_at, aptitude_status, aptitude_notes,
      cardiac_ergometric_cleared, ecg_echo_date, ecg_echo_summary, family_history,
      prior_surgeries, allergies, current_complaints, prevention_physio_plan,
      avg_sleep_hours, sleep_quality_pct, school_training_routine,
      daily_hydration_liters, recovery_protocol, evaluated_by_user_id
    )
    VALUES (
      $1, $2, $3::DATE, $4::public.aptitude_status, $5,
      $6, $7::DATE, $8, $9,
      $10, $11, $12, $13,
      $14, $15, $16,
      $17, $18, $19
    )
    RETURNING id
    `,
    [
      input.athleteId,
      input.clubId,
      input.evaluatedAt,
      input.aptitudeStatus,
      input.aptitudeNotes ?? null,
      input.cardiacErgometricCleared ?? false,
      input.ecgEchoDate ?? null,
      input.ecgEchoSummary ?? null,
      input.familyHistory ?? null,
      input.priorSurgeries ?? null,
      input.allergies ?? null,
      input.currentComplaints ?? null,
      input.preventionPhysioPlan ?? null,
      input.avgSleepHours ?? null,
      input.sleepQualityPct ?? null,
      input.schoolTrainingRoutine ?? null,
      input.dailyHydrationLiters ?? null,
      input.recoveryProtocol ?? null,
      input.evaluatedByUserId,
    ],
  );
  return { id: res.rows[0].id };
}

export async function listInjuries(
  athleteId: string,
  clubId: string,
  pagination: PaginationParams,
): Promise<PaginatedResult<InjuryRecord>> {
  const countRes = await dbQuery<{ total: string }>(
    `SELECT COUNT(*)::TEXT AS total FROM public.athlete_injuries WHERE athlete_id = $1 AND club_id = $2`,
    [athleteId, clubId],
  );
  const total = Number(countRes.rows[0]?.total ?? 0);

  const res = await dbQuery<{
    id: string;
    athlete_id: string;
    anamnesis_id: string | null;
    club_id: string;
    injury_description: string;
    anatomical_region: string | null;
    injury_date: Date;
    days_out: number;
    discharge_status: InjuryDischargeStatus;
    discharge_date: Date | null;
    clinical_notes: string | null;
    created_at: Date;
    updated_at: Date;
  }>(
    `
    SELECT
      id, athlete_id, anamnesis_id, club_id, injury_description, anatomical_region,
      injury_date, days_out, discharge_status, discharge_date, clinical_notes,
      created_at, updated_at
    FROM public.athlete_injuries
    WHERE athlete_id = $1 AND club_id = $2
    ORDER BY injury_date DESC, created_at DESC
    LIMIT $3 OFFSET $4
    `,
    [athleteId, clubId, pagination.limit, pagination.offset],
  );

  const data: InjuryRecord[] = res.rows.map((r) => ({
    id: r.id,
    athleteId: r.athlete_id,
    anamnesisId: r.anamnesis_id,
    clubId: r.club_id,
    injuryDescription: r.injury_description,
    anatomicalRegion: r.anatomical_region,
    injuryDate: r.injury_date.toISOString().slice(0, 10),
    daysOut: r.days_out,
    dischargeStatus: r.discharge_status,
    dischargeDate: r.discharge_date ? r.discharge_date.toISOString().slice(0, 10) : null,
    clinicalNotes: r.clinical_notes,
    createdAt: r.created_at.toISOString(),
    updatedAt: r.updated_at.toISOString(),
  }));

  return buildPaginatedResult(data, total, pagination);
}

export async function createInjury(input: {
  athleteId: string;
  anamnesisId?: string | null;
  clubId: string;
  injuryDescription: string;
  anatomicalRegion?: string | null;
  injuryDate: string;
  daysOut?: number;
  dischargeStatus?: InjuryDischargeStatus;
  dischargeDate?: string | null;
  clinicalNotes?: string | null;
  recordedByUserId: string;
}): Promise<{ id: string }> {
  const res = await dbQuery<{ id: string }>(
    `
    INSERT INTO public.athlete_injuries (
      athlete_id, anamnesis_id, club_id, injury_description, anatomical_region,
      injury_date, days_out, discharge_status, discharge_date, clinical_notes, recorded_by_user_id
    )
    VALUES (
      $1, $2, $3, $4, $5,
      $6::DATE, $7, $8::public.injury_discharge_status, $9::DATE, $10, $11
    )
    RETURNING id
    `,
    [
      input.athleteId,
      input.anamnesisId ?? null,
      input.clubId,
      input.injuryDescription,
      input.anatomicalRegion ?? null,
      input.injuryDate,
      input.daysOut ?? 0,
      input.dischargeStatus ?? 'em_tratamento',
      input.dischargeDate ?? null,
      input.clinicalNotes ?? null,
      input.recordedByUserId,
    ],
  );
  return { id: res.rows[0].id };
}

export async function updateInjury(
  injuryId: string,
  athleteId: string,
  clubId: string,
  patch: Partial<{
    daysOut: number;
    dischargeStatus: InjuryDischargeStatus;
    dischargeDate: string | null;
    clinicalNotes: string | null;
  }>,
): Promise<boolean> {
  const sets: string[] = [];
  const params: unknown[] = [];

  if (patch.daysOut !== undefined) {
    params.push(patch.daysOut);
    sets.push(`days_out = $${params.length}`);
  }
  if (patch.dischargeStatus !== undefined) {
    params.push(patch.dischargeStatus);
    sets.push(`discharge_status = $${params.length}::public.injury_discharge_status`);
  }
  if (patch.dischargeDate !== undefined) {
    params.push(patch.dischargeDate);
    sets.push(`discharge_date = $${params.length}::DATE`);
  }
  if (patch.clinicalNotes !== undefined) {
    params.push(patch.clinicalNotes);
    sets.push(`clinical_notes = $${params.length}`);
  }
  if (sets.length === 0) return true;

  params.push(injuryId, athleteId, clubId);
  const res = await dbQuery(
    `
    UPDATE public.athlete_injuries
    SET ${sets.join(', ')}
    WHERE id = $${params.length - 2} AND athlete_id = $${params.length - 1} AND club_id = $${params.length}
    `,
    params,
  );
  return (res.rowCount ?? 0) > 0;
}
