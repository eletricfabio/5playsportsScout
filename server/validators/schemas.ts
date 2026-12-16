import { z } from 'zod';
import {
  APTITUDE_STATUSES,
  AUDIT_ACTIONS,
  CAREER_TIERS,
  DOCUMENT_TYPES,
  DOMINANT_FEET,
  FINISHING_TYPES,
  GROWTH_RECORD_TYPES,
  IMPORT_TYPES,
  INJURY_DISCHARGE_STATUSES,
  LGPD_CONSENT_STATUSES,
  MATCH_CONTEXTS,
  MATCH_OUTCOMES,
  MATCH_PHASES,
  PHYSICAL_POSITIONS,
  PHYSICAL_SENSOR_MODES,
  PHYSICAL_SESSION_TYPES,
  PHYSICAL_SOURCE_FORMATS,
  PITCH_ZONES,
  RBAC_ROLES,
  SCHEDULE_EVENT_STATUSES,
  SCHEDULE_EVENT_TYPES,
  SHOOTING_LEGS,
  SHOT_OUTCOMES,
  TACTICAL_POSITIONS,
  VERIFICATION_STATUSES,
} from '../types/domain.ts';

const dateOnlySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Data deve estar no formato YYYY-MM-DD.');

const isoDateTimeSchema = z.string().datetime({ offset: true }).or(z.string().datetime());

const booleanQuerySchema = z
  .enum(['true', 'false', '1', '0'])
  .transform((v) => v === 'true' || v === '1');

export const uuidParamSchema = (key: string) =>
  z.object({
    [key]: z.string().uuid(`Identificador ${key} inválido.`),
  });

export const athleteIdParamSchema = z.object({
  athleteId: z.string().uuid('Identificador athleteId inválido.'),
});

export const athleteChildIdParamSchema = (childKey: string) =>
  z.object({
    athleteId: z.string().uuid('Identificador athleteId inválido.'),
    [childKey]: z.string().uuid(`Identificador ${childKey} inválido.`),
  });

export const matchEventParamSchema = z.object({
  matchId: z.string().uuid('Identificador matchId inválido.'),
  eventId: z.string().uuid('Identificador eventId inválido.'),
});

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

// --- Users & Memberships ---

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(160).optional(),
  professionalRegister: z.string().trim().max(60).nullable().optional(),
  phone: z.string().trim().max(32).nullable().optional(),
});

export const grantMembershipSchema = z.object({
  userId: z.string().uuid(),
  categoryId: z.string().uuid().nullable().optional().default(null),
  role: z.enum(RBAC_ROLES),
});

function normalizeNullableText(v: string | null | undefined): string | null | undefined {
  if (v === undefined) return undefined;
  if (v === null) return null;
  const t = v.trim();
  return t.length > 0 ? t : null;
}

