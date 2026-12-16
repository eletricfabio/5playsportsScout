import type { PoolClient } from 'pg';
import { getBootstrapAdminEmails } from '../config/env.ts';
import { dbQuery, withTransaction } from '../db/pool.ts';
import type {
  AuthenticatedUser,
  AuthSessionMeta,
  RbacRole,
  UserMembership,
  VerifiedFirebaseIdentity,
} from '../types/domain.ts';
import { ConflictError, ForbiddenError } from '../utils/errors.ts';

export interface DbUser {
  id: string;
  firebaseUid: string;
  email: string;
  fullName: string;
  professionalRegister: string | null;
  phone: string | null;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ClubSummary {
  id: string;
  name: string;
  shortCode: string;
  country: string;
  city: string | null;
  stateUf: string | null;
  logoStorageKey: string | null;
  isActive: boolean;
  legalName: string | null;
  cnpj: string | null;
  isSaf: boolean;
  clubSize: string | null;
  competitionSeries: string | null;
  competitionDivision: string | null;
  accessTier: string | null;
  responsibleName: string | null;
  responsibleRole: string | null;
  responsiblePhone: string | null;
  responsibleEmail: string | null;
  postalCode: string | null;
  streetAddress: string | null;
  addressNumber: string | null;
  addressComplement: string | null;
  neighborhood: string | null;
  trainingCenterName: string | null;
  trainingCenterAddress: string | null;
}

export interface ClubInstitutionalInput {
  legalName?: string | null;
  cnpj?: string | null;
  isSaf?: boolean;
  clubSize?: string | null;
  competitionSeries?: string | null;
  competitionDivision?: string | null;
  accessTier?: string | null;
  responsibleName?: string | null;
  responsibleRole?: string | null;
  responsiblePhone?: string | null;
  responsibleEmail?: string | null;
  postalCode?: string | null;
  streetAddress?: string | null;
  addressNumber?: string | null;
  addressComplement?: string | null;
  neighborhood?: string | null;
  trainingCenterName?: string | null;
  trainingCenterAddress?: string | null;
}

interface ClubDbRow {
  id: string;
  name: string;
  short_code: string;
  country: string;
  city: string | null;
  state_uf: string | null;
  logo_storage_key: string | null;
  is_active: boolean;
  legal_name: string | null;
  cnpj: string | null;
  is_saf: boolean | null;
  club_size: string | null;
  competition_series: string | null;
  competition_division: string | null;
  access_tier: string | null;
  responsible_name: string | null;
  responsible_role: string | null;
  responsible_phone: string | null;
  responsible_email: string | null;
  postal_code: string | null;
  street_address: string | null;
  address_number: string | null;
  address_complement: string | null;
  neighborhood: string | null;
  training_center_name: string | null;
  training_center_address: string | null;
}

const CLUB_SELECT_COLUMNS = `
  id, name, short_code, country, city, state_uf, logo_storage_key, is_active,
  legal_name, cnpj, is_saf, club_size, competition_series, competition_division,
  access_tier, responsible_name, responsible_role, responsible_phone, responsible_email,
  postal_code, street_address, address_number, address_complement, neighborhood,
  training_center_name, training_center_address
`;

const CLUB_SELECT_COLUMNS_ALIASED = `
  c.id, c.name, c.short_code, c.country, c.city, c.state_uf, c.logo_storage_key, c.is_active,
  c.legal_name, c.cnpj, c.is_saf, c.club_size, c.competition_series, c.competition_division,
  c.access_tier, c.responsible_name, c.responsible_role, c.responsible_phone, c.responsible_email,
  c.postal_code, c.street_address, c.address_number, c.address_complement, c.neighborhood,
  c.training_center_name, c.training_center_address
`;

function mapClubRow(r: ClubDbRow): ClubSummary {
  return {
    id: r.id,
    name: r.name,
    shortCode: r.short_code,
    country: r.country,
    city: r.city,
    stateUf: r.state_uf,
    logoStorageKey: r.logo_storage_key,
    isActive: r.is_active,
    legalName: r.legal_name,
    cnpj: r.cnpj,
    isSaf: Boolean(r.is_saf),
    clubSize: r.club_size,
    competitionSeries: r.competition_series,
    competitionDivision: r.competition_division,
    accessTier: r.access_tier,
    responsibleName: r.responsible_name,
    responsibleRole: r.responsible_role,
    responsiblePhone: r.responsible_phone,
    responsibleEmail: r.responsible_email,
    postalCode: r.postal_code,
    streetAddress: r.street_address,
    addressNumber: r.address_number,
    addressComplement: r.address_complement,
    neighborhood: r.neighborhood,
    trainingCenterName: r.training_center_name,
    trainingCenterAddress: r.training_center_address,
  };
}

let clubProfileColumnsReadyPromise: Promise<void> | null = null;

async function ensureClubProfileColumnsReady(): Promise<void> {
  if (!clubProfileColumnsReadyPromise) {
    clubProfileColumnsReadyPromise = dbQuery(`
      ALTER TABLE public.clubs
        ADD COLUMN IF NOT EXISTS legal_name VARCHAR(200),
        ADD COLUMN IF NOT EXISTS cnpj VARCHAR(20),
        ADD COLUMN IF NOT EXISTS is_saf BOOLEAN NOT NULL DEFAULT FALSE,
        ADD COLUMN IF NOT EXISTS club_size VARCHAR(60),
        ADD COLUMN IF NOT EXISTS competition_series VARCHAR(60),
        ADD COLUMN IF NOT EXISTS competition_division VARCHAR(60),
        ADD COLUMN IF NOT EXISTS access_tier VARCHAR(80),
        ADD COLUMN IF NOT EXISTS responsible_name VARCHAR(160),
        ADD COLUMN IF NOT EXISTS responsible_role VARCHAR(80),
        ADD COLUMN IF NOT EXISTS responsible_phone VARCHAR(32),
        ADD COLUMN IF NOT EXISTS responsible_email VARCHAR(180),
        ADD COLUMN IF NOT EXISTS postal_code VARCHAR(12),
        ADD COLUMN IF NOT EXISTS street_address VARCHAR(200),
        ADD COLUMN IF NOT EXISTS address_number VARCHAR(20),
        ADD COLUMN IF NOT EXISTS address_complement VARCHAR(100),
        ADD COLUMN IF NOT EXISTS neighborhood VARCHAR(100),
        ADD COLUMN IF NOT EXISTS training_center_name VARCHAR(160),
        ADD COLUMN IF NOT EXISTS training_center_address VARCHAR(300);
    `)
      .then(() => undefined)
      .catch((err) => {
        clubProfileColumnsReadyPromise = null;
        throw err;
      });
  }
  await clubProfileColumnsReadyPromise;
}

export interface CategorySummary {
  id: string;
  clubId: string;
  name: string;
  birthYear: number | null;
  seasonLabel: string;
  isActive: boolean;
}

export interface SyncedFirebaseSessionResult {
  user: AuthenticatedUser;
  clubs: ClubSummary[];
  session: AuthSessionMeta;
}

interface UserRow {
  id: string;
  firebase_uid: string;
  email: string;
  full_name: string;
  professional_register: string | null;
  phone: string | null;
  is_active: boolean;
  last_login_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

function mapUserRow(row: UserRow): DbUser {
  return {
    id: row.id,
    firebaseUid: row.firebase_uid,
    email: row.email,
    fullName: row.full_name,
    professionalRegister: row.professional_register,
    phone: row.phone,
    isActive: row.is_active,
    lastLoginAt: row.last_login_at ? row.last_login_at.toISOString() : null,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

export function resolveSafeFullName(rawName: string | null | undefined, email: string): string {
  const trimmedName = rawName?.trim() ?? '';
  if (trimmedName.length >= 2) {
    return trimmedName.slice(0, 160);
  }
  const emailPrefix = email.split('@')[0]?.trim() ?? '';
  if (emailPrefix.length >= 2) {
    return emailPrefix.slice(0, 160);
  }
  return 'Usuário 5Play';
}

export function isPlaceholderFullName(currentFullName: string, email: string): boolean {
  const trimmed = currentFullName.trim();
  if (trimmed === 'Usuário 5Play') return true;
  const emailPrefix = email.split('@')[0]?.trim() ?? '';
  return Boolean(emailPrefix && trimmed.toLowerCase() === emailPrefix.toLowerCase());
}

function getPgErrorCode(err: unknown): string {
  return typeof err === 'object' && err !== null && 'code' in err
    ? String((err as { code?: string }).code)
    : '';
}

export async function findUserByFirebaseUid(
  firebaseUid: string,
  client?: PoolClient,
): Promise<DbUser | null> {
  const res = await dbQuery<UserRow>(
    `
    SELECT id, firebase_uid, email::TEXT, full_name, professional_register, phone,
           is_active, last_login_at, created_at, updated_at
    FROM public.users
    WHERE firebase_uid = $1
    LIMIT 1
    `,
    [firebaseUid],
    client,
  );
  return res.rows[0] ? mapUserRow(res.rows[0]) : null;
}

export async function findUserByEmail(
  email: string,
  client?: PoolClient,
): Promise<DbUser | null> {
  const res = await dbQuery<UserRow>(
    `
    SELECT id, firebase_uid, email::TEXT, full_name, professional_register, phone,
           is_active, last_login_at, created_at, updated_at
    FROM public.users
    WHERE email = $1
    LIMIT 1
    `,
    [email.trim().toLowerCase()],
    client,
  );
  return res.rows[0] ? mapUserRow(res.rows[0]) : null;
}

export async function findUserById(userId: string, client?: PoolClient): Promise<DbUser | null> {
  const res = await dbQuery<UserRow>(
    `
    SELECT id, firebase_uid, email::TEXT, full_name, professional_register, phone,
           is_active, last_login_at, created_at, updated_at
    FROM public.users
    WHERE id = $1
    LIMIT 1
    `,
    [userId],
    client,
  );
  return res.rows[0] ? mapUserRow(res.rows[0]) : null;
}

export async function updateUserProfile(
  userId: string,
  input: {
    fullName?: string;
    professionalRegister?: string | null;
    phone?: string | null;
  },
): Promise<DbUser | null> {
  const sets: string[] = [];
  const params: unknown[] = [];

  if (input.fullName !== undefined) {
    params.push(input.fullName.trim());
    sets.push(`full_name = $${params.length}`);
  }
  if (input.professionalRegister !== undefined) {
    params.push(input.professionalRegister);
    sets.push(`professional_register = $${params.length}`);
  }
  if (input.phone !== undefined) {
    params.push(input.phone);
    sets.push(`phone = $${params.length}`);
  }

  if (sets.length === 0) {
    return findUserById(userId);
  }

  params.push(userId);
  const res = await dbQuery<UserRow>(
    `
    UPDATE public.users
    SET ${sets.join(', ')}
    WHERE id = $${params.length}
    RETURNING id, firebase_uid, email::TEXT, full_name, professional_register, phone,
              is_active, last_login_at, created_at, updated_at
    `,
    params,
  );
  return res.rows[0] ? mapUserRow(res.rows[0]) : null;
}

export async function listActiveMembershipsByUserId(
  userId: string,
  client?: PoolClient,
): Promise<UserMembership[]> {
  const res = await dbQuery<{
    id: string;
    user_id: string;
    club_id: string;
    club_name: string;
    club_short_code: string;
    category_id: string | null;
    category_name: string | null;
    role: RbacRole;
    is_active: boolean;
  }>(
    `
    SELECT
      m.id,
      m.user_id,
      m.club_id,
      c.name AS club_name,
      c.short_code AS club_short_code,
      m.category_id,
      cat.name AS category_name,
      m.role,
      m.is_active
    FROM public.user_club_memberships m
    JOIN public.clubs c ON c.id = m.club_id AND c.is_active = TRUE
    LEFT JOIN public.categories cat ON cat.id = m.category_id AND cat.is_active = TRUE
    WHERE m.user_id = $1
      AND m.is_active = TRUE
      AND m.revoked_at IS NULL
    ORDER BY c.name ASC, m.role ASC
    `,
    [userId],
    client,
  );

  return res.rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    clubId: r.club_id,
    clubName: r.club_name,
    clubShortCode: r.club_short_code,
    categoryId: r.category_id,
    categoryName: r.category_name,
    role: r.role,
    isActive: r.is_active,
  }));
}

export async function listUserAccessibleClubs(
  userId: string,
  client?: PoolClient,
): Promise<ClubSummary[]> {
  if (!client) {
    await ensureClubProfileColumnsReady();
  }
  const res = await dbQuery<ClubDbRow>(
    `
    SELECT DISTINCT
      ${CLUB_SELECT_COLUMNS_ALIASED}
    FROM public.clubs c
    JOIN public.user_club_memberships m ON m.club_id = c.id
    WHERE m.user_id = $1
      AND m.is_active = TRUE
      AND m.revoked_at IS NULL
      AND c.is_active = TRUE
    ORDER BY c.name ASC
    `,
    [userId],
    client,
  );

  return res.rows.map(mapClubRow);
}

async function upsertAndLinkUserInTx(
  client: PoolClient,
  identity: VerifiedFirebaseIdentity,
): Promise<DbUser> {
  const normalizedEmail = identity.email.trim().toLowerCase();
  const safeDisplayName = resolveSafeFullName(identity.fullName, normalizedEmail);

  const byUidRes = await client.query<UserRow>(
    `
    SELECT id, firebase_uid, email::TEXT, full_name, professional_register, phone,
           is_active, last_login_at, created_at, updated_at
    FROM public.users
    WHERE firebase_uid = $1
    FOR UPDATE
    `,
    [identity.firebaseUid],
  );

  if (byUidRes.rows[0]) {
    const existing = mapUserRow(byUidRes.rows[0]);
    if (!existing.isActive) {
      throw new ForbiddenError(
        'Usuário desativado no 5Play Sports Scout.',
        'USER_INACTIVE',
      );
    }

    const emailChanged = existing.email.toLowerCase() !== normalizedEmail;
    const shouldUpgradeName =
      Boolean(identity.fullName && identity.fullName.trim().length >= 2) &&
      isPlaceholderFullName(existing.fullName, existing.email);

    let nextEmail = existing.email;
    if (emailChanged && identity.emailVerified) {
      const emailOwner = await findUserByEmail(normalizedEmail, client);
      if (emailOwner && emailOwner.id !== existing.id) {
        throw new ConflictError(
          'Este e-mail já está associado a outro cadastro no PostgreSQL.',
          'EMAIL_ALREADY_IN_USE',
        );
      }
      nextEmail = normalizedEmail;
    }

    const nextFullName = shouldUpgradeName ? safeDisplayName : existing.fullName;
    const updatedRes = await client.query<UserRow>(
      `
      UPDATE public.users
      SET email = $1,
          full_name = $2,
          last_login_at = NOW()
      WHERE id = $3
      RETURNING id, firebase_uid, email::TEXT, full_name, professional_register, phone,
                is_active, last_login_at, created_at, updated_at
      `,
      [nextEmail, nextFullName, existing.id],
    );
    return mapUserRow(updatedRes.rows[0]);
  }

  const byEmailRes = await client.query<UserRow>(
    `
    SELECT id, firebase_uid, email::TEXT, full_name, professional_register, phone,
           is_active, last_login_at, created_at, updated_at
    FROM public.users
    WHERE email = $1
    FOR UPDATE
    `,
    [normalizedEmail],
  );

  if (byEmailRes.rows[0]) {
    const existingByEmail = mapUserRow(byEmailRes.rows[0]);
    if (!existingByEmail.isActive) {
      throw new ForbiddenError(
        'Usuário desativado no 5Play Sports Scout.',
        'USER_INACTIVE',
      );
    }
    if (!identity.emailVerified) {
      throw new ForbiddenError(
        'Este e-mail já possui uma conta vinculada. Entre com Google ou confirme a propriedade do e-mail.',
        'EMAIL_ACCOUNT_CONFLICT',
      );
    }

    const shouldUpgradeName =
      Boolean(identity.fullName && identity.fullName.trim().length >= 2) &&
      isPlaceholderFullName(existingByEmail.fullName, existingByEmail.email);

    const relinkedRes = await client.query<UserRow>(
      `
      UPDATE public.users
      SET firebase_uid = $1,
          full_name = $2,
          last_login_at = NOW()
      WHERE id = $3
      RETURNING id, firebase_uid, email::TEXT, full_name, professional_register, phone,
                is_active, last_login_at, created_at, updated_at
      `,
      [
        identity.firebaseUid,
        shouldUpgradeName ? safeDisplayName : existingByEmail.fullName,
        existingByEmail.id,
      ],
    );
    return mapUserRow(relinkedRes.rows[0]);
  }

  try {
    await client.query('SAVEPOINT insert_firebase_user');
    const insertedRes = await client.query<UserRow>(
      `
      INSERT INTO public.users (firebase_uid, email, full_name, is_active, last_login_at)
      VALUES ($1, $2, $3, TRUE, NOW())
      RETURNING id, firebase_uid, email::TEXT, full_name, professional_register, phone,
                is_active, last_login_at, created_at, updated_at
      `,
      [identity.firebaseUid, normalizedEmail, safeDisplayName],
    );
    await client.query('RELEASE SAVEPOINT insert_firebase_user');
    return mapUserRow(insertedRes.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK TO SAVEPOINT insert_firebase_user').catch(() => undefined);
    if (getPgErrorCode(err) !== '23505') {
      throw err;
    }

    // Concurrent insert race recovery within transaction
    const racedByUid = await findUserByFirebaseUid(identity.firebaseUid, client);
    if (racedByUid) {
      if (!racedByUid.isActive) {
        throw new ForbiddenError('Usuário desativado no 5Play Sports Scout.', 'USER_INACTIVE');
      }
      return racedByUid;
    }

    const racedByEmail = await findUserByEmail(normalizedEmail, client);
    if (racedByEmail) {
      if (!racedByEmail.isActive) {
        throw new ForbiddenError('Usuário desativado no 5Play Sports Scout.', 'USER_INACTIVE');
      }
      if (!identity.emailVerified) {
        throw new ForbiddenError(
          'Este e-mail já possui uma conta vinculada. Entre com Google ou confirme a propriedade do e-mail.',
          'EMAIL_ACCOUNT_CONFLICT',
        );
      }
      const linkedRes = await client.query<UserRow>(
        `
        UPDATE public.users
        SET firebase_uid = $1,
            last_login_at = NOW()
        WHERE id = $2
        RETURNING id, firebase_uid, email::TEXT, full_name, professional_register, phone,
                  is_active, last_login_at, created_at, updated_at
        `,
        [identity.firebaseUid, racedByEmail.id],
      );
      return mapUserRow(linkedRes.rows[0]);
    }

    throw err;
  }
}

async function claimPendingInvitationsInTx(
  client: PoolClient,
  input: { userId: string; email: string; emailVerified: boolean },
): Promise<{ claimedCount: number; awaitingVerificationCount: number }> {
  const pendingRes = await client.query<{
    id: string;
    club_id: string;
    category_id: string | null;
    role: RbacRole;
    invited_by_user_id: string | null;
  }>(
    `
    SELECT id, club_id, category_id, role, invited_by_user_id
    FROM public.club_email_invitations
    WHERE email = $1
      AND status = 'pendente'
      AND expires_at > NOW()
    FOR UPDATE
    `,
    [input.email.trim().toLowerCase()],
  );

  if (pendingRes.rows.length === 0) {
    return { claimedCount: 0, awaitingVerificationCount: 0 };
  }

  if (!input.emailVerified) {
    return { claimedCount: 0, awaitingVerificationCount: pendingRes.rows.length };
  }

  for (const inv of pendingRes.rows) {
    await client.query(
      `
      INSERT INTO public.user_club_memberships (
        user_id, club_id, category_id, role, is_active, granted_by_user_id
      )
      VALUES ($1, $2, $3, $4::public.rbac_role, TRUE, $5)
      ON CONFLICT (
        user_id,
        club_id,
        COALESCE(category_id, '00000000-0000-0000-0000-000000000000'::UUID),
        role
      )
      WHERE is_active = TRUE
      DO UPDATE SET updated_at = NOW()
      `,
      [input.userId, inv.club_id, inv.category_id, inv.role, inv.invited_by_user_id],
    );

    await client.query(
      `
      UPDATE public.club_email_invitations
      SET status = 'aceito',
          accepted_by_user_id = $2,
          accepted_at = NOW()
      WHERE id = $1
      `,
      [inv.id, input.userId],
    );
  }

  return { claimedCount: pendingRes.rows.length, awaitingVerificationCount: 0 };
}

async function grantBootstrapAdminMembershipsInTx(
  client: PoolClient,
  input: { userId: string; email: string; emailVerified: boolean },
): Promise<void> {
  const bootstrapEmails = getBootstrapAdminEmails();
  const normalized = input.email.trim().toLowerCase();
  if (!bootstrapEmails.has(normalized)) {
    return;
  }
  if (!input.emailVerified && process.env.NODE_ENV === 'production') {
    return;
  }

  const existingCount = await client.query<{ total: number }>(
    `
    SELECT COUNT(*)::int AS total
    FROM public.user_club_memberships
    WHERE user_id = $1 AND is_active = TRUE AND revoked_at IS NULL
    `,
    [input.userId],
  );
  if ((existingCount.rows[0]?.total ?? 0) > 0) {
    return;
  }

  const clubs = await client.query<{ id: string }>(
    `SELECT id FROM public.clubs WHERE is_active = TRUE ORDER BY created_at ASC`,
  );

  if (clubs.rows.length === 0) {
    await client.query(
      `
      INSERT INTO public.clubs (name, short_code, country)
      VALUES ('5Play Sports FC', '5PLAY', 'Brasil')
      ON CONFLICT (short_code) DO NOTHING
      `,
    );
    const seededClubs = await client.query<{ id: string }>(
      `SELECT id FROM public.clubs WHERE is_active = TRUE ORDER BY created_at ASC`,
    );
    clubs.rows.push(...seededClubs.rows);
  }

  for (const club of clubs.rows) {
    await client.query(
      `
      INSERT INTO public.user_club_memberships (user_id, club_id, category_id, role, is_active)
      VALUES ($1, $2, NULL, 'diretor', TRUE)
      ON CONFLICT (
        user_id,
        club_id,
        COALESCE(category_id, '00000000-0000-0000-0000-000000000000'::UUID),
        role
      )
      WHERE is_active = TRUE
      DO NOTHING
      `,
      [input.userId, club.id],
    );
  }
}

export async function syncFirebaseSessionUser(
  identity: VerifiedFirebaseIdentity,
): Promise<SyncedFirebaseSessionResult> {
  await ensureClubProfileColumnsReady();
  return withTransaction(async (client) => {
    const dbUser = await upsertAndLinkUserInTx(client, identity);

    const inviteOutcome = await claimPendingInvitationsInTx(client, {
      userId: dbUser.id,
      email: dbUser.email,
      emailVerified: identity.emailVerified,
    });

    await grantBootstrapAdminMembershipsInTx(client, {
      userId: dbUser.id,
      email: dbUser.email,
      emailVerified: identity.emailVerified,
    });

    if (identity.emailVerified) {
      await client.query(
        `
        UPDATE public.athlete_guardians
        SET user_id = $1
        WHERE email = $2
          AND user_id IS NULL
        `,
        [dbUser.id, dbUser.email.trim().toLowerCase()],
      );
    }

    const [memberships, clubs] = await Promise.all([
      listActiveMembershipsByUserId(dbUser.id, client),
      listUserAccessibleClubs(dbUser.id, client),
    ]);

    return {
      user: {
        id: dbUser.id,
        firebaseUid: dbUser.firebaseUid,
        email: dbUser.email,
        fullName: dbUser.fullName,
        professionalRegister: dbUser.professionalRegister,
        phone: dbUser.phone,
        isActive: dbUser.isActive,
        memberships,
      },
      clubs,
      session: {
        emailVerified: identity.emailVerified,
        signInProvider: identity.signInProvider,
        newlyClaimedInvitations: inviteOutcome.claimedCount,
        pendingInvitationsAwaitingVerification: inviteOutcome.awaitingVerificationCount,
      },
    };
  });
}

export const DEFAULT_CATEGORY_SPECS: ReadonlyArray<{
  name: string;
  ageOffset: number | null;
}> = [
  { name: 'Sub-6', ageOffset: 6 },
  { name: 'Sub-7', ageOffset: 7 },
  { name: 'Sub-8', ageOffset: 8 },
  { name: 'Sub-9', ageOffset: 9 },
  { name: 'Sub-10', ageOffset: 10 },
  { name: 'Sub-11', ageOffset: 11 },
  { name: 'Sub-12', ageOffset: 12 },
  { name: 'Sub-13', ageOffset: 13 },
  { name: 'Sub-14', ageOffset: 14 },
  { name: 'Sub-15', ageOffset: 15 },
  { name: 'Sub-16', ageOffset: 16 },
  { name: 'Sub-17', ageOffset: 17 },
  { name: 'Sub-18', ageOffset: 18 },
  { name: 'Sub-19', ageOffset: 19 },
  { name: 'Sub-20', ageOffset: 20 },
  { name: 'Sub-23', ageOffset: 23 },
  { name: 'Profissional', ageOffset: null },
];

export async function ensureDefaultClubCategories(
  clubId: string,
  client?: PoolClient,
): Promise<void> {
  const countRes = await dbQuery<{ total: number }>(
    `SELECT COUNT(*)::int AS total FROM public.categories WHERE club_id = $1`,
    [clubId],
    client,
  );
  if ((countRes.rows[0]?.total ?? 0) > 0) {
    return;
  }

  const currentYear = new Date().getUTCFullYear();
  const seasonLabel = String(currentYear);
  const names: string[] = [];
  const birthYears: Array<number | null> = [];
  const seasons: string[] = [];

  for (const spec of DEFAULT_CATEGORY_SPECS) {
    names.push(spec.name);
    birthYears.push(spec.ageOffset !== null ? currentYear - spec.ageOffset : null);
    seasons.push(seasonLabel);
  }

  await dbQuery(
    `
    INSERT INTO public.categories (club_id, name, birth_year, season_label, is_active)
    SELECT $1, t.name, t.birth_year, t.season_label, TRUE
    FROM UNNEST($2::varchar[], $3::smallint[], $4::varchar[]) AS t(name, birth_year, season_label)
    ON CONFLICT (club_id, name, season_label) DO NOTHING
    `,
    [clubId, names, birthYears, seasons],
    client,
  );
}

export async function listClubCategories(
  clubId: string,
  client?: PoolClient,
): Promise<CategorySummary[]> {
  await ensureDefaultClubCategories(clubId, client);

  const res = await dbQuery<{
    id: string;
    club_id: string;
    name: string;
    birth_year: number | null;
    season_label: string;
    is_active: boolean;
  }>(
    `
    SELECT id, club_id, name, birth_year, season_label, is_active
    FROM public.categories
    WHERE club_id = $1 AND is_active = TRUE
    ORDER BY birth_year DESC NULLS LAST, name ASC
    `,
    [clubId],
    client,
  );
  return res.rows.map((r) => ({
    id: r.id,
    clubId: r.club_id,
    name: r.name,
    birthYear: r.birth_year,
    seasonLabel: r.season_label,
    isActive: r.is_active,
  }));
}

export async function resolveCategoryIdForBirthDate(
  clubId: string,
  birthDate: string,
  client?: PoolClient,
): Promise<string | null> {
  const birthYear = Number(birthDate.slice(0, 4));
  if (!Number.isFinite(birthYear) || birthYear < 1950 || birthYear > 2035) {
    return null;
  }

  const categories = await listClubCategories(clubId, client);
  if (categories.length === 0) return null;

  const refYear = new Date().getUTCFullYear();
  const ageTurnedThisYear = refYear - birthYear;

  let targetName: string;
  if (ageTurnedThisYear <= 6) {
    targetName = 'Sub-6';
  } else if (ageTurnedThisYear <= 20) {
    targetName = `Sub-${ageTurnedThisYear}`;
  } else if (ageTurnedThisYear <= 23) {
    targetName = 'Sub-23';
  } else {
    targetName = 'Profissional';
  }

  const byExactBirthYear = categories.find((c) => c.birthYear === birthYear);
  if (byExactBirthYear) return byExactBirthYear.id;

  const normalizedTarget = targetName.toLowerCase();
  const byExactName = categories.find((c) => c.name.trim().toLowerCase() === normalizedTarget);
  if (byExactName) return byExactName.id;

  if (ageTurnedThisYear >= 21) {
    const pro = categories.find((c) => c.name.trim().toLowerCase().includes('profissional'));
    if (pro) return pro.id;
  }

  // Fallback to closest category with a birthYear
  const withBirthYear = categories.filter((c) => c.birthYear !== null);
  if (withBirthYear.length > 0) {
    withBirthYear.sort(
      (a, b) => Math.abs((a.birthYear ?? birthYear) - birthYear) - Math.abs((b.birthYear ?? birthYear) - birthYear),
    );
    return withBirthYear[0].id;
  }

  return null;
}

export interface ClubMembershipRecord {
  id: string;
  userId: string;
  userEmail: string;
  userFullName: string;
  clubId: string;
  categoryId: string | null;
  categoryName: string | null;
  role: RbacRole;
  isActive: boolean;
  grantedByUserId: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export async function listClubMemberships(clubId: string): Promise<ClubMembershipRecord[]> {
  const res = await dbQuery<{
    id: string;
    user_id: string;
    user_email: string;
    user_full_name: string;
    club_id: string;
    category_id: string | null;
    category_name: string | null;
    role: RbacRole;
    is_active: boolean;
    granted_by_user_id: string | null;
    revoked_at: Date | null;
    created_at: Date;
  }>(
    `
    SELECT
      m.id, m.user_id, u.email::TEXT AS user_email, u.full_name AS user_full_name,
      m.club_id, m.category_id, cat.name AS category_name, m.role, m.is_active,
      m.granted_by_user_id, m.revoked_at, m.created_at
    FROM public.user_club_memberships m
    JOIN public.users u ON u.id = m.user_id
    LEFT JOIN public.categories cat ON cat.id = m.category_id
    WHERE m.club_id = $1
    ORDER BY m.is_active DESC, u.full_name ASC
    `,
    [clubId],
  );

  return res.rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    userEmail: r.user_email,
    userFullName: r.user_full_name,
    clubId: r.club_id,
    categoryId: r.category_id,
    categoryName: r.category_name,
    role: r.role,
    isActive: r.is_active,
    grantedByUserId: r.granted_by_user_id,
    revokedAt: r.revoked_at ? r.revoked_at.toISOString() : null,
    createdAt: r.created_at.toISOString(),
  }));
}

