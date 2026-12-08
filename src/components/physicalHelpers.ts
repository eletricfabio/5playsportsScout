import type {
  PhysicalMetricKey,
  PhysicalPositionGroup,
  PhysicalReferenceMatrix,
  PhysicalSemaphore,
  PhysicalSessionType,
  PhysicalSystemField,
  TacticalPosition,
} from '../types/api';

export const PHYSICAL_POSITIONS: PhysicalPositionGroup[] = [
  'Zagueiro',
  'Lateral',
  'Volante',
  'Meia',
  'Ponta',
  'Centroavante',
];

export const PHYSICAL_SESSION_TYPES: PhysicalSessionType[] = [
  'Jogo Oficial',
  'Amistoso',
  'Treino',
  'Treino Tático',
  'Coletivo',
];

export const PHYSICAL_METRIC_COLUMNS: Array<{
  key: PhysicalMetricKey;
  label: string;
  unit: string;
  step: string;
}> = [
  { key: 'mpm', label: 'Metros/Min', unit: 'm/min', step: '1' },
  { key: 'vmax', label: 'Vel. Máx', unit: 'km/h', step: '0.1' },
  { key: 'hsr', label: 'HSR p90', unit: 'metros', step: '10' },
  { key: 'sprints', label: 'Sprints p90', unit: 'ações', step: '1' },
  { key: 'hi', label: '% Alta Intensidade', unit: '% da distância', step: '0.5' },
];

export const SYSTEM_FIELD_OPTIONS: Array<{ value: PhysicalSystemField; label: string }> = [
  { value: 'ignore', label: 'Ignorar Coluna' },
  { value: 'athlete_match', label: 'Atleta (Nome / Matrícula)' },
  { value: 'session_date', label: 'Data da Sessão' },
  { value: 'session_label', label: 'Nome do Evento / Sessão' },
  { value: 'duration_minutes', label: 'Duração (min)' },
  { value: 'total_distance_m', label: 'Distância Total (m)' },
  { value: 'meters_per_min', label: 'Metros/Min (m/min)' },
  { value: 'max_speed_kmh', label: 'Velocidade Máxima (km/h)' },
  { value: 'hsr_p90_m', label: 'HSR p90 (m)' },
  { value: 'sprints_p90', label: 'Sprints p90 (ações)' },
  { value: 'high_intensity_pct', label: '% Alta Intensidade' },
  { value: 'accelerations_p90', label: 'Acelerações (> 3 m/s²)' },
  { value: 'decelerations_p90', label: 'Desacelerações (< -3 m/s²)' },
  { value: 'player_load', label: 'Player Load (u.a.)' },
];

export function mapTacticalToPhysicalPosition(pos: TacticalPosition): PhysicalPositionGroup {
  switch (pos) {
    case 'GK':
    case 'ZAG':
      return 'Zagueiro';
    case 'LD':
    case 'LE':
    case 'ALA':
      return 'Lateral';
    case 'VOL':
      return 'Volante';
    case 'MC':
    case 'MEI':
      return 'Meia';
    case 'MD':
    case 'ME':
    case 'PD':
    case 'PE':
      return 'Ponta';
    case 'CA':
    case 'SA':
      return 'Centroavante';
    default:
      return 'Meia';
  }
}

export function normalizeCategoryTierKey(categoryName: string | null | undefined): string {
  const raw = (categoryName ?? '').trim();
  if (!raw) return 'Profissional';
  const lower = raw.toLowerCase();
  if (lower.includes('prof') || lower.includes('principal') || lower.includes('adult')) {
    return 'Profissional';
  }
  const subMatch = lower.match(/sub[\s-]*(\d+)/) ?? lower.match(/\bu[\s-]*(\d+)\b/);
  if (subMatch) {
    const age = Number(subMatch[1]);
    if (age >= 19) return 'Sub-20';
    if (age >= 16) return 'Sub-17';
    if (age >= 14) return 'Sub-15';
    return `Sub-${age}`;
  }
  return raw;
}

export function evalPhysicalMetricClient(
  matrix: PhysicalReferenceMatrix | undefined,
  positionGroup: PhysicalPositionGroup,
  key: PhysicalMetricKey,
  value: number | null | undefined,
): PhysicalSemaphore {
  if (value === null || value === undefined || Number.isNaN(value) || !matrix) return 'gray';
  const pair = matrix[positionGroup]?.[key];
  if (!pair) return 'yellow';
  if (value >= pair[0]) return 'green';
  if (value >= pair[1]) return 'yellow';
  return 'red';
}

export function semaphorePillClass(status: PhysicalSemaphore): string {
  if (status === 'green') return 'bg-pitch-turf text-on-pitch-turf';
  if (status === 'yellow') return 'bg-gold-accent text-on-gold-accent';
  if (status === 'red') return 'bg-danger text-on-danger';
  return 'bg-surface-subtle text-text-muted border border-border-subtle';
}

export function semaphoreLabel(status: PhysicalSemaphore): string {
  if (status === 'green') return 'Ideal';
  if (status === 'yellow') return 'Atenção';
  if (status === 'red') return 'Abaixo';
  return 'N/D';
}

export function scaleMatrixClient(
  source: PhysicalReferenceMatrix,
  factor: number,
): PhysicalReferenceMatrix {
  const out = {} as PhysicalReferenceMatrix;
  for (const pos of PHYSICAL_POSITIONS) {
    const row = source[pos];
    out[pos] = {
      mpm: [Math.round(row.mpm[0] * factor), Math.round(row.mpm[1] * factor)],
      vmax: [
        Number((row.vmax[0] * factor).toFixed(1)),
        Number((row.vmax[1] * factor).toFixed(1)),
      ],
      hsr: [Math.round(row.hsr[0] * factor), Math.round(row.hsr[1] * factor)],
      sprints: [Math.round(row.sprints[0] * factor), Math.round(row.sprints[1] * factor)],
      hi: [Number((row.hi[0] * factor).toFixed(1)), Number((row.hi[1] * factor).toFixed(1))],
    };
  }
  return out;
}

export function parsePtNumber(raw: string | null | undefined): number | null {
  if (!raw) return null;
  let cleaned = raw.trim().replace(/\s+/g, '').replace(/%$/, '');
  // Handle thousand dots + decimal comma (e.g. 10.420 or 10.420,5)
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(cleaned)) {
    cleaned = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (cleaned.includes(',') && !cleaned.includes('.')) {
    cleaned = cleaned.replace(',', '.');
  } else {
    cleaned = cleaned.replace(/,/g, '');
  }
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}
