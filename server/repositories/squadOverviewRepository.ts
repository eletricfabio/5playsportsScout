import { dbQuery } from '../db/pool.ts';
import {
  findAthleteById,
  isUserGuardianOfAthlete,
  listAthleteDocuments,
  listGuardiansByAthlete,
  listLgpdConsentsByAthlete,
  type AthleteRecord,
} from './athletesRepository.ts';
import { getNonClinicalReadiness, type ReadinessProjection } from './anamnesisRepository.ts';
import {
  getGrowthGovernanceSummary,
  type GrowthGovernanceSummary,
} from './growthRepository.ts';
import type {
  AptitudeStatus,
  DominantFoot,
  LgpdConsentStatus,
  TacticalPosition,
} from '../types/domain.ts';

export type SquadAptitudeFilter = AptitudeStatus | 'pendente';

export interface SquadOverviewAthleteItem {
  id: string;
  externalCode: string;
  fullName: string;
  shirtName: string | null;
  jerseyNumber: number | null;
  birthDate: string;
  ageYears: number;
  isMinor: boolean;
  dominantFoot: DominantFoot;
  primaryCategoryId: string | null;
  primaryCategoryName: string | null;
  primaryPosition: TacticalPosition;
  secondaryPosition: TacticalPosition | null;
  photoStorageKey: string | null;
  isFollowed: boolean;
  latestLgpdStatus: LgpdConsentStatus | null;
  latestHeightCm: number | null;
  heightGainCm: number | null;
  latestWeightKg: number | null;
  matchesPlayed: number;
  goals: number;
  assists: number;
  goalContributions: number;
  avgScoutRating: number | null;
  aptitudeStatus: AptitudeStatus | null;
  aptitudeEvaluatedAt: string | null;
  pendingBiometricFields: number;
}

export interface SquadOverviewResponse {
  summary: {
    totalAthletes: number;
    lgpdActiveCount: number;
    aptosCount: number;
    restricaoCount: number;
    reabilitacaoCount: number;
    aptitudePendingCount: number;
    avgClubScoutRating: number | null;
    topRatedAthlete: {
      id: string;
      fullName: string;
      avgScoutRating: number;
    } | null;
    totalBiometricPendencies: number;
    athletesWithPendenciesCount: number;
    topPendingAthlete: {
      id: string;
      fullName: string;
      pendingFields: number;
    } | null;
  };
  availableSeasons: number[];
  athletes: SquadOverviewAthleteItem[];
}

export type RadarAxisKey =
  | 'goals'
  | 'chancesCreated'
  | 'aerialDuelsWon'
  | 'defensiveActions'
  | 'shotsTotal'
  | 'touches';

export interface RadarAxisMetric {
  key: RadarAxisKey;
  label: string;
  shortLabel: string;
  valuePct: number;
  benchmarkPct: number;
  rawTotal: number;
  perMatchAvg: number;
  scaleMaxPerMatch: number;
}

export interface AthleteRadarSummary {
  seasonYear: number | null;
  matchesPlayed: number;
  idxPct: number | null;
  benchmarkLabel: string;
  peerCount: number;
  axes: RadarAxisMetric[];
}

export interface AthleteProfileOverviewResponse {
  athlete: AthleteRecord;
  governanceCard: {
    guardianRestricted: boolean;
    primaryGuardian: {
      fullName: string;
      relationship: string;
    } | null;
    documents: {
      total: number;
      verified: number;
      pendingOrReview: number;
      summaryLabels: string[];
    };
    lgpd: {
      status: LgpdConsentStatus | null;
      validUntil: string | null;
      consentVersion: string | null;
    };
  };
  readiness: ReadinessProjection;
  growth: {
    governance: GrowthGovernanceSummary;
    latestHeightCm: number | null;
    latestHeightDate: string | null;
    latestWeightKg: number | null;
    latestTannerStage: number | null;
    latestEscanometria: {
      midCm: number;
      mieCm: number;
      diffCm: number | null;
      assessedAt: string | null;
    } | null;
    latestBoneAge: {
      method: string | null;
      minYears: number | null;
      maxYears: number | null;
      avgYears: number | null;
      assessedAt: string | null;
      chronologicalYears: number | null;
    } | null;
    heightSeries: Array<{
      id: string;
      assessedAt: string | null;
      isDatePending: boolean;
      ageChronologicalYears: number | null;
      heightCm: number;
      weightKg: number | null;
      tannerStage: number | null;
    }>;
  };
  radar: AthleteRadarSummary;
}

export interface ComparedAthleteSummary {
  athlete: AthleteRecord;
  readiness: ReadinessProjection;
  growth: {
    latestHeightCm: number | null;
    heightGainCm: number | null;
    latestWeightKg: number | null;
    tannerStage: number | null;
  };
  scout: {
    matchesPlayed: number;
    goals: number;
    assists: number;
    goalContributions: number;
    totalXg: number;
    pointsEfficiencyPct: number | null;
    avgScoutRating: number | null;
    shotsTotal: number;
    shotsOnTarget: number;
    shotAccuracyPct: number | null;
  };
  bioimpedance: {
    assessedAt: string;
    bodyFatPct: number;
    skeletalMuscleMassKg: number;
  } | null;
  radar: AthleteRadarSummary;
}

