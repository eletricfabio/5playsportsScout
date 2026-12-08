import type { PoolClient } from 'pg';
import { dbQuery } from '../db/pool.ts';
import type { GrowthRecordType } from '../types/domain.ts';
import { buildPaginatedResult, type PaginatedResult, type PaginationParams } from '../utils/pagination.ts';

export interface GrowthAssessmentRecord {
  id: string;
  athleteId: string;
  clubId: string;
  recordType: GrowthRecordType;
  assessedAt: string | null;
  isDatePending: boolean;
  ageChronologicalYears: number | null;
  heightCm: number | null;
  weightKg: number | null;
  tannerStage: number | null;
  responsibleProfessional: string | null;
  escanometriaMidCm: number | null;
  escanometriaMieCm: number | null;
  escanometriaDiffCm: number | null;
  boneAgeMethod: string | null;
  boneAgeMinYears: number | null;
  boneAgeMaxYears: number | null;
  boneAgeAvgYears: number | null;
  reportDocumentId: string | null;
  notes: string | null;
  pendingFields: Array<'assessed_at' | 'weight_kg' | 'tanner_stage' | 'responsible_professional'>;
  createdAt: string;
  updatedAt: string;
}

export interface GrowthGovernanceSummary {
  athleteId: string;
  totalGrowthRecords: number;
  pendingDateRecords: number;
  pendingWeightRecords: number;
  pendingTannerRecords: number;
  pendingProfessionalRecords: number;
  initialRecordedHeightCm: number | null;
  maxRecordedHeightCm: number | null;
  heightGainCm: number | null;
}

interface GrowthDbRow {
  id: string;
  athlete_id: string;
  club_id: string;
  record_type: GrowthRecordType;
  assessed_at: Date | null;
  is_date_pending: boolean;
  age_chronological_years: string | null;
  height_cm: string | null;
  weight_kg: string | null;
  tanner_stage: number | null;
  responsible_professional: string | null;
  escanometria_mid_cm: string | null;
  escanometria_mie_cm: string | null;
  escanometria_diff_cm: string | null;
  bone_age_method: string | null;
  bone_age_min_years: string | null;
  bone_age_max_years: string | null;
  bone_age_avg_years: string | null;
  report_document_id: string | null;
  notes: string | null;
  created_at: Date;
  updated_at: Date;
}

function mapGrowthRow(r: GrowthDbRow): GrowthAssessmentRecord {
  const pendingFields: GrowthAssessmentRecord['pendingFields'] = [];
  if (!r.assessed_at) pendingFields.push('assessed_at');
  if (r.weight_kg === null) pendingFields.push('weight_kg');
  if (r.tanner_stage === null) pendingFields.push('tanner_stage');
  if (!r.responsible_professional) pendingFields.push('responsible_professional');

  return {
    id: r.id,
    athleteId: r.athlete_id,
    clubId: r.club_id,
    recordType: r.record_type,
    assessedAt: r.assessed_at ? r.assessed_at.toISOString().slice(0, 10) : null,
    isDatePending: r.is_date_pending,
    ageChronologicalYears: r.age_chronological_years !== null ? Number(r.age_chronological_years) : null,
    heightCm: r.height_cm !== null ? Number(r.height_cm) : null,
    weightKg: r.weight_kg !== null ? Number(r.weight_kg) : null,
    tannerStage: r.tanner_stage,
    responsibleProfessional: r.responsible_professional,
    escanometriaMidCm: r.escanometria_mid_cm !== null ? Number(r.escanometria_mid_cm) : null,
    escanometriaMieCm: r.escanometria_mie_cm !== null ? Number(r.escanometria_mie_cm) : null,
    escanometriaDiffCm: r.escanometria_diff_cm !== null ? Number(r.escanometria_diff_cm) : null,
    boneAgeMethod: r.bone_age_method,
    boneAgeMinYears: r.bone_age_min_years !== null ? Number(r.bone_age_min_years) : null,
    boneAgeMaxYears: r.bone_age_max_years !== null ? Number(r.bone_age_max_years) : null,
    boneAgeAvgYears: r.bone_age_avg_years !== null ? Number(r.bone_age_avg_years) : null,
    reportDocumentId: r.report_document_id,
    notes: r.notes,
    pendingFields,
    createdAt: r.created_at.toISOString(),
    updatedAt: r.updated_at.toISOString(),
  };
}

