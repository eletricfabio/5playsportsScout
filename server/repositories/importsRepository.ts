import type { PoolClient } from 'pg';
import { dbQuery } from '../db/pool.ts';
import type { ImportStatus, ImportType } from '../types/domain.ts';
import { buildPaginatedResult, type PaginatedResult, type PaginationParams } from '../utils/pagination.ts';

export interface ImportBatchRecord {
  id: string;
  clubId: string;
  uploadedByUserId: string;
  importType: ImportType;
  status: ImportStatus;
  bullmqJobId: string | null;
  originalFilename: string;
  storageKey: string;
  fileSha256: string;
  totalRows: number;
  processedRows: number;
  insertedRows: number;
  updatedRows: number;
  successRows: number;
  errorRows: number;
  errorSummary: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  summaryJson: Record<string, unknown>;
  createdAt: string;
}

export interface ImportRowErrorRecord {
  id: string;
  batchId: string;
  rowNumber: number;
  rawPayload: Record<string, unknown>;
  errorCode: string;
  errorMessage: string;
  createdAt: string;
}

interface BatchDbRow {
  id: string;
  club_id: string;
  uploaded_by_user_id: string;
  import_type: ImportType;
  status: ImportStatus;
  bullmq_job_id: string | null;
  original_filename: string;
  storage_key: string;
  file_sha256: string;
  total_rows: number;
  processed_rows: number;
  inserted_rows: number;
  updated_rows: number;
  error_rows: number;
  started_at: Date | null;
  finished_at: Date | null;
  summary_json: Record<string, unknown>;
  created_at: Date;
}

function mapBatchRow(r: BatchDbRow): ImportBatchRecord {
  const fatalError =
    r.summary_json && typeof r.summary_json.fatalError === 'string'
      ? r.summary_json.fatalError
      : null;

  return {
    id: r.id,
    clubId: r.club_id,
    uploadedByUserId: r.uploaded_by_user_id,
    importType: r.import_type,
    status: r.status,
    bullmqJobId: r.bullmq_job_id,
    originalFilename: r.original_filename,
    storageKey: r.storage_key,
    fileSha256: r.file_sha256,
    totalRows: r.total_rows,
    processedRows: r.processed_rows,
    insertedRows: r.inserted_rows,
    updatedRows: r.updated_rows,
    successRows: r.inserted_rows + r.updated_rows,
    errorRows: r.error_rows,
    errorSummary: fatalError,
    startedAt: r.started_at ? r.started_at.toISOString() : null,
    finishedAt: r.finished_at ? r.finished_at.toISOString() : null,
    summaryJson: r.summary_json ?? {},
    createdAt: r.created_at.toISOString(),
  };
}

export async function createImportBatch(input: {
  clubId: string;
  uploadedByUserId: string;
  importType: ImportType;
  originalFilename: string;
  storageKey: string;
  fileSha256: string;
}): Promise<ImportBatchRecord> {
  const res = await dbQuery<BatchDbRow>(
    `
    INSERT INTO public.import_batches (
      club_id, uploaded_by_user_id, import_type, status,
      original_filename, storage_key, file_sha256
    )
    VALUES ($1, $2, $3::public.import_type, 'enfileirado', $4, $5, $6)
    RETURNING *
    `,
    [
      input.clubId,
      input.uploadedByUserId,
      input.importType,
      input.originalFilename,
      input.storageKey,
      input.fileSha256,
    ],
  );
  return mapBatchRow(res.rows[0]);
}

export async function attachBullMqJobId(batchId: string, jobId: string): Promise<void> {
  await dbQuery(`UPDATE public.import_batches SET bullmq_job_id = $2 WHERE id = $1`, [
    batchId,
    jobId,
  ]);
}

export async function markBatchProcessing(batchId: string, totalRows: number): Promise<void> {
  await dbQuery(
    `
    UPDATE public.import_batches
    SET status = 'processando', total_rows = $2, started_at = COALESCE(started_at, NOW())
    WHERE id = $1
    `,
    [batchId, totalRows],
  );
}

