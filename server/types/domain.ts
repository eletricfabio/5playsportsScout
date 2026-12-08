export const RBAC_ROLES = [
  'coordenador_tecnico',
  'diretor',
  'scout_analista',
  'medico_fisiologia',
  'responsavel_legal',
] as const;
export type RbacRole = (typeof RBAC_ROLES)[number];

export const DOMINANT_FEET = ['direito', 'esquerdo', 'ambidestro'] as const;
export type DominantFoot = (typeof DOMINANT_FEET)[number];

export const TACTICAL_POSITIONS = [
  'GK',
  'ZAG',
  'LD',
  'LE',
  'ALA',
  'VOL',
  'MC',
  'MEI',
  'MD',
  'ME',
  'PD',
  'PE',
  'SA',
  'CA',
] as const;
export type TacticalPosition = (typeof TACTICAL_POSITIONS)[number];

export const DOCUMENT_TYPES = [
  'rg',
  'cpf',
  'certidao_nascimento',
  'atestado_medico',
  'termo_lgpd',
  'exame_cardiologico',
  'laudo_idade_ossea',
  'laudo_escanometria',
  'outro',
] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];

export const VERIFICATION_STATUSES = [
  'pendente',
  'em_analise',
  'verificado',
  'rejeitado',
  'vencido',
] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const LGPD_CONSENT_STATUSES = ['pendente', 'ativo', 'revogado', 'expirado'] as const;
export type LgpdConsentStatus = (typeof LGPD_CONSENT_STATUSES)[number];

export type LgpdScope =
  | 'scope_sport_analytics'
  | 'scope_biometrics_growth'
  | 'scope_medical_anamnesis'
  | 'scope_media_photo';

export const CAREER_TIERS = [
  'profissional',
  'base',
  'selecao_principal',
  'selecao_base',
] as const;
export type CareerTier = (typeof CAREER_TIERS)[number];

export const MATCH_CONTEXTS = ['competicao', 'interno', 'amistoso', 'selecao'] as const;
export type MatchContext = (typeof MATCH_CONTEXTS)[number];

export const MATCH_PHASES = [
  'fase_grupos',
  'oitavas',
  'quartas',
  'semifinais',
  'finais',
  'jogo_unico',
  'amistoso',
  'outro',
] as const;
export type MatchPhase = (typeof MATCH_PHASES)[number];

export const MATCH_OUTCOMES = ['V', 'E', 'D', 'WO'] as const;
export type MatchOutcome = (typeof MATCH_OUTCOMES)[number];

export const FINISHING_TYPES = [
  'bola_rolando',
  'contra_ataque',
  'cabeceio_escanteio',
  'cabeceio_cruzamento',
  'falta_direta',
  'penalti',
  'rebote',
  'media_distancia',
  'outro',
] as const;
export type FinishingType = (typeof FINISHING_TYPES)[number];

export const PITCH_ZONES = [
  'pequena_area',
  'grande_area_centro',
  'grande_area_esquerda',
  'grande_area_direita',
  'meia_lua_central',
  'fora_area_esquerda',
  'fora_area_direita',
  'outro',
] as const;
export type PitchZone = (typeof PITCH_ZONES)[number];

export const SHOOTING_LEGS = ['direito', 'esquerdo', 'cabeca', 'outro'] as const;
export type ShootingLeg = (typeof SHOOTING_LEGS)[number];

export const SHOT_OUTCOMES = ['gol', 'no_gol', 'para_fora', 'bloqueado', 'trave'] as const;
export type ShotOutcome = (typeof SHOT_OUTCOMES)[number];

export const GROWTH_RECORD_TYPES = [
  'antropometria',
  'escanometria_mmii',
  'idade_ossea',
  'maturacao_tanner',
  'consolidado',
] as const;
export type GrowthRecordType = (typeof GROWTH_RECORD_TYPES)[number];

export const APTITUDE_STATUSES = ['apto', 'restricao_parcial', 'reabilitacao'] as const;
export type AptitudeStatus = (typeof APTITUDE_STATUSES)[number];

export const INJURY_DISCHARGE_STATUSES = ['em_tratamento', 'transicao', 'alta'] as const;
export type InjuryDischargeStatus = (typeof INJURY_DISCHARGE_STATUSES)[number];

export const IMPORT_TYPES = [
  'scout_partidas',
  'crescimento_biometria',
  'bioimpedancia',
  'cadastro_atletas',
] as const;
export type ImportType = (typeof IMPORT_TYPES)[number];

export const IMPORT_STATUSES = [
  'enfileirado',
  'processando',
  'concluido',
  'concluido_com_erros',
  'falhou',
] as const;
export type ImportStatus = (typeof IMPORT_STATUSES)[number];

export const AUDIT_ACTIONS = [
  'READ',
  'CREATE',
  'UPDATE',
  'DELETE',
  'EXPORT',
  'IMPORT',
  'LOGIN',
  'CONSENT_CHANGE',
  'SIGNED_URL',
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export const SCHEDULE_EVENT_TYPES = ['treino', 'jogo', 'avaliacao'] as const;
export type ScheduleEventType = (typeof SCHEDULE_EVENT_TYPES)[number];

export const SCHEDULE_EVENT_STATUSES = [
  'agendado',
  'confirmado',
  'concluido',
  'cancelado',
] as const;
export type ScheduleEventStatus = (typeof SCHEDULE_EVENT_STATUSES)[number];

export const PHYSICAL_POSITIONS = [
  'Zagueiro',
  'Lateral',
  'Volante',
  'Meia',
  'Ponta',
  'Centroavante',
] as const;
export type PhysicalPositionGroup = (typeof PHYSICAL_POSITIONS)[number];

export const PHYSICAL_SENSOR_MODES = ['1hz', '10hz'] as const;
export type PhysicalSensorMode = (typeof PHYSICAL_SENSOR_MODES)[number];

export const PHYSICAL_SESSION_TYPES = [
  'Jogo Oficial',
  'Amistoso',
  'Treino',
  'Treino Tático',
  'Coletivo',
] as const;
export type PhysicalSessionType = (typeof PHYSICAL_SESSION_TYPES)[number];

export const PHYSICAL_SOURCE_FORMATS = ['fit', 'csv', 'xlsx', 'manual'] as const;
export type PhysicalSourceFormat = (typeof PHYSICAL_SOURCE_FORMATS)[number];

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

export interface VerifiedFirebaseIdentity {
  firebaseUid: string;
  email: string;
  emailVerified: boolean;
  fullName: string | null;
  signInProvider: string | null;
  issuedAtSeconds: number;
}

export interface AuthSessionMeta {
  emailVerified: boolean;
  signInProvider: string | null;
  newlyClaimedInvitations: number;
  pendingInvitationsAwaitingVerification: number;
}

export interface ActiveClubContext {
  clubId: string;
  categoryId: string | null;
  roles: RbacRole[];
  primaryRole: RbacRole;
  scopedCategoryIds: string[]; // empty means unrestricted across club
}

export interface RequestContextInfo {
  requestId: string;
  ip: string | null;
  userAgent: string | null;
}

export interface LgpdComplianceContext {
  scope: LgpdScope;
  hasActiveConsent: boolean;
  isMinor: boolean;
}

declare global {
  namespace Express {
    interface Request {
      ctx?: RequestContextInfo;
      firebaseIdentity?: VerifiedFirebaseIdentity;
      authUser?: AuthenticatedUser;
      clubContext?: ActiveClubContext;
      lgpdCompliance?: LgpdComplianceContext;
    }
  }
}
