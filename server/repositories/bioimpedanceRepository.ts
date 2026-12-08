import type { PoolClient } from 'pg';
import { dbQuery, withTransaction } from '../db/pool.ts';
import { ValidationError } from '../utils/errors.ts';
import { buildPaginatedResult, type PaginatedResult, type PaginationParams } from '../utils/pagination.ts';

export interface BioimpedanceSegmentalRecord {
  midLeanKg: number;
  mieLeanKg: number;
  msdLeanKg: number;
  mseLeanKg: number;
  troncoLeanKg: number;
  midFatPct: number | null;
  mieFatPct: number | null;
  msdFatPct: number | null;
  mseFatPct: number | null;
  troncoFatPct: number | null;
}

export interface BioimpedanceRecord {
  id: string;
  athleteId: string;
  clubId: string;
  assessedAt: string;
  equipmentName: string;
  fastingHours: number | null;
  hydrationProtocol: string | null;
  weightKg: number;
  bodyFatPct: number;
  skeletalMuscleMassKg: number;
  fatFreeMassKg: number | null;
  totalBodyWaterLiters: number | null;
  totalBodyWaterPct: number | null;
  segmentalSymmetryPct: number | null;
  basalMetabolicRateKcal: number | null;
  notes: string | null;
  segmental: BioimpedanceSegmentalRecord | null;
  createdAt: string;
}

interface BioDbRow {
  id: string;
  athlete_id: string;
  club_id: string;
  assessed_at: Date;
  equipment_name: string;
  fasting_hours: number | null;
  hydration_protocol: string | null;
  weight_kg: string;
  body_fat_pct: string;
  skeletal_muscle_mass_kg: string;
  fat_free_mass_kg: string | null;
  total_body_water_liters: string | null;
  total_body_water_pct: string | null;
  segmental_symmetry_pct: string | null;
  basal_metabolic_rate_kcal: number | null;
  notes: string | null;
  created_at: Date;
  mid_lean_kg: string | null;
  mie_lean_kg: string | null;
  msd_lean_kg: string | null;
  mse_lean_kg: string | null;
  tronco_lean_kg: string | null;
  mid_fat_pct: string | null;
  mie_fat_pct: string | null;
  msd_fat_pct: string | null;
  mse_fat_pct: string | null;
  tronco_fat_pct: string | null;
}

function mapBioRow(r: BioDbRow): BioimpedanceRecord {
  const hasSegmental =
    r.mid_lean_kg !== null &&
    r.mie_lean_kg !== null &&
    r.msd_lean_kg !== null &&
    r.mse_lean_kg !== null &&
    r.tronco_lean_kg !== null;

  return {
    id: r.id,
    athleteId: r.athlete_id,
    clubId: r.club_id,
    assessedAt: r.assessed_at.toISOString(),
    equipmentName: r.equipment_name,
    fastingHours: r.fasting_hours,
    hydrationProtocol: r.hydration_protocol,
    weightKg: Number(r.weight_kg),
    bodyFatPct: Number(r.body_fat_pct),
    skeletalMuscleMassKg: Number(r.skeletal_muscle_mass_kg),
    fatFreeMassKg: r.fat_free_mass_kg !== null ? Number(r.fat_free_mass_kg) : null,
    totalBodyWaterLiters: r.total_body_water_liters !== null ? Number(r.total_body_water_liters) : null,
    totalBodyWaterPct: r.total_body_water_pct !== null ? Number(r.total_body_water_pct) : null,
    segmentalSymmetryPct: r.segmental_symmetry_pct !== null ? Number(r.segmental_symmetry_pct) : null,
    basalMetabolicRateKcal: r.basal_metabolic_rate_kcal,
    notes: r.notes,
    segmental: hasSegmental
      ? {
          midLeanKg: Number(r.mid_lean_kg),
          mieLeanKg: Number(r.mie_lean_kg),
          msdLeanKg: Number(r.msd_lean_kg),
          mseLeanKg: Number(r.mse_lean_kg),
          troncoLeanKg: Number(r.tronco_lean_kg),
          midFatPct: r.mid_fat_pct !== null ? Number(r.mid_fat_pct) : null,
          mieFatPct: r.mie_fat_pct !== null ? Number(r.mie_fat_pct) : null,
          msdFatPct: r.msd_fat_pct !== null ? Number(r.msd_fat_pct) : null,
          mseFatPct: r.mse_fat_pct !== null ? Number(r.mse_fat_pct) : null,
          troncoFatPct: r.tronco_fat_pct !== null ? Number(r.tronco_fat_pct) : null,
        }
      : null,
    createdAt: r.created_at.toISOString(),
  };
}

