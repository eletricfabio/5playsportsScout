import type { PoolClient } from 'pg';
import { dbQuery } from '../db/pool.ts';
import type { AuditAction, RbacRole } from '../types/domain.ts';
import { buildPaginatedResult, type PaginatedResult, type PaginationParams } from '../utils/pagination.ts';

export interface AuditLogInput {
  clubId?: string | null;
  actorUserId?: string | null;
  actorFirebaseUid?: string | null;
  actorRole?: RbacRole | null;
  action: AuditAction;
  resourceTable: string;
  resourceId?: string | null;
  athleteId?: string | null;
  sensitiveHealthAccess?: boolean;
  requestIp?: string | null;
  userAgent?: string | null;
  requestId?: string | null;
  changesJson?: Record<string, unknown>;
}

export interface AuditLogRecord {
  id: string;
  clubId: string | null;
  actorUserId: string | null;
  actorFirebaseUid: string | null;
  actorRole: RbacRole | null;
  action: AuditAction;
  resourceTable: string;
  resourceId: string | null;
  athleteId: string | null;
  sensitiveHealthAccess: boolean;
  requestIp: string | null;
  userAgent: string | null;
  requestId: string | null;
  changesJson: Record<string, unknown>;
  createdAt: string;
}

export async function insertAuditLog(input: AuditLogInput, client?: PoolClient): Promise<void> {
  await dbQuery(
    `
    INSERT INTO public.audit_logs (
      club_id,
      actor_user_id,
      actor_firebase_uid,
      actor_role,
      action,
      resource_table,
      resource_id,
      athlete_id,
      sensitive_health_access,
      request_ip,
      user_agent,
      request_id,
      changes_json
    )
    VALUES ($1, $2, $3, $4::public.rbac_role, $5::public.audit_action, $6, $7, $8, $9, $10::INET, $11, $12::UUID, $13::JSONB)
    `,
    [
      input.clubId ?? null,
      input.actorUserId ?? null,
      input.actorFirebaseUid ?? null,
      input.actorRole ?? null,
      input.action,
      input.resourceTable,
      input.resourceId ?? null,
      input.athleteId ?? null,
      Boolean(input.sensitiveHealthAccess),
      input.requestIp ?? null,
      input.userAgent ?? null,
      input.requestId ?? null,
      JSON.stringify(input.changesJson ?? {}),
    ],
    client,
  );
}

export interface AuditLogFilter {
  clubId: string;
  athleteId?: string;
  sensitiveHealthOnly?: boolean;
  action?: AuditAction;
  fromDate?: string;
  toDate?: string;
}

export async function listAuditLogs(
  filter: AuditLogFilter,
  pagination: PaginationParams,
): Promise<PaginatedResult<AuditLogRecord>> {
  const conditions: string[] = ['club_id = $1'];
  const params: unknown[] = [filter.clubId];

  if (filter.athleteId) {
    params.push(filter.athleteId);
    conditions.push(`athlete_id = $${params.length}`);
  }
  if (filter.sensitiveHealthOnly) {
    conditions.push('sensitive_health_access = TRUE');
  }
  if (filter.action) {
    params.push(filter.action);
    conditions.push(`action = $${params.length}::public.audit_action`);
  }
  if (filter.fromDate) {
    params.push(filter.fromDate);
    conditions.push(`created_at >= $${params.length}::TIMESTAMPTZ`);
  }
  if (filter.toDate) {
    params.push(filter.toDate);
    conditions.push(`created_at <= $${params.length}::TIMESTAMPTZ`);
  }

  const whereClause = conditions.join(' AND ');

  const countRes = await dbQuery<{ total: string }>(
    `SELECT COUNT(*)::TEXT AS total FROM public.audit_logs WHERE ${whereClause}`,
    params,
  );
  const total = Number(countRes.rows[0]?.total ?? 0);

  const dataParams = [...params, pagination.limit, pagination.offset];
  const rowsRes = await dbQuery<{
    id: string;
    club_id: string | null;
    actor_user_id: string | null;
    actor_firebase_uid: string | null;
    actor_role: RbacRole | null;
    action: AuditAction;
    resource_table: string;
    resource_id: string | null;
    athlete_id: string | null;
    sensitive_health_access: boolean;
    request_ip: string | null;
    user_agent: string | null;
    request_id: string | null;
    changes_json: Record<string, unknown>;
    created_at: Date;
  }>(
    `
    SELECT
      id::TEXT,
      club_id,
      actor_user_id,
      actor_firebase_uid,
      actor_role,
      action,
      resource_table,
      resource_id,
      athlete_id,
      sensitive_health_access,
      HOST(request_ip) AS request_ip,
      user_agent,
      request_id::TEXT,
      changes_json,
      created_at
    FROM public.audit_logs
    WHERE ${whereClause}
    ORDER BY created_at DESC, id DESC
    LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}
    `,
    dataParams,
  );

  const data: AuditLogRecord[] = rowsRes.rows.map((r) => ({
    id: r.id,
    clubId: r.club_id,
    actorUserId: r.actor_user_id,
    actorFirebaseUid: r.actor_firebase_uid,
    actorRole: r.actor_role,
    action: r.action,
    resourceTable: r.resource_table,
    resourceId: r.resource_id,
    athleteId: r.athlete_id,
    sensitiveHealthAccess: r.sensitive_health_access,
    requestIp: r.request_ip,
    userAgent: r.user_agent,
    requestId: r.request_id,
    changesJson: r.changes_json,
    createdAt: r.created_at.toISOString(),
  }));

  return buildPaginatedResult(data, total, pagination);
}