export async function listGrowthAssessments(
  filter: {
    athleteId: string;
    clubId: string;
    recordType?: GrowthRecordType;
    pendingOnly?: boolean;
  },
  pagination: PaginationParams,
): Promise<PaginatedResult<GrowthAssessmentRecord>> {
  const conditions: string[] = ['athlete_id = $1', 'club_id = $2'];
  const params: unknown[] = [filter.athleteId, filter.clubId];

  if (filter.recordType) {
    params.push(filter.recordType);
    conditions.push(`record_type = $${params.length}::public.growth_record_type`);
  }
  if (filter.pendingOnly) {
    conditions.push(
      '(assessed_at IS NULL OR weight_kg IS NULL OR tanner_stage IS NULL OR responsible_professional IS NULL)',
    );
  }

  const whereClause = conditions.join(' AND ');
  const countRes = await dbQuery<{ total: string }>(
    `SELECT COUNT(*)::TEXT AS total FROM public.growth_assessments WHERE ${whereClause}`,
    params,
  );
  const total = Number(countRes.rows[0]?.total ?? 0);

  const dataParams = [...params, pagination.limit, pagination.offset];
  const rowsRes = await dbQuery<GrowthDbRow>(
    `
    SELECT
      id, athlete_id, club_id, record_type, assessed_at, is_date_pending,
      age_chronological_years::TEXT, height_cm::TEXT, weight_kg::TEXT, tanner_stage,
      responsible_professional, escanometria_mid_cm::TEXT, escanometria_mie_cm::TEXT,
      escanometria_diff_cm::TEXT, bone_age_method, bone_age_min_years::TEXT,
      bone_age_max_years::TEXT, bone_age_avg_years::TEXT, report_document_id,
      notes, created_at, updated_at
    FROM public.growth_assessments
    WHERE ${whereClause}
    ORDER BY assessed_at DESC NULLS FIRST, created_at DESC
    LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}
    `,
    dataParams,
  );

  return buildPaginatedResult(rowsRes.rows.map(mapGrowthRow), total, pagination);
}

export async function getGrowthGovernanceSummary(
  athleteId: string,
  clubId: string,
): Promise<GrowthGovernanceSummary> {
  const res = await dbQuery<{
    athlete_id: string;
    total_growth_records: string;
    pending_date_records: string;
    pending_weight_records: string;
    pending_tanner_records: string;
    pending_professional_records: string;
    initial_recorded_height_cm: string | null;
    max_recorded_height_cm: string | null;
  }>(
    `
    SELECT
      athlete_id,
      total_growth_records::TEXT,
      pending_date_records::TEXT,
      pending_weight_records::TEXT,
      pending_tanner_records::TEXT,
      pending_professional_records::TEXT,
      initial_recorded_height_cm::TEXT,
      max_recorded_height_cm::TEXT
    FROM public.v_athlete_growth_governance
    WHERE athlete_id = $1 AND club_id = $2
    LIMIT 1
    `,
    [athleteId, clubId],
  );

  const r = res.rows[0];
  if (!r) {
    return {
      athleteId,
      totalGrowthRecords: 0,
      pendingDateRecords: 0,
      pendingWeightRecords: 0,
      pendingTannerRecords: 0,
      pendingProfessionalRecords: 0,
      initialRecordedHeightCm: null,
      maxRecordedHeightCm: null,
      heightGainCm: null,
    };
  }

  const initialHeight =
    r.initial_recorded_height_cm !== null ? Number(r.initial_recorded_height_cm) : null;
  const maxHeight =
    r.max_recorded_height_cm !== null ? Number(r.max_recorded_height_cm) : null;

  return {
    athleteId,
    totalGrowthRecords: Number(r.total_growth_records),
    pendingDateRecords: Number(r.pending_date_records),
    pendingWeightRecords: Number(r.pending_weight_records),
    pendingTannerRecords: Number(r.pending_tanner_records),
    pendingProfessionalRecords: Number(r.pending_professional_records),
    initialRecordedHeightCm: initialHeight,
    maxRecordedHeightCm: maxHeight,
    heightGainCm:
      initialHeight !== null && maxHeight !== null
        ? Number((maxHeight - initialHeight).toFixed(2))
        : null,
  };
}

export interface CreateGrowthAssessmentInput {
  athleteId: string;
  clubId: string;
  recordType: GrowthRecordType;
  assessedAt?: string | null;
  ageChronologicalYears?: number | null;
  heightCm?: number | null;
  weightKg?: number | null;
  tannerStage?: number | null;
  responsibleProfessional?: string | null;
  escanometriaMidCm?: number | null;
  escanometriaMieCm?: number | null;
  boneAgeMethod?: string | null;
  boneAgeMinYears?: number | null;
  boneAgeMaxYears?: number | null;
  reportDocumentId?: string | null;
  notes?: string | null;
  sourceImportBatchId?: string | null;
  recordedByUserId?: string | null;
}

