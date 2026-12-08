import {
  bumpClubKpiEpoch,
  getCachedJson,
  getClubKpiEpoch,
  setCachedJson,
} from '../cache/redis.ts';
import { enqueueKpiRecalculationJob } from '../queues/bullmq.ts';
import {
  createGrowthAssessment,
  deleteGrowthAssessment,
  getGrowthGovernanceSummary,
  listGrowthAssessments,
  updateGrowthAssessment,
  type CreateGrowthAssessmentInput,
  type GrowthAssessmentRecord,
  type GrowthGovernanceSummary,
} from '../repositories/growthRepository.ts';
import type { GrowthRecordType } from '../types/domain.ts';
import { NotFoundError } from '../utils/errors.ts';
import type { PaginatedResult, PaginationParams } from '../utils/pagination.ts';

export async function listAthleteGrowthRecords(
  filter: {
    athleteId: string;
    clubId: string;
    recordType?: GrowthRecordType;
    pendingOnly?: boolean;
  },
  pagination: PaginationParams,
): Promise<PaginatedResult<GrowthAssessmentRecord>> {
  return listGrowthAssessments(filter, pagination);
}

export async function getCachedGrowthGovernance(
  athleteId: string,
  clubId: string,
): Promise<GrowthGovernanceSummary> {
  const epoch = await getClubKpiEpoch(clubId);
  const cacheKey = `kpi:club:${clubId}:e:${epoch}:athlete:${athleteId}:growth:gov`;
  const cached = await getCachedJson<GrowthGovernanceSummary>(cacheKey);
  if (cached) {
    return cached;
  }

  const summary = await getGrowthGovernanceSummary(athleteId, clubId);
  await setCachedJson(cacheKey, summary, 300);
  return summary;
}

export async function registerGrowthAssessment(
  input: CreateGrowthAssessmentInput,
): Promise<{ id: string }> {
  const created = await createGrowthAssessment(input);
  await bumpClubKpiEpoch(input.clubId);
  await enqueueKpiRecalculationJob({
    clubId: input.clubId,
    athleteIds: [input.athleteId],
    reason: `growth_created:${created.id}`,
    triggeredByUserId: input.recordedByUserId ?? null,
  }).catch(() => undefined);
  return created;
}

export async function patchGrowthAssessment(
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
): Promise<void> {
  const updated = await updateGrowthAssessment(assessmentId, athleteId, clubId, patch);
  if (!updated) {
    throw new NotFoundError(
      'Registro de crescimento ou maturação não encontrado.',
      'GROWTH_RECORD_NOT_FOUND',
    );
  }
  await bumpClubKpiEpoch(clubId);
  await enqueueKpiRecalculationJob({
    clubId,
    athleteIds: [athleteId],
    reason: `growth_updated:${assessmentId}`,
  }).catch(() => undefined);
}

export async function removeGrowthAssessment(
  assessmentId: string,
  athleteId: string,
  clubId: string,
): Promise<void> {
  const deleted = await deleteGrowthAssessment(assessmentId, athleteId, clubId);
  if (!deleted) {
    throw new NotFoundError(
      'Registro de crescimento ou maturação não encontrado.',
      'GROWTH_RECORD_NOT_FOUND',
    );
  }
  await bumpClubKpiEpoch(clubId);
  await enqueueKpiRecalculationJob({
    clubId,
    athleteIds: [athleteId],
    reason: `growth_deleted:${assessmentId}`,
  }).catch(() => undefined);
}