export async function grantClubMembership(
  input: {
    userId: string;
    clubId: string;
    categoryId: string | null;
    role: RbacRole;
    grantedByUserId: string;
  },
  client?: PoolClient,
): Promise<{ id: string }> {
  const res = await dbQuery<{ id: string }>(
    `
    INSERT INTO public.user_club_memberships (user_id, club_id, category_id, role, is_active, granted_by_user_id)
    VALUES ($1, $2, $3, $4::public.rbac_role, TRUE, $5)
    ON CONFLICT (user_id, club_id, COALESCE(category_id, '00000000-0000-0000-0000-000000000000'::UUID), role)
    WHERE is_active = TRUE
    DO UPDATE SET updated_at = NOW(), granted_by_user_id = EXCLUDED.granted_by_user_id
    RETURNING id
    `,
    [input.userId, input.clubId, input.categoryId, input.role, input.grantedByUserId],
    client,
  );
  return { id: res.rows[0].id };
}

export async function revokeClubMembership(
  membershipId: string,
  clubId: string,
): Promise<'revoked' | 'not_found' | 'last_director'> {
  return withTransaction(async (client) => {
    const targetRes = await client.query<{ id: string; role: RbacRole }>(
      `
      SELECT id, role
      FROM public.user_club_memberships
      WHERE id = $1 AND club_id = $2 AND is_active = TRUE
      FOR UPDATE
      `,
      [membershipId, clubId],
    );

    const target = targetRes.rows[0];
    if (!target) {
      return 'not_found';
    }

    if (target.role === 'diretor') {
      const countRes = await client.query<{ total: number }>(
        `
        SELECT COUNT(*)::int AS total
        FROM public.user_club_memberships
        WHERE club_id = $1
          AND role = 'diretor'
          AND is_active = TRUE
          AND revoked_at IS NULL
        `,
        [clubId],
      );
      if ((countRes.rows[0]?.total ?? 0) <= 1) {
        return 'last_director';
      }
    }

    await client.query(
      `
      UPDATE public.user_club_memberships
      SET is_active = FALSE, revoked_at = NOW()
      WHERE id = $1 AND club_id = $2 AND is_active = TRUE
      `,
      [membershipId, clubId],
    );
    return 'revoked';
  });
}

