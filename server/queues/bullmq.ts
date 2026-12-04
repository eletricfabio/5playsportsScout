import type { Queue } from 'bullmq';
import { ensureRedisConnected, getBullMqConnectionOptions } from '../cache/redis.ts';
import type { ImportType } from '../types/domain.ts';

export const SPREADSHEET_IMPORT_QUEUE = 'spreadsheet-import';
export const KPI_RECALCULATION_QUEUE = 'kpi-recalculation';

export interface SpreadsheetImportJobData {
  batchId: string;
  clubId: string;
  uploadedByUserId: string;
  importType: ImportType;
  originalFilename: string;
  fileBase64: string;
  requestId?: string | null;
}

export interface KpiRecalculationJobData {
  clubId: string;
  athleteIds?: string[];
  reason: string;
  triggeredByUserId?: string | null;
}

let importQueue: Queue<SpreadsheetImportJobData> | null = null;
let kpiQueue: Queue<KpiRecalculationJobData> | null = null;

async function isRedisQueueReady(): Promise<boolean> {
  try {
    await ensureRedisConnected();
    return true;
  } catch {
    return false;
  }
}

export async function getSpreadsheetImportQueue(): Promise<Queue<SpreadsheetImportJobData>> {
  if (!importQueue) {
    const { Queue: BullQueue } = await import('bullmq');
    const created = new BullQueue<SpreadsheetImportJobData>(SPREADSHEET_IMPORT_QUEUE, {
      connection: getBullMqConnectionOptions(),
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
        removeOnComplete: { count: 200 },
        removeOnFail: { count: 500 },
      },
    });
    created.on('error', (err) => {
      console.warn('[BullMQ ImportQueue]', err.message);
    });
    importQueue = created;
  }
  return importQueue;
}

export async function getKpiRecalculationQueue(): Promise<Queue<KpiRecalculationJobData>> {
  if (!kpiQueue) {
    const { Queue: BullQueue } = await import('bullmq');
    const created = new BullQueue<KpiRecalculationJobData>(KPI_RECALCULATION_QUEUE, {
      connection: getBullMqConnectionOptions(),
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 1000,
        },
        removeOnComplete: { count: 500 },
        removeOnFail: { count: 500 },
      },
    });
    created.on('error', (err) => {
      console.warn('[BullMQ KpiQueue]', err.message);
    });
    kpiQueue = created;
  }
  return kpiQueue;
}

export async function enqueueSpreadsheetImportJob(
  data: SpreadsheetImportJobData,
): Promise<string | null> {
  if (!(await isRedisQueueReady())) {
    return null;
  }
  try {
    const queue = await getSpreadsheetImportQueue();
    // Only enqueue asynchronously when at least one BullMQ worker is actively consuming the queue.
    // On serverless deployments (e.g. Vercel), no background worker daemon runs, so returning null
    // triggers safe inline processing within the request instead of leaving batches stuck in queue.
    const workersCount = await queue.getWorkersCount().catch(() => 0);
    if (workersCount <= 0) {
      return null;
    }
    const job = await queue.add(`import:${data.importType}:${data.batchId}`, data, {
      jobId: data.batchId,
    });
    return job.id ?? data.batchId;
  } catch (err) {
    console.warn(
      '[BullMQ ImportQueue] Indisponível, executando importação em modo inline:',
      err instanceof Error ? err.message : String(err),
    );
    return null;
  }
}

export async function enqueueKpiRecalculationJob(
  data: KpiRecalculationJobData,
): Promise<string | null> {
  if (!(await isRedisQueueReady())) {
    return null;
  }
  try {
    const queue = await getKpiRecalculationQueue();
    const job = await queue.add(`recalc:${data.clubId}`, data);
    return job.id ?? `${data.clubId}:${Date.now()}`;
  } catch (err) {
    console.warn(
      '[BullMQ KpiQueue] Indisponível, seguindo com recálculo sob demanda:',
      err instanceof Error ? err.message : String(err),
    );
    return null;
  }
}

export async function closeQueues(): Promise<void> {
  await Promise.all([
    importQueue?.close().catch(() => undefined),
    kpiQueue?.close().catch(() => undefined),
  ]);
  importQueue = null;
  kpiQueue = null;
}
