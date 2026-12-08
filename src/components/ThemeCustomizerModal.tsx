import { useEffect, useState } from 'react';
import { Check, RotateCcw } from 'lucide-react';
import { useLayoutTheme } from '../contexts/ThemeContext';
import {
  DEFAULT_LAYOUT_THEME_ID,
  getLayoutThemePreset,
  LAYOUT_THEMES,
  type LayoutThemePreset,
} from '../lib/theme';
import { Modal } from './Modal';

const ROWS: Array<1 | 2 | 3 | 4> = [1, 2, 3, 4];

export function ThemeCustomizerModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { themeId, previewTheme, saveTheme, revertPreview } = useLayoutTheme();
  const [draftThemeId, setDraftThemeId] = useState(themeId);

  useEffect(() => {
    if (open) {
      setDraftThemeId(themeId);
    }
  }, [open]);

  function handleSelect(preset: LayoutThemePreset) {
    setDraftThemeId(preset.id);
    previewTheme(preset.id);
  }

  function handleCancel() {
    revertPreview();
    onClose();
  }

  function handleConfirm() {
    saveTheme(draftThemeId);
    onClose();
  }

  function handleResetDefault() {
    setDraftThemeId(DEFAULT_LAYOUT_THEME_ID);
    previewTheme(DEFAULT_LAYOUT_THEME_ID);
  }

  const draftPreset = getLayoutThemePreset(draftThemeId);

  return (
    <Modal
      open={open}
      onClose={handleCancel}
      title="Personalizar Cores do Layout"
      subtitle="Escolha a paleta visual aplicada ao sistema durante sua sessão."
      maxWidthClass="max-w-md"
    >
      <div className="space-y-5">
        <div className="flex items-center justify-between rounded border border-border-subtle bg-surface-subtle px-3.5 py-2.5 text-xs">
          <div>
            <span className="text-text-muted">Tema selecionado: </span>
            <span className="font-bold text-on-card-surface">{draftPreset.name}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span
              className="inline-block h-3.5 w-3.5 rounded-full border border-border-strong"
              style={{ backgroundColor: draftPreset.tokens['--color-header-bg'] }}
              aria-hidden="true"
            />
            <span
              className="inline-block h-3.5 w-3.5 rounded-full border border-border-strong"
              style={{ backgroundColor: draftPreset.tokens['--color-header-accent'] }}
              aria-hidden="true"
            />
          </div>
        </div>

        <div className="space-y-4 px-1" role="radiogroup" aria-label="Paletas de cores do layout">
          {ROWS.map((rowNum) => {
            const rowThemes = LAYOUT_THEMES.filter((t) => t.row === rowNum);
            return (
              <div key={rowNum} className="grid grid-cols-5 items-center justify-items-center gap-3">
                {rowThemes.map((preset) => {
                  const isSelected = draftThemeId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      aria-label={preset.name}
                      title={preset.name}
                      onClick={() => handleSelect(preset)}
                      className={`group relative flex h-14 w-14 items-center justify-center rounded-lg transition focus:outline-none ${
                        isSelected
                          ? 'ring-2 ring-blue-500 ring-offset-2 ring-offset-card-surface'
                          : 'hover:scale-105 focus-visible:ring-2 focus-visible:ring-blue-500'
                      }`}
                    >
                      <span
                        className="relative block h-11 w-11 overflow-hidden rounded-full border border-black/15 shadow-xs"
                        style={{
                          background: `linear-gradient(90deg, ${preset.leftColor} 0%, ${preset.leftColor} 50%, ${preset.rightColor} 50%, ${preset.rightColor} 100%)`,
                        }}
                      />
                      {isSelected && (
                        <span
                          className="absolute right-0.5 top-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-card-surface bg-blue-600 text-white shadow-sm"
                          aria-hidden="true"
                        >
                          <Check className="h-3 w-3 stroke-[3]" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
          <button
            type="button"
            onClick={handleResetDefault}
            disabled={draftThemeId === DEFAULT_LAYOUT_THEME_ID}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-text-secondary hover:text-on-card-surface disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Restaurar padrão
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCancel}
              className="rounded border border-border-strong bg-card-surface px-4 py-2 text-xs font-bold text-blue-600 hover:bg-surface-subtle"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              className="rounded bg-blue-600 px-5 py-2 text-xs font-bold text-white hover:bg-blue-700"
            >
              Concluído
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
