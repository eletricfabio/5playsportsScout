import { dbQuery } from '../db/pool.ts';
import type { CareerTier } from '../types/domain.ts';

export interface CareerSpellRecord {
  id: string;
  athleteId: string;
  careerTier: CareerTier;
  teamName: string;
  teamShortCode: string | null;
  country: string;
  startDate: string;
  endDate: string | null;
  isCurrent: boolean;
  matchesPlayed: number;
  goalsScored: number;
  notes: string | null;
  createdAt: string;
}

export interface TrophyRecord {
  id: string;
  athleteId: string;
  entityName: string;
  entityShortCode: string | null;
  entityCountry: string;
  entityKind: string;
  competitionName: string;
  categoryLabel: string | null;
  yearsWon: number[];
  titleCount: number;
  notes: string | null;
  createdAt: string;
}

export async function listCareerSpells(
  athleteId: string,
  careerTier?: CareerTier,
): Promise<CareerSpellRecord[]> {
  const params: unknown[] = [athleteId];
  let tierClause = '';
  if (careerTier) {
    params.push(careerTier);
    tierClause = `AND career_tier = $2::public.career_tier`;
  }

  const res = await dbQuery<{
    id: string;
    athlete_id: string;
    career_tier: CareerTier;
    team_name: string;
    team_short_code: string | null;
    country: string;
    start_date: Date;
    end_date: Date | null;
    is_current: boolean;
    matches_played: number;
    goals_scored: number;
    notes: string | null;
    created_at: Date;
  }>(
    `
    SELECT
      id, athlete_id, career_tier, team_name, team_short_code, country,
      start_date, end_date, is_current, matches_played, goals_scored, notes, created_at
    FROM public.athlete_career_spells
    WHERE athlete_id = $1 ${tierClause}
    ORDER BY
      CASE career_tier
        WHEN 'profissional' THEN 1
        WHEN 'selecao_principal' THEN 2
        WHEN 'selecao_base' THEN 3
        WHEN 'base' THEN 4
      END ASC,
      is_current DESC,
      start_date DESC
    `,
    params,
  );

  return res.rows.map((r) => ({
    id: r.id,
    athleteId: r.athlete_id,
    careerTier: r.career_tier,
    teamName: r.team_name,
    teamShortCode: r.team_short_code,
    country: r.country,
    startDate: r.start_date.toISOString().slice(0, 10),
    endDate: r.end_date ? r.end_date.toISOString().slice(0, 10) : null,
    isCurrent: r.is_current,
    matchesPlayed: r.matches_played,
    goalsScored: r.goals_scored,
    notes: r.notes,
    createdAt: r.created_at.toISOString(),
  }));
}

export async function createCareerSpell(input: {
  athleteId: string;
  careerTier: CareerTier;
  teamName: string;
  teamShortCode?: string | null;
  country?: string;
  startDate: string;
  endDate?: string | null;
  isCurrent?: boolean;
  matchesPlayed?: number;
  goalsScored?: number;
  notes?: string | null;
}): Promise<{ id: string }> {
  const res = await dbQuery<{ id: string }>(
    `
    INSERT INTO public.athlete_career_spells (
      athlete_id, career_tier, team_name, team_short_code, country,
      start_date, end_date, is_current, matches_played, goals_scored, notes
    )
    VALUES (
      $1, $2::public.career_tier, $3, $4, $5,
      $6::DATE, $7::DATE, $8, $9, $10, $11
    )
    RETURNING id
    `,
    [
      input.athleteId,
      input.careerTier,
      input.teamName,
      input.teamShortCode ?? null,
      input.country ?? 'Brasil',
      input.startDate,
      input.endDate ?? null,
      input.isCurrent ?? false,
      input.matchesPlayed ?? 0,
      input.goalsScored ?? 0,
      input.notes ?? null,
    ],
  );
  return { id: res.rows[0].id };
}