export async function createClubWithDirector(
  input: ClubInstitutionalInput & {
    name: string;
    shortCode: string;
    country: string;
    city: string | null;
    stateUf: string | null;
    logoStorageKey?: string | null;
    directorUserId: string;
    creatorRole?: 'diretor' | 'coordenador_tecnico';
  },
): Promise<ClubSummary> {
  await ensureClubProfileColumnsReady();
  const assignedRole: RbacRole =
    input.creatorRole === 'coordenador_tecnico' ? 'coordenador_tecnico' : 'diretor';
  try {
    return await withTransaction(async (client) => {
      const clubRes = await client.query<ClubDbRow>(
        `
        INSERT INTO public.clubs (
          name, short_code, country, city, state_uf, logo_storage_key,
          legal_name, cnpj, is_saf, club_size, competition_series, competition_division,
          access_tier, responsible_name, responsible_role, responsible_phone, responsible_email,
          postal_code, street_address, address_number, address_complement, neighborhood,
          training_center_name, training_center_address
        )
        VALUES (
          $1, UPPER($2), $3, $4, $5, $6,
          $7, $8, $9, $10, $11, $12,
          $13, $14, $15, $16, $17,
          $18, $19, $20, $21, $22,
          $23, $24
        )
        RETURNING ${CLUB_SELECT_COLUMNS}
        `,
        [
          input.name.trim(),
          input.shortCode.trim(),
          input.country.trim() || 'Brasil',
          input.city ? input.city.trim() : null,
          input.stateUf ? input.stateUf.trim().toUpperCase() : null,
          input.logoStorageKey ?? null,
          input.legalName ?? null,
          input.cnpj ?? null,
          Boolean(input.isSaf),
          input.clubSize ?? null,
          input.competitionSeries ?? null,
          input.competitionDivision ?? null,
          input.accessTier ?? null,
          input.responsibleName ?? null,
          input.responsibleRole ?? null,
          input.responsiblePhone ?? null,
          input.responsibleEmail ?? null,
          input.postalCode ?? null,
          input.streetAddress ?? null,
          input.addressNumber ?? null,
          input.addressComplement ?? null,
          input.neighborhood ?? null,
          input.trainingCenterName ?? null,
          input.trainingCenterAddress ?? null,
        ],
      );
      const club = clubRes.rows[0];

      await client.query(
        `
        INSERT INTO public.user_club_memberships (
          user_id, club_id, category_id, role, is_active, granted_by_user_id
        )
        VALUES ($1, $2, NULL, $3::public.rbac_role, TRUE, $1)
        `,
        [input.directorUserId, club.id, assignedRole],
      );

      await ensureDefaultClubCategories(club.id, client);

      return mapClubRow(club);
    });
  } catch (err) {
    if (getPgErrorCode(err) === '23505') {
      throw new ConflictError(
        `Já existe um clube cadastrado com a sigla '${input.shortCode.trim().toUpperCase()}'.`,
        'CLUB_CODE_EXISTS',
      );
    }
    throw err;
  }
}