function isValidCnpjDigits(digits: string): boolean {
  if (!/^\d{14}$/.test(digits)) return false;
  if (/^(\d)\1{13}$/.test(digits)) return false;

  const calcDigit = (slice: string, weights: number[]) => {
    let sum = 0;
    for (let i = 0; i < weights.length; i += 1) {
      sum += Number(slice[i]) * weights[i];
    }
    const mod = sum % 11;
    return mod < 2 ? 0 : 11 - mod;
  };

  const d1 = calcDigit(digits.slice(0, 12), [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const d2 = calcDigit(digits.slice(0, 13), [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return Number(digits[12]) === d1 && Number(digits[13]) === d2;
}

function formatCnpjDigits(digits: string): string {
  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12, 14)}`;
}

const optionalCnpjSchema = z
  .string()
  .trim()
  .max(20)
  .nullable()
  .optional()
  .transform((val, ctx) => {
    if (val === undefined) return undefined;
    if (val === null) return null;
    const trimmed = val.trim();
    if (!trimmed) return null;
    const digits = trimmed.replace(/\D/g, '');
    if (!isValidCnpjDigits(digits)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'CNPJ inválido. Informe os 14 dígitos corretos (ex.: 00.000.000/0001-00).',
      });
      return z.NEVER;
    }
    return formatCnpjDigits(digits);
  });

const optionalEmailSchema = z
  .string()
  .trim()
  .max(180)
  .nullable()
  .optional()
  .transform((val, ctx) => {
    if (val === undefined) return undefined;
    if (val === null) return null;
    const trimmed = val.trim().toLowerCase();
    if (!trimmed) return null;
    const parsed = z.string().email().safeParse(trimmed);
    if (!parsed.success) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'E-mail institucional / do responsável inválido.',
      });
      return z.NEVER;
    }
    return trimmed;
  });

const clubInstitutionalFields = {
  legalName: z.string().trim().max(200).nullable().optional().transform(normalizeNullableText),
  cnpj: optionalCnpjSchema,
  isSaf: z.boolean().optional(),
  clubSize: z.string().trim().max(60).nullable().optional().transform(normalizeNullableText),
  competitionSeries: z.string().trim().max(60).nullable().optional().transform(normalizeNullableText),
  competitionDivision: z.string().trim().max(60).nullable().optional().transform(normalizeNullableText),
  accessTier: z.string().trim().max(80).nullable().optional().transform(normalizeNullableText),
  responsibleName: z.string().trim().max(160).nullable().optional().transform(normalizeNullableText),
  responsibleRole: z.string().trim().max(80).nullable().optional().transform(normalizeNullableText),
  responsiblePhone: z.string().trim().max(32).nullable().optional().transform(normalizeNullableText),
  responsibleEmail: optionalEmailSchema,
  postalCode: z.string().trim().max(12).nullable().optional().transform(normalizeNullableText),
  streetAddress: z.string().trim().max(200).nullable().optional().transform(normalizeNullableText),
  addressNumber: z.string().trim().max(20).nullable().optional().transform(normalizeNullableText),
  addressComplement: z.string().trim().max(100).nullable().optional().transform(normalizeNullableText),
  neighborhood: z.string().trim().max(100).nullable().optional().transform(normalizeNullableText),
  trainingCenterName: z.string().trim().max(160).nullable().optional().transform(normalizeNullableText),
  trainingCenterAddress: z.string().trim().max(300).nullable().optional().transform(normalizeNullableText),
};

export const createOnboardingClubSchema = z.object({
  name: z.string().trim().min(2).max(160),
  shortCode: z
    .string()
    .trim()
    .min(2)
    .max(12)
    .regex(/^[A-Za-z0-9_-]+$/, 'Sigla deve conter apenas letras, números, hífen ou underscore.'),
  country: z.string().trim().min(2).max(80).default('Brasil'),
  city: z.string().trim().max(100).nullable().optional().default(null),
  stateUf: z.string().trim().max(4).nullable().optional().default(null),
  logoStorageKey: z.string().trim().max(720_000).nullable().optional().default(null),
  ...clubInstitutionalFields,
});

export const createClubSchema = createOnboardingClubSchema;

export const updateClubSchema = z
  .object({
    name: z.string().trim().min(2).max(160).optional(),
    shortCode: z
      .string()
      .trim()
      .min(2)
      .max(12)
      .regex(/^[A-Za-z0-9_-]+$/, 'Sigla deve conter apenas letras, números, hífen ou underscore.')
      .optional(),
    country: z.string().trim().min(2).max(80).optional(),
    city: z.string().trim().max(100).nullable().optional(),
    stateUf: z.string().trim().max(4).nullable().optional(),
    logoStorageKey: z.string().trim().max(720_000).nullable().optional(),
    ...clubInstitutionalFields,
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Informe ao menos um campo do clube para atualizar.',
  });

export const createInvitationSchema = z.object({
  email: z.string().trim().email('Informe um e-mail válido.').max(180),
  categoryId: z.string().uuid().nullable().optional().default(null),
  role: z.enum(RBAC_ROLES),
});

// --- Athletes, Guardians, LGPD, Documents ---

export const listAthletesQuerySchema = paginationQuerySchema.extend({
  categoryId: z.string().uuid().optional(),
  position: z.enum(TACTICAL_POSITIONS).optional(),
  search: z.string().trim().max(100).optional(),
  isFollowed: booleanQuerySchema.optional(),
  activeOnly: booleanQuerySchema.optional(),
});

export const squadOverviewQuerySchema = z.object({
  categoryId: z.string().uuid().optional(),
  search: z.string().trim().max(100).optional(),
  aptitude: z.enum([...APTITUDE_STATUSES, 'pendente']).optional(),
  seasonYear: z.coerce.number().int().min(2000).max(2100).optional(),
});

export const athleteProfileOverviewQuerySchema = z.object({
  seasonYear: z.coerce.number().int().min(2000).max(2100).optional(),
});

export const compareAthletesQuerySchema = z.object({
  athleteAId: z.string().uuid('Identificador athleteAId inválido.'),
  athleteBId: z.string().uuid('Identificador athleteBId inválido.'),
  seasonYear: z.coerce.number().int().min(2000).max(2100).optional(),
});

export const createAthleteSchema = z
  .object({
    primaryCategoryId: z.string().uuid().nullable().optional(),
    externalCode: z.string().trim().min(1).max(32),
    fullName: z.string().trim().min(2).max(180),
    shirtName: z.string().trim().max(60).nullable().optional(),
    jerseyNumber: z.number().int().min(1).max(99).nullable().optional(),
    birthDate: dateOnlySchema,
    nationality: z.string().trim().min(2).max(80).optional(),
    dominantFoot: z.enum(DOMINANT_FEET).optional(),
    primaryPosition: z.enum(TACTICAL_POSITIONS),
    secondaryPosition: z.enum(TACTICAL_POSITIONS).nullable().optional(),
    bondType: z.string().trim().max(80).nullable().optional(),
    contractEndDate: dateOnlySchema.nullable().optional(),
    photoStorageKey: z.string().trim().max(720_000).nullable().optional(),
    isFollowed: z.boolean().optional(),
  })
  .refine(
    (data) => !data.secondaryPosition || data.secondaryPosition !== data.primaryPosition,
    {
      message: 'A posição secundária deve ser diferente da posição primária.',
      path: ['secondaryPosition'],
    },
  );

export const updateAthleteSchema = z
  .object({
    primaryCategoryId: z.string().uuid().nullable().optional(),
    fullName: z.string().trim().min(2).max(180).optional(),
    shirtName: z.string().trim().max(60).nullable().optional(),
    jerseyNumber: z.number().int().min(1).max(99).nullable().optional(),
    birthDate: dateOnlySchema.optional(),
    nationality: z.string().trim().min(2).max(80).optional(),
    dominantFoot: z.enum(DOMINANT_FEET).optional(),
    primaryPosition: z.enum(TACTICAL_POSITIONS).optional(),
    secondaryPosition: z.enum(TACTICAL_POSITIONS).nullable().optional(),
    bondType: z.string().trim().max(80).nullable().optional(),
    contractEndDate: dateOnlySchema.nullable().optional(),
    photoStorageKey: z.string().trim().max(720_000).nullable().optional(),
    isFollowed: z.boolean().optional(),
    isActive: z.boolean().optional(),
  })
  .refine(
    (data) =>
      !data.primaryPosition ||
      !data.secondaryPosition ||
      data.secondaryPosition !== data.primaryPosition,
    {
      message: 'A posição secundária deve ser diferente da posição primária.',
      path: ['secondaryPosition'],
    },
  );

export const createGuardianSchema = z.object({
  userId: z.string().uuid().nullable().optional(),
  fullName: z.string().trim().min(2).max(160),
  relationship: z.string().trim().min(2).max(40),
  cpf: z.string().trim().min(11).max(14).optional(),
  email: z.string().email().max(160).nullable().optional(),
  phone: z.string().trim().max(32).nullable().optional(),
  isPrimaryLegalGuardian: z.boolean().optional().default(true),
});

export const createLgpdConsentSchema = z.object({
  guardianId: z.string().uuid(),
  status: z.enum(LGPD_CONSENT_STATUSES).default('ativo'),
  consentVersion: z.string().trim().min(1).max(30),
  scopeSportAnalytics: z.boolean().default(true),
  scopeBiometricsGrowth: z.boolean().default(true),
  scopeMedicalAnamnesis: z.boolean().default(false),
  scopeMediaPhoto: z.boolean().default(false),
  signedAt: isoDateTimeSchema.nullable().optional(),
  validUntil: dateOnlySchema.nullable().optional(),
  termStorageKey: z.string().trim().max(500).nullable().optional(),
});

export const revokeLgpdConsentSchema = z.object({
  reason: z.string().trim().min(5).max(500),
});

export const createDocumentSchema = z.object({
  documentType: z.enum(DOCUMENT_TYPES),
  title: z.string().trim().min(2).max(140),
  storageKey: z.string().trim().min(3).max(500),
  mimeType: z.string().trim().min(3).max(100),
  fileSizeBytes: z.number().int().positive(),
  checksumSha256: z.string().regex(/^[a-f0-9]{64}$/i, 'SHA-256 inválido.'),
  issuedAt: dateOnlySchema.nullable().optional(),
  expiresAt: dateOnlySchema.nullable().optional(),
});

export const verifyDocumentSchema = z.object({
  status: z.enum(VERIFICATION_STATUSES),
  rejectionReason: z.string().trim().max(500).nullable().optional(),
});

// --- Career & Trophies ---

export const listCareerQuerySchema = z.object({
  careerTier: z.enum(CAREER_TIERS).optional(),
});

export const createCareerSpellSchema = z
  .object({
    careerTier: z.enum(CAREER_TIERS),
    teamName: z.string().trim().min(2).max(160),
    teamShortCode: z.string().trim().max(12).nullable().optional(),
    country: z.string().trim().min(2).max(80).optional(),
    startDate: dateOnlySchema,
    endDate: dateOnlySchema.nullable().optional(),
    isCurrent: z.boolean().optional().default(false),
    matchesPlayed: z.number().int().min(0).optional().default(0),
    goalsScored: z.number().int().min(0).optional().default(0),
    notes: z.string().trim().max(1000).nullable().optional(),
  })
  .refine((d) => !(d.isCurrent && d.endDate), {
    message: 'Passagem atual não pode possuir data de encerramento.',
    path: ['endDate'],
  })
  .refine((d) => !d.endDate || d.endDate >= d.startDate, {
    message: 'endDate deve ser maior ou igual a startDate.',
    path: ['endDate'],
  });

export const updateCareerSpellSchema = z.object({
  careerTier: z.enum(CAREER_TIERS).optional(),
  teamName: z.string().trim().min(2).max(160).optional(),
  teamShortCode: z.string().trim().max(12).nullable().optional(),
  country: z.string().trim().min(2).max(80).optional(),
  startDate: dateOnlySchema.optional(),
  endDate: dateOnlySchema.nullable().optional(),
  isCurrent: z.boolean().optional(),
  matchesPlayed: z.number().int().min(0).optional(),
  goalsScored: z.number().int().min(0).optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export const createTrophySchema = z.object({
  entityName: z.string().trim().min(2).max(160),
  entityShortCode: z.string().trim().max(12).nullable().optional(),
  entityCountry: z.string().trim().min(2).max(80).optional(),
  entityKind: z.string().trim().min(2).max(60).optional(),
  competitionName: z.string().trim().min(2).max(180),
  categoryLabel: z.string().trim().max(60).nullable().optional(),
  yearsWon: z.array(z.number().int().min(1950).max(2100)).min(1),
  notes: z.string().trim().max(1000).nullable().optional(),
});

// --- Matches Scout & Finishing Events ---

export const listMatchesQuerySchema = paginationQuerySchema.extend({
  seasonYear: z.coerce.number().int().min(2000).max(2100).optional(),
  categoryId: z.string().uuid().optional(),
  teamPlayedName: z.string().trim().max(160).optional(),
  competitionName: z.string().trim().max(180).optional(),
  matchContext: z.enum(MATCH_CONTEXTS).optional(),
  matchPhase: z.enum(MATCH_PHASES).optional(),
  isKnockout: booleanQuerySchema.optional(),
  isWo: booleanQuerySchema.optional(),
  isAggregated: booleanQuerySchema.optional(),
  fromDate: dateOnlySchema.optional(),
  toDate: dateOnlySchema.optional(),
});

export const scoutMetricsQuerySchema = z.object({
  seasonYear: z.coerce.number().int().min(2000).max(2100).optional(),
  categoryId: z.string().uuid().optional(),
  teamPlayedName: z.string().trim().max(160).optional(),
  competitionName: z.string().trim().max(180).optional(),
  matchContext: z.enum(MATCH_CONTEXTS).optional(),
  isKnockout: booleanQuerySchema.optional(),
  fromDate: dateOnlySchema.optional(),
  toDate: dateOnlySchema.optional(),
});

const nullableNonNegInt = z.number().int().min(0).max(100_000).nullable().optional();
const nullableNonNegDecimal = z.number().min(0).max(10_000).nullable().optional();

const matchScoutMetricsFields = {
  penaltyGoals: nullableNonNegInt,
  npxg: nullableNonNegDecimal,
  headedShots: nullableNonNegInt,
  passesCompleted: nullableNonNegInt,
  passesAttempted: nullableNonNegInt,
  longPassesCompleted: nullableNonNegInt,
  longPassesAttempted: nullableNonNegInt,
  lineBreakingPasses: nullableNonNegInt,
  bigChancesCreated: nullableNonNegInt,
  crossesCompleted: nullableNonNegInt,
  crossesAttempted: nullableNonNegInt,
  duelsWon: nullableNonNegInt,
  duelsAttempted: nullableNonNegInt,
  aerialDuelsAttempted: nullableNonNegInt,
  touchesInOppBox: nullableNonNegInt,
  dispossessed: nullableNonNegInt,
  foulsWon: nullableNonNegInt,
  penaltiesWon: nullableNonNegInt,
  tackles: nullableNonNegInt,
  interceptions: nullableNonNegInt,
  shotsBlocked: nullableNonNegInt,
  foulsCommitted: nullableNonNegInt,
  ballRecoveries: nullableNonNegInt,
  recoveriesFinalThird: nullableNonNegInt,
  dribbledPast: nullableNonNegInt,
  clearances: nullableNonNegInt,
  cleanSheets: nullableNonNegInt,
  goalsConceded: nullableNonNegInt,
  xgConceded: nullableNonNegDecimal,
  yellowCards: nullableNonNegInt,
  redCards: nullableNonNegInt,
};

export const createMatchScoutSchema = z
  .object({
    categoryId: z.string().uuid().nullable().optional(),
    teamPlayedName: z.string().trim().min(2).max(160),
    matchDate: dateOnlySchema,
    seasonYear: z.number().int().min(2000).max(2100),
    competitionName: z.string().trim().min(2).max(180),
    matchContext: z.enum(MATCH_CONTEXTS).default('competicao'),
    matchPhase: z.enum(MATCH_PHASES).default('fase_grupos'),
    isKnockout: z.boolean().default(false),
    opponentName: z.string().trim().min(2).max(160),
    goalsFor: z.number().int().min(0).nullable().optional(),
    goalsAgainst: z.number().int().min(0).nullable().optional(),
    matchResult: z.enum(MATCH_OUTCOMES).nullable().optional(),
    isAggregated: z.boolean().default(false),
    aggregatedMatchCount: z.number().int().min(1).max(200).optional().default(1),
    isWo: z.boolean().default(false),
    woReason: z.string().trim().max(400).nullable().optional(),
    minutesPlayed: z.number().int().min(0).max(30_000).default(0),
    isStarter: z.boolean().default(true),
    positionPlayed: z.enum(TACTICAL_POSITIONS).nullable().optional(),
    scoutRating: z.number().min(0).max(10).nullable().optional(),
    goals: z.number().int().min(0).default(0),
    assists: z.number().int().min(0).default(0),
    xg: z.number().min(0).nullable().optional(),
    xgot: z.number().min(0).nullable().optional(),
    xa: z.number().min(0).nullable().optional(),
    shotsTotal: z.number().int().min(0).default(0),
    shotsOnTarget: z.number().int().min(0).default(0),
    touches: z.number().int().min(0).nullable().optional(),
    chancesCreated: z.number().int().min(0).nullable().optional(),
    aerialDuelsWon: z.number().int().min(0).nullable().optional(),
    defensiveActions: z.number().int().min(0).nullable().optional(),
    dribblesAttempted: z.number().int().min(0).nullable().optional(),
    dribblesCompleted: z.number().int().min(0).nullable().optional(),
    ...matchScoutMetricsFields,
    notes: z.string().trim().max(1000).nullable().optional(),
  })
  .refine(
    (d) =>
      (!d.isAggregated && d.aggregatedMatchCount === 1) ||
      (d.isAggregated && d.aggregatedMatchCount >= 2),
    {
      message: 'Partidas agregadas exigem aggregatedMatchCount >= 2; partida unitária exige 1.',
      path: ['aggregatedMatchCount'],
    },
  )
  .refine((d) => d.isAggregated || d.minutesPlayed <= 600, {
    message: 'Partida unitária não pode exceder 600 minutos. Para temporada/bloco, marque Registro Agregado.',
    path: ['minutesPlayed'],
  })
  .refine((d) => !d.isWo || ((d.matchResult === 'WO' || d.matchResult === undefined || d.matchResult === null) && d.minutesPlayed === 0), {
    message: 'Registros W.O. devem ter matchResult = WO e minutesPlayed = 0.',
    path: ['isWo'],
  })
  .refine((d) => d.shotsOnTarget <= d.shotsTotal, {
    message: 'shotsOnTarget não pode superar shotsTotal.',
    path: ['shotsOnTarget'],
  })
  .refine(
    (d) =>
      d.dribblesAttempted == null ||
      d.dribblesCompleted == null ||
      d.dribblesCompleted <= d.dribblesAttempted,
    {
      message: 'dribblesCompleted não pode superar dribblesAttempted.',
      path: ['dribblesCompleted'],
    },
  )
  .refine(
    (d) =>
      d.passesAttempted == null ||
      d.passesCompleted == null ||
      d.passesCompleted <= d.passesAttempted,
    {
      message: 'passesCompleted não pode superar passesAttempted.',
      path: ['passesCompleted'],
    },
  )
  .refine(
    (d) =>
      d.longPassesAttempted == null ||
      d.longPassesCompleted == null ||
      d.longPassesCompleted <= d.longPassesAttempted,
    {
      message: 'longPassesCompleted não pode superar longPassesAttempted.',
      path: ['longPassesCompleted'],
    },
  )
  .refine(
    (d) =>
      d.crossesAttempted == null ||
      d.crossesCompleted == null ||
      d.crossesCompleted <= d.crossesAttempted,
    {
      message: 'crossesCompleted não pode superar crossesAttempted.',
      path: ['crossesCompleted'],
    },
  )
  .refine(
    (d) =>
      d.duelsAttempted == null ||
      d.duelsWon == null ||
      d.duelsWon <= d.duelsAttempted,
    {
      message: 'duelsWon não pode superar duelsAttempted.',
      path: ['duelsWon'],
    },
  )
  .refine(
    (d) =>
      d.aerialDuelsAttempted == null ||
      d.aerialDuelsWon == null ||
      d.aerialDuelsWon <= d.aerialDuelsAttempted,
    {
      message: 'aerialDuelsWon não pode superar aerialDuelsAttempted.',
      path: ['aerialDuelsWon'],
    },
  );

export const updateMatchScoutSchema = z
  .object({
    categoryId: z.string().uuid().nullable().optional(),
    teamPlayedName: z.string().trim().min(2).max(160).optional(),
    matchDate: dateOnlySchema.optional(),
    seasonYear: z.number().int().min(2000).max(2100).optional(),
    competitionName: z.string().trim().min(2).max(180).optional(),
    matchContext: z.enum(MATCH_CONTEXTS).optional(),
    matchPhase: z.enum(MATCH_PHASES).optional(),
    isKnockout: z.boolean().optional(),
    opponentName: z.string().trim().min(2).max(160).optional(),
    goalsFor: z.number().int().min(0).nullable().optional(),
    goalsAgainst: z.number().int().min(0).nullable().optional(),
    matchResult: z.enum(MATCH_OUTCOMES).nullable().optional(),
    isAggregated: z.boolean().optional(),
    aggregatedMatchCount: z.number().int().min(1).max(200).optional(),
    isWo: z.boolean().optional(),
    woReason: z.string().trim().max(240).nullable().optional(),
    minutesPlayed: z.number().int().min(0).max(30_000).optional(),
    isStarter: z.boolean().optional(),
    positionPlayed: z.enum(TACTICAL_POSITIONS).nullable().optional(),
    scoutRating: z.number().min(0).max(10).nullable().optional(),
    goals: z.number().int().min(0).optional(),
    assists: z.number().int().min(0).optional(),
    xg: z.number().min(0).nullable().optional(),
    xgot: z.number().min(0).nullable().optional(),
    xa: z.number().min(0).nullable().optional(),
    shotsTotal: z.number().int().min(0).optional(),
    shotsOnTarget: z.number().int().min(0).optional(),
    touches: z.number().int().min(0).nullable().optional(),
    chancesCreated: z.number().int().min(0).nullable().optional(),
    aerialDuelsWon: z.number().int().min(0).nullable().optional(),
    defensiveActions: z.number().int().min(0).nullable().optional(),
    dribblesAttempted: z.number().int().min(0).nullable().optional(),
    dribblesCompleted: z.number().int().min(0).nullable().optional(),
    ...matchScoutMetricsFields,
    notes: z.string().trim().max(1000).nullable().optional(),
  })
  .refine(
    (d) =>
      d.shotsTotal === undefined ||
      d.shotsOnTarget === undefined ||
      d.shotsOnTarget <= d.shotsTotal,
    {
      message: 'shotsOnTarget não pode superar shotsTotal.',
      path: ['shotsOnTarget'],
    },
  )
  .refine(
    (d) =>
      d.dribblesAttempted == null ||
      d.dribblesCompleted == null ||
      d.dribblesCompleted <= d.dribblesAttempted,
    {
      message: 'dribblesCompleted não pode superar dribblesAttempted.',
      path: ['dribblesCompleted'],
    },
  )
  .refine(
    (d) =>
      d.passesAttempted == null ||
      d.passesCompleted == null ||
      d.passesCompleted <= d.passesAttempted,
    {
      message: 'passesCompleted não pode superar passesAttempted.',
      path: ['passesCompleted'],
    },
  )
  .refine(
    (d) =>
      d.longPassesAttempted == null ||
      d.longPassesCompleted == null ||
      d.longPassesCompleted <= d.longPassesAttempted,
    {
      message: 'longPassesCompleted não pode superar longPassesAttempted.',
      path: ['longPassesCompleted'],
    },
  )
  .refine(
    (d) =>
      d.crossesAttempted == null ||
      d.crossesCompleted == null ||
      d.crossesCompleted <= d.crossesAttempted,
    {
      message: 'crossesCompleted não pode superar crossesAttempted.',
      path: ['crossesCompleted'],
    },
  )
  .refine(
    (d) =>
      d.duelsAttempted == null ||
      d.duelsWon == null ||
      d.duelsWon <= d.duelsAttempted,
    {
      message: 'duelsWon não pode superar duelsAttempted.',
      path: ['duelsWon'],
    },
  )
  .refine(
    (d) =>
      d.aerialDuelsAttempted == null ||
      d.aerialDuelsWon == null ||
      d.aerialDuelsWon <= d.aerialDuelsAttempted,
    {
      message: 'aerialDuelsWon não pode superar aerialDuelsAttempted.',
      path: ['aerialDuelsWon'],
    },
  );

export const createFinishingEventSchema = z.object({
  minuteOfMatch: z.number().int().min(0).max(130).nullable().optional(),
  extraMinute: z.number().int().min(0).max(30).default(0),
  finishingType: z.enum(FINISHING_TYPES).default('bola_rolando'),
  pitchZone: z.enum(PITCH_ZONES).default('grande_area_centro'),
  shootingLeg: z.enum(SHOOTING_LEGS).default('direito'),
  outcome: z.enum(SHOT_OUTCOMES),
  pitchX: z.number().min(0).max(100).nullable().optional(),
  pitchY: z.number().min(0).max(100).nullable().optional(),
  goalTargetX: z.number().min(0).max(100).nullable().optional(),
  goalTargetY: z.number().min(0).max(100).nullable().optional(),
  xg: z.number().min(0).max(1).nullable().optional(),
  xgot: z.number().min(0).max(1).nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
});

// --- Growth, Escanometria & Bone Age (Nullable Pending Fields Supported) ---

export const listGrowthQuerySchema = paginationQuerySchema.extend({
  recordType: z.enum(GROWTH_RECORD_TYPES).optional(),
  pendingOnly: booleanQuerySchema.optional(),
});

export const createGrowthSchema = z
  .object({
    recordType: z.enum(GROWTH_RECORD_TYPES),
    assessedAt: dateOnlySchema.nullable().optional(),
    ageChronologicalYears: z.number().min(4).max(25).nullable().optional(),
    heightCm: z.number().min(80).max(240).nullable().optional(),
    weightKg: z.number().min(15).max(180).nullable().optional(),
    tannerStage: z.number().int().min(1).max(5).nullable().optional(),
    responsibleProfessional: z.string().trim().max(160).nullable().optional(),
    escanometriaMidCm: z.number().min(30).max(140).nullable().optional(),
    escanometriaMieCm: z.number().min(30).max(140).nullable().optional(),
    boneAgeMethod: z.string().trim().max(80).nullable().optional(),
    boneAgeMinYears: z.number().min(2).max(25).nullable().optional(),
    boneAgeMaxYears: z.number().min(2).max(25).nullable().optional(),
    reportDocumentId: z.string().uuid().nullable().optional(),
    notes: z.string().trim().max(1000).nullable().optional(),
  })
  .refine(
    (d) =>
      d.heightCm != null ||
      d.weightKg != null ||
      d.tannerStage != null ||
      d.escanometriaMidCm != null ||
      d.boneAgeMinYears != null ||
      d.boneAgeMaxYears != null,
    {
      message: 'Informe ao menos uma métrica de crescimento, maturação, escanometria ou idade óssea.',
    },
  )
  .refine(
    (d) =>
      (d.escanometriaMidCm == null && d.escanometriaMieCm == null) ||
      (d.escanometriaMidCm != null && d.escanometriaMieCm != null),
    {
      message: 'Escanometria MMII exige escanometriaMidCm e escanometriaMieCm preenchidos juntos.',
      path: ['escanometriaMieCm'],
    },
  )
  .refine(
    (d) =>
      d.boneAgeMinYears == null ||
      d.boneAgeMaxYears == null ||
      d.boneAgeMaxYears >= d.boneAgeMinYears,
    {
      message: 'boneAgeMaxYears deve ser maior ou igual a boneAgeMinYears.',
      path: ['boneAgeMaxYears'],
    },
  );

export const updateGrowthSchema = z
  .object({
    recordType: z.enum(GROWTH_RECORD_TYPES).optional(),
    assessedAt: dateOnlySchema.nullable().optional(),
    ageChronologicalYears: z.number().min(4).max(25).nullable().optional(),
    heightCm: z.number().min(80).max(240).nullable().optional(),
    weightKg: z.number().min(15).max(180).nullable().optional(),
    tannerStage: z.number().int().min(1).max(5).nullable().optional(),
    responsibleProfessional: z.string().trim().max(160).nullable().optional(),
    escanometriaMidCm: z.number().min(30).max(140).nullable().optional(),
    escanometriaMieCm: z.number().min(30).max(140).nullable().optional(),
    boneAgeMethod: z.string().trim().max(80).nullable().optional(),
    boneAgeMinYears: z.number().min(2).max(25).nullable().optional(),
    boneAgeMaxYears: z.number().min(2).max(25).nullable().optional(),
    reportDocumentId: z.string().uuid().nullable().optional(),
    notes: z.string().trim().max(1000).nullable().optional(),
  })
  .refine(
    (d) =>
      d.boneAgeMinYears == null ||
      d.boneAgeMaxYears == null ||
      d.boneAgeMaxYears >= d.boneAgeMinYears,
    {
      message: 'boneAgeMaxYears deve ser maior ou igual a boneAgeMinYears.',
      path: ['boneAgeMaxYears'],
    },
  );

// --- Bioimpedance ---

export const createBioimpedanceSchema = z
  .object({
    assessedAt: isoDateTimeSchema,
    equipmentName: z.string().trim().min(2).max(80),
    fastingHours: z.number().int().min(0).max(24).nullable().optional(),
    hydrationProtocol: z.string().trim().max(120).nullable().optional(),
    weightKg: z.number().min(15).max(180),
    bodyFatPct: z.number().min(2).max(65),
    skeletalMuscleMassKg: z.number().positive(),
    fatFreeMassKg: z.number().positive().nullable().optional(),
    totalBodyWaterLiters: z.number().positive().nullable().optional(),
    totalBodyWaterPct: z.number().min(25).max(85).nullable().optional(),
    segmentalSymmetryPct: z.number().min(0).max(100).nullable().optional(),
    basalMetabolicRateKcal: z.number().int().positive().nullable().optional(),
    notes: z.string().trim().max(1000).nullable().optional(),
    segmental: z.object({
      midLeanKg: z.number().positive(),
      mieLeanKg: z.number().positive(),
      msdLeanKg: z.number().positive(),
      mseLeanKg: z.number().positive(),
      troncoLeanKg: z.number().positive(),
      midFatPct: z.number().min(0).max(100).nullable().optional(),
      mieFatPct: z.number().min(0).max(100).nullable().optional(),
      msdFatPct: z.number().min(0).max(100).nullable().optional(),
      mseFatPct: z.number().min(0).max(100).nullable().optional(),
      troncoFatPct: z.number().min(0).max(100).nullable().optional(),
    }),
  })
  .refine((d) => d.skeletalMuscleMassKg <= d.weightKg, {
    message: 'Massa muscular esquelética não pode exceder o peso corporal.',
    path: ['skeletalMuscleMassKg'],
  })
  .refine((d) => d.fatFreeMassKg == null || d.fatFreeMassKg <= d.weightKg, {
    message: 'Massa livre de gordura não pode exceder o peso corporal.',
    path: ['fatFreeMassKg'],
  });

export const updateBioimpedanceSchema = z
  .object({
    assessedAt: isoDateTimeSchema.optional(),
    equipmentName: z.string().trim().min(2).max(80).optional(),
    fastingHours: z.number().int().min(0).max(24).nullable().optional(),
    hydrationProtocol: z.string().trim().max(120).nullable().optional(),
    weightKg: z.number().min(15).max(180).optional(),
    bodyFatPct: z.number().min(2).max(65).optional(),
    skeletalMuscleMassKg: z.number().positive().optional(),
    fatFreeMassKg: z.number().positive().nullable().optional(),
    totalBodyWaterLiters: z.number().positive().nullable().optional(),
    totalBodyWaterPct: z.number().min(25).max(85).nullable().optional(),
    segmentalSymmetryPct: z.number().min(0).max(100).nullable().optional(),
    basalMetabolicRateKcal: z.number().int().positive().nullable().optional(),
    notes: z.string().trim().max(1000).nullable().optional(),
    segmental: z
      .object({
        midLeanKg: z.number().positive(),
        mieLeanKg: z.number().positive(),
        msdLeanKg: z.number().positive(),
        mseLeanKg: z.number().positive(),
        troncoLeanKg: z.number().positive(),
        midFatPct: z.number().min(0).max(100).nullable().optional(),
        mieFatPct: z.number().min(0).max(100).nullable().optional(),
        msdFatPct: z.number().min(0).max(100).nullable().optional(),
        mseFatPct: z.number().min(0).max(100).nullable().optional(),
        troncoFatPct: z.number().min(0).max(100).nullable().optional(),
      })
      .optional(),
  })
  .refine(
    (d) =>
      d.weightKg == null ||
      d.skeletalMuscleMassKg == null ||
      d.skeletalMuscleMassKg <= d.weightKg,
    {
      message: 'Massa muscular esquelética não pode exceder o peso corporal.',
      path: ['skeletalMuscleMassKg'],
    },
  )
  .refine(
    (d) =>
      d.weightKg == null ||
      d.fatFreeMassKg == null ||
      d.fatFreeMassKg <= d.weightKg,
    {
      message: 'Massa livre de gordura não pode exceder o peso corporal.',
      path: ['fatFreeMassKg'],
    },
  );

// --- Anamnesis & Injuries ---

export const createAnamnesisSchema = z.object({
  evaluatedAt: dateOnlySchema,
  aptitudeStatus: z.enum(APTITUDE_STATUSES).default('apto'),
  aptitudeNotes: z.string().trim().max(1000).nullable().optional(),
  cardiacErgometricCleared: z.boolean().default(false),
  ecgEchoDate: dateOnlySchema.nullable().optional(),
  ecgEchoSummary: z.string().trim().max(1000).nullable().optional(),
  familyHistory: z.string().trim().max(1000).nullable().optional(),
  priorSurgeries: z.string().trim().max(1000).nullable().optional(),
  allergies: z.string().trim().max(500).nullable().optional(),
  currentComplaints: z.string().trim().max(1000).nullable().optional(),
  preventionPhysioPlan: z.string().trim().max(1500).nullable().optional(),
  avgSleepHours: z.number().min(0).max(24).nullable().optional(),
  sleepQualityPct: z.number().int().min(0).max(100).nullable().optional(),
  schoolTrainingRoutine: z.string().trim().max(1000).nullable().optional(),
  dailyHydrationLiters: z.number().min(0).max(15).nullable().optional(),
  recoveryProtocol: z.string().trim().max(1000).nullable().optional(),
});

export const createInjurySchema = z
  .object({
    anamnesisId: z.string().uuid().nullable().optional(),
    injuryDescription: z.string().trim().min(3).max(500),
    anatomicalRegion: z.string().trim().max(100).nullable().optional(),
    injuryDate: dateOnlySchema,
    daysOut: z.number().int().min(0).default(0),
    dischargeStatus: z.enum(INJURY_DISCHARGE_STATUSES).default('em_tratamento'),
    dischargeDate: dateOnlySchema.nullable().optional(),
    clinicalNotes: z.string().trim().max(1000).nullable().optional(),
  })
  .refine((d) => !d.dischargeDate || d.dischargeDate >= d.injuryDate, {
    message: 'dischargeDate deve ser maior ou igual a injuryDate.',
    path: ['dischargeDate'],
  });

export const updateInjurySchema = z.object({
  daysOut: z.number().int().min(0).optional(),
  dischargeStatus: z.enum(INJURY_DISCHARGE_STATUSES).optional(),
  dischargeDate: dateOnlySchema.nullable().optional(),
  clinicalNotes: z.string().trim().max(1000).nullable().optional(),
});

// --- Imports & Audit ---

export const importUploadBodySchema = z.object({
  importType: z.enum(IMPORT_TYPES),
});

export const listImportsQuerySchema = paginationQuerySchema.extend({
  importType: z.enum(IMPORT_TYPES).optional(),
});

export const recalculateAnalyticsBodySchema = z.object({
  athleteId: z.string().uuid().optional(),
  reason: z.string().trim().max(200).optional(),
});

export const listAuditLogsQuerySchema = paginationQuerySchema.extend({
  athleteId: z.string().uuid().optional(),
  sensitiveHealthOnly: booleanQuerySchema.optional(),
  action: z.enum(AUDIT_ACTIONS).optional(),
  fromDate: isoDateTimeSchema.optional(),
  toDate: isoDateTimeSchema.optional(),
});

// --- Club Schedule Events (Agenda Semanal & Treinos) ---

const timeHhMmSchema = z
  .string()
  .trim()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Horário deve estar no formato HH:MM (00:00–23:59).');

export const scheduleOverviewQuerySchema = z.object({
  fromDate: dateOnlySchema,
  toDate: dateOnlySchema,
  referenceDate: dateOnlySchema.optional(),
  eventType: z.enum(SCHEDULE_EVENT_TYPES).optional(),
  categoryId: z.string().uuid().optional(),
});

export const createScheduleEventSchema = z
  .object({
    categoryId: z.string().uuid().nullable().optional().default(null),
    eventType: z.enum(SCHEDULE_EVENT_TYPES),
    subtypeLabel: z.string().trim().max(60).nullable().optional(),
    title: z.string().trim().min(2).max(180),
    eventDate: dateOnlySchema,
    startTime: timeHhMmSchema,
    endTime: timeHhMmSchema.nullable().optional(),
    location: z.string().trim().min(2).max(180),
    responsibleName: z.string().trim().max(120).nullable().optional(),
    competitionOrContext: z.string().trim().max(120).nullable().optional(),
    opponentName: z.string().trim().max(120).nullable().optional(),
    expectedAthletes: z.number().int().min(0).max(500).nullable().optional(),
    confirmedAthletes: z.number().int().min(0).max(500).nullable().optional(),
    status: z.enum(SCHEDULE_EVENT_STATUSES).default('agendado'),
    notes: z.string().trim().max(1000).nullable().optional(),
  })
  .refine(
    (d) =>
      d.expectedAthletes == null ||
      d.confirmedAthletes == null ||
      d.confirmedAthletes <= d.expectedAthletes,
    {
      message: 'confirmedAthletes não pode superar expectedAthletes.',
      path: ['confirmedAthletes'],
    },
  );

export const updateScheduleEventSchema = z
  .object({
    categoryId: z.string().uuid().nullable().optional(),
    eventType: z.enum(SCHEDULE_EVENT_TYPES).optional(),
    subtypeLabel: z.string().trim().max(60).nullable().optional(),
    title: z.string().trim().min(2).max(180).optional(),
    eventDate: dateOnlySchema.optional(),
    startTime: timeHhMmSchema.optional(),
    endTime: timeHhMmSchema.nullable().optional(),
    location: z.string().trim().min(2).max(180).optional(),
    responsibleName: z.string().trim().max(120).nullable().optional(),
    competitionOrContext: z.string().trim().max(120).nullable().optional(),
    opponentName: z.string().trim().max(120).nullable().optional(),
    expectedAthletes: z.number().int().min(0).max(500).nullable().optional(),
    confirmedAthletes: z.number().int().min(0).max(500).nullable().optional(),
    status: z.enum(SCHEDULE_EVENT_STATUSES).optional(),
    notes: z.string().trim().max(1000).nullable().optional(),
  })
  .refine(
    (d) =>
      d.expectedAthletes == null ||
      d.confirmedAthletes == null ||
      d.confirmedAthletes <= d.expectedAthletes,
    {
      message: 'confirmedAthletes não pode superar expectedAthletes.',
      path: ['confirmedAthletes'],
    },
  );

// --- Physical GPS Telemetry & Reference Matrices ---

const idealMinTupleSchema = z
  .tuple([z.number().min(0).max(50000), z.number().min(0).max(50000)])
  .refine(([ideal, min]) => ideal >= min, {
    message: 'Meta ideal deve ser maior ou igual ao mínimo aceitável.',
  });

const positionMatrixRowSchema = z.object({
  mpm: idealMinTupleSchema,
  vmax: idealMinTupleSchema,
  hsr: idealMinTupleSchema,
  sprints: idealMinTupleSchema,
  hi: idealMinTupleSchema,
});

export const upsertPhysicalReferenceSchema = z.object({
  categoryKey: z.string().trim().min(2).max(60),
  sprintThresholdKmh: z.number().min(12).max(42),
  matrix: z.object({
    Zagueiro: positionMatrixRowSchema,
    Lateral: positionMatrixRowSchema,
    Volante: positionMatrixRowSchema,
    Meia: positionMatrixRowSchema,
    Ponta: positionMatrixRowSchema,
    Centroavante: positionMatrixRowSchema,
  }),
});

export const physicalOverviewQuerySchema = z.object({
  categoryId: z.string().uuid().optional(),
  positionGroup: z.enum(PHYSICAL_POSITIONS).optional(),
  sessionType: z.enum(PHYSICAL_SESSION_TYPES).optional(),
});

export const athletePhysicalAnalysisQuerySchema = z.object({
  sessionType: z.enum(PHYSICAL_SESSION_TYPES).optional(),
  limit: z.coerce.number().int().min(1).max(30).optional(),
});

export const physicalSessionItemSchema = z.object({
  athleteId: z.string().uuid(),
  categoryId: z.string().uuid().nullable().optional(),
  scheduleEventId: z.string().uuid().nullable().optional(),
  sessionDate: dateOnlySchema,
  sessionLabel: z.string().trim().min(2).max(180),
  sessionType: z.enum(PHYSICAL_SESSION_TYPES),
  positionGroup: z.enum(PHYSICAL_POSITIONS),
  sensorMode: z.enum(PHYSICAL_SENSOR_MODES),
  hardwareLabel: z.string().trim().max(80).nullable().optional(),
  sourceFormat: z.enum(PHYSICAL_SOURCE_FORMATS),
  originalFilename: z.string().trim().max(255).nullable().optional(),
  durationMinutes: z.number().min(0).max(600).nullable().optional(),
  totalDistanceM: z.number().min(0).max(60000).nullable().optional(),
  metersPerMin: z.number().min(0).max(350),
  maxSpeedKmh: z.number().min(0).max(50),
  hsrP90M: z.number().min(0).max(10000),
  sprintsP90: z.number().min(0).max(300),
  highIntensityPct: z.number().min(0).max(100).nullable().optional(),
  accelerationsP90: z.number().min(0).max(500).nullable().optional(),
  decelerationsP90: z.number().min(0).max(500).nullable().optional(),
  playerLoad: z.number().min(0).max(5000).nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export const createPhysicalSessionsBatchSchema = z.object({
  sessions: z.array(physicalSessionItemSchema).min(1).max(150),
});


