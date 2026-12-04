import type {
  AptitudeStatus,
  CareerTier,
  CategorySummary,
  DocumentType,
  DominantFoot,
  FinishingType,
  GrowthRecordType,
  ImportStatus,
  ImportType,
  InjuryDischargeStatus,
  LgpdConsentStatus,
  MatchContext,
  MatchOutcome,
  MatchPhase,
  PitchZone,
  RbacRole,
  ShootingLeg,
  ShotOutcome,
  TacticalPosition,
  VerificationStatus,
} from '../types/api';

export function formatDatePtBr(isoDate: string | null | undefined): string {
  if (!isoDate) return 'Pendente';
  const raw = typeof isoDate === 'string' ? isoDate : String(isoDate);
  const datePart = raw.slice(0, 10);
  const parts = datePart.split('-');
  if (parts.length !== 3) return raw;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatMonthPtBr(monthKey: string): string {
  const raw = typeof monthKey === 'string' ? monthKey : String(monthKey ?? '');
  const [year, month] = raw.split('-');
  const months = [
    'Jan',
    'Fev',
    'Mar',
    'Abr',
    'Mai',
    'Jun',
    'Jul',
    'Ago',
    'Set',
    'Out',
    'Nov',
    'Dez',
  ];
  const idx = Number(month) - 1;
  if (idx < 0 || idx > 11 || !year) return raw;
  return `${months[idx]}/${year.slice(2)}`;
}

export function formatDecimalPtBr(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined) return '—';
  const num = typeof value === 'number' ? value : Number(value);
  if (Number.isNaN(num)) return '—';
  return num.toLocaleString('pt-BR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function formatIntegerPtBr(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—';
  const num = typeof value === 'number' ? value : Number(value);
  if (Number.isNaN(num)) return '—';
  return Math.round(num).toLocaleString('pt-BR');
}

export function formatAgeYearsMonthsPtBr(birthDate: string | null | undefined): string {
  if (!birthDate) return '—';
  const datePart = birthDate.slice(0, 10);
  const parts = datePart.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return '—';
  const [y, m, d] = parts;
  const now = new Date();
  let years = now.getFullYear() - y;
  let months = now.getMonth() + 1 - m;
  if (now.getDate() < d) {
    months -= 1;
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  return `${Math.max(0, years)}a ${Math.max(0, months)}m`;
}

export function getAthleteInitials(fullName: string): string {
  const words = fullName.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '5P';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
}

export function formatCategoryOptionLabel(cat: CategorySummary): string {
  return cat.birthYear != null ? `${cat.name} (Nasc. ${cat.birthYear})` : cat.name;
}

export function suggestCategoryIdForBirthDate(
  birthDate: string,
  categories: CategorySummary[],
): string {
  if (!birthDate || categories.length === 0) return '';
  const birthYear = Number(birthDate.slice(0, 4));
  if (!Number.isFinite(birthYear) || birthYear < 1950 || birthYear > 2035) return '';

  const refYear = new Date().getUTCFullYear();
  const ageTurnedThisYear = refYear - birthYear;

  const targetName =
    ageTurnedThisYear <= 6
      ? 'Sub-6'
      : ageTurnedThisYear <= 20
        ? `Sub-${ageTurnedThisYear}`
        : ageTurnedThisYear <= 23
          ? 'Sub-23'
          : 'Profissional';

  const byBirthYear = categories.find((c) => c.birthYear === birthYear);
  if (byBirthYear) return byBirthYear.id;

  const normalized = targetName.toLowerCase();
  const byName = categories.find((c) => c.name.trim().toLowerCase() === normalized);
  if (byName) return byName.id;

  if (ageTurnedThisYear >= 21) {
    const pro = categories.find((c) => c.name.trim().toLowerCase().includes('profissional'));
    if (pro) return pro.id;
  }

  const withYear = categories.filter((c) => c.birthYear !== null);
  if (withYear.length > 0) {
    const sorted = [...withYear].sort(
      (a, b) =>
        Math.abs((a.birthYear ?? birthYear) - birthYear) -
        Math.abs((b.birthYear ?? birthYear) - birthYear),
    );
    return sorted[0].id;
  }

  return '';
}

export const ROLE_LABELS: Record<RbacRole, string> = {
  coordenador_tecnico: 'Coordenador Técnico',
  diretor: 'Diretor',
  scout_analista: 'Analista de Scout',
  medico_fisiologia: 'Médico / Fisiologia',
  responsavel_legal: 'Responsável Legal',
};

export const POSITION_LABELS: Record<TacticalPosition, string> = {
  GK: 'Goleiro (GK)',
  ZAG: 'Zagueiro (ZAG)',
  LD: 'Lateral Direito (LD)',
  LE: 'Lateral Esquerdo (LE)',
  ALA: 'Ala (ALA)',
  VOL: 'Volante (VOL)',
  MC: 'Meio-Campista (MC)',
  MEI: 'Meia-Atacante (MEI)',
  MD: 'Meia Direita (MD)',
  ME: 'Meia Esquerda (ME)',
  PD: 'Ponta Direita (PD)',
  PE: 'Ponta Esquerda (PE)',
  SA: 'Segundo Atacante (SA)',
  CA: 'Centroavante (CA)',
};

export const FOOT_LABELS: Record<DominantFoot, string> = {
  direito: 'Destro (Direito)',
  esquerdo: 'Canhoto (Esquerdo)',
  ambidestro: 'Ambidestro',
};

export const MATCH_CONTEXT_LABELS: Record<MatchContext, string> = {
  competicao: 'Competição Oficial',
  interno: 'Jogo Interno / Treino',
  amistoso: 'Amistoso',
  selecao: 'Seleção',
};

export const MATCH_PHASE_LABELS: Record<MatchPhase, string> = {
  fase_grupos: 'Fase de Grupos',
  oitavas: 'Oitavas de Final',
  quartas: 'Quartas de Final',
  semifinais: 'Semifinal',
  finais: 'Final',
  jogo_unico: 'Jogo Único',
  amistoso: 'Amistoso',
  outro: 'Outra Fase',
};

export const OUTCOME_LABELS: Record<MatchOutcome, string> = {
  V: 'Vitória',
  E: 'Empate',
  D: 'Derrota',
  WO: 'W.O.',
};

export const FINISHING_TYPE_LABELS: Record<FinishingType, string> = {
  bola_rolando: 'Bola Rolando',
  contra_ataque: 'Contra-Ataque',
  cabeceio_escanteio: 'Cabeceio (Escanteio)',
  cabeceio_cruzamento: 'Cabeceio (Cruzamento)',
  falta_direta: 'Falta Direta',
  penalti: 'Pênalti',
  rebote: 'Rebote',
  media_distancia: 'Média Distância',
  outro: 'Outro',
};

export const PITCH_ZONE_LABELS: Record<PitchZone, string> = {
  pequena_area: 'Pequena Área',
  grande_area_centro: 'Grande Área (Centro)',
  grande_area_esquerda: 'Grande Área (Esq.)',
  grande_area_direita: 'Grande Área (Dir.)',
  meia_lua_central: 'Meia-Lua Central',
  fora_area_esquerda: 'Fora da Área (Esq.)',
  fora_area_direita: 'Fora da Área (Dir.)',
  outro: 'Outra Zona',
};

export const SHOOTING_LEG_LABELS: Record<ShootingLeg, string> = {
  direito: 'Pé Direito',
  esquerdo: 'Pé Esquerdo',
  cabeca: 'Cabeça',
  outro: 'Outro',
};

export const SHOT_OUTCOME_LABELS: Record<ShotOutcome, string> = {
  gol: 'Gol',
  no_gol: 'No Gol (Defesa)',
  para_fora: 'Para Fora',
  bloqueado: 'Bloqueado',
  trave: 'Na Trave',
};

export const GROWTH_TYPE_LABELS: Record<GrowthRecordType, string> = {
  antropometria: 'Antropometria',
  escanometria_mmii: 'Escanometria MMII',
  idade_ossea: 'Idade Óssea (G&P)',
  maturacao_tanner: 'Maturação (Tanner)',
  consolidado: 'Consolidado',
};

export const PENDING_FIELD_LABELS: Record<
  'assessed_at' | 'weight_kg' | 'tanner_stage' | 'responsible_professional',
  string
> = {
  assessed_at: 'Data da Medição',
  weight_kg: 'Peso Corporal (kg)',
  tanner_stage: 'Estágio Puberal (Tanner)',
  responsible_professional: 'Profissional Responsável',
};

export const APTITUDE_LABELS: Record<AptitudeStatus, string> = {
  apto: 'Apto sem Restrições',
  restricao_parcial: 'Apto com Restrição Parcial',
  reabilitacao: 'Em Reabilitação (DM)',
};

export const INJURY_STATUS_LABELS: Record<InjuryDischargeStatus, string> = {
  em_tratamento: 'Em Tratamento',
  transicao: 'Em Transição',
  alta: 'Alta Médica',
};

export const CAREER_TIER_LABELS: Record<CareerTier, string> = {
  profissional: 'Clubes — Profissional',
  selecao_principal: 'Seleção Principal',
  selecao_base: 'Seleção de Base',
  base: 'Categorias de Base',
};

export const LGPD_STATUS_LABELS: Record<LgpdConsentStatus, string> = {
  ativo: 'Consentimento Ativo',
  pendente: 'Pendente',
  revogado: 'Revogado',
  expirado: 'Expirado',
};

export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  rg: 'RG',
  cpf: 'CPF',
  certidao_nascimento: 'Certidão de Nascimento',
  atestado_medico: 'Atestado Médico',
  termo_lgpd: 'Termo LGPD Assinado',
  exame_cardiologico: 'Exame Cardiológico / ECG',
  laudo_idade_ossea: 'Laudo de Idade Óssea',
  laudo_escanometria: 'Laudo de Escanometria MMII',
  outro: 'Outro Documento',
};

export const VERIFICATION_STATUS_LABELS: Record<VerificationStatus, string> = {
  pendente: 'Pendente',
  em_analise: 'Em Análise',
  verificado: 'Verificado',
  rejeitado: 'Rejeitado',
  vencido: 'Vencido',
};

export const IMPORT_TYPE_LABELS: Record<ImportType, string> = {
  scout_partidas: 'Planilha de Scout de Partidas',
  crescimento_biometria: 'Planilha de Crescimento & Maturação',
  bioimpedancia: 'Planilha de Bioimpedância',
  cadastro_atletas: 'Planilha de Cadastro de Atletas',
};

export const IMPORT_STATUS_LABELS: Record<ImportStatus, string> = {
  enfileirado: 'Enfileirado (Redis)',
  processando: 'Processando',
  concluido: 'Concluído',
  concluido_com_erros: 'Concluído com Ressalvas',
  falhou: 'Falhou',
};