export interface AthleteComparisonResponse {
  seasonYear: number | null;
  availableSeasons: number[];
  clinicalAccessRestricted: boolean;
  benchmarkLabel: string;
  athleteA: ComparedAthleteSummary;
  athleteB: ComparedAthleteSummary;
}

const RADAR_AXES_CONFIG: ReadonlyArray<{
  key: RadarAxisKey;
  label: string;
  shortLabel: string;
  referenceFloorPerMatch: number;
}> = [
  { key: 'goals', label: 'Gols', shortLabel: 'Gols', referenceFloorPerMatch: 1.5 },
  { key: 'chancesCreated', label: 'Chances criadas', shortLabel: 'Chances', referenceFloorPerMatch: 4.0 },
  { key: 'aerialDuelsWon', label: 'Disputas aéreas vencidas', shortLabel: 'Aéreas', referenceFloorPerMatch: 5.0 },
  { key: 'defensiveActions', label: 'Ações defensivas', shortLabel: 'Defensivas', referenceFloorPerMatch: 8.0 },
  { key: 'shotsTotal', label: 'Tentativas de chute', shortLabel: 'Chutes', referenceFloorPerMatch: 5.0 },
  { key: 'touches', label: 'Toques', shortLabel: 'Toques', referenceFloorPerMatch: 55.0 },
];