export async function updateClubDetails(
  clubId: string,
  input: ClubInstitutionalInput & {
    name?: string;
    shortCode?: string;
    country?: string;
    city?: string | null;
    stateUf?: string | null;
    logoStorageKey?: string | null;
  },
): Promise<ClubSummary | null> {
  await ensureClubProfileColumnsReady();
  const sets: string[] = [];
  const params: unknown[] = [];

  const pushSet = (column: string, value: unknown) => {
    params.push(value);
    sets.push(`${column} = $${params.length}`);
  };

  if (input.name !== undefined) pushSet('name', input.name.trim());
  if (input.shortCode !== undefined) {
    params.push(input.shortCode.trim().toUpperCase());
    sets.push(`short_code = UPPER($${params.length})`);
  }
  if (input.country !== undefined) pushSet('country', input.country.trim());
  if (input.city !== undefined) pushSet('city', input.city ? input.city.trim() : null);
  if (input.stateUf !== undefined) {
    pushSet('state_uf', input.stateUf ? input.stateUf.trim().toUpperCase() : null);
  }
  if (input.logoStorageKey !== undefined) pushSet('logo_storage_key', input.logoStorageKey);
  if (input.legalName !== undefined) pushSet('legal_name', input.legalName);
  if (input.cnpj !== undefined) pushSet('cnpj', input.cnpj);
  if (input.isSaf !== undefined) pushSet('is_saf', Boolean(input.isSaf));
  if (input.clubSize !== undefined) pushSet('club_size', input.clubSize);
  if (input.competitionSeries !== undefined) pushSet('competition_series', input.competitionSeries);
  if (input.competitionDivision !== undefined) pushSet('competition_division', input.competitionDivision);
  if (input.accessTier !== undefined) pushSet('access_tier', input.accessTier);
  if (input.responsibleName !== undefined) pushSet('responsible_name', input.responsibleName);
  if (input.responsibleRole !== undefined) pushSet('responsible_role', input.responsibleRole);
  if (input.responsiblePhone !== undefined) pushSet('responsible_phone', input.responsiblePhone);
  if (input.responsibleEmail !== undefined) pushSet('responsible_email', input.responsibleEmail);
  if (input.postalCode !== undefined) pushSet('postal_code', input.postalCode);
  if (input.streetAddress !== undefined) pushSet('street_address', input.streetAddress);
  if (input.addressNumber !== undefined) pushSet('address_number', input.addressNumber);
  if (input.addressComplement !== undefined) pushSet('address_complement', input.addressComplement);
  if (input.neighborhood !== undefined) pushSet('neighborhood', input.neighborhood);
  if (input.trainingCenterName !== undefined) pushSet('training_center_name', input.trainingCenterName);
  if (input.trainingCenterAddress !== undefined) pushSet('training_center_address', input.trainingCenterAddress);

  if (sets.length === 0) {
    return findClubSummaryById(clubId);
  }

  params.push(clubId);
  try {
    const res = await dbQuery<ClubDbRow>(
      `
      UPDATE public.clubs
      SET ${sets.join(', ')}
      WHERE id = $${params.length} AND is_active = TRUE
      RETURNING ${CLUB_SELECT_COLUMNS}
      `,
      params,
    );
    const r = res.rows[0];
    return r ? mapClubRow(r) : null;
  } catch (err) {
    if (getPgErrorCode(err) === '23505' && input.shortCode) {
      throw new ConflictError(
        `Já existe um clube cadastrado com a sigla '${input.shortCode.trim().toUpperCase()}'.`,
        'CLUB_CODE_EXISTS',
      );
    }
    throw err;
  }
}

