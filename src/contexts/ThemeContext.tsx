import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  applyLayoutTheme,
  DEFAULT_LAYOUT_THEME_ID,
  getLayoutThemePreset,
  persistLayoutThemeId,
  readSavedLayoutThemeId,
  type LayoutThemePreset,
} from '../lib/theme';
import { useAuthSession } from './AuthSessionContext';

interface ThemeContextValue {
  themeId: string;
  activeTheme: LayoutThemePreset;
  previewTheme: (nextThemeId: string) => void;
  saveTheme: (nextThemeId: string) => void;
  revertPreview: () => void;
  resetToDefault: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

// Apply initial theme synchronously before React renders to prevent flash
const initialThemeId = readSavedLayoutThemeId();
applyLayoutTheme(initialThemeId);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { firebaseUser } = useAuthSession();
  const userId = firebaseUser?.uid ?? null;

  const [savedThemeId, setSavedThemeId] = useState<string>(() => readSavedLayoutThemeId(userId));
  const [liveThemeId, setLiveThemeId] = useState<string>(savedThemeId);

  useEffect(() => {
    const resolved = readSavedLayoutThemeId(userId);
    setSavedThemeId(resolved);
    setLiveThemeId(resolved);
    applyLayoutTheme(resolved);
  }, [userId]);

  const previewTheme = useCallback((nextThemeId: string) => {
    const applied = applyLayoutTheme(nextThemeId);
    setLiveThemeId(applied.id);
  }, []);

  const saveTheme = useCallback(
    (nextThemeId: string) => {
      const persisted = persistLayoutThemeId(nextThemeId, userId);
      setSavedThemeId(persisted.id);
      setLiveThemeId(persisted.id);
    },
    [userId],
  );

  const revertPreview = useCallback(() => {
    const applied = applyLayoutTheme(savedThemeId);
    setLiveThemeId(applied.id);
  }, [savedThemeId]);

  const resetToDefault = useCallback(() => {
    const applied = applyLayoutTheme(DEFAULT_LAYOUT_THEME_ID);
    setLiveThemeId(applied.id);
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      themeId: liveThemeId,
      activeTheme: getLayoutThemePreset(liveThemeId),
      previewTheme,
      saveTheme,
      revertPreview,
      resetToDefault,
    }),
    [liveThemeId, previewTheme, saveTheme, revertPreview, resetToDefault],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useLayoutTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useLayoutTheme must be used inside ThemeProvider');
  }
  return ctx;
}
