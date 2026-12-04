export type RbacRole =
  | 'coordenador_tecnico'
  | 'diretor'
  | 'scout_analista'
  | 'medico_fisiologia'
  | 'responsavel_legal';

export type DominantFoot = 'direito' | 'esquerdo' | 'ambidestro';

export type TacticalPosition =
  | 'GK'
  | 'ZAG'
  | 'LD'
  | 'LE'
  | 'ALA'
  | 'VOL'
  | 'MC'
  | 'MEI'
  | 'MD'
  | 'ME'
  | 'PD'
  | 'PE'
  | 'SA'
  | 'CA';

export type DocumentType =
  | 'rg'
  | 'cpf'
  | 'certidao_nascimento'
  | 'atestado_medico'
  | 'termo_lgpd'
  | 'exame_cardiologico'
  | 'laudo_idade_ossea'
  | 'laudo_escanometria'
  | 'outro';

export type VerificationStatus =
  | 'pendente'
  | 'em_analise'
  | 'verificado'
  | 'rejeitado'
  | 'vencido';

export type LgpdConsentStatus = 'pendente' | 'ativo' | 'revogado' | 'expirado';

export type CareerTier = 'profissional' | 'base' | 'selecao_principal' | 'selecao_base';

export type MatchContext = 'competicao' | 'interno' | 'amistoso' | 'selecao';

export type MatchPhase =
  | 'fase_grupos'
  | 'oitavas'
  | 'quartas'
  | 'semifinais'
  | 'finais'
  | 'jogo_unico'
  | 'amistoso'
  | 'outro';

export type MatchOutcome = 'V' | 'E' | 'D' | 'WO';

export type FinishingType =
  | 'bola_rolando'
  | 'contra_ataque'
  | 'cabeceio_escanteio'
  | 'cabeceio_cruzamento'
  | 'falta_direta'
  | 'penalti'
  | 'rebote'
  | 'media_distancia'
  | 'outro';

export type PitchZone =
  | 'pequena_area'
  | 'grande_area_centro'
  | 'grande_area_esquerda'
  | 'grande_area_direita'
  | 'meia_lua_central'
  | 'fora_area_esquerda'
  | 'fora_area_direita'
  | 'outro';

export type ShootingLeg = 'direito' | 'esquerdo' | 'cabeca' | 'outro';

export type ShotOutcome = 'gol' | 'no_gol' | 'para_fora' | 'bloqueado' | 'trave';

export type GrowthRecordType =
  | 'antropometria'
  | 'escanometria_mmii'
  | 'idade_ossea'
  | 'maturacao_tanner'
  | 'consolidado';

export type AptitudeStatus = 'apto' | 'restricao_parcial' | 'reabilitacao';

export type InjuryDischargeStatus = 'em_tratamento' | 'transicao' | 'alta';

export type ImportType =
  | 'scout_partidas'
  | 'crescimento_biometria'
  | 'bioimpedancia'
  | 'cadastro_atletas';

export type ImportStatus =
  | 'enfileirado'
  | 'processando'
  | 'concluido'
  | 'concluido_com_erros'
  | 'falhou';

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta?: PaginationMeta;
  pagination?: PaginationMeta;
}

export interface HealthStatusResponse {
  status: 'healthy' | 'degraded';
  services: {
    postgres: 'up' | 'down';
    redis: 'up' | 'down';
  };
  timestamp: string;
}

export interface UserMembership {
  id: string;
  userId: string;
  clubId: string;
  clubName: string;
  clubShortCode: string;
  categoryId: string | null;
  categoryName: string | null;
  role: RbacRole;
  isActive: boolean;
}

export interface AuthenticatedUser {
  id: string;
  firebaseUid: string;
  email: string;
  fullName: string;
  professionalRegister: string | null;
  phone: string | null;
  isActive: boolean;
  memberships: UserMembership[];
}

export interface AuthSessionMeta {
  emailVerified: boolean;
  signInProvider: string | null;
  newlyClaimedInvitations: number;
  pendingInvitationsAwaitingVerification: number;
}