export async function listBioimpedance(
  athleteId: string,
  clubId: string,
  pagination: PaginationParams,
): Promise<PaginatedResult<BioimpedanceRecord>> {
  const countRes = await dbQuery<{ total: string }>(
    `SELECT COUNT(*)::TEXT AS total FROM public.bioimpedance_assessments WHERE athlete_id = $1 AND club_id = $2`,
    [athleteId, clubId],
  );
  const total = Number(countRes.rows[0]?.total ?? 0);

  const rowsRes = await dbQuery<BioDbRow>(
    `
    SELECT
      b.id, b.athlete_id, b.club_id, b.assessed_at, b.equipment_name,
      b.fasting_hours, b.hydration_protocol,
      b.weight_kg::TEXT, b.body_fat_pct::TEXT, b.skeletal_muscle_mass_kg::TEXT,
      b.fat_free_mass_kg::TEXT, b.total_body_water_liters::TEXT,
      b.total_body_water_pct::TEXT, b.segmental_symmetry_pct::TEXT,
      b.basal_metabolic_rate_kcal, b.notes, b.created_at,
      s.mid_lean_kg::TEXT, s.mie_lean_kg::TEXT, s.msd_lean_kg::TEXT,
      s.mse_lean_kg::TEXT, s.tronco_lean_kg::TEXT,
      s.mid_fat_pct::TEXT, s.mie_fat_pct::TEXT, s.msd_fat_pct::TEXT,
      s.mse_fat_pct::TEXT, s.tronco_fat_pct::TEXT
    FROM public.bioimpedance_assessments b
    LEFT JOIN public.bioimpedance_segmental s ON s.bioimpedance_id = b.id
    WHERE b.athlete_id = $1 AND b.club_id = $2
    ORDER BY b.assessed_at DESC
    LIMIT $3 OFFSET $4
    `,
    [athleteId, clubId, pagination.limit, pagination.offset],
  );

  return buildPaginatedResult(rowsRes.rows.map(mapBioRow), total, pagination);
}

export interface CreateBioimpedanceInput {
  athleteId: string;
  clubId: string;
  assessedAt: string;
  equipmentName: string;
  fastingHours?: number | null;
  hydrationProtocol?: string | null;
  weightKg: number;
  bodyFatPct: number;
  skeletalMuscleMassKg: number;
  fatFreeMassKg?: number | null;
  totalBodyWaterLiters?: number | null;
  totalBodyWaterPct?: number | null;
  segmentalSymmetryPct?: number | null;
  basalMetabolicRateKcal?: number | null;
  notes?: string | null;
  sourceImportBatchId?: string | null;
  recordedByUserId?: string | null;
  segmental: BioimpedanceSegmentalRecord;
}

