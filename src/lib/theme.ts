export interface LayoutThemeTokens {
  '--color-header-bg': string;
  '--color-on-header-bg': string;
  '--color-header-muted': string;
  '--color-header-border': string;
  '--color-header-hover': string;
  '--color-header-accent': string;
  '--color-on-header-accent': string;
  '--color-header-dark': string;
  '--color-on-header-dark': string;
  '--color-gold-accent': string;
  '--color-on-gold-accent': string;
  '--color-gold-soft': string;
  '--color-on-gold-soft': string;
  '--color-canvas-bg': string;
  '--color-surface-subtle': string;
  '--color-bi-blue': string;
  '--color-bi-blue-soft': string;
}

export interface LayoutThemePreset {
  id: string;
  name: string;
  row: 1 | 2 | 3 | 4;
  leftColor: string;
  rightColor: string;
  isDefault?: boolean;
  tokens: LayoutThemeTokens;
}

export const DEFAULT_LAYOUT_THEME_ID = '5play-classic';
const STORAGE_KEY_GLOBAL = '5play:layout-theme';
const STORAGE_KEY_USER_PREFIX = '5play:layout-theme:user:';

export const LAYOUT_THEMES: LayoutThemePreset[] = [
  // Linha 1 — Neutros & Clássico
  {
    id: 'warm-cream',
    name: 'Areia Clássica',
    row: 1,
    leftColor: '#FFFFFF',
    rightColor: '#DDD6CE',
    tokens: {
      '--color-header-bg': '#EFECE6',
      '--color-on-header-bg': '#1C1917',
      '--color-header-muted': '#57534E',
      '--color-header-border': 'rgba(28, 25, 23, 0.16)',
      '--color-header-hover': 'rgba(28, 25, 23, 0.07)',
      '--color-header-accent': '#92400E',
      '--color-on-header-accent': '#FFFFFF',
      '--color-header-dark': '#292524',
      '--color-on-header-dark': '#FFFFFF',
      '--color-gold-accent': '#D97706',
      '--color-on-gold-accent': '#FFFFFF',
      '--color-gold-soft': '#F5EFE6',
      '--color-on-gold-soft': '#451A03',
      '--color-canvas-bg': '#F7F5F0',
      '--color-surface-subtle': '#F0ECE4',
      '--color-bi-blue': '#B45309',
      '--color-bi-blue-soft': '#FEF3C7',
    },
  },
  {
    id: 'cool-silver',
    name: 'Prata Minimalista',
    row: 1,
    leftColor: '#E5E7EB',
    rightColor: '#9CA3AF',
    tokens: {
      '--color-header-bg': '#E5E7EB',
      '--color-on-header-bg': '#111827',
      '--color-header-muted': '#4B5563',
      '--color-header-border': 'rgba(17, 24, 39, 0.16)',
      '--color-header-hover': 'rgba(17, 24, 39, 0.07)',
      '--color-header-accent': '#1F2937',
      '--color-on-header-accent': '#FFFFFF',
      '--color-header-dark': '#1F2937',
      '--color-on-header-dark': '#FFFFFF',
      '--color-gold-accent': '#60A5FA',
      '--color-on-gold-accent': '#0F172A',
      '--color-gold-soft': '#E2E8F0',
      '--color-on-gold-soft': '#0F172A',
      '--color-canvas-bg': '#F3F4F6',
      '--color-surface-subtle': '#EAEDF1',
      '--color-bi-blue': '#1D4ED8',
      '--color-bi-blue-soft': '#EFF6FF',
    },
  },
  {
    id: 'graphite-slate',
    name: 'Grafite Executivo',
    row: 1,
    leftColor: '#37474F',
    rightColor: '#263238',
    tokens: {
      '--color-header-bg': '#263238',
      '--color-on-header-bg': '#FFFFFF',
      '--color-header-muted': '#CFD8DC',
      '--color-header-border': 'rgba(255, 255, 255, 0.2)',
      '--color-header-hover': 'rgba(255, 255, 255, 0.1)',
      '--color-header-accent': '#38BDF8',
      '--color-on-header-accent': '#0F172A',
      '--color-header-dark': '#263238',
      '--color-on-header-dark': '#FFFFFF',
      '--color-gold-accent': '#38BDF8',
      '--color-on-gold-accent': '#0F172A',
      '--color-gold-soft': '#E0F2FE',
      '--color-on-gold-soft': '#0C4A6E',
      '--color-canvas-bg': '#F1F5F9',
      '--color-surface-subtle': '#E8EEF3',
      '--color-bi-blue': '#0284C7',
      '--color-bi-blue-soft': '#E0F2FE',
    },
  },
  {
    id: '5play-classic',
    name: '5Play Clássico (Padrão)',
    row: 1,
    leftColor: '#2B303A',
    rightColor: '#111827',
    isDefault: true,
    tokens: {
      '--color-header-bg': '#111827',
      '--color-on-header-bg': '#FFFFFF',
      '--color-header-muted': '#D1D5DB',
      '--color-header-border': 'rgba(255, 255, 255, 0.2)',
      '--color-header-hover': 'rgba(255, 255, 255, 0.1)',
      '--color-header-accent': '#F2C811',
      '--color-on-header-accent': '#111827',
      '--color-header-dark': '#111827',
      '--color-on-header-dark': '#FFFFFF',
      '--color-gold-accent': '#F2C811',
      '--color-on-gold-accent': '#111827',
      '--color-gold-soft': '#FFF0C7',
      '--color-on-gold-soft': '#3B2F00',
      '--color-canvas-bg': '#F3F4F6',
      '--color-surface-subtle': '#F0F1F3',
      '--color-bi-blue': '#1D4ED8',
      '--color-bi-blue-soft': '#EFF6FF',
    },
  },

  // Linha 2 — Tons Suaves / Pastéis
  {
    id: 'pastel-amber',
    name: 'Solar Suave',
    row: 2,
    leftColor: '#FEFCE8',
    rightColor: '#FDE047',
    tokens: {
      '--color-header-bg': '#FEF9C3',
      '--color-on-header-bg': '#422006',
      '--color-header-muted': '#713F12',
      '--color-header-border': 'rgba(66, 32, 6, 0.18)',
      '--color-header-hover': 'rgba(66, 32, 6, 0.08)',
      '--color-header-accent': '#B45309',
      '--color-on-header-accent': '#FFFFFF',
      '--color-header-dark': '#451A03',
      '--color-on-header-dark': '#FFFFFF',
      '--color-gold-accent': '#F59E0B',
      '--color-on-gold-accent': '#111827',
      '--color-gold-soft': '#FEF3C7',
      '--color-on-gold-soft': '#451A03',
      '--color-canvas-bg': '#FFFDF5',
      '--color-surface-subtle': '#FAF5E4',
      '--color-bi-blue': '#B45309',
      '--color-bi-blue-soft': '#FEF3C7',
    },
  },
  {
    id: 'pastel-mint',
    name: 'Menta Suave',
    row: 2,
    leftColor: '#F7FBF7',
    rightColor: '#C8E6C9',
    tokens: {
      '--color-header-bg': '#DCFCE7',
      '--color-on-header-bg': '#052E16',
      '--color-header-muted': '#166534',
      '--color-header-border': 'rgba(5, 46, 22, 0.18)',
      '--color-header-hover': 'rgba(5, 46, 22, 0.07)',
      '--color-header-accent': '#15803D',
      '--color-on-header-accent': '#FFFFFF',
      '--color-header-dark': '#14532D',
      '--color-on-header-dark': '#FFFFFF',
      '--color-gold-accent': '#4ADE80',
      '--color-on-gold-accent': '#052E16',
      '--color-gold-soft': '#DCFCE7',
      '--color-on-gold-soft': '#052E16',
      '--color-canvas-bg': '#F4FBF6',
      '--color-surface-subtle': '#E9F7EE',
      '--color-bi-blue': '#15803D',
      '--color-bi-blue-soft': '#DCFCE7',
    },
  },
  {
    id: 'pastel-sky',
    name: 'Celeste Suave',
    row: 2,
    leftColor: '#F4FBFE',
    rightColor: '#B3E5FC',
    tokens: {
      '--color-header-bg': '#E0F2FE',
      '--color-on-header-bg': '#0C4A6E',
      '--color-header-muted': '#0369A1',
      '--color-header-border': 'rgba(12, 74, 110, 0.18)',
      '--color-header-hover': 'rgba(12, 74, 110, 0.07)',
      '--color-header-accent': '#0284C7',
      '--color-on-header-accent': '#FFFFFF',
      '--color-header-dark': '#0C4A6E',
      '--color-on-header-dark': '#FFFFFF',
      '--color-gold-accent': '#38BDF8',
      '--color-on-gold-accent': '#082F49',
      '--color-gold-soft': '#E0F2FE',
      '--color-on-gold-soft': '#0C4A6E',
      '--color-canvas-bg': '#F3FAFE',
      '--color-surface-subtle': '#E8F4FA',
      '--color-bi-blue': '#0284C7',
      '--color-bi-blue-soft': '#E0F2FE',
    },
  },
  {
    id: 'pastel-lavender',
    name: 'Lavanda Suave',
    row: 2,
    leftColor: '#FAF5FF',
    rightColor: '#E1BEE7',
    tokens: {
      '--color-header-bg': '#F3E8FF',
      '--color-on-header-bg': '#3B0764',
      '--color-header-muted': '#6B21A8',
      '--color-header-border': 'rgba(59, 7, 100, 0.18)',
      '--color-header-hover': 'rgba(59, 7, 100, 0.07)',
      '--color-header-accent': '#7E22CE',
      '--color-on-header-accent': '#FFFFFF',
      '--color-header-dark': '#4C1D95',
      '--color-on-header-dark': '#FFFFFF',
      '--color-gold-accent': '#C084FC',
      '--color-on-gold-accent': '#2E1065',
      '--color-gold-soft': '#F3E8FF',
      '--color-on-gold-soft': '#3B0764',
      '--color-canvas-bg': '#FAF7FE',
      '--color-surface-subtle': '#F1EBF9',
      '--color-bi-blue': '#7E22CE',
      '--color-bi-blue-soft': '#F3E8FF',
    },
  },
  {
    id: 'pastel-rose',
    name: 'Rosé Suave',
    row: 2,
    leftColor: '#FFF5F8',
    rightColor: '#F8BBD0',
    tokens: {
      '--color-header-bg': '#FCE7F3',
      '--color-on-header-bg': '#500724',
      '--color-header-muted': '#9D174D',
      '--color-header-border': 'rgba(80, 7, 36, 0.18)',
      '--color-header-hover': 'rgba(80, 7, 36, 0.07)',
      '--color-header-accent': '#BE185D',
      '--color-on-header-accent': '#FFFFFF',
      '--color-header-dark': '#831843',
      '--color-on-header-dark': '#FFFFFF',
      '--color-gold-accent': '#F472B6',
      '--color-on-gold-accent': '#500724',
      '--color-gold-soft': '#FCE7F3',
      '--color-on-gold-soft': '#500724',
      '--color-canvas-bg': '#FFF7FA',
      '--color-surface-subtle': '#FAEBF1',
      '--color-bi-blue': '#BE185D',
      '--color-bi-blue-soft': '#FCE7F3',
    },
  },

  // Linha 3 — Vibrantes
  {
    id: 'vibrant-orange',
    name: 'Âmbar Energia',
    row: 3,
    leftColor: '#FFE0B2',
    rightColor: '#FFA726',
    tokens: {
      '--color-header-bg': '#C2410C',
      '--color-on-header-bg': '#FFFFFF',
      '--color-header-muted': '#FFEDD5',
      '--color-header-border': 'rgba(255, 255, 255, 0.24)',
      '--color-header-hover': 'rgba(255, 255, 255, 0.12)',
      '--color-header-accent': '#FDE047',
      '--color-on-header-accent': '#431407',
      '--color-header-dark': '#9A3412',
      '--color-on-header-dark': '#FFFFFF',
      '--color-gold-accent': '#FBBF24',
      '--color-on-gold-accent': '#451A03',
      '--color-gold-soft': '#FFEDD5',
      '--color-on-gold-soft': '#7C2D12',
      '--color-canvas-bg': '#FFF9F3',
      '--color-surface-subtle': '#FAF0E6',
      '--color-bi-blue': '#C2410C',
      '--color-bi-blue-soft': '#FFEDD5',
    },
  },
  {
    id: 'vibrant-emerald',
    name: 'Esmeralda Campo',
    row: 3,
    leftColor: '#C8E6C9',
    rightColor: '#66BB6A',
    tokens: {
      '--color-header-bg': '#15803D',
      '--color-on-header-bg': '#FFFFFF',
      '--color-header-muted': '#DCFCE7',
      '--color-header-border': 'rgba(255, 255, 255, 0.24)',
      '--color-header-hover': 'rgba(255, 255, 255, 0.12)',
      '--color-header-accent': '#FDE047',
      '--color-on-header-accent': '#052E16',
      '--color-header-dark': '#166534',
      '--color-on-header-dark': '#FFFFFF',
      '--color-gold-accent': '#86EFAC',
      '--color-on-gold-accent': '#052E16',
      '--color-gold-soft': '#DCFCE7',
      '--color-on-gold-soft': '#14532D',
      '--color-canvas-bg': '#F3FBF5',
      '--color-surface-subtle': '#E7F5EB',
      '--color-bi-blue': '#15803D',
      '--color-bi-blue-soft': '#DCFCE7',
    },
  },
  {
    id: 'vibrant-teal',
    name: 'Turquesa Aqua',
    row: 3,
    leftColor: '#B2DFDB',
    rightColor: '#4DB6AC',
    tokens: {
      '--color-header-bg': '#0F766E',
      '--color-on-header-bg': '#FFFFFF',
      '--color-header-muted': '#CCFBF1',
      '--color-header-border': 'rgba(255, 255, 255, 0.24)',
      '--color-header-hover': 'rgba(255, 255, 255, 0.12)',
      '--color-header-accent': '#5EEAD4',
      '--color-on-header-accent': '#042F2E',
      '--color-header-dark': '#115E59',
      '--color-on-header-dark': '#FFFFFF',
      '--color-gold-accent': '#5EEAD4',
      '--color-on-gold-accent': '#042F2E',
      '--color-gold-soft': '#CCFBF1',
      '--color-on-gold-soft': '#134E4A',
      '--color-canvas-bg': '#F2FBFA',
      '--color-surface-subtle': '#E6F4F2',
      '--color-bi-blue': '#0F766E',
      '--color-bi-blue-soft': '#CCFBF1',
    },
  },
  {
    id: 'vibrant-cobalt',
    name: 'Azul Cobalto',
    row: 3,
    leftColor: '#BBDEFB',
    rightColor: '#64B5F6',
    tokens: {
      '--color-header-bg': '#1D4ED8',
      '--color-on-header-bg': '#FFFFFF',
      '--color-header-muted': '#DBEAFE',
      '--color-header-border': 'rgba(255, 255, 255, 0.24)',
      '--color-header-hover': 'rgba(255, 255, 255, 0.12)',
      '--color-header-accent': '#FACC15',
      '--color-on-header-accent': '#0F172A',
      '--color-header-dark': '#1E40AF',
      '--color-on-header-dark': '#FFFFFF',
      '--color-gold-accent': '#93C5FD',
      '--color-on-gold-accent': '#0F172A',
      '--color-gold-soft': '#DBEAFE',
      '--color-on-gold-soft': '#1E3A8A',
      '--color-canvas-bg': '#F3F7FD',
      '--color-surface-subtle': '#E8EFFA',
      '--color-bi-blue': '#1D4ED8',
      '--color-bi-blue-soft': '#DBEAFE',
    },
  },
  {
    id: 'vibrant-coral',
    name: 'Coral Rubro',
    row: 3,
    leftColor: '#F8BBD0',
    rightColor: '#F48FB1',
    tokens: {
      '--color-header-bg': '#BE185D',
      '--color-on-header-bg': '#FFFFFF',
      '--color-header-muted': '#FCE7F3',
      '--color-header-border': 'rgba(255, 255, 255, 0.24)',
      '--color-header-hover': 'rgba(255, 255, 255, 0.12)',
      '--color-header-accent': '#FBCFE8',
      '--color-on-header-accent': '#500724',
      '--color-header-dark': '#9D174D',
      '--color-on-header-dark': '#FFFFFF',
      '--color-gold-accent': '#F9A8D4',
      '--color-on-gold-accent': '#500724',
      '--color-gold-soft': '#FCE7F3',
      '--color-on-gold-soft': '#831843',
      '--color-canvas-bg': '#FDF4F8',
      '--color-surface-subtle': '#F7EBF0',
      '--color-bi-blue': '#BE185D',
      '--color-bi-blue-soft': '#FCE7F3',
    },
  },

  // Linha 4 — Executivos Profundos
  {
    id: 'deep-burgundy',
    name: 'Bordô Imperial',
    row: 4,
    leftColor: '#991B1B',
    rightColor: '#6B0F1A',
    tokens: {
      '--color-header-bg': '#6B0F1A',
      '--color-on-header-bg': '#FFFFFF',
      '--color-header-muted': '#FECACA',
      '--color-header-border': 'rgba(255, 255, 255, 0.22)',
      '--color-header-hover': 'rgba(255, 255, 255, 0.11)',
      '--color-header-accent': '#F2C811',
      '--color-on-header-accent': '#111827',
      '--color-header-dark': '#6B0F1A',
      '--color-on-header-dark': '#FFFFFF',
      '--color-gold-accent': '#F59E0B',
      '--color-on-gold-accent': '#111827',
      '--color-gold-soft': '#FEE2E2',
      '--color-on-gold-soft': '#7F1D1D',
      '--color-canvas-bg': '#FBF5F5',
      '--color-surface-subtle': '#F5ECEC',
      '--color-bi-blue': '#991B1B',
      '--color-bi-blue-soft': '#FEE2E2',
    },
  },
  {
    id: 'deep-forest',
    name: 'Verde Floresta',
    row: 4,
    leftColor: '#1B5E20',
    rightColor: '#0D3B14',
    tokens: {
      '--color-header-bg': '#0D3B14',
      '--color-on-header-bg': '#FFFFFF',
      '--color-header-muted': '#BBF7D0',
      '--color-header-border': 'rgba(255, 255, 255, 0.22)',
      '--color-header-hover': 'rgba(255, 255, 255, 0.11)',
      '--color-header-accent': '#F2C811',
      '--color-on-header-accent': '#111827',
      '--color-header-dark': '#14532D',
      '--color-on-header-dark': '#FFFFFF',
      '--color-gold-accent': '#F2C811',
      '--color-on-gold-accent': '#111827',
      '--color-gold-soft': '#DCFCE7',
      '--color-on-gold-soft': '#052E16',
      '--color-canvas-bg': '#F3F7F4',
      '--color-surface-subtle': '#E9F0EB',
      '--color-bi-blue': '#15803D',
      '--color-bi-blue-soft': '#DCFCE7',
    },
  },
  {
    id: 'deep-petrol',
    name: 'Petróleo Profundo',
    row: 4,
    leftColor: '#004D40',
    rightColor: '#002E27',
    tokens: {
      '--color-header-bg': '#00352D',
      '--color-on-header-bg': '#FFFFFF',
      '--color-header-muted': '#99F6E4',
      '--color-header-border': 'rgba(255, 255, 255, 0.22)',
      '--color-header-hover': 'rgba(255, 255, 255, 0.11)',
      '--color-header-accent': '#2DD4BF',
      '--color-on-header-accent': '#042F2E',
      '--color-header-dark': '#0F4C45',
      '--color-on-header-dark': '#FFFFFF',
      '--color-gold-accent': '#2DD4BF',
      '--color-on-gold-accent': '#042F2E',
      '--color-gold-soft': '#CCFBF1',
      '--color-on-gold-soft': '#115E59',
      '--color-canvas-bg': '#F2F7F6',
      '--color-surface-subtle': '#E7F0EE',
      '--color-bi-blue': '#0F766E',
      '--color-bi-blue-soft': '#CCFBF1',
    },
  },
  {
    id: 'deep-navy',
    name: 'Azul Marinho Real',
    row: 4,
    leftColor: '#0D47A1',
    rightColor: '#0A2E6E',
    tokens: {
      '--color-header-bg': '#0A2E6E',
      '--color-on-header-bg': '#FFFFFF',
      '--color-header-muted': '#BFDBFE',
      '--color-header-border': 'rgba(255, 255, 255, 0.22)',
      '--color-header-hover': 'rgba(255, 255, 255, 0.11)',
      '--color-header-accent': '#60A5FA',
      '--color-on-header-accent': '#0A1933',
      '--color-header-dark': '#0F3B82',
      '--color-on-header-dark': '#FFFFFF',
      '--color-gold-accent': '#60A5FA',
      '--color-on-gold-accent': '#0A1933',
      '--color-gold-soft': '#DBEAFE',
      '--color-on-gold-soft': '#1E3A8A',
      '--color-canvas-bg': '#F2F5FA',
      '--color-surface-subtle': '#E8EEF7',
      '--color-bi-blue': '#1D4ED8',
      '--color-bi-blue-soft': '#DBEAFE',
    },
  },
  {
    id: 'deep-purple',
    name: 'Roxo Real',
    row: 4,
    leftColor: '#6A1B9A',
    rightColor: '#4A148C',
    tokens: {
      '--color-header-bg': '#4A148C',
      '--color-on-header-bg': '#FFFFFF',
      '--color-header-muted': '#E9D5FF',
      '--color-header-border': 'rgba(255, 255, 255, 0.22)',
      '--color-header-hover': 'rgba(255, 255, 255, 0.11)',
      '--color-header-accent': '#D8B4FE',
      '--color-on-header-accent': '#2E1065',
      '--color-header-dark': '#581C87',
      '--color-on-header-dark': '#FFFFFF',
      '--color-gold-accent': '#D8B4FE',
      '--color-on-gold-accent': '#2E1065',
      '--color-gold-soft': '#F3E8FF',
      '--color-on-gold-soft': '#4C1D95',
      '--color-canvas-bg': '#F7F4FB',
      '--color-surface-subtle': '#EFE9F7',
      '--color-bi-blue': '#7E22CE',
      '--color-bi-blue-soft': '#F3E8FF',
    },
  },
];

