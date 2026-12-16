import type { PoolClient } from 'pg';
import { dbQuery, withTransaction } from '../db/pool.ts';
import type {
  DocumentType,
  DominantFoot,
  LgpdConsentStatus,
  LgpdScope,
  TacticalPosition,
  VerificationStatus,
} from '../types/domain.ts';
import { buildPaginatedResult, type PaginatedResult, type PaginationParams } from '../utils/pagination.ts';

export interface AthleteRecord {
  id: string;
  clubId: string;
  primaryCategoryId: string | null;
  primaryCategoryName: string | null;
  externalCode: string;
  fullName: string;
  shirtName: string | null;
  jerseyNumber: number | null;
  birthDate: string;
  ageYears: number;
  isMinor: boolean;
  nationality: string;
  dominantFoot: DominantFoot;
  primaryPosition: TacticalPosition;
  secondaryPosition: TacticalPosition | null;
  bondType: string | null;
  contractEndDate: string | null;
  photoStorageKey: string | null;
  isFollowed: boolean;
  isActive: boolean;
  latestLgpdStatus: LgpdConsentStatus | null;
  createdAt: string;
  updatedAt: string;
}

export interface AthleteFilter {
  clubId: string;
  scopedCategoryIds?: string[];
  guardianUserId?: string;
  categoryId?: string;
  position?: TacticalPosition;
  search?: string;
  isFollowed?: boolean;
  activeOnly?: boolean;
}

interface AthleteDbRow {
  id: string;
  club_id: string;
  primary_category_id: string | null;
  primary_category_name: string | null;
  external_code: string;
  full_name: string;
  shirt_name: string | null;
  jersey_number: number | null;
  birth_date: Date;
  age_years: string;
  nationality: string;
  dominant_foot: DominantFoot;
  primary_position: TacticalPosition;
  secondary_position: TacticalPosition | null;
  bond_type: string | null;
  contract_end_date: Date | null;
  photo_storage_key: string | null;
  is_followed: boolean;
  is_active: boolean;
  latest_lgpd_status: LgpdConsentStatus | null;
  created_at: Date;
  updated_at: Date;
}

