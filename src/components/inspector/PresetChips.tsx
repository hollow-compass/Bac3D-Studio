import { presetSubtitle, presetTitle, t } from '../../lib/i18n';
import { BacConfig, PRESET_META, PresetKey } from '../../lib/types';

interface PresetChipsProps {
  config: BacConfig;
  onApplyPreset: (presetKey: PresetKey) => void;
}

export function PresetChips({ config, onApplyPreset }: PresetChipsProps) {
  return (
    <section className="px-3 pt-3 pb-2">
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-[0.6875rem] uppercase tracking-wide text-slate-400">{t('insp.presets.title')}</span>
        <span className="text-[0.6875rem] text-slate-500">{t('insp.presets.subtitle')}</span>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        {(Object.keys(PRESET_META) as PresetKey[]).map((key) => {
          const active = config.activePreset === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onApplyPreset(key)}
              aria-pressed={active}
              title={`${presetTitle(key)} · ${presetSubtitle(key)}`}
              className={`min-w-0 rounded-lg border px-2 py-1.5 text-left transition-colors duration-150 cursor-pointer ${
                active
                  ? 'border-prusa-500/70 bg-prusa-500/15 text-white'
                  : 'border-cad-border bg-slate-900/60 text-slate-400 hover:border-slate-600 hover:text-slate-200'
              }`}
            >
              <span className="block text-[0.6875rem] font-semibold leading-tight">
                {presetTitle(key)}
              </span>
              <span className={`block truncate text-[0.625rem] font-mono leading-tight ${active ? 'text-prusa-400' : 'text-slate-500'}`}>
                {presetSubtitle(key)}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
