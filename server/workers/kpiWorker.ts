import { Worker, type Job } from 'bullmq';
import {
  bumpClubKpiEpoch,
  getBullMqConnectionOptions,
  getClubKpiEpoch,
  setCachedJson,
} from '../cache/redis.ts';
import { env } from '../config/env.ts';
import { dbQuery } from '../db/pool.ts';
import {
  KPI_RECALCULATION_QUEUE,
  type KpiRecalculationJobData,
} from '../queues/bullmq.ts';
import { getGrowthGovernanceSummary } from '../repositories/growthRepository.ts';
import { getAthleteScoutMetrics } from '../repositories/scoutRepository.ts';

async function handleKpiRecalculationJob(job: Job<KpiRecalculationJobData>): Promise<void> {
  const { clubId, athleteIds } = job.data;

  const targetIds =
    athleteIds && athleteIds.length > 0
      ? athleteIds
      : (
          await dbQuery<{ id: string }>(
            `SELECT id FROM public.athletes WHERE club_id = $1 AND is_active = TRUE`,
            [clubId],
          )
        ).rows.map((r) => r.id);

  const epoch = await bumpClubKpiEpoch(clubId);
  const currentEpoch = epoch || (await getClubKpiEpoch(clubId));

  for (const athleteId of targetIds) {
    const [scoutMetrics, growthGovernance] = await Promise.all([
      getAthleteScoutMetrics(athleteId, clubId),
      getGrowthGovernanceSummary(athleteId, clubId),
    ]);

    await Promise.all([
      setCachedJson(
        `kpi:club:${clubId}:e:${currentEpoch}:athlete:${athleteId}:scout:all`,
        scoutMetrics,
        600,
      ),
      setCachedJson(
        `kpi:club:${clubId}:e:${currentEpoch}:athlete:${athleteId}:growth:gov`,
        growthGovernance,
        600,
      ),
    ]);
  }
}

export function createKpiRecalculationWorker(): Worker<KpiRecalculationJobData> {
  const worker = new Worker<KpiRecalculationJobData>(
    KPI_RECALCULATION_QUEUE,
    handleKpiRecalculationJob,
    {
      connection: getBullMqConnectionOptions(),
      concurrency: env.BULLMQ_KPI_CONCURRENCY,
    },
  );

  worker.on('failed', (job, err) => {
    console.error(`[KpiWorker] Job ${job?.id ?? 'unknown'} falhou:`, err.message);
  });

  return worker;
}
