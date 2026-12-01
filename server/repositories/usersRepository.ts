import type { PoolClient } from 'pg';
import { dbQuery } from '../db/pool.ts';
import type { RbacRole, UserMembership } from '../types/domain.ts';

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