export async function finalizeBatch(input: {
  batchId: string;
  status: ImportStatus;
  totalRows: number;
  processedRows: number;
  insertedRows: number;
  updatedRows: number;
  errorRows: number;
  summaryJson: Record<string, unknown>;
}): Promise<void> {
  await dbQuery(
    `
    UPDATE public.import_batches
    SET
      status = $2::public.import_status,
      total_rows = $3,
      processed_rows = $4,
      inserted_rows = $5,
      updated_rows = $6,
      error_rows = $7,
      summary_json = $8::JSONB,
      finished_at = NOW()
    WHERE id = $1
    `,
    [
      input.batchId,
      input.status,
      input.totalRows,
      input.processedRows,
      input.insertedRows,
      input.updatedRows,
      input.errorRows,
      JSON.stringify(input.summaryJson),
    ],
  );
}

export async function insertBatchRowError(
  input: {
    batchId: string;
    rowNumber: number;
    rawPayload: Record<string, unknown>;
    errorCode: string;
    errorMessage: string;
  },
  client?: PoolClient,
): Promise<void> {
  await dbQuery(
    `
    INSERT INTO public.import_row_errors (batch_id, row_number, raw_payload, error_code, error_message)
    VALUES ($1, $2, $3::JSONB, $4, $5)
    `,
    [
      input.batchId,
      input.rowNumber,
      JSON.stringify(input.rawPayload),
      input.errorCode,
      input.errorMessage,
    ],
    client,
  );
}

export async function findImportBatchById(
  batchId: string,
  clubId: string,
): Promise<ImportBatchRecord | null> {
  const res = await dbQuery<BatchDbRow>(
    `SELECT * FROM public.import_batches WHERE id = $1 AND club_id = $2 LIMIT 1`,
    [batchId, clubId],
  );
  return res.rows[0] ? mapBatchRow(res.rows[0]) : null;
}

export async function listImportBatchesByClub(
  clubId: string,
  pagination: PaginationParams,
  importType?: ImportType,
): Promise<PaginatedResult<ImportBatchRecord>> {
  const params: unknown[] = [clubId];
  let typeClause = '';
  if (importType) {
    params.push(importType);
    typeClause = `AND import_type = $2::public.import_type`;
  }

  const countRes = await dbQuery<{ total: string }>(
    `SELECT COUNT(*)::TEXT AS total FROM public.import_batches WHERE club_id = $1 ${typeClause}`,
    params,
  );
  const total = Number(countRes.rows[0]?.total ?? 0);

  const dataParams = [...params, pagination.limit, pagination.offset];
  const rowsRes = await dbQuery<BatchDbRow>(
    `
    SELECT * FROM public.import_batches
    WHERE club_id = $1 ${typeClause}
    ORDER BY created_at DESC
    LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}
    `,
    dataParams,
  );

  return buildPaginatedResult(rowsRes.rows.map(mapBatchRow), total, pagination);
}

export async function listImportBatchErrors(
  batchId: string,
  pagination: PaginationParams,
): Promise<PaginatedResult<ImportRowErrorRecord>> {
  const countRes = await dbQuery<{ total: string }>(
    `SELECT COUNT(*)::TEXT AS total FROM public.import_row_errors WHERE batch_id = $1`,
    [batchId],
  );
  const total = Number(countRes.rows[0]?.total ?? 0);

  const rowsRes = await dbQuery<{
    id: string;
    batch_id: string;
    row_number: number;
    raw_payload: Record<string, unknown>;
    error_code: string;
    error_message: string;
    created_at: Date;
  }>(
    `
    SELECT id, batch_id, row_number, raw_payload, error_code, error_message, created_at
    FROM public.import_row_errors
    WHERE batch_id = $1
    ORDER BY row_number ASC
    LIMIT $2 OFFSET $3
    `,
    [batchId, pagination.limit, pagination.offset],
  );

  const data: ImportRowErrorRecord[] = rowsRes.rows.map((r) => ({
    id: r.id,
    batchId: r.batch_id,
    rowNumber: r.row_number,
    rawPayload: r.raw_payload,
    errorCode: r.error_code,
    errorMessage: r.error_message,
    createdAt: r.created_at.toISOString(),
  }));

  return buildPaginatedResult(data, total, pagination);
}