function formatDateOnly(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function mapAthleteRow(row: AthleteDbRow): AthleteRecord {
  const age = Number(row.age_years);
  return {
    id: row.id,
    clubId: row.club_id,
    primaryCategoryId: row.primary_category_id,
    primaryCategoryName: row.primary_category_name,
    externalCode: row.external_code,
    fullName: row.full_name,
    shirtName: row.shirt_name,
    jerseyNumber: row.jersey_number,
    birthDate: formatDateOnly(row.birth_date),
    ageYears: age,
    isMinor: age < 18,
    nationality: row.nationality,
    dominantFoot: row.dominant_foot,
    primaryPosition: row.primary_position,
    secondaryPosition: row.secondary_position,
    bondType: row.bond_type,
    contractEndDate: row.contract_end_date ? formatDateOnly(row.contract_end_date) : null,
    photoStorageKey: row.photo_storage_key,
    isFollowed: row.is_followed,
    isActive: row.is_active,
    latestLgpdStatus: row.latest_lgpd_status,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

export async function listAthletes(
  filter: AthleteFilter,
  pagination: PaginationParams,
): Promise<PaginatedResult<AthleteRecord>> {
  const conditions: string[] = ['a.club_id = $1'];
  const params: unknown[] = [filter.clubId];

  if (filter.activeOnly !== false) {
    conditions.push('a.is_active = TRUE');
  }
  if (filter.scopedCategoryIds && filter.scopedCategoryIds.length > 0) {
    params.push(filter.scopedCategoryIds);
    conditions.push(`a.primary_category_id = ANY($${params.length}::UUID[])`);
  }
  if (filter.guardianUserId) {
    params.push(filter.guardianUserId);
    conditions.push(
      `EXISTS (SELECT 1 FROM public.athlete_guardians g WHERE g.athlete_id = a.id AND g.user_id = $${params.length})`,
    );
  }
  if (filter.categoryId) {
    params.push(filter.categoryId);
    conditions.push(`a.primary_category_id = $${params.length}`);
  }
  if (filter.position) {
    params.push(filter.position);
    conditions.push(
      `(a.primary_position = $${params.length}::public.tactical_position OR a.secondary_position = $${params.length}::public.tactical_position)`,
    );
  }
  if (filter.isFollowed !== undefined) {
    params.push(filter.isFollowed);
    conditions.push(`a.is_followed = $${params.length}`);
  }
  if (filter.search) {
    params.push(`%${filter.search.trim()}%`);
    conditions.push(
      `(a.full_name ILIKE $${params.length} OR a.shirt_name ILIKE $${params.length} OR a.external_code ILIKE $${params.length})`,
    );
  }

  const whereClause = conditions.join(' AND ');

  const countRes = await dbQuery<{ total: string }>(
    `SELECT COUNT(*)::TEXT AS total FROM public.athletes a WHERE ${whereClause}`,
    params,
  );
  const total = Number(countRes.rows[0]?.total ?? 0);

  const dataParams = [...params, pagination.limit, pagination.offset];
  const rowsRes = await dbQuery<AthleteDbRow>(
    `
    SELECT
      a.id, a.club_id, a.primary_category_id, cat.name AS primary_category_name,
      a.external_code, a.full_name, a.shirt_name, a.jersey_number, a.birth_date,
      DATE_PART('year', AGE(CURRENT_DATE, a.birth_date))::TEXT AS age_years,
      a.nationality, a.dominant_foot, a.primary_position, a.secondary_position,
      a.bond_type, a.contract_end_date, a.photo_storage_key, a.is_followed, a.is_active,
      (
        SELECT c.status
        FROM public.athlete_lgpd_consents c
        WHERE c.athlete_id = a.id
        ORDER BY c.created_at DESC
        LIMIT 1
      ) AS latest_lgpd_status,
      a.created_at, a.updated_at
    FROM public.athletes a
    LEFT JOIN public.categories cat ON cat.id = a.primary_category_id
    WHERE ${whereClause}
    ORDER BY a.is_followed DESC, a.full_name ASC
    LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}
    `,
    dataParams,
  );

  return buildPaginatedResult(rowsRes.rows.map(mapAthleteRow), total, pagination);
}

export async function findAthleteById(
  athleteId: string,
  clubId: string,
): Promise<AthleteRecord | null> {
  const res = await dbQuery<AthleteDbRow>(
    `
    SELECT
      a.id, a.club_id, a.primary_category_id, cat.name AS primary_category_name,
      a.external_code, a.full_name, a.shirt_name, a.jersey_number, a.birth_date,
      DATE_PART('year', AGE(CURRENT_DATE, a.birth_date))::TEXT AS age_years,
      a.nationality, a.dominant_foot, a.primary_position, a.secondary_position,
      a.bond_type, a.contract_end_date, a.photo_storage_key, a.is_followed, a.is_active,
      (
        SELECT c.status
        FROM public.athlete_lgpd_consents c
        WHERE c.athlete_id = a.id
        ORDER BY c.created_at DESC
        LIMIT 1
      ) AS latest_lgpd_status,
      a.created_at, a.updated_at
    FROM public.athletes a
    LEFT JOIN public.categories cat ON cat.id = a.primary_category_id
    WHERE a.id = $1 AND a.club_id = $2 AND a.is_active = TRUE
    LIMIT 1
    `,
    [athleteId, clubId],
  );
  return res.rows[0] ? mapAthleteRow(res.rows[0]) : null;
}

export async function findAthleteByExternalCode(
  clubId: string,
  externalCode: string,
  client?: PoolClient,
): Promise<{ id: string; primaryCategoryId: string | null } | null> {
  const res = await dbQuery<{ id: string; primary_category_id: string | null }>(
    `
    SELECT id, primary_category_id
    FROM public.athletes
    WHERE club_id = $1 AND external_code = $2 AND is_active = TRUE
    LIMIT 1
    `,
    [clubId, externalCode],
    client,
  );
  return res.rows[0]
    ? { id: res.rows[0].id, primaryCategoryId: res.rows[0].primary_category_id }
    : null;
}

export interface CreateAthleteInput {
  clubId: string;
  primaryCategoryId?: string | null;
  externalCode: string;
  fullName: string;
  shirtName?: string | null;
  jerseyNumber?: number | null;
  birthDate: string;
  nationality?: string;
  dominantFoot?: DominantFoot;
  primaryPosition: TacticalPosition;
  secondaryPosition?: TacticalPosition | null;
  bondType?: string | null;
  contractEndDate?: string | null;
  photoStorageKey?: string | null;
  isFollowed?: boolean;
  createdByUserId: string;
}

export async function createAthlete(
  input: CreateAthleteInput,
  client?: PoolClient,
): Promise<AthleteRecord> {
  const res = await dbQuery<{ id: string }>(
    `
    INSERT INTO public.athletes (
      club_id, primary_category_id, external_code, full_name, shirt_name, jersey_number,
      birth_date, nationality, dominant_foot, primary_position, secondary_position,
      bond_type, contract_end_date, photo_storage_key, is_followed, created_by_user_id
    )
    VALUES (
      $1, $2, $3, $4, $5, $6,
      $7::DATE, $8, $9::public.dominant_foot, $10::public.tactical_position, $11::public.tactical_position,
      $12, $13::DATE, $14, $15, $16
    )
    RETURNING id
    `,
    [
      input.clubId,
      input.primaryCategoryId ?? null,
      input.externalCode,
      input.fullName,
      input.shirtName ?? null,
      input.jerseyNumber ?? null,
      input.birthDate,
      input.nationality ?? 'Brasil',
      input.dominantFoot ?? 'direito',
      input.primaryPosition,
      input.secondaryPosition ?? null,
      input.bondType ?? 'Formação Base',
      input.contractEndDate ?? null,
      input.photoStorageKey ?? null,
      input.isFollowed ?? false,
      input.createdByUserId,
    ],
    client,
  );

  const created = await findAthleteById(res.rows[0].id, input.clubId);
  if (!created) {
    throw new Error('Falha ao recuperar atleta recém-criado.');
  }
  return created;
}

export async function updateAthlete(
  athleteId: string,
  clubId: string,
  patch: Partial<{
    primaryCategoryId: string | null;
    fullName: string;
    shirtName: string | null;
    jerseyNumber: number | null;
    birthDate: string;
    nationality: string;
    dominantFoot: DominantFoot;
    primaryPosition: TacticalPosition;
    secondaryPosition: TacticalPosition | null;
    bondType: string | null;
    contractEndDate: string | null;
    photoStorageKey: string | null;
    isFollowed: boolean;
    isActive: boolean;
  }>,
): Promise<AthleteRecord | null> {
  const fieldMap: Array<[keyof typeof patch, string, string?]> = [
    ['primaryCategoryId', 'primary_category_id'],
    ['fullName', 'full_name'],
    ['shirtName', 'shirt_name'],
    ['jerseyNumber', 'jersey_number'],
    ['birthDate', 'birth_date', '::DATE'],
    ['nationality', 'nationality'],
    ['dominantFoot', 'dominant_foot', '::public.dominant_foot'],
    ['primaryPosition', 'primary_position', '::public.tactical_position'],
    ['secondaryPosition', 'secondary_position', '::public.tactical_position'],
    ['bondType', 'bond_type'],
    ['contractEndDate', 'contract_end_date', '::DATE'],
    ['photoStorageKey', 'photo_storage_key'],
    ['isFollowed', 'is_followed'],
    ['isActive', 'is_active'],
  ];

  const sets: string[] = [];
  const params: unknown[] = [];

  for (const [key, col, cast] of fieldMap) {
    if (patch[key] !== undefined) {
      params.push(patch[key]);
      sets.push(`${col} = $${params.length}${cast ?? ''}`);
    }
  }

  if (sets.length === 0) {
    return findAthleteById(athleteId, clubId);
  }

  params.push(athleteId, clubId);
  const res = await dbQuery<{ id: string }>(
    `
    UPDATE public.athletes
    SET ${sets.join(', ')}
    WHERE id = $${params.length - 1} AND club_id = $${params.length} AND is_active = TRUE
    RETURNING id
    `,
    params,
  );
  if (!res.rows[0]) return null;
  return findAthleteById(athleteId, clubId);
}

export async function deactivateAthleteById(
  athleteId: string,
  clubId: string,
): Promise<{ id: string; fullName: string; externalCode: string } | null> {
  return withTransaction(async (client) => {
    const existingRes = await client.query<{
      id: string;
      full_name: string;
      external_code: string;
    }>(
      `
      SELECT id, full_name, external_code
      FROM public.athletes
      WHERE id = $1 AND club_id = $2 AND is_active = TRUE
      FOR UPDATE
      `,
      [athleteId, clubId],
    );

    const target = existingRes.rows[0];
    if (!target) return null;

    await client.query(
      `
      UPDATE public.athletes
      SET is_active = FALSE,
          is_followed = FALSE,
          external_code = LEFT('X_' || REPLACE(id::TEXT, '-', ''), 32)
      WHERE id = $1 AND club_id = $2 AND is_active = TRUE
      `,
      [athleteId, clubId],
    );

    return {
      id: target.id,
      fullName: target.full_name,
      externalCode: target.external_code,
    };
  });
}

// --- Guardians & LGPD ---

export interface GuardianRecord {
  id: string;
  athleteId: string;
  userId: string | null;
  fullName: string;
  relationship: string;
  hasCpfRegistered: boolean;
  email: string | null;
  phone: string | null;
  isPrimaryLegalGuardian: boolean;
  createdAt: string;
  updatedAt: string;
}

export async function isUserGuardianOfAthlete(
  userId: string,
  athleteId: string,
): Promise<boolean> {
  const res = await dbQuery<{ found: number }>(
    `SELECT 1 AS found FROM public.athlete_guardians WHERE athlete_id = $1 AND user_id = $2 LIMIT 1`,
    [athleteId, userId],
  );
  return (res.rowCount ?? 0) > 0;
}

export async function listGuardiansByAthlete(athleteId: string): Promise<GuardianRecord[]> {
  const res = await dbQuery<{
    id: string;
    athlete_id: string;
    user_id: string | null;
    full_name: string;
    relationship: string;
    has_cpf: boolean;
    email: string | null;
    phone: string | null;
    is_primary_legal_guardian: boolean;
    created_at: Date;
    updated_at: Date;
  }>(
    `
    SELECT
      id, athlete_id, user_id, full_name, relationship,
      (cpf_encrypted IS NOT NULL OR cpf_hmac_hash IS NOT NULL) AS has_cpf,
      email::TEXT, phone, is_primary_legal_guardian, created_at, updated_at
    FROM public.athlete_guardians
    WHERE athlete_id = $1
    ORDER BY is_primary_legal_guardian DESC, created_at ASC
    `,
    [athleteId],
  );

  return res.rows.map((r) => ({
    id: r.id,
    athleteId: r.athlete_id,
    userId: r.user_id,
    fullName: r.full_name,
    relationship: r.relationship,
    hasCpfRegistered: r.has_cpf,
    email: r.email,
    phone: r.phone,
    isPrimaryLegalGuardian: r.is_primary_legal_guardian,
    createdAt: r.created_at.toISOString(),
    updatedAt: r.updated_at.toISOString(),
  }));
}

export async function createGuardian(input: {
  athleteId: string;
  userId?: string | null;
  fullName: string;
  relationship: string;
  cpfEncrypted?: Buffer | null;
  cpfHmacHash?: string | null;
  email?: string | null;
  phone?: string | null;
  isPrimaryLegalGuardian?: boolean;
}): Promise<GuardianRecord> {
  const res = await dbQuery<{
    id: string;
    athlete_id: string;
    user_id: string | null;
    full_name: string;
    relationship: string;
    has_cpf: boolean;
    email: string | null;
    phone: string | null;
    is_primary_legal_guardian: boolean;
    created_at: Date;
    updated_at: Date;
  }>(
    `
    INSERT INTO public.athlete_guardians (
      athlete_id, user_id, full_name, relationship, cpf_encrypted, cpf_hmac_hash,
      email, phone, is_primary_legal_guardian
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    RETURNING
      id, athlete_id, user_id, full_name, relationship,
      (cpf_encrypted IS NOT NULL OR cpf_hmac_hash IS NOT NULL) AS has_cpf,
      email::TEXT, phone, is_primary_legal_guardian, created_at, updated_at
    `,
    [
      input.athleteId,
      input.userId ?? null,
      input.fullName,
      input.relationship,
      input.cpfEncrypted ?? null,
      input.cpfHmacHash ?? null,
      input.email ?? null,
      input.phone ?? null,
      input.isPrimaryLegalGuardian ?? true,
    ],
  );
  const r = res.rows[0];
  return {
    id: r.id,
    athleteId: r.athlete_id,
    userId: r.user_id,
    fullName: r.full_name,
    relationship: r.relationship,
    hasCpfRegistered: r.has_cpf,
    email: r.email,
    phone: r.phone,
    isPrimaryLegalGuardian: r.is_primary_legal_guardian,
    createdAt: r.created_at.toISOString(),
    updatedAt: r.updated_at.toISOString(),
  };
}

export interface LgpdConsentRecord {
  id: string;
  athleteId: string;
  guardianId: string;
  guardianName: string;
  status: LgpdConsentStatus;
  consentVersion: string;
  scopeSportAnalytics: boolean;
  scopeBiometricsGrowth: boolean;
  scopeMedicalAnamnesis: boolean;
  scopeMediaPhoto: boolean;
  signedAt: string | null;
  validUntil: string | null;
  revokedAt: string | null;
  revocationReason: string | null;
  termStorageKey: string | null;
  createdAt: string;
}

export async function listLgpdConsentsByAthlete(athleteId: string): Promise<LgpdConsentRecord[]> {
  const res = await dbQuery<{
    id: string;
    athlete_id: string;
    guardian_id: string;
    guardian_name: string;
    status: LgpdConsentStatus;
    consent_version: string;
    scope_sport_analytics: boolean;
    scope_biometrics_growth: boolean;
    scope_medical_anamnesis: boolean;
    scope_media_photo: boolean;
    signed_at: Date | null;
    valid_until: Date | null;
    revoked_at: Date | null;
    revocation_reason: string | null;
    term_storage_key: string | null;
    created_at: Date;
  }>(
    `
    SELECT
      c.id, c.athlete_id, c.guardian_id, g.full_name AS guardian_name,
      c.status, c.consent_version, c.scope_sport_analytics, c.scope_biometrics_growth,
      c.scope_medical_anamnesis, c.scope_media_photo, c.signed_at, c.valid_until,
      c.revoked_at, c.revocation_reason, c.term_storage_key, c.created_at
    FROM public.athlete_lgpd_consents c
    JOIN public.athlete_guardians g ON g.id = c.guardian_id
    WHERE c.athlete_id = $1
    ORDER BY c.created_at DESC
    `,
    [athleteId],
  );

  return res.rows.map((r) => ({
    id: r.id,
    athleteId: r.athlete_id,
    guardianId: r.guardian_id,
    guardianName: r.guardian_name,
    status: r.status,
    consentVersion: r.consent_version,
    scopeSportAnalytics: r.scope_sport_analytics,
    scopeBiometricsGrowth: r.scope_biometrics_growth,
    scopeMedicalAnamnesis: r.scope_medical_anamnesis,
    scopeMediaPhoto: r.scope_media_photo,
    signedAt: r.signed_at ? r.signed_at.toISOString() : null,
    validUntil: r.valid_until ? formatDateOnly(r.valid_until) : null,
    revokedAt: r.revoked_at ? r.revoked_at.toISOString() : null,
    revocationReason: r.revocation_reason,
    termStorageKey: r.term_storage_key,
    createdAt: r.created_at.toISOString(),
  }));
}

export async function hasActiveLgpdConsentForScope(
  athleteId: string,
  scope: LgpdScope,
): Promise<boolean> {
  const scopeColumnMap: Record<LgpdScope, string> = {
    scope_sport_analytics: 'scope_sport_analytics',
    scope_biometrics_growth: 'scope_biometrics_growth',
    scope_medical_anamnesis: 'scope_medical_anamnesis',
    scope_media_photo: 'scope_media_photo',
  };
  const col = scopeColumnMap[scope];
  const res = await dbQuery<{ ok: number }>(
    `
    SELECT 1 AS ok
    FROM public.athlete_lgpd_consents
    WHERE athlete_id = $1
      AND status = 'ativo'
      AND revoked_at IS NULL
      AND (valid_until IS NULL OR valid_until >= CURRENT_DATE)
      AND ${col} = TRUE
    ORDER BY signed_at DESC
    LIMIT 1
    `,
    [athleteId],
  );
  return (res.rowCount ?? 0) > 0;
}

export async function createLgpdConsent(input: {
  athleteId: string;
  guardianId: string;
  status: LgpdConsentStatus;
  consentVersion: string;
  scopeSportAnalytics: boolean;
  scopeBiometricsGrowth: boolean;
  scopeMedicalAnamnesis: boolean;
  scopeMediaPhoto: boolean;
  signedAt?: string | null;
  validUntil?: string | null;
  signedIp?: string | null;
  termStorageKey?: string | null;
  recordedByUserId: string;
}): Promise<{ id: string }> {
  const res = await dbQuery<{ id: string }>(
    `
    INSERT INTO public.athlete_lgpd_consents (
      athlete_id, guardian_id, status, consent_version,
      scope_sport_analytics, scope_biometrics_growth, scope_medical_anamnesis, scope_media_photo,
      signed_at, valid_until, signed_ip, term_storage_key, recorded_by_user_id
    )
    VALUES (
      $1, $2, $3::public.lgpd_consent_status, $4,
      $5, $6, $7, $8,
      $9::TIMESTAMPTZ, $10::DATE, $11::INET, $12, $13
    )
    RETURNING id
    `,
    [
      input.athleteId,
      input.guardianId,
      input.status,
      input.consentVersion,
      input.scopeSportAnalytics,
      input.scopeBiometricsGrowth,
      input.scopeMedicalAnamnesis,
      input.scopeMediaPhoto,
      input.signedAt ?? (input.status === 'ativo' ? new Date().toISOString() : null),
      input.validUntil ?? null,
      input.signedIp ?? null,
      input.termStorageKey ?? null,
      input.recordedByUserId,
    ],
  );
  return { id: res.rows[0].id };
}

export async function revokeLgpdConsent(
  consentId: string,
  athleteId: string,
  reason: string,
): Promise<boolean> {
  const res = await dbQuery(
    `
    UPDATE public.athlete_lgpd_consents
    SET status = 'revogado', revoked_at = NOW(), revocation_reason = $3
    WHERE id = $1 AND athlete_id = $2 AND status <> 'revogado'
    `,
    [consentId, athleteId, reason],
  );
  return (res.rowCount ?? 0) > 0;
}

// --- Athlete Documents ---

export interface AthleteDocumentRecord {
  id: string;
  athleteId: string;
  documentType: DocumentType;
  title: string;
  storageKey: string;
  mimeType: string;
  fileSizeBytes: number;
  checksumSha256: string;
  status: VerificationStatus;
  issuedAt: string | null;
  expiresAt: string | null;
  verifiedByUserId: string | null;
  verifiedAt: string | null;
  rejectionReason: string | null;
  createdAt: string;
}

export async function listAthleteDocuments(athleteId: string): Promise<AthleteDocumentRecord[]> {
  const res = await dbQuery<{
    id: string;
    athlete_id: string;
    document_type: DocumentType;
    title: string;
    storage_key: string;
    mime_type: string;
    file_size_bytes: string;
    checksum_sha256: string;
    status: VerificationStatus;
    issued_at: Date | null;
    expires_at: Date | null;
    verified_by_user_id: string | null;
    verified_at: Date | null;
    rejection_reason: string | null;
    created_at: Date;
  }>(
    `
    SELECT
      id, athlete_id, document_type, title, storage_key, mime_type,
      file_size_bytes::TEXT, checksum_sha256, status, issued_at, expires_at,
      verified_by_user_id, verified_at, rejection_reason, created_at
    FROM public.athlete_documents
    WHERE athlete_id = $1
    ORDER BY created_at DESC
    `,
    [athleteId],
  );

  return res.rows.map((r) => ({
    id: r.id,
    athleteId: r.athlete_id,
    documentType: r.document_type,
    title: r.title,
    storageKey: r.storage_key,
    mimeType: r.mime_type,
    fileSizeBytes: Number(r.file_size_bytes),
    checksumSha256: r.checksum_sha256,
    status: r.status,
    issuedAt: r.issued_at ? formatDateOnly(r.issued_at) : null,
    expiresAt: r.expires_at ? formatDateOnly(r.expires_at) : null,
    verifiedByUserId: r.verified_by_user_id,
    verifiedAt: r.verified_at ? r.verified_at.toISOString() : null,
    rejectionReason: r.rejection_reason,
    createdAt: r.created_at.toISOString(),
  }));
}

export async function createAthleteDocument(input: {
  athleteId: string;
  documentType: DocumentType;
  title: string;
  storageKey: string;
  mimeType: string;
  fileSizeBytes: number;
  checksumSha256: string;
  issuedAt?: string | null;
  expiresAt?: string | null;
}): Promise<{ id: string }> {
  const res = await dbQuery<{ id: string }>(
    `
    INSERT INTO public.athlete_documents (
      athlete_id, document_type, title, storage_key, mime_type,
      file_size_bytes, checksum_sha256, issued_at, expires_at
    )
    VALUES ($1, $2::public.document_type, $3, $4, $5, $6, $7, $8::DATE, $9::DATE)
    RETURNING id
    `,
    [
      input.athleteId,
      input.documentType,
      input.title,
      input.storageKey,
      input.mimeType,
      input.fileSizeBytes,
      input.checksumSha256,
      input.issuedAt ?? null,
      input.expiresAt ?? null,
    ],
  );
  return { id: res.rows[0].id };
}

export async function verifyAthleteDocument(
  documentId: string,
  athleteId: string,
  input: {
    status: VerificationStatus;
    verifiedByUserId: string;
    rejectionReason?: string | null;
  },
): Promise<boolean> {
  const res = await dbQuery(
    `
    UPDATE public.athlete_documents
    SET status = $3::public.verification_status,
        verified_by_user_id = $4,
        verified_at = NOW(),
        rejection_reason = $5
    WHERE id = $1 AND athlete_id = $2
    `,
    [
      documentId,
      athleteId,
      input.status,
      input.verifiedByUserId,
      input.rejectionReason ?? null,
    ],
  );
  return (res.rowCount ?? 0) > 0;
}
