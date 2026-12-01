import type { Queue } from 'bullmq';
import { getBullMqConnectionOptions } from '../cache/redis.ts';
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
): Promise<string> {
  const queue = await getSpreadsheetImportQueue();
  const job = await queue.add(`import:${data.importType}:${data.batchId}`, data, {
    jobId: data.batchId,
  });
  return job.id ?? data.batchId;
}

export async function enqueueKpiRecalculationJob(
  data: KpiRecalculationJobData,
): Promise<string> {
  const queue = await getKpiRecalculationQueue();
  const job = await queue.add(`recalc:${data.clubId}`, data);
  return job.id ?? `${data.clubId}:${Date.now()}`;
}

export async function closeQueues(): Promise<void> {
  await Promise.all([
    importQueue?.close().catch(() => undefined),
    kpiQueue?.close().catch(() => undefined),
  ]);
  importQueue = null;
  kpiQueue = null;
}
