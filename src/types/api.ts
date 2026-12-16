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
  penaltyGoals: number | null;
  npxg: number | null;
  headedShots: number | null;
  passesCompleted: number | null;
  passesAttempted: number | null;
  longPassesCompleted: number | null;
  longPassesAttempted: number | null;
  lineBreakingPasses: number | null;
  bigChancesCreated: number | null;
  crossesCompleted: number | null;
  crossesAttempted: number | null;
  duelsWon: number | null;
  duelsAttempted: number | null;
  aerialDuelsAttempted: number | null;
  touchesInOppBox: number | null;
  dispossessed: number | null;
  foulsWon: number | null;
  penaltiesWon: number | null;
  tackles: number | null;
  interceptions: number | null;
  shotsBlocked: number | null;
  foulsCommitted: number | null;
  ballRecoveries: number | null;
  recoveriesFinalThird: number | null;
  dribbledPast: number | null;
  clearances: number | null;
  cleanSheets: number | null;
  goalsConceded: number | null;
  xgConceded: number | null;
  yellowCards: number | null;
  redCards: number | null;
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
  seasonPerformance?: SeasonPerformanceBreakdown;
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

export type SeasonMetricGroupKey =
  | 'lances'
  | 'passes'
  | 'posse'
  | 'defesa'
  | 'disciplina';

export interface SeasonPerformanceMetricItem {
  key: string;
  label: string;
  format: 'int' | 'decimal2' | 'pct1';
  higherIsBetter: boolean;
  totalValue: number | null;
  per90Value: number | null;
  percentile: number | null;
}

export interface SeasonPerformanceGroup {
  key: SeasonMetricGroupKey;
  label: string;
  metrics: SeasonPerformanceMetricItem[];
}

