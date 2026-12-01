import { pathToFileURL } from 'node:url';
import type { Worker } from 'bullmq';
import { closeRedisClient } from '../cache/redis.ts';
import { closePgPool } from '../db/pool.ts';
import { closeQueues } from '../queues/bullmq.ts';
import { createSpreadsheetImportWorker } from './importWorker.ts';
import { createKpiRecalculationWorker } from './kpiWorker.ts';

let activeWorkers: Worker[] = [];

export function startWorkers(): Worker[] {
  if (activeWorkers.length > 0) {
    return activeWorkers;
  }
  const importWorker = createSpreadsheetImportWorker();
  const kpiWorker = createKpiRecalculationWorker();
  activeWorkers = [importWorker, kpiWorker];
  console.log('[5Play Workers] BullMQ workers iniciados (spreadsheet-import, kpi-recalculation).');
  return activeWorkers;
}

export async function stopWorkers(): Promise<void> {
  await Promise.all(activeWorkers.map((w) => w.close().catch(() => undefined)));
  activeWorkers = [];
}

const isStandaloneEntry =
  typeof process.argv[1] === 'string' &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isStandaloneEntry) {
  startWorkers();

  const shutdown = async (signal: string) => {
    console.log(`[5Play Workers] Recebido ${signal}. Encerrando workers...`);
    await stopWorkers();
    await closeQueues();
    await closeRedisClient();
    await closePgPool();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}