function formatDateOnly(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export async function getSquadOverview(filter: {
  clubId: string;
  scopedCategoryIds?: string[];
  guardianUserId?: string;
  categoryId?: string;
  search?: string;
  aptitude?: SquadAptitudeFilter;
  seasonYear?: number;
}): Promise<SquadOverviewResponse> {
  const conditions: string[] = ['a.club_id = $1', 'a.is_active = TRUE'];
  const params: unknown[] = [filter.clubId];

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

  const seasonFilterIdx = filter.seasonYear !== undefined ? params.length + 1 : null;
  if (filter.seasonYear !== undefined) {
    params.push(filter.seasonYear);
  }

  const whereClause = conditions.join(' AND ');
  const seasonCondition =
    seasonFilterIdx !== null ? `AND ms.season_year = $${seasonFilterIdx}` : '';

  const [rowsRes, seasonsRes] = await Promise.all([
    dbQuery<{
      id: string;
      external_code: string;
      full_name: string;
      shirt_name: string | null;
      jersey_number: number | null;
      birth_date: Date;
      age_years: string;
      dominant_foot: DominantFoot;
      primary_category_id: string | null;
      primary_category_name: string | null;
      primary_position: TacticalPosition;
      secondary_position: TacticalPosition | null;
      photo_storage_key: string | null;
      is_followed: boolean;
      latest_lgpd_status: LgpdConsentStatus | null;
      latest_height_cm: string | null;
      initial_height_cm: string | null;
      max_height_cm: string | null;
      latest_weight_kg: string | null;
      pending_fields_total: string;
      matches_played: string;
      goals: string;
      assists: string;
      avg_scout_rating: string | null;
      aptitude_status: AptitudeStatus | null;
      aptitude_evaluated_at: Date | null;
    }>(
      `
      SELECT
        a.id,
        a.external_code,
        a.full_name,
        a.shirt_name,
        a.jersey_number,
        a.birth_date,
        DATE_PART('year', AGE(CURRENT_DATE, a.birth_date))::TEXT AS age_years,
        a.dominant_foot,
        a.primary_category_id,
        cat.name AS primary_category_name,
        a.primary_position,
        a.secondary_position,
        a.photo_storage_key,
        a.is_followed,
        lgpd.status AS latest_lgpd_status,
        lh.height_cm::TEXT AS latest_height_cm,
        gg.initial_recorded_height_cm::TEXT AS initial_height_cm,
        gg.max_recorded_height_cm::TEXT AS max_height_cm,
        lw.weight_kg::TEXT AS latest_weight_kg,
        (
          COALESCE(gg.pending_date_records, 0) +
          COALESCE(gg.pending_weight_records, 0) +
          COALESCE(gg.pending_tanner_records, 0) +
          COALESCE(gg.pending_professional_records, 0)
        )::TEXT AS pending_fields_total,
        COALESCE(sc.matches_played, 0)::TEXT AS matches_played,
        COALESCE(sc.goals, 0)::TEXT AS goals,
        COALESCE(sc.assists, 0)::TEXT AS assists,
        sc.avg_scout_rating::TEXT AS avg_scout_rating,
        anam.aptitude_status,
        anam.evaluated_at AS aptitude_evaluated_at
      FROM public.athletes a
      LEFT JOIN public.categories cat ON cat.id = a.primary_category_id
      LEFT JOIN public.v_athlete_growth_governance gg
        ON gg.athlete_id = a.id AND gg.club_id = a.club_id
      LEFT JOIN LATERAL (
        SELECT c.status
        FROM public.athlete_lgpd_consents c
        WHERE c.athlete_id = a.id
        ORDER BY c.created_at DESC
        LIMIT 1
      ) lgpd ON TRUE
      LEFT JOIN LATERAL (
        SELECT ga.height_cm
        FROM public.growth_assessments ga
        WHERE ga.athlete_id = a.id AND ga.club_id = a.club_id AND ga.height_cm IS NOT NULL
        ORDER BY ga.assessed_at DESC NULLS FIRST, ga.created_at DESC
        LIMIT 1
      ) lh ON TRUE
      LEFT JOIN LATERAL (
        SELECT ga.weight_kg
        FROM public.growth_assessments ga
        WHERE ga.athlete_id = a.id AND ga.club_id = a.club_id AND ga.weight_kg IS NOT NULL
        ORDER BY ga.assessed_at DESC NULLS FIRST, ga.created_at DESC
        LIMIT 1
      ) lw ON TRUE
      LEFT JOIN LATERAL (
        SELECT
          COALESCE(SUM(ms.aggregated_match_count) FILTER (WHERE ms.is_wo = FALSE), 0) AS matches_played,
          COALESCE(SUM(ms.goals), 0) AS goals,
          COALESCE(SUM(ms.assists), 0) AS assists,
          ROUND(AVG(ms.scout_rating) FILTER (WHERE ms.scout_rating IS NOT NULL), 2) AS avg_scout_rating
        FROM public.matches_scout ms
        WHERE ms.athlete_id = a.id AND ms.club_id = a.club_id ${seasonCondition}
      ) sc ON TRUE
      LEFT JOIN LATERAL (
        SELECT an.aptitude_status, an.evaluated_at
        FROM public.athlete_anamnesis an
        WHERE an.athlete_id = a.id AND an.club_id = a.club_id
        ORDER BY an.evaluated_at DESC, an.created_at DESC
        LIMIT 1
      ) anam ON TRUE
      WHERE ${whereClause}
      ORDER BY a.is_followed DESC, COALESCE(sc.goals, 0) + COALESCE(sc.assists, 0) DESC, a.full_name ASC
      `,
      params,
    ),
    dbQuery<{ season_year: number }>(
      `
      SELECT DISTINCT ms.season_year
      FROM public.matches_scout ms
      JOIN public.athletes a ON a.id = ms.athlete_id
      WHERE ${whereClause}
      ORDER BY ms.season_year DESC
      `,
      filter.seasonYear !== undefined ? params.slice(0, -1) : params,
    ),
  ]);

  const allItems: SquadOverviewAthleteItem[] = rowsRes.rows.map((r) => {
    const age = Number(r.age_years);
    const latestHeight = r.latest_height_cm !== null ? Number(r.latest_height_cm) : null;
    const initialHeight = r.initial_height_cm !== null ? Number(r.initial_height_cm) : null;
    const maxHeight = r.max_height_cm !== null ? Number(r.max_height_cm) : null;
    const refEnd = latestHeight ?? maxHeight;
    const heightGain =
      refEnd !== null && initialHeight !== null
        ? Number((refEnd - initialHeight).toFixed(2))
        : null;
    const goals = Number(r.goals);
    const assists = Number(r.assists);

    return {
      id: r.id,
      externalCode: r.external_code,
      fullName: r.full_name,
      shirtName: r.shirt_name,
      jerseyNumber: r.jersey_number,
      birthDate: formatDateOnly(r.birth_date),
      ageYears: age,
      isMinor: age < 18,
      dominantFoot: r.dominant_foot,
      primaryCategoryId: r.primary_category_id,
      primaryCategoryName: r.primary_category_name,
      primaryPosition: r.primary_position,
      secondaryPosition: r.secondary_position,
      photoStorageKey: r.photo_storage_key,
      isFollowed: r.is_followed,
      latestLgpdStatus: r.latest_lgpd_status,
      latestHeightCm: latestHeight,
      heightGainCm: heightGain,
      latestWeightKg: r.latest_weight_kg !== null ? Number(r.latest_weight_kg) : null,
      matchesPlayed: Number(r.matches_played),
      goals,
      assists,
      goalContributions: goals + assists,
      avgScoutRating: r.avg_scout_rating !== null ? Number(r.avg_scout_rating) : null,
      aptitudeStatus: r.aptitude_status,
      aptitudeEvaluatedAt: r.aptitude_evaluated_at ? formatDateOnly(r.aptitude_evaluated_at) : null,
      pendingBiometricFields: Number(r.pending_fields_total),
    };
  });

  // Compute club/category-level summary across the scoped squad
  let lgpdActiveCount = 0;
  let aptosCount = 0;
  let restricaoCount = 0;
  let reabilitacaoCount = 0;
  let aptitudePendingCount = 0;
  let ratingSum = 0;
  let ratingCount = 0;
  let topRatedAthlete: SquadOverviewResponse['summary']['topRatedAthlete'] = null;
  let totalBiometricPendencies = 0;
  let athletesWithPendenciesCount = 0;
  let topPendingAthlete: SquadOverviewResponse['summary']['topPendingAthlete'] = null;

  for (const item of allItems) {
    if (item.latestLgpdStatus === 'ativo') lgpdActiveCount += 1;
    if (item.aptitudeStatus === 'apto') aptosCount += 1;
    else if (item.aptitudeStatus === 'restricao_parcial') restricaoCount += 1;
    else if (item.aptitudeStatus === 'reabilitacao') reabilitacaoCount += 1;
    else aptitudePendingCount += 1;

    if (item.avgScoutRating !== null) {
      ratingSum += item.avgScoutRating;
      ratingCount += 1;
      if (!topRatedAthlete || item.avgScoutRating > topRatedAthlete.avgScoutRating) {
        topRatedAthlete = {
          id: item.id,
          fullName: item.fullName,
          avgScoutRating: item.avgScoutRating,
        };
      }
    }

    if (item.pendingBiometricFields > 0) {
      totalBiometricPendencies += item.pendingBiometricFields;
      athletesWithPendenciesCount += 1;
      if (!topPendingAthlete || item.pendingBiometricFields > topPendingAthlete.pendingFields) {
        topPendingAthlete = {
          id: item.id,
          fullName: item.fullName,
          pendingFields: item.pendingBiometricFields,
        };
      }
    }
  }

  // Apply interactive table filters (search & aptitude)
  const searchTerm = filter.search?.trim().toLowerCase() ?? '';
  const filteredAthletes = allItems.filter((item) => {
    if (filter.aptitude) {
      if (filter.aptitude === 'pendente') {
        if (item.aptitudeStatus !== null) return false;
      } else if (item.aptitudeStatus !== filter.aptitude) {
        return false;
      }
    }
    if (searchTerm) {
      const haystack = [
        item.fullName,
        item.shirtName ?? '',
        item.externalCode,
        item.primaryPosition,
        item.secondaryPosition ?? '',
        item.primaryCategoryName ?? '',
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(searchTerm)) return false;
    }
    return true;
  });

  return {
    summary: {
      totalAthletes: allItems.length,
      lgpdActiveCount,
      aptosCount,
      restricaoCount,
      reabilitacaoCount,
      aptitudePendingCount,
      avgClubScoutRating:
        ratingCount > 0 ? Number((ratingSum / ratingCount).toFixed(2)) : null,
      topRatedAthlete,
      totalBiometricPendencies,
      athletesWithPendenciesCount,
      topPendingAthlete,
    },
    availableSeasons: seasonsRes.rows.map((r) => r.season_year),
    athletes: filteredAthletes,
  };
}

interface RawPeerRadarRow {
  athlete_id: string;
  primary_category_id: string | null;
  matches_played: string;
  goals: string;
  chances_created: string;
  aerial_duels_won: string;
  defensive_actions: string;
  shots_total: string;
  touches: string;
}

interface ParsedPeerRadar {
  athleteId: string;
  primaryCategoryId: string | null;
  matchesPlayed: number;
  totals: Record<RadarAxisKey, number>;
  rates: Record<RadarAxisKey, number>;
}

async function fetchClubPeerRadarStats(
  clubId: string,
  seasonYear?: number,
): Promise<ParsedPeerRadar[]> {
  const params: unknown[] = [clubId];
  let seasonSql = '';
  if (seasonYear !== undefined) {
    params.push(seasonYear);
    seasonSql = `AND ms.season_year = $${params.length}`;
  }

  const res = await dbQuery<RawPeerRadarRow>(
    `
    SELECT
      ms.athlete_id,
      a.primary_category_id,
      COALESCE(SUM(ms.aggregated_match_count) FILTER (WHERE ms.is_wo = FALSE), 0)::TEXT AS matches_played,
      COALESCE(SUM(ms.goals), 0)::TEXT AS goals,
      COALESCE(SUM(ms.chances_created), 0)::TEXT AS chances_created,
      COALESCE(SUM(ms.aerial_duels_won), 0)::TEXT AS aerial_duels_won,
      COALESCE(SUM(ms.defensive_actions), 0)::TEXT AS defensive_actions,
      COALESCE(SUM(ms.shots_total), 0)::TEXT AS shots_total,
      COALESCE(SUM(ms.touches), 0)::TEXT AS touches
    FROM public.matches_scout ms
    JOIN public.athletes a ON a.id = ms.athlete_id
    WHERE ms.club_id = $1 AND a.is_active = TRUE ${seasonSql}
    GROUP BY ms.athlete_id, a.primary_category_id
    `,
    params,
  );

  return res.rows.map((r) => {
    const matchesPlayed = Number(r.matches_played);
    const divisor = Math.max(1, matchesPlayed);
    const totals: Record<RadarAxisKey, number> = {
      goals: Number(r.goals),
      chancesCreated: Number(r.chances_created),
      aerialDuelsWon: Number(r.aerial_duels_won),
      defensiveActions: Number(r.defensive_actions),
      shotsTotal: Number(r.shots_total),
      touches: Number(r.touches),
    };
    const rates: Record<RadarAxisKey, number> = {
      goals: totals.goals / divisor,
      chancesCreated: totals.chancesCreated / divisor,
      aerialDuelsWon: totals.aerialDuelsWon / divisor,
      defensiveActions: totals.defensiveActions / divisor,
      shotsTotal: totals.shotsTotal / divisor,
      touches: totals.touches / divisor,
    };
    return {
      athleteId: r.athlete_id,
      primaryCategoryId: r.primary_category_id,
      matchesPlayed,
      totals,
      rates,
    };
  });
}

function buildRadarSummary(
  targetAthleteId: string,
  primaryCategoryId: string | null,
  categoryName: string | null,
  allPeers: ParsedPeerRadar[],
  seasonYear?: number,
  forcedPool?: ParsedPeerRadar[],
): AthleteRadarSummary {
  const activePeersWithMatches = allPeers.filter((p) => p.matchesPlayed > 0);
  const sameCategoryPeers = primaryCategoryId
    ? activePeersWithMatches.filter((p) => p.primaryCategoryId === primaryCategoryId)
    : [];

  const pool =
    forcedPool && forcedPool.length > 0
      ? forcedPool
      : sameCategoryPeers.length >= 2
        ? sameCategoryPeers
        : activePeersWithMatches;

  const target = allPeers.find((p) => p.athleteId === targetAthleteId);
  const matchesPlayed = target?.matchesPlayed ?? 0;

  const benchmarkLabel =
    forcedPool && forcedPool.length > 0
      ? 'Média do elenco monitorado'
      : sameCategoryPeers.length >= 2 && categoryName
        ? `Média ${categoryName} (${sameCategoryPeers.length} atletas)`
        : activePeersWithMatches.length >= 2
          ? `Média do clube (${activePeersWithMatches.length} atletas)`
          : 'Parâmetro de referência base';

  const axes: RadarAxisMetric[] = RADAR_AXES_CONFIG.map((cfg) => {
    const peerRates = pool.map((p) => p.rates[cfg.key]);
    const peerMax = peerRates.length > 0 ? Math.max(...peerRates) : 0;
    const scaleMax = Math.max(cfg.referenceFloorPerMatch, peerMax);
    const peerAvg =
      peerRates.length > 0
        ? peerRates.reduce((acc, v) => acc + v, 0) / peerRates.length
        : 0;

    const rawTotal = target?.totals[cfg.key] ?? 0;
    const perMatchAvg = target?.rates[cfg.key] ?? 0;

    const valuePct =
      matchesPlayed > 0
        ? Math.min(100, Math.round((perMatchAvg / scaleMax) * 1000) / 10)
        : 0;
    const benchmarkPct =
      pool.length > 0
        ? Math.min(100, Math.round((peerAvg / scaleMax) * 1000) / 10)
        : 0;

    return {
      key: cfg.key,
      label: cfg.label,
      shortLabel: cfg.shortLabel,
      valuePct,
      benchmarkPct,
      rawTotal,
      perMatchAvg: Number(perMatchAvg.toFixed(2)),
      scaleMaxPerMatch: Number(scaleMax.toFixed(2)),
    };
  });

  const idxPct =
    matchesPlayed > 0
      ? Number((axes.reduce((acc, a) => acc + a.valuePct, 0) / axes.length).toFixed(1))
      : null;

  return {
    seasonYear: seasonYear ?? null,
    matchesPlayed,
    idxPct,
    benchmarkLabel,
    peerCount: pool.length,
    axes,
  };
}

export async function getAthleteProfileOverview(input: {
  athleteId: string;
  clubId: string;
  seasonYear?: number;
  canReadGuardiansLgpd: boolean;
}): Promise<AthleteProfileOverviewResponse | null> {
  const athlete = await findAthleteById(input.athleteId, input.clubId);
  if (!athlete) return null;

  const [
    guardians,
    consents,
    documents,
    readiness,
    governance,
    growthRowsRes,
    peerRadar,
  ] = await Promise.all([
    input.canReadGuardiansLgpd ? listGuardiansByAthlete(athlete.id) : Promise.resolve([]),
    listLgpdConsentsByAthlete(athlete.id),
    listAthleteDocuments(athlete.id),
    getNonClinicalReadiness(athlete.id, input.clubId),
    getGrowthGovernanceSummary(athlete.id, input.clubId),
    dbQuery<{
      id: string;
      assessed_at: Date | null;
      is_date_pending: boolean;
      age_chronological_years: string | null;
      height_cm: string | null;
      weight_kg: string | null;
      tanner_stage: number | null;
      escanometria_mid_cm: string | null;
      escanometria_mie_cm: string | null;
      escanometria_diff_cm: string | null;
      bone_age_method: string | null;
      bone_age_min_years: string | null;
      bone_age_max_years: string | null;
      bone_age_avg_years: string | null;
    }>(
      `
      SELECT
        id, assessed_at, is_date_pending,
        age_chronological_years::TEXT,
        height_cm::TEXT, weight_kg::TEXT, tanner_stage,
        escanometria_mid_cm::TEXT, escanometria_mie_cm::TEXT, escanometria_diff_cm::TEXT,
        bone_age_method, bone_age_min_years::TEXT, bone_age_max_years::TEXT, bone_age_avg_years::TEXT
      FROM public.growth_assessments
      WHERE athlete_id = $1 AND club_id = $2
      ORDER BY assessed_at ASC NULLS LAST, created_at ASC
      `,
      [athlete.id, input.clubId],
    ),
    fetchClubPeerRadarStats(input.clubId, input.seasonYear),
  ]);

  const primaryGuardianRow =
    guardians.find((g) => g.isPrimaryLegalGuardian) ?? guardians[0] ?? null;

  const verifiedDocs = documents.filter((d) => d.status === 'verificado');
  const pendingDocs = documents.filter(
    (d) => d.status === 'pendente' || d.status === 'em_analise',
  );

  const activeConsent =
    consents.find((c) => c.status === 'ativo' && !c.revokedAt) ?? consents[0] ?? null;

  const rows = growthRowsRes.rows;
  const heightSeries = rows
    .filter((r) => r.height_cm !== null)
    .map((r) => ({
      id: r.id,
      assessedAt: r.assessed_at ? formatDateOnly(r.assessed_at) : null,
      isDatePending: r.is_date_pending || !r.assessed_at,
      ageChronologicalYears:
        r.age_chronological_years !== null ? Number(r.age_chronological_years) : null,
      heightCm: Number(r.height_cm),
      weightKg: r.weight_kg !== null ? Number(r.weight_kg) : null,
      tannerStage: r.tanner_stage,
    }));

  const rowsDesc = rows.slice().reverse();
  const latestHeightRow = rowsDesc.find((r) => r.height_cm !== null);
  const latestWeightRow = rowsDesc.find((r) => r.weight_kg !== null);
  const latestTannerRow = rowsDesc.find((r) => r.tanner_stage !== null);
  const latestEscRow = rowsDesc.find(
    (r) => r.escanometria_mid_cm !== null && r.escanometria_mie_cm !== null,
  );
  const latestBoneRow = rowsDesc.find(
    (r) =>
      r.bone_age_avg_years !== null ||
      r.bone_age_min_years !== null ||
      r.bone_age_max_years !== null,
  );

  const radar = buildRadarSummary(
    athlete.id,
    athlete.primaryCategoryId,
    athlete.primaryCategoryName,
    peerRadar,
    input.seasonYear,
  );

  return {
    athlete,
    governanceCard: {
      guardianRestricted: !input.canReadGuardiansLgpd,
      primaryGuardian: primaryGuardianRow
        ? {
            fullName: primaryGuardianRow.fullName,
            relationship: primaryGuardianRow.relationship,
          }
        : null,
      documents: {
        total: documents.length,
        verified: verifiedDocs.length,
        pendingOrReview: pendingDocs.length,
        summaryLabels: documents.slice(0, 3).map((d) => d.title),
      },
      lgpd: {
        status: activeConsent?.status ?? athlete.latestLgpdStatus,
        validUntil: activeConsent?.validUntil ?? null,
        consentVersion: activeConsent?.consentVersion ?? null,
      },
    },
    readiness,
    growth: {
      governance,
      latestHeightCm: latestHeightRow?.height_cm ? Number(latestHeightRow.height_cm) : null,
      latestHeightDate: latestHeightRow?.assessed_at
        ? formatDateOnly(latestHeightRow.assessed_at)
        : null,
      latestWeightKg: latestWeightRow?.weight_kg ? Number(latestWeightRow.weight_kg) : null,
      latestTannerStage: latestTannerRow?.tanner_stage ?? null,
      latestEscanometria: latestEscRow
        ? {
            midCm: Number(latestEscRow.escanometria_mid_cm),
            mieCm: Number(latestEscRow.escanometria_mie_cm),
            diffCm:
              latestEscRow.escanometria_diff_cm !== null
                ? Number(latestEscRow.escanometria_diff_cm)
                : null,
            assessedAt: latestEscRow.assessed_at
              ? formatDateOnly(latestEscRow.assessed_at)
              : null,
          }
        : null,
      latestBoneAge: latestBoneRow
        ? {
            method: latestBoneRow.bone_age_method,
            minYears:
              latestBoneRow.bone_age_min_years !== null
                ? Number(latestBoneRow.bone_age_min_years)
                : null,
            maxYears:
              latestBoneRow.bone_age_max_years !== null
                ? Number(latestBoneRow.bone_age_max_years)
                : null,
            avgYears:
              latestBoneRow.bone_age_avg_years !== null
                ? Number(latestBoneRow.bone_age_avg_years)
                : null,
            assessedAt: latestBoneRow.assessed_at
              ? formatDateOnly(latestBoneRow.assessed_at)
              : null,
            chronologicalYears:
              latestBoneRow.age_chronological_years !== null
                ? Number(latestBoneRow.age_chronological_years)
                : null,
          }
        : null,
      heightSeries,
    },
    radar,
  };
}

export async function verifyAthleteScopeAccess(params: {
  athlete: AthleteRecord;
  userId: string;
  isOnlyGuardian: boolean;
  scopedCategoryIds: string[];
}): Promise<boolean> {
  if (params.isOnlyGuardian) {
    return isUserGuardianOfAthlete(params.userId, params.athlete.id);
  }
  if (
    params.scopedCategoryIds.length > 0 &&
    params.athlete.primaryCategoryId &&
    !params.scopedCategoryIds.includes(params.athlete.primaryCategoryId)
  ) {
    return false;
  }
  return true;
}

async function getSingleAthleteComparisonData(input: {
  athlete: AthleteRecord;
  clubId: string;
  seasonYear?: number;
  canReadClinical: boolean;
  peerRadar: ParsedPeerRadar[];
  sharedRadarPool: ParsedPeerRadar[];
}): Promise<ComparedAthleteSummary> {
  const scoutParams: unknown[] = [input.athlete.id, input.clubId];
  let seasonSql = '';
  if (input.seasonYear !== undefined) {
    scoutParams.push(input.seasonYear);
    seasonSql = `AND ms.season_year = $${scoutParams.length}`;
  }

  const [readiness, governance, growthLatestRes, scoutRes, bioRes] = await Promise.all([
    getNonClinicalReadiness(input.athlete.id, input.clubId),
    getGrowthGovernanceSummary(input.athlete.id, input.clubId),
    dbQuery<{
      latest_height_cm: string | null;
      latest_weight_kg: string | null;
      latest_tanner_stage: number | null;
    }>(
      `
      SELECT
        (SELECT height_cm::TEXT FROM public.growth_assessments WHERE athlete_id = $1 AND club_id = $2 AND height_cm IS NOT NULL ORDER BY assessed_at DESC NULLS FIRST, created_at DESC LIMIT 1) AS latest_height_cm,
        (SELECT weight_kg::TEXT FROM public.growth_assessments WHERE athlete_id = $1 AND club_id = $2 AND weight_kg IS NOT NULL ORDER BY assessed_at DESC NULLS FIRST, created_at DESC LIMIT 1) AS latest_weight_kg,
        (SELECT tanner_stage FROM public.growth_assessments WHERE athlete_id = $1 AND club_id = $2 AND tanner_stage IS NOT NULL ORDER BY assessed_at DESC NULLS FIRST, created_at DESC LIMIT 1) AS latest_tanner_stage
      `,
      [input.athlete.id, input.clubId],
    ),
    dbQuery<{
      matches_played: string;
      goals: string;
      assists: string;
      total_xg: string;
      shots_total: string;
      shots_on_target: string;
      avg_scout_rating: string | null;
      points_efficiency_pct: string | null;
    }>(
      `
      SELECT
        COALESCE(SUM(ms.aggregated_match_count) FILTER (WHERE ms.is_wo = FALSE), 0)::TEXT AS matches_played,
        COALESCE(SUM(ms.goals), 0)::TEXT AS goals,
        COALESCE(SUM(ms.assists), 0)::TEXT AS assists,
        COALESCE(SUM(ms.xg), 0)::TEXT AS total_xg,
        COALESCE(SUM(ms.shots_total), 0)::TEXT AS shots_total,
        COALESCE(SUM(ms.shots_on_target), 0)::TEXT AS shots_on_target,
        ROUND(AVG(ms.scout_rating) FILTER (WHERE ms.scout_rating IS NOT NULL), 2)::TEXT AS avg_scout_rating,
        CASE
          WHEN COUNT(*) FILTER (WHERE ms.match_result IN ('V', 'E', 'D') AND ms.is_wo = FALSE) > 0
          THEN ROUND(
            (
              (
                COUNT(*) FILTER (WHERE ms.match_result = 'V' AND ms.is_wo = FALSE) * 3.0 +
                COUNT(*) FILTER (WHERE ms.match_result = 'E' AND ms.is_wo = FALSE) * 1.0
              ) /
              (COUNT(*) FILTER (WHERE ms.match_result IN ('V', 'E', 'D') AND ms.is_wo = FALSE) * 3.0)
            ) * 100.0,
            1
          )::TEXT
          ELSE NULL
        END AS points_efficiency_pct
      FROM public.matches_scout ms
      WHERE ms.athlete_id = $1 AND ms.club_id = $2 ${seasonSql}
      `,
      scoutParams,
    ),
    input.canReadClinical
      ? dbQuery<{
          assessed_at: Date;
          body_fat_pct: string;
          skeletal_muscle_mass_kg: string;
        }>(
          `
          SELECT assessed_at, body_fat_pct::TEXT, skeletal_muscle_mass_kg::TEXT
          FROM public.bioimpedance_assessments
          WHERE athlete_id = $1 AND club_id = $2
          ORDER BY assessed_at DESC
          LIMIT 1
          `,
          [input.athlete.id, input.clubId],
        )
      : Promise.resolve({ rows: [] }),
  ]);

  const gLatest = growthLatestRes.rows[0];
  const latestHeightCm = gLatest?.latest_height_cm ? Number(gLatest.latest_height_cm) : null;
  const sRow = scoutRes.rows[0];
  const goals = Number(sRow?.goals ?? 0);
  const assists = Number(sRow?.assists ?? 0);
  const shotsTotal = Number(sRow?.shots_total ?? 0);
  const shotsOnTarget = Number(sRow?.shots_on_target ?? 0);
  const bioRow = bioRes.rows[0];

  const radar = buildRadarSummary(
    input.athlete.id,
    input.athlete.primaryCategoryId,
    input.athlete.primaryCategoryName,
    input.peerRadar,
    input.seasonYear,
    input.sharedRadarPool,
  );

  return {
    athlete: input.athlete,
    readiness,
    growth: {
      latestHeightCm,
      heightGainCm: governance.heightGainCm,
      latestWeightKg: gLatest?.latest_weight_kg ? Number(gLatest.latest_weight_kg) : null,
      tannerStage: gLatest?.latest_tanner_stage ?? null,
    },
    scout: {
      matchesPlayed: Number(sRow?.matches_played ?? 0),
      goals,
      assists,
      goalContributions: goals + assists,
      totalXg: Number(Number(sRow?.total_xg ?? 0).toFixed(2)),
      pointsEfficiencyPct:
        sRow?.points_efficiency_pct !== null && sRow?.points_efficiency_pct !== undefined
          ? Number(sRow.points_efficiency_pct)
          : null,
      avgScoutRating:
        sRow?.avg_scout_rating !== null && sRow?.avg_scout_rating !== undefined
          ? Number(sRow.avg_scout_rating)
          : null,
      shotsTotal,
      shotsOnTarget,
      shotAccuracyPct:
        shotsTotal > 0 ? Number(((shotsOnTarget / shotsTotal) * 100).toFixed(1)) : null,
    },
    bioimpedance:
      input.canReadClinical && bioRow
        ? {
            assessedAt: bioRow.assessed_at.toISOString(),
            bodyFatPct: Number(bioRow.body_fat_pct),
            skeletalMuscleMassKg: Number(bioRow.skeletal_muscle_mass_kg),
          }
        : null,
    radar,
  };
}

export async function getAthletesComparisonData(input: {
  clubId: string;
  athleteA: AthleteRecord;
  athleteB: AthleteRecord;
  seasonYear?: number;
  canReadClinical: boolean;
}): Promise<AthleteComparisonResponse> {
  const [peerRadar, seasonsRes] = await Promise.all([
    fetchClubPeerRadarStats(input.clubId, input.seasonYear),
    dbQuery<{ season_year: number }>(
      `
      SELECT DISTINCT season_year
      FROM public.matches_scout
      WHERE club_id = $1 AND athlete_id IN ($2, $3)
      ORDER BY season_year DESC
      `,
      [input.clubId, input.athleteA.id, input.athleteB.id],
    ),
  ]);

  const activePeers = peerRadar.filter((p) => p.matchesPlayed > 0);
  const sameCategoryPool =
    input.athleteA.primaryCategoryId &&
    input.athleteA.primaryCategoryId === input.athleteB.primaryCategoryId
      ? activePeers.filter((p) => p.primaryCategoryId === input.athleteA.primaryCategoryId)
      : activePeers;
  const sharedRadarPool = sameCategoryPool.length > 0 ? sameCategoryPool : activePeers;

  const [athleteAData, athleteBData] = await Promise.all([
    getSingleAthleteComparisonData({
      athlete: input.athleteA,
      clubId: input.clubId,
      seasonYear: input.seasonYear,
      canReadClinical: input.canReadClinical,
      peerRadar,
      sharedRadarPool,
    }),
    getSingleAthleteComparisonData({
      athlete: input.athleteB,
      clubId: input.clubId,
      seasonYear: input.seasonYear,
      canReadClinical: input.canReadClinical,
      peerRadar,
      sharedRadarPool,
    }),
  ]);

  const benchmarkLabel =
    input.athleteA.primaryCategoryName &&
    input.athleteA.primaryCategoryId === input.athleteB.primaryCategoryId
      ? `Escala comparativa · ${input.athleteA.primaryCategoryName}`
      : 'Escala comparativa · Elenco do clube';

  return {
    seasonYear: input.seasonYear ?? null,
    availableSeasons: seasonsRes.rows.map((r) => r.season_year),
    clinicalAccessRestricted: !input.canReadClinical,
    benchmarkLabel,
    athleteA: athleteAData,
    athleteB: athleteBData,
  };
}