export async function deactivateClubById(clubId: string): Promise<{
  id: string;
  name: string;
  shortCode: string;
} | null> {
  return withTransaction(async (client) => {
    const existingRes = await client.query<{
      id: string;
      name: string;
      short_code: string;
    }>(
      `
      SELECT id, name, short_code
      FROM public.clubs
      WHERE id = $1 AND is_active = TRUE
      FOR UPDATE
      `,
      [clubId],
    );

    const target = existingRes.rows[0];
    if (!target) {
      return null;
    }

    // Preserve DB integrity (athletes FK RESTRICT & audit_logs) while freeing the unique short_code
    await client.query(
      `
      UPDATE public.clubs
      SET is_active = FALSE,
          short_code = LEFT('X_' || REPLACE(id::TEXT, '-', ''), 12)
      WHERE id = $1 AND is_active = TRUE
      `,
      [clubId],
    );

    await client.query(
      `
      UPDATE public.club_email_invitations
      SET status = 'revogado'
      WHERE club_id = $1 AND status = 'pendente'
      `,
      [clubId],
    );

    return {
      id: target.id,
      name: target.name,
      shortCode: target.short_code,
    };
  });
}

export async function updateClubLogo(
  clubId: string,
  logoStorageKey: string | null,
): Promise<ClubSummary | null> {
  await ensureClubProfileColumnsReady();
  const res = await dbQuery<ClubDbRow>(
    `
    UPDATE public.clubs
    SET logo_storage_key = $2
    WHERE id = $1 AND is_active = TRUE
    RETURNING ${CLUB_SELECT_COLUMNS}
    `,
    [clubId, logoStorageKey],
  );
  const r = res.rows[0];
  return r ? mapClubRow(r) : null;
}