export async function insertBioimpedanceWithClient(
  input: CreateBioimpedanceInput,
  client: PoolClient,
): Promise<{ id: string }> {
  const res = await dbQuery<{ id: string }>(
    `
    INSERT INTO public.bioimpedance_assessments (
      athlete_id, club_id, assessed_at, equipment_name, fasting_hours, hydration_protocol,
      weight_kg, body_fat_pct, skeletal_muscle_mass_kg, fat_free_mass_kg,
      total_body_water_liters, total_body_water_pct, segmental_symmetry_pct,
      basal_metabolic_rate_kcal, notes, source_import_batch_id, recorded_by_user_id
    )
    VALUES (
      $1, $2, $3::TIMESTAMPTZ, $4, $5, $6,
      $7, $8, $9, $10,
      $11, $12, $13,
      $14, $15, $16, $17
    )
    RETURNING id
    `,
    [
      input.athleteId,
      input.clubId,
      input.assessedAt,
      input.equipmentName,
      input.fastingHours ?? null,
      input.hydrationProtocol ?? null,
      input.weightKg,
      input.bodyFatPct,
      input.skeletalMuscleMassKg,
      input.fatFreeMassKg ?? null,
      input.totalBodyWaterLiters ?? null,
      input.totalBodyWaterPct ?? null,
      input.segmentalSymmetryPct ?? null,
      input.basalMetabolicRateKcal ?? null,
      input.notes ?? null,
      input.sourceImportBatchId ?? null,
      input.recordedByUserId ?? null,
    ],
    client,
  );

  const bioId = res.rows[0].id;
  await dbQuery(
    `
    INSERT INTO public.bioimpedance_segmental (
      bioimpedance_id, mid_lean_kg, mie_lean_kg, msd_lean_kg, mse_lean_kg, tronco_lean_kg,
      mid_fat_pct, mie_fat_pct, msd_fat_pct, mse_fat_pct, tronco_fat_pct
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
    `,
    [
      bioId,
      input.segmental.midLeanKg,
      input.segmental.mieLeanKg,
      input.segmental.msdLeanKg,
      input.segmental.mseLeanKg,
      input.segmental.troncoLeanKg,
      input.segmental.midFatPct ?? null,
      input.segmental.mieFatPct ?? null,
      input.segmental.msdFatPct ?? null,
      input.segmental.mseFatPct ?? null,
      input.segmental.troncoFatPct ?? null,
    ],
    client,
  );

  return { id: bioId };
}

export async function createBioimpedanceWithSegmental(
  input: CreateBioimpedanceInput,
): Promise<{ id: string }> {
  return withTransaction((client) => insertBioimpedanceWithClient(input, client));
}

export type UpdateBioimpedanceInput = Partial<
  Omit<CreateBioimpedanceInput, 'athleteId' | 'clubId' | 'sourceImportBatchId' | 'recordedByUserId'>
>;