export interface AuthSessionPayload {
  user: AuthenticatedUser;
  clubs: ClubSummary[];
  session: AuthSessionMeta;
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

export interface EmailDeliveryResult {
  sent: boolean;
  provider: 'resend' | 'manual_link';
  reason?: string;
  inviteUrl: string;
  mailtoUrl: string;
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

export interface MatchScoutRecord {
  id: string;
  athleteId: string;
  clubId: string;
  categoryId: string | null;
  teamPlayedName: string;
  matchDate: string;
  seasonYear: number;
  competitionName: string;
  matchContext: MatchContext;
  matchPhase: MatchPhase;
  isKnockout: boolean;
  opponentName: string;
  goalsFor: number | null;
  goalsAgainst: number | null;
  matchResult: MatchOutcome | null;
  isAggregated: boolean;
  aggregatedMatchCount: number;
  isWo: boolean;
  woReason: string | null;
  minutesPlayed: number;
  isStarter: boolean;
  positionPlayed: TacticalPosition | null;
  scoutRating: number | null;
  goals: number;
  assists: number;
  goalContributions: number;
  xg: number | null;
  xgot: number | null;
  xa: number | null;
  shotsTotal: number;
  shotsOnTarget: number;
  touches: number | null;
  chancesCreated: number | null;
  aerialDuelsWon: number | null;
  defensiveActions: number | null;
  dribblesAttempted: number | null;
  dribblesCompleted: number | null;
  notes: string | null;
  sourceImportBatchId: string | null;
  createdAt: string;
}

export interface FinishingEventRecord {
  id: string;
  matchScoutId: string;
  athleteId: string;
  minuteOfMatch: number | null;
  extraMinute: number;
  finishingType: FinishingType;
  pitchZone: PitchZone;
  shootingLeg: ShootingLeg;
  outcome: ShotOutcome;
  pitchX: number | null;
  pitchY: number | null;
  goalTargetX: number | null;
  goalTargetY: number | null;
  xg: number | null;
  xgot: number | null;
  notes: string | null;
  createdAt: string;
}

export interface AthleteScoutMetricsSummary {
  athleteId: string;
  seasonYear: number | null;
  scoutEntriesCount: number;
  realMatchesPlayed: number;
  aggregatedEntriesCount: number;
  woEntriesCount: number;
  minutesPlayed: number;
  goals: number;
  assists: number;
  goalContributions: number;
  winsWithScore: number;
  drawsWithScore: number;
  lossesWithScore: number;
  pointsEfficiencyPct: number | null;
  avgScoutRating: number | null;
  totalXg: number;
  totalXgot: number;
  totalXa: number;
  shotsTotal: number;
  shotsOnTarget: number;
  shotAccuracyPct: number | null;
  availableTeams: string[];
  availableCompetitions: string[];
  availableSeasons: number[];
  byTeam: Array<{
    teamPlayedName: string;
    matchesPlayed: number;
    goals: number;
    assists: number;
    goalContributions: number;
    avgPerMatch: number;
  }>;
  byMonth: Array<{
    monthKey: string;
    matchesPlayed: number;
    goals: number;
    assists: number;
    goalContributions: number;
    avgPerMatch: number;
  }>;
  byKnockoutPhase: Array<{
    matchPhase: MatchPhase;
    matchesPlayed: number;
    goals: number;
    assists: number;
    goalContributions: number;
    wins: number;
  }>;
  finishingBreakdown: {
    byType: Array<{ key: FinishingType; total: number; goals: number; onTarget: number }>;
    byZone: Array<{ key: PitchZone; total: number; goals: number }>;
    byLeg: Array<{ key: ShootingLeg; total: number; goals: number }>;
    byOutcome: Array<{ key: ShotOutcome; total: number }>;
    points: Array<{
      id: string;
      pitchX: number;
      pitchY: number;
      outcome: ShotOutcome;
      finishingType: FinishingType;
      shootingLeg: ShootingLeg;
      xg: number | null;
    }>;
  };
}

export interface GrowthAssessmentRecord {
  id: string;
  athleteId: string;
  clubId: string;
  recordType: GrowthRecordType;
  assessedAt: string | null;
  isDatePending: boolean;
  ageChronologicalYears: number | null;
  heightCm: number | null;
  weightKg: number | null;
  tannerStage: number | null;
  responsibleProfessional: string | null;
  escanometriaMidCm: number | null;
  escanometriaMieCm: number | null;
  escanometriaDiffCm: number | null;
  boneAgeMethod: string | null;
  boneAgeMinYears: number | null;
  boneAgeMaxYears: number | null;
  boneAgeAvgYears: number | null;
  reportDocumentId: string | null;
  notes: string | null;
  pendingFields: Array<'assessed_at' | 'weight_kg' | 'tanner_stage' | 'responsible_professional'>;
  createdAt: string;
  updatedAt: string;
}

export interface GrowthGovernanceSummary {
  athleteId: string;
  totalGrowthRecords: number;
  pendingDateRecords: number;
  pendingWeightRecords: number;
  pendingTannerRecords: number;
  pendingProfessionalRecords: number;
  initialRecordedHeightCm: number | null;
  maxRecordedHeightCm: number | null;
  heightGainCm: number | null;
}

export interface BioimpedanceSegmentalRecord {
  midLeanKg: number;
  mieLeanKg: number;
  msdLeanKg: number;
  mseLeanKg: number;
  troncoLeanKg: number;
  midFatPct: number | null;
  mieFatPct: number | null;
  msdFatPct: number | null;
  mseFatPct: number | null;
  troncoFatPct: number | null;
}

export interface BioimpedanceRecord {
  id: string;
  athleteId: string;
  clubId: string;
  assessedAt: string;
  equipmentName: string;
  fastingHours: number | null;
  hydrationProtocol: string | null;
  weightKg: number;
  bodyFatPct: number;
  skeletalMuscleMassKg: number;
  fatFreeMassKg: number | null;
  totalBodyWaterLiters: number | null;
  totalBodyWaterPct: number | null;
  segmentalSymmetryPct: number | null;
  basalMetabolicRateKcal: number | null;
  notes: string | null;
  segmental: BioimpedanceSegmentalRecord | null;
  createdAt: string;
}

export interface ReadinessProjection {
  athleteId: string;
  aptitudeStatus: AptitudeStatus | null;
  evaluatedAt: string | null;
  cardiacErgometricCleared: boolean | null;
  activeInjuriesCount: number;
}

export interface AnamnesisRecord {
  id: string;
  athleteId: string;
  clubId: string;
  evaluatedAt: string;
  aptitudeStatus: AptitudeStatus;
  aptitudeNotes: string | null;
  cardiacErgometricCleared: boolean;
  ecgEchoDate: string | null;
  ecgEchoSummary: string | null;
  familyHistory: string | null;
  priorSurgeries: string | null;
  allergies: string | null;
  currentComplaints: string | null;
  preventionPhysioPlan: string | null;
  avgSleepHours: number | null;
  sleepQualityPct: number | null;
  schoolTrainingRoutine: string | null;
  dailyHydrationLiters: number | null;
  recoveryProtocol: string | null;
  evaluatedByUserId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InjuryRecord {
  id: string;
  athleteId: string;
  anamnesisId: string | null;
  clubId: string;
  injuryDescription: string;
  anatomicalRegion: string | null;
  injuryDate: string;
  daysOut: number;
  dischargeStatus: InjuryDischargeStatus;
  dischargeDate: string | null;
  clinicalNotes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ImportBatchRecord {
  id: string;
  clubId: string;
  importType: ImportType;
  originalFilename: string;
  status: ImportStatus;
  bullmqJobId?: string | null;
  totalRows: number;
  processedRows: number;
  insertedRows?: number;
  updatedRows?: number;
  successRows: number;
  errorRows: number;
  errorSummary: string | null;
  summaryJson?: Record<string, unknown>;
  createdAt: string;
  finishedAt: string | null;
}

export interface ImportBatchErrorRecord {
  id: string;
  batchId: string;
  rowNumber: number;
  errorMessage: string;
  rawPayload: Record<string, unknown> | null;
}