export interface ClubInvitationRecord {
  id: string;
  clubId: string;
  email: string;
  categoryId: string | null;
  categoryName: string | null;
  role: RbacRole;
  status: 'pendente' | 'aceito' | 'revogado' | 'expirado';
  expiresAt: string;
  acceptedAt: string | null;
  createdAt: string;
}

export async function listClubInvitations(clubId: string): Promise<ClubInvitationRecord[]> {
  const res = await dbQuery<{
    id: string;
    club_id: string;
    email: string;
    category_id: string | null;
    category_name: string | null;
    role: RbacRole;
    status: 'pendente' | 'aceito' | 'revogado' | 'expirado';
    expires_at: Date;
    accepted_at: Date | null;
    created_at: Date;
  }>(
    `
    SELECT
      i.id, i.club_id, i.email::TEXT, i.category_id, cat.name AS category_name,
      i.role, i.status, i.expires_at, i.accepted_at, i.created_at
    FROM public.club_email_invitations i
    LEFT JOIN public.categories cat ON cat.id = i.category_id
    WHERE i.club_id = $1
    ORDER BY i.created_at DESC
    `,
    [clubId],
  );

  return res.rows.map((r) => ({
    id: r.id,
    clubId: r.club_id,
    email: r.email,
    categoryId: r.category_id,
    categoryName: r.category_name,
    role: r.role,
    status: r.status,
    expiresAt: r.expires_at.toISOString(),
    acceptedAt: r.accepted_at ? r.accepted_at.toISOString() : null,
    createdAt: r.created_at.toISOString(),
  }));
}