export interface SeasonPerformanceBreakdown {
  seasonYear: number | null;
  competitionName: string | null;
  position: TacticalPosition | null;
  minutesPlayed: number;
  peerCount: number;
  groups: SeasonPerformanceGroup[];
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

export type ScheduleEventType = 'treino' | 'jogo' | 'avaliacao';

export type ScheduleEventStatus = 'agendado' | 'confirmado' | 'concluido' | 'cancelado';

export interface ScheduleEventRecord {
  id: string;
  clubId: string;
  categoryId: string | null;
  categoryName: string | null;
  eventType: ScheduleEventType;
  subtypeLabel: string | null;
  title: string;
  eventDate: string;
  startTime: string;
  endTime: string | null;
  location: string;
  responsibleName: string | null;
  competitionOrContext: string | null;
  opponentName: string | null;
  expectedAthletes: number | null;
  confirmedAthletes: number | null;
  status: ScheduleEventStatus;
  notes: string | null;
  createdByUserId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ScheduleFeaturedAthlete {
  id: string;
  fullName: string;
  shirtName: string | null;
  jerseyNumber: number | null;
  primaryPosition: TacticalPosition;
  photoStorageKey: string | null;
  aptitudeStatus: AptitudeStatus | null;
}

export interface SchedulePendingBiometricAlert {
  athleteId: string;
  athleteName: string;
  jerseyNumber: number | null;
  categoryName: string | null;
  pendingFieldsCount: number;
  summaryLabel: string;
}

export interface ScheduleOverviewResponse {
  range: {
    fromDate: string;
    toDate: string;
  };
  kpis: {
    treinosCount: number;
    jogosCount: number;
    avaliacoesCount: number;
    avgAttendancePct: number | null;
    totalConfirmedAthletes: number;
    totalExpectedAthletes: number;
    activeAthletesCount: number;
  };
  events: ScheduleEventRecord[];
  nextOfficialMatch: {
    event: ScheduleEventRecord;
    featuredAthletes: ScheduleFeaturedAthlete[];
  } | null;
  upcomingEvaluations: ScheduleEventRecord[];
  pendingBiometricAlerts: SchedulePendingBiometricAlert[];
}

export type PhysicalPositionGroup =
  | 'Zagueiro'
  | 'Lateral'
  | 'Volante'
  | 'Meia'
  | 'Ponta'
  | 'Centroavante';

export type PhysicalSensorMode = '1hz' | '10hz';

export type PhysicalSessionType =
  | 'Jogo Oficial'
  | 'Amistoso'
  | 'Treino'
  | 'Treino Tático'
  | 'Coletivo';

export type PhysicalSourceFormat = 'fit' | 'csv' | 'xlsx' | 'manual';
export type PhysicalMetricKey = 'mpm' | 'vmax' | 'hsr' | 'sprints' | 'hi';
export type PhysicalSemaphore = 'green' | 'yellow' | 'red' | 'gray';

export interface PhysicalPositionTarget {
  mpm: [number, number];
  vmax: [number, number];
  hsr: [number, number];
  sprints: [number, number];
  hi: [number, number];
}

export type PhysicalReferenceMatrix = Record<PhysicalPositionGroup, PhysicalPositionTarget>;

export interface PhysicalReferenceCategoryEntry {
  categoryKey: string;
  sprintThresholdKmh: number;
  matrix: PhysicalReferenceMatrix;
  isCustomized: boolean;
  updatedAt: string | null;
}

export interface PhysicalReferenceStoreResponse {
  categoryOrder: string[];
  references: Record<string, PhysicalReferenceCategoryEntry>;
}

export interface PhysicalSessionRecord {
  id: string;
  clubId: string;
  athleteId: string;
  categoryId: string | null;
  categoryName: string | null;
  scheduleEventId: string | null;
  sessionDate: string;
  sessionLabel: string;
  sessionType: PhysicalSessionType;
  positionGroup: PhysicalPositionGroup;
  sensorMode: PhysicalSensorMode;
  hardwareLabel: string | null;
  sourceFormat: PhysicalSourceFormat;
  originalFilename: string | null;
  durationMinutes: number | null;
  totalDistanceM: number | null;
  metersPerMin: number;
  maxSpeedKmh: number;
  hsrP90M: number;
  sprintsP90: number;
  highIntensityPct: number | null;
  accelerationsP90: number | null;
  decelerationsP90: number | null;
  playerLoad: number | null;
  notes: string | null;
  createdAt: string;
}

export interface PhysicalSquadAthleteRow {
  athleteId: string;
  fullName: string;
  shirtName: string | null;
  jerseyNumber: number | null;
  photoStorageKey: string | null;
  categoryId: string | null;
  categoryName: string;
  categoryTierKey: string;
  primaryPosition: TacticalPosition;
  positionGroup: PhysicalPositionGroup;
  sessionsCount: number;
  latestSessionDate: string;
  latestSessionType: PhysicalSessionType;
  sensorMode: PhysicalSensorMode;
  metersPerMin: number;
  maxSpeedKmh: number;
  hsrP90M: number;
  sprintsP90: number;
  highIntensityPct: number | null;
  accelerationsP90: number | null;
  decelerationsP90: number | null;
  playerLoad: number | null;
  semaphores: {
    mpm: PhysicalSemaphore;
    vmax: PhysicalSemaphore;
    hsr: PhysicalSemaphore;
    sprints: PhysicalSemaphore;
    hi: PhysicalSemaphore;
    load: PhysicalSemaphore;
    overall: PhysicalSemaphore;
  };
}

export interface PhysicalSquadOverviewResponse {
  athletes: PhysicalSquadAthleteRow[];
  totalSessionsCount: number;
  athletesWithDataCount: number;
  sensor10HzCount: number;
  sensor1HzCount: number;
  references: Record<string, PhysicalReferenceCategoryEntry>;
}

export interface AthletePhysicalAnalysisResponse {
  athlete: {
    id: string;
    fullName: string;
    shirtName: string | null;
    jerseyNumber: number | null;
    photoStorageKey: string | null;
    categoryId: string | null;
    categoryName: string;
    categoryTierKey: string;
    primaryPosition: TacticalPosition;
    positionGroup: PhysicalPositionGroup;
  };
  sessionsCount: number;
  dominantSensorMode: PhysicalSensorMode;
  hardwareLabel: string;
  sprintThresholdKmh: number;
  target: PhysicalPositionTarget;
  kpis: {
    metersPerMin: number | null;
    maxSpeedKmh: number | null;
    hsrP90M: number | null;
    sprintsP90: number | null;
    highIntensityPct: number | null;
    accelerationsP90: number | null;
    decelerationsP90: number | null;
    playerLoad: number | null;
  };
  semaphores: {
    mpm: PhysicalSemaphore;
    vmax: PhysicalSemaphore;
    hsr: PhysicalSemaphore;
    sprints: PhysicalSemaphore;
    hi: PhysicalSemaphore;
    acc: PhysicalSemaphore;
    dec: PhysicalSemaphore;
    load: PhysicalSemaphore;
  };
  radarAxes: Array<{
    label: string;
    idealNormalized: number;
    athleteNormalized: number;
  }>;
  trendSessions: Array<{
    id: string;
    label: string;
    sessionDate: string;
    sessionType: PhysicalSessionType;
    sensorMode: PhysicalSensorMode;
    hsrP90M: number;
    metersPerMin: number;
    maxSpeedKmh: number;
  }>;
  sessions: PhysicalSessionRecord[];
}

export type PhysicalSystemField =
  | 'ignore'
  | 'athlete_match'
  | 'session_date'
  | 'session_label'
  | 'duration_minutes'
  | 'total_distance_m'
  | 'meters_per_min'
  | 'max_speed_kmh'
  | 'hsr_p90_m'
  | 'sprints_p90'
  | 'high_intensity_pct'
  | 'accelerations_p90'
  | 'decelerations_p90'
  | 'player_load';

export interface ParsedFitTelemetryResponse {
  mode: 'fit';
  sensorMode: '1hz';
  hardwareLabel: string;
  originalFilename: string;
  recordCount: number;
  sessionDate: string | null;
  durationMinutes: number;
  totalDistanceM: number;
  metersPerMin: number;
  maxSpeedKmh: number;
  hsrP90M: number;
  sprintsP90: number;
  highIntensityPct: number;
  accelerationsP90: null;
  decelerationsP90: null;
  playerLoad: null;
}

export interface ParsedSpreadsheetTelemetryResponse {
  mode: 'spreadsheet';
  sensorMode: '10hz';
  hardwareLabel: string;
  originalFilename: string;
  sourceFormat: 'csv' | 'xlsx';
  rowCount: number;
  columns: Array<{
    columnName: string;
    sampleValue: string | null;
    suggestedField: PhysicalSystemField;
  }>;
  rows: Array<Record<string, string | null>>;
}

export type PhysicalParseResponse =
  | ParsedFitTelemetryResponse
  | ParsedSpreadsheetTelemetryResponse;

