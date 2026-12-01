import type { PoolClient } from 'pg';
import { getBootstrapAdminEmails } from '../config/env.ts';
import { dbQuery, withTransaction } from '../db/pool.ts';
import type { RbacRole, UserMembership } from '../types/domain.ts';
import { ForbiddenError } from '../utils/errors.ts';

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
}

export interface CategorySummary {
  id: string;
  clubId: string;
  name: string;
  birthYear: number | null;
  seasonLabel: string;
  isActive: boolean;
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

export async function findUserByFirebaseUid(firebaseUid: string): Promise<DbUser | null> {
  const res = await dbQuery<UserRow>(
    `
    SELECT id, firebase_uid, email::TEXT, full_name, professional_register, phone,
           is_active, last_login_at, created_at, updated_at
    FROM public.users
    WHERE firebase_uid = $1
    LIMIT 1
    `,
    [firebaseUid],
  );
  return res.rows[0] ? mapUserRow(res.rows[0]) : null;
}

export async function findUserById(userId: string): Promise<DbUser | null> {
  const res = await dbQuery<UserRow>(
    `
    SELECT id, firebase_uid, email::TEXT, full_name, professional_register, phone,
           is_active, last_login_at, created_at, updated_at
    FROM public.users
    WHERE id = $1
    LIMIT 1
    `,
    [userId],
  );
  return res.rows[0] ? mapUserRow(res.rows[0]) : null;
}

export async function touchUserLastLogin(userId: string): Promise<void> {
  await dbQuery(`UPDATE public.users SET last_login_at = NOW() WHERE id = $1`, [userId]);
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
    params.push(input.fullName);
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

export async function listActiveMembershipsByUserId(userId: string): Promise<UserMembership[]> {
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

export async function listUserAccessibleClubs(userId: string): Promise<ClubSummary[]> {
  const res = await dbQuery<{
    id: string;
    name: string;
    short_code: string;
    country: string;
    city: string | null;
    state_uf: string | null;
    logo_storage_key: string | null;
    is_active: boolean;
  }>(
    `
    SELECT DISTINCT
      c.id, c.name, c.short_code, c.country, c.city, c.state_uf, c.logo_storage_key, c.is_active
    FROM public.clubs c
    JOIN public.user_club_memberships m ON m.club_id = c.id
    WHERE m.user_id = $1
      AND m.is_active = TRUE
      AND m.revoked_at IS NULL
      AND c.is_active = TRUE
    ORDER BY c.name ASC
    `,
    [userId],
  );

  return res.rows.map((r) => ({
    id: r.id,
    name: r.name,
    shortCode: r.short_code,
    country: r.country,
    city: r.city,
    stateUf: r.state_uf,
    logoStorageKey: r.logo_storage_key,
    isActive: r.is_active,
  }));
}

export async function listClubCategories(clubId: string): Promise<CategorySummary[]> {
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
): Promise<boolean> {
  const res = await dbQuery(
    `
    UPDATE public.user_club_memberships
    SET is_active = FALSE, revoked_at = NOW()
    WHERE id = $1 AND club_id = $2 AND is_active = TRUE
    `,
    [membershipId, clubId],
  );
  return (res.rowCount ?? 0) > 0;
}

export async function findUserByEmail(email: string): Promise<DbUser | null> {
  const res = await dbQuery<UserRow>(
    `
    SELECT id, firebase_uid, email::TEXT, full_name, professional_register, phone,
           is_active, last_login_at, created_at, updated_at
    FROM public.users
    WHERE email = $1
    LIMIT 1
    `,
    [email.trim()],
  );
  return res.rows[0] ? mapUserRow(res.rows[0]) : null;
}

export async function upsertAndLinkFirebaseUser(input: {
  firebaseUid: string;
  email: string;
  fullName?: string | null;
  emailVerified: boolean;
}): Promise<DbUser> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const displayName =
    input.fullName && input.fullName.trim().length >= 2
      ? input.fullName.trim()
      : normalizedEmail.split('@')[0] || 'Usuário 5Play';

  const existingByUid = await findUserByFirebaseUid(input.firebaseUid);
  if (existingByUid) {
    if (
      input.fullName &&
      input.fullName.trim().length >= 2 &&
      existingByUid.fullName === normalizedEmail.split('@')[0]
    ) {
      const refreshed = await dbQuery<UserRow>(
        `
        UPDATE public.users
        SET full_name = $1
        WHERE id = $2
        RETURNING id, firebase_uid, email::TEXT, full_name, professional_register, phone,
                  is_active, last_login_at, created_at, updated_at
        `,
        [displayName, existingByUid.id],
      );
      if (refreshed.rows[0]) {
        return mapUserRow(refreshed.rows[0]);
      }
    }
    return existingByUid;
  }

  const existingByEmail = await findUserByEmail(normalizedEmail);
  if (existingByEmail) {
    if (!input.emailVerified) {
      throw new ForbiddenError(
        'Este e-mail já possui uma conta vinculada. Entre com Google ou confirme a propriedade do e-mail.',
        'EMAIL_ACCOUNT_CONFLICT',
      );
    }

    const updated = await dbQuery<UserRow>(
      `
      UPDATE public.users
      SET firebase_uid = $1,
          full_name = CASE WHEN length(btrim(full_name)) < 2 THEN $2 ELSE full_name END
      WHERE id = $3
      RETURNING id, firebase_uid, email::TEXT, full_name, professional_register, phone,
                is_active, last_login_at, created_at, updated_at
      `,
      [input.firebaseUid, displayName, existingByEmail.id],
    );
    return mapUserRow(updated.rows[0]);
  }

  try {
    const inserted = await dbQuery<UserRow>(
      `
      INSERT INTO public.users (firebase_uid, email, full_name, is_active)
      VALUES ($1, $2, $3, TRUE)
      ON CONFLICT (firebase_uid) DO UPDATE
        SET last_login_at = NOW()
      RETURNING id, firebase_uid, email::TEXT, full_name, professional_register, phone,
                is_active, last_login_at, created_at, updated_at
      `,
      [input.firebaseUid, normalizedEmail, displayName],
    );
    return mapUserRow(inserted.rows[0]);
  } catch (err) {
    const pgCode =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: string }).code)
        : '';
    if (pgCode === '23505') {
      const racedByUid = await findUserByFirebaseUid(input.firebaseUid);
      if (racedByUid) return racedByUid;
      const racedByEmail = await findUserByEmail(normalizedEmail);
      if (racedByEmail && input.emailVerified) {
        const linked = await dbQuery<UserRow>(
          `
          UPDATE public.users
          SET firebase_uid = $1
          WHERE id = $2
          RETURNING id, firebase_uid, email::TEXT, full_name, professional_register, phone,
                    is_active, last_login_at, created_at, updated_at
          `,
          [input.firebaseUid, racedByEmail.id],
        );
        if (linked.rows[0]) {
          return mapUserRow(linked.rows[0]);
        }
      }
    }
    throw err;
  }
}