export async function createClubInvitation(input: {
  clubId: string;
  email: string;
  categoryId: string | null;
  role: RbacRole;
  invitedByUserId: string;
}): Promise<{ id: string }> {
  const res = await dbQuery<{ id: string }>(
    `
    INSERT INTO public.club_email_invitations (
      club_id, email, category_id, role, status, invited_by_user_id
    )
    VALUES ($1, $2, $3, $4::public.rbac_role, 'pendente', $5)
    ON CONFLICT (
      club_id,
      email,
      COALESCE(category_id, '00000000-0000-0000-0000-000000000000'::UUID),
      role
    )
    WHERE status = 'pendente'
    DO UPDATE SET
      expires_at = NOW() + INTERVAL '30 days',
      invited_by_user_id = EXCLUDED.invited_by_user_id,
      updated_at = NOW()
    RETURNING id
    `,
    [
      input.clubId,
      input.email.trim().toLowerCase(),
      input.categoryId,
      input.role,
      input.invitedByUserId,
    ],
  );
  return { id: res.rows[0].id };
}

export async function findClubSummaryById(clubId: string): Promise<ClubSummary | null> {
  await ensureClubProfileColumnsReady();
  const res = await dbQuery<ClubDbRow>(
    `
    SELECT ${CLUB_SELECT_COLUMNS}
    FROM public.clubs
    WHERE id = $1 AND is_active = TRUE
    LIMIT 1
    `,
    [clubId],
  );
  const r = res.rows[0];
  return r ? mapClubRow(r) : null;
}

