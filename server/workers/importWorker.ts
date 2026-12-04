import { Worker, type Job } from 'bullmq';
import { getBullMqConnectionOptions } from '../cache/redis.ts';
import { env } from '../config/env.ts';
import {
  SPREADSHEET_IMPORT_QUEUE,
  type SpreadsheetImportJobData,
} from '../queues/bullmq.ts';
import { processSpreadsheetImportJob } from '../services/spreadsheetImportProcessor.ts';

async function handleSpreadsheetImportJob(job: Job<SpreadsheetImportJobData>): Promise<void> {
  await processSpreadsheetImportJob(job.data, { throwOnParseFailure: true });
}

export function createSpreadsheetImportWorker(): Worker<SpreadsheetImportJobData> {
  const worker = new Worker<SpreadsheetImportJobData>(
    SPREADSHEET_IMPORT_QUEUE,
    handleSpreadsheetImportJob,
    {
      connection: getBullMqConnectionOptions(),
      concurrency: env.BULLMQ_IMPORT_CONCURRENCY,
    },
  );

  worker.on('failed', (job, err) => {
    console.error(`[ImportWorker] Job ${job?.id ?? 'unknown'} falhou:`, err.message);
  });

  return worker;
}