const THEME_MAP = new Map(LAYOUT_THEMES.map((theme) => [theme.id, theme]));

export function getLayoutThemePreset(themeId: string | null | undefined): LayoutThemePreset {
  if (themeId && THEME_MAP.has(themeId)) {
    return THEME_MAP.get(themeId)!;
  }
  return THEME_MAP.get(DEFAULT_LAYOUT_THEME_ID)!;
}

export function applyLayoutTheme(themeId: string | null | undefined): LayoutThemePreset {
  const preset = getLayoutThemePreset(themeId);
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    for (const [varName, value] of Object.entries(preset.tokens)) {
      root.style.setProperty(varName, value);
    }
  }
  return preset;
}

export function readSavedLayoutThemeId(userId?: string | null): string {
  if (typeof window === 'undefined') return DEFAULT_LAYOUT_THEME_ID;
  try {
    if (userId) {
      const userSaved = window.localStorage.getItem(`${STORAGE_KEY_USER_PREFIX}${userId}`);
      if (userSaved && THEME_MAP.has(userSaved)) {
        return userSaved;
      }
    }
    const globalSaved = window.localStorage.getItem(STORAGE_KEY_GLOBAL);
    if (globalSaved && THEME_MAP.has(globalSaved)) {
      return globalSaved;
    }
  } catch {
    // Ignore storage access restriction errors
  }
  return DEFAULT_LAYOUT_THEME_ID;
}

export function persistLayoutThemeId(themeId: string, userId?: string | null): LayoutThemePreset {
  const preset = applyLayoutTheme(themeId);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY_GLOBAL, preset.id);
      if (userId) {
        window.localStorage.setItem(`${STORAGE_KEY_USER_PREFIX}${userId}`, preset.id);
      }
    } catch {
      // Ignore storage quota/access errors
    }
  }
  return preset;
}