export async function findClubInvitationById(
  invitationId: string,
  clubId: string,
): Promise<ClubInvitationRecord | null> {
  const res = await dbQuery<{
    id: string;
    club_id: string;
    email: string;
    category_id: string | null;
    category_name: string | null;
    role: RbacRole;
    status: 'pendente' | 'aceito' | 'revogado' | 'expirado';
    expires_at: Date;
    accepted_at: Date | null;
    created_at: Date;
  }>(
    `
    SELECT
      i.id, i.club_id, i.email::TEXT, i.category_id, cat.name AS category_name,
      i.role, i.status, i.expires_at, i.accepted_at, i.created_at
    FROM public.club_email_invitations i
    LEFT JOIN public.categories cat ON cat.id = i.category_id
    WHERE i.id = $1 AND i.club_id = $2
    LIMIT 1
    `,
    [invitationId, clubId],
  );
  const r = res.rows[0];
  if (!r) return null;
  return {
    id: r.id,
    clubId: r.club_id,
    email: r.email,
    categoryId: r.category_id,
    categoryName: r.category_name,
    role: r.role,
    status: r.status,
    expiresAt: r.expires_at.toISOString(),
    acceptedAt: r.accepted_at ? r.accepted_at.toISOString() : null,
    createdAt: r.created_at.toISOString(),
  };
}

export async function revokeClubInvitation(
  invitationId: string,
  clubId: string,
): Promise<boolean> {
  const res = await dbQuery(
    `
    UPDATE public.club_email_invitations
    SET status = 'revogado'
    WHERE id = $1 AND club_id = $2 AND status = 'pendente'
    `,
    [invitationId, clubId],
  );
  return (res.rowCount ?? 0) > 0;
}