export async function updateCareerSpell(
  spellId: string,
  athleteId: string,
  patch: Partial<{
    careerTier: CareerTier;
    teamName: string;
    teamShortCode: string | null;
    country: string;
    startDate: string;
    endDate: string | null;
    isCurrent: boolean;
    matchesPlayed: number;
    goalsScored: number;
    notes: string | null;
  }>,
): Promise<boolean> {
  const map: Array<[keyof typeof patch, string, string?]> = [
    ['careerTier', 'career_tier', '::public.career_tier'],
    ['teamName', 'team_name'],
    ['teamShortCode', 'team_short_code'],
    ['country', 'country'],
    ['startDate', 'start_date', '::DATE'],
    ['endDate', 'end_date', '::DATE'],
    ['isCurrent', 'is_current'],
    ['matchesPlayed', 'matches_played'],
    ['goalsScored', 'goals_scored'],
    ['notes', 'notes'],
  ];

  const sets: string[] = [];
  const params: unknown[] = [];
  for (const [k, col, cast] of map) {
    if (patch[k] !== undefined) {
      params.push(patch[k]);
      sets.push(`${col} = $${params.length}${cast ?? ''}`);
    }
  }
  if (sets.length === 0) return true;

  params.push(spellId, athleteId);
  const res = await dbQuery(
    `UPDATE public.athlete_career_spells SET ${sets.join(', ')} WHERE id = $${params.length - 1} AND athlete_id = $${params.length}`,
    params,
  );
  return (res.rowCount ?? 0) > 0;
}

export async function deleteCareerSpell(spellId: string, athleteId: string): Promise<boolean> {
  const res = await dbQuery(
    `DELETE FROM public.athlete_career_spells WHERE id = $1 AND athlete_id = $2`,
    [spellId, athleteId],
  );
  return (res.rowCount ?? 0) > 0;
}

export async function listTrophies(athleteId: string): Promise<TrophyRecord[]> {
  const res = await dbQuery<{
    id: string;
    athlete_id: string;
    entity_name: string;
    entity_short_code: string | null;
    entity_country: string;
    entity_kind: string;
    competition_name: string;
    category_label: string | null;
    years_won: number[];
    title_count: number;
    notes: string | null;
    created_at: Date;
  }>(
    `
    SELECT
      id, athlete_id, entity_name, entity_short_code, entity_country, entity_kind,
      competition_name, category_label, years_won, title_count, notes, created_at
    FROM public.athlete_trophies
    WHERE athlete_id = $1
    ORDER BY title_count DESC, competition_name ASC
    `,
    [athleteId],
  );

  return res.rows.map((r) => ({
    id: r.id,
    athleteId: r.athlete_id,
    entityName: r.entity_name,
    entityShortCode: r.entity_short_code,
    entityCountry: r.entity_country,
    entityKind: r.entity_kind,
    competitionName: r.competition_name,
    categoryLabel: r.category_label,
    yearsWon: r.years_won,
    titleCount: r.title_count,
    notes: r.notes,
    createdAt: r.created_at.toISOString(),
  }));
}

export async function createTrophy(input: {
  athleteId: string;
  entityName: string;
  entityShortCode?: string | null;
  entityCountry?: string;
  entityKind?: string;
  competitionName: string;
  categoryLabel?: string | null;
  yearsWon: number[];
  notes?: string | null;
}): Promise<{ id: string }> {
  const res = await dbQuery<{ id: string }>(
    `
    INSERT INTO public.athlete_trophies (
      athlete_id, entity_name, entity_short_code, entity_country, entity_kind,
      competition_name, category_label, years_won, notes
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8::SMALLINT[], $9)
    RETURNING id
    `,
    [
      input.athleteId,
      input.entityName,
      input.entityShortCode ?? null,
      input.entityCountry ?? 'Brasil',
      input.entityKind ?? 'Clube',
      input.competitionName,
      input.categoryLabel ?? null,
      input.yearsWon,
      input.notes ?? null,
    ],
  );
  return { id: res.rows[0].id };
}

export async function deleteTrophy(trophyId: string, athleteId: string): Promise<boolean> {
  const res = await dbQuery(
    `DELETE FROM public.athlete_trophies WHERE id = $1 AND athlete_id = $2`,
    [trophyId, athleteId],
  );
  return (res.rowCount ?? 0) > 0;
}
