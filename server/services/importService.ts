import { bumpClubKpiEpoch } from '../cache/redis.ts';
import {
  enqueueKpiRecalculationJob,
  enqueueSpreadsheetImportJob,
} from '../queues/bullmq.ts';
import {
  attachBullMqJobId,
  createImportBatch,
  findImportBatchById,
  listImportBatchErrors,
  listImportBatchesByClub,
  type ImportBatchRecord,
  type ImportRowErrorRecord,
} from '../repositories/importsRepository.ts';
import type { ImportType } from '../types/domain.ts';
import { sha256Hex } from '../utils/crypto.ts';
import { NotFoundError, ValidationError } from '../utils/errors.ts';
import type { PaginatedResult, PaginationParams } from '../utils/pagination.ts';
import { processSpreadsheetImportJob } from './spreadsheetImportProcessor.ts';

export async function submitSpreadsheetImport(params: {
  clubId: string;
  uploadedByUserId: string;
  importType: ImportType;
  originalFilename: string;
  fileBuffer: Buffer;
  requestId?: string | null;
}): Promise<ImportBatchRecord> {
  const lower = params.originalFilename.toLowerCase();
  if (!lower.endsWith('.csv') && !lower.endsWith('.xlsx')) {
    throw new ValidationError('Arquivo inválido. Apenas planilhas .csv ou .xlsx são aceitas.');
  }

  const fileSha256 = sha256Hex(params.fileBuffer);
  const safeName = params.originalFilename.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storageKey = `imports/${params.clubId}/${Date.now()}-${safeName}`;

  const batch = await createImportBatch({
    clubId: params.clubId,
    uploadedByUserId: params.uploadedByUserId,
    importType: params.importType,
    originalFilename: safeName,
    storageKey,
    fileSha256,
  });

  const jobData = {
    batchId: batch.id,
    clubId: params.clubId,
    uploadedByUserId: params.uploadedByUserId,
    importType: params.importType,
    originalFilename: safeName,
    fileBase64: params.fileBuffer.toString('base64'),
    requestId: params.requestId ?? null,
  };

  const jobId = await enqueueSpreadsheetImportJob(jobData);
  if (jobId) {
    await attachBullMqJobId(batch.id, jobId);
    return {
      ...batch,
      bullmqJobId: jobId,
    };
  }

  // Fallback inline when no Redis/BullMQ worker is running (e.g., Vercel serverless)
  await processSpreadsheetImportJob(jobData);
  const updatedBatch = await findImportBatchById(batch.id, params.clubId);
  return updatedBatch ?? batch;
}

export async function getImportBatch(
  batchId: string,
  clubId: string,
): Promise<ImportBatchRecord> {
  const batch = await findImportBatchById(batchId, clubId);
  if (!batch) {
    throw new NotFoundError('Lote de importação não encontrado.', 'IMPORT_BATCH_NOT_FOUND');
  }
  return batch;
}

export async function listClubImportBatches(
  clubId: string,
  pagination: PaginationParams,
  importType?: ImportType,
): Promise<PaginatedResult<ImportBatchRecord>> {
  return listImportBatchesByClub(clubId, pagination, importType);
}

export async function getImportBatchRowErrors(
  batchId: string,
  clubId: string,
  pagination: PaginationParams,
): Promise<PaginatedResult<ImportRowErrorRecord>> {
  const batch = await findImportBatchById(batchId, clubId);
  if (!batch) {
    throw new NotFoundError('Lote de importação não encontrado.', 'IMPORT_BATCH_NOT_FOUND');
  }
  return listImportBatchErrors(batch.id, pagination);
}

export async function triggerClubKpiRecalculation(params: {
  clubId: string;
  athleteId?: string;
  reason?: string;
  triggeredByUserId: string;
}): Promise<{ jobId: string }> {
  await bumpClubKpiEpoch(params.clubId);
  const jobId = await enqueueKpiRecalculationJob({
    clubId: params.clubId,
    athleteIds: params.athleteId ? [params.athleteId] : undefined,
    reason: params.reason ?? 'manual_api_trigger',
    triggeredByUserId: params.triggeredByUserId,
  });
  return { jobId: jobId ?? `inline:${Date.now()}` };
}