export async function createGrowthAssessment(
  input: CreateGrowthAssessmentInput,
  client?: PoolClient,
): Promise<{ id: string }> {
  const res = await dbQuery<{ id: string }>(
    `
    INSERT INTO public.growth_assessments (
      athlete_id, club_id, record_type, assessed_at, age_chronological_years,
      height_cm, weight_kg, tanner_stage, responsible_professional,
      escanometria_mid_cm, escanometria_mie_cm,
      bone_age_method, bone_age_min_years, bone_age_max_years,
      report_document_id, notes, source_import_batch_id, recorded_by_user_id
    )
    VALUES (
      $1, $2, $3::public.growth_record_type, $4::DATE, $5,
      $6, $7, $8, $9,
      $10, $11,
      $12, $13, $14,
      $15, $16, $17, $18
    )
    RETURNING id
    `,
    [
      input.athleteId,
      input.clubId,
      input.recordType,
      input.assessedAt ?? null,
      input.ageChronologicalYears ?? null,
      input.heightCm ?? null,
      input.weightKg ?? null,
      input.tannerStage ?? null,
      input.responsibleProfessional ?? null,
      input.escanometriaMidCm ?? null,
      input.escanometriaMieCm ?? null,
      input.boneAgeMethod ?? null,
      input.boneAgeMinYears ?? null,
      input.boneAgeMaxYears ?? null,
      input.reportDocumentId ?? null,
      input.notes ?? null,
      input.sourceImportBatchId ?? null,
      input.recordedByUserId ?? null,
    ],
    client,
  );
  return { id: res.rows[0].id };
}

export async function updateGrowthAssessment(
  assessmentId: string,
  athleteId: string,
  clubId: string,
  patch: Partial<{
    recordType: GrowthRecordType;
    assessedAt: string | null;
    ageChronologicalYears: number | null;
    heightCm: number | null;
    weightKg: number | null;
    tannerStage: number | null;
    responsibleProfessional: string | null;
    escanometriaMidCm: number | null;
    escanometriaMieCm: number | null;
    boneAgeMethod: string | null;
    boneAgeMinYears: number | null;
    boneAgeMaxYears: number | null;
    reportDocumentId: string | null;
    notes: string | null;
  }>,
): Promise<boolean> {
  const fieldMap: Array<[keyof typeof patch, string, string?]> = [
    ['recordType', 'record_type', '::public.growth_record_type'],
    ['assessedAt', 'assessed_at', '::DATE'],
    ['ageChronologicalYears', 'age_chronological_years'],
    ['heightCm', 'height_cm'],
    ['weightKg', 'weight_kg'],
    ['tannerStage', 'tanner_stage'],
    ['responsibleProfessional', 'responsible_professional'],
    ['escanometriaMidCm', 'escanometria_mid_cm'],
    ['escanometriaMieCm', 'escanometria_mie_cm'],
    ['boneAgeMethod', 'bone_age_method'],
    ['boneAgeMinYears', 'bone_age_min_years'],
    ['boneAgeMaxYears', 'bone_age_max_years'],
    ['reportDocumentId', 'report_document_id'],
    ['notes', 'notes'],
  ];

  const sets: string[] = [];
  const params: unknown[] = [];
  for (const [k, col, cast] of fieldMap) {
    if (patch[k] !== undefined) {
      params.push(patch[k]);
      sets.push(`${col} = $${params.length}${cast ?? ''}`);
    }
  }
  if (sets.length === 0) return true;

  params.push(assessmentId, athleteId, clubId);
  const res = await dbQuery(
    `
    UPDATE public.growth_assessments
    SET ${sets.join(', ')}
    WHERE id = $${params.length - 2} AND athlete_id = $${params.length - 1} AND club_id = $${params.length}
    `,
    params,
  );
  return (res.rowCount ?? 0) > 0;
}

export async function deleteGrowthAssessment(
  assessmentId: string,
  athleteId: string,
  clubId: string,
): Promise<boolean> {
  const res = await dbQuery(
    `DELETE FROM public.growth_assessments WHERE id = $1 AND athlete_id = $2 AND club_id = $3`,
    [assessmentId, athleteId, clubId],
  );
  return (res.rowCount ?? 0) > 0;
}