export async function claimPendingInvitationsForUser(input: {
  userId: string;
  email: string;
  emailVerified: boolean;
}): Promise<number> {
  if (!input.emailVerified) {
    return 0;
  }

  return withTransaction(async (client) => {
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
      [input.email.trim()],
    );

    if (pendingRes.rows.length === 0) {
      return 0;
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

    return pendingRes.rows.length;
  });
}

export async function grantBootstrapAdminMembershipsIfEligible(input: {
  userId: string;
  email: string;
  emailVerified: boolean;
}): Promise<void> {
  const bootstrapEmails = getBootstrapAdminEmails();
  const normalized = input.email.trim().toLowerCase();
  if (!bootstrapEmails.has(normalized)) {
    return;
  }
  // Bootstrap allowlist requires verified email OR explicit match in dev/test env
  if (!input.emailVerified && process.env.NODE_ENV === 'production') {
    return;
  }

  await withTransaction(async (client) => {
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
  });
}

export async function createClubWithDirector(input: {
  name: string;
  shortCode: string;
  country: string;
  city: string | null;
  stateUf: string | null;
  directorUserId: string;
}): Promise<ClubSummary> {
  return withTransaction(async (client) => {
    const clubRes = await client.query<{
      id: string;
      name: string;
      short_code: string;
      country: string;
      city: string | null;
      state_uf: string | null;
      logo_storage_key: string | null;
      is_active: boolean;
    }>(
      `
      INSERT INTO public.clubs (name, short_code, country, city, state_uf)
      VALUES ($1, UPPER($2), $3, $4, $5)
      RETURNING id, name, short_code, country, city, state_uf, logo_storage_key, is_active
      `,
      [input.name, input.shortCode, input.country, input.city, input.stateUf],
    );
    const club = clubRes.rows[0];

    await client.query(
      `
      INSERT INTO public.user_club_memberships (
        user_id, club_id, category_id, role, is_active, granted_by_user_id
      )
      VALUES ($1, $2, NULL, 'diretor', TRUE, $1)
      `,
      [input.directorUserId, club.id],
    );

    return {
      id: club.id,
      name: club.name,
      shortCode: club.short_code,
      country: club.country,
      city: club.city,
      stateUf: club.state_uf,
      logoStorageKey: club.logo_storage_key,
      isActive: club.is_active,
    };
  });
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
    [input.clubId, input.email.trim(), input.categoryId, input.role, input.invitedByUserId],
  );
  return { id: res.rows[0].id };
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