export async function updateBioimpedanceWithSegmental(
  bioId: string,
  athleteId: string,
  clubId: string,
  patch: UpdateBioimpedanceInput,
): Promise<boolean> {
  return withTransaction(async (client) => {
    const existingRes = await dbQuery<{
      weight_kg: string;
      skeletal_muscle_mass_kg: string;
      fat_free_mass_kg: string | null;
    }>(
      `
      SELECT weight_kg::TEXT, skeletal_muscle_mass_kg::TEXT, fat_free_mass_kg::TEXT
      FROM public.bioimpedance_assessments
      WHERE id = $1 AND athlete_id = $2 AND club_id = $3
      FOR UPDATE
      `,
      [bioId, athleteId, clubId],
      client,
    );

    const existing = existingRes.rows[0];
    if (!existing) {
      return false;
    }

    const nextWeight = patch.weightKg !== undefined ? patch.weightKg : Number(existing.weight_kg);
    const nextMme =
      patch.skeletalMuscleMassKg !== undefined
        ? patch.skeletalMuscleMassKg
        : Number(existing.skeletal_muscle_mass_kg);
    const nextFfm =
      patch.fatFreeMassKg !== undefined
        ? patch.fatFreeMassKg
        : existing.fat_free_mass_kg !== null
          ? Number(existing.fat_free_mass_kg)
          : null;

    if (nextMme > nextWeight) {
      throw new ValidationError('Massa muscular esquelética não pode exceder o peso corporal.', {
        field: 'skeletalMuscleMassKg',
      });
    }
    if (nextFfm !== null && nextFfm > nextWeight) {
      throw new ValidationError('Massa livre de gordura não pode exceder o peso corporal.', {
        field: 'fatFreeMassKg',
      });
    }

    const fieldMap: Array<[keyof Omit<UpdateBioimpedanceInput, 'segmental'>, string, string?]> = [
      ['assessedAt', 'assessed_at', '::TIMESTAMPTZ'],
      ['equipmentName', 'equipment_name'],
      ['fastingHours', 'fasting_hours'],
      ['hydrationProtocol', 'hydration_protocol'],
      ['weightKg', 'weight_kg'],
      ['bodyFatPct', 'body_fat_pct'],
      ['skeletalMuscleMassKg', 'skeletal_muscle_mass_kg'],
      ['fatFreeMassKg', 'fat_free_mass_kg'],
      ['totalBodyWaterLiters', 'total_body_water_liters'],
      ['totalBodyWaterPct', 'total_body_water_pct'],
      ['segmentalSymmetryPct', 'segmental_symmetry_pct'],
      ['basalMetabolicRateKcal', 'basal_metabolic_rate_kcal'],
      ['notes', 'notes'],
    ];

    const sets: string[] = [];
    const params: unknown[] = [];
    for (const [key, column, cast] of fieldMap) {
      if (patch[key] !== undefined) {
        params.push(patch[key]);
        sets.push(`${column} = $${params.length}${cast ?? ''}`);
      }
    }

    if (sets.length > 0) {
      params.push(bioId, athleteId, clubId);
      await dbQuery(
        `
        UPDATE public.bioimpedance_assessments
        SET ${sets.join(', ')}
        WHERE id = $${params.length - 2} AND athlete_id = $${params.length - 1} AND club_id = $${params.length}
        `,
        params,
        client,
      );
    }

    if (patch.segmental) {
      await dbQuery(
        `
        INSERT INTO public.bioimpedance_segmental (
          bioimpedance_id, mid_lean_kg, mie_lean_kg, msd_lean_kg, mse_lean_kg, tronco_lean_kg,
          mid_fat_pct, mie_fat_pct, msd_fat_pct, mse_fat_pct, tronco_fat_pct
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        ON CONFLICT (bioimpedance_id) DO UPDATE SET
          mid_lean_kg = EXCLUDED.mid_lean_kg,
          mie_lean_kg = EXCLUDED.mie_lean_kg,
          msd_lean_kg = EXCLUDED.msd_lean_kg,
          mse_lean_kg = EXCLUDED.mse_lean_kg,
          tronco_lean_kg = EXCLUDED.tronco_lean_kg,
          mid_fat_pct = EXCLUDED.mid_fat_pct,
          mie_fat_pct = EXCLUDED.mie_fat_pct,
          msd_fat_pct = EXCLUDED.msd_fat_pct,
          mse_fat_pct = EXCLUDED.mse_fat_pct,
          tronco_fat_pct = EXCLUDED.tronco_fat_pct
        `,
        [
          bioId,
          patch.segmental.midLeanKg,
          patch.segmental.mieLeanKg,
          patch.segmental.msdLeanKg,
          patch.segmental.mseLeanKg,
          patch.segmental.troncoLeanKg,
          patch.segmental.midFatPct ?? null,
          patch.segmental.mieFatPct ?? null,
          patch.segmental.msdFatPct ?? null,
          patch.segmental.mseFatPct ?? null,
          patch.segmental.troncoFatPct ?? null,
        ],
        client,
      );
    }

    return true;
  });
}

export async function deleteBioimpedance(
  bioId: string,
  athleteId: string,
  clubId: string,
): Promise<boolean> {
  const res = await dbQuery(
    `DELETE FROM public.bioimpedance_assessments WHERE id = $1 AND athlete_id = $2 AND club_id = $3`,
    [bioId, athleteId, clubId],
  );
  return (res.rowCount ?? 0) > 0;
}
