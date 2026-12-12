import { ChangeEvent } from 'react';
import { Scissors } from 'lucide-react';
import { t } from '../../lib/i18n';
import { PARAM_LIMITS } from '../../lib/types';
import type { SplitPanelState } from '../InspectorPanel';
import { SectionHeader } from './SectionHeader';

interface SplitSectionProps {
  split: SplitPanelState;
}

export function SplitSection({ split }: SplitSectionProps) {
  const status = split.loading
    ? t('insp.split.calculating')
    : split.error
      ? split.error
      : split.hasPreview
        ? t('insp.split.previewActive')
        : '';
  const statusTone = split.error ? 'text-rose-300' : 'text-violet-200';

  return (
    <section className="bg-cad-card border border-cad-border rounded-xl p-3.5 space-y-3">
      <SectionHeader
        Icon={Scissors}
        title={t('insp.split.title')}
        summary={split.enabled ? `${split.axis.toUpperCase()} · ±${split.limit.toFixed(1)} mm` : t('insp.split.disabled')}
      />
      <label className="flex items-center gap-2 rounded-lg border border-violet-500/20 bg-violet-500/[0.06] px-2.5 py-2 text-xs text-slate-200 cursor-pointer">
        <input
          type="checkbox"
          checked={split.enabled}
          onChange={(event) => split.onToggle(event.target.checked)}
          className="accent-violet-500"
        />
        {t('insp.split.enable')}
      </label>
      {split.enabled && (
        <div className="space-y-3">
          <label className="flex items-center justify-between gap-3 text-xs text-slate-400">
            {t('insp.split.verticalPlane')}
            <select
              value={split.axis}
              onChange={(event) => split.onAxis(event.target.value as 'x' | 'y')}
              className="rounded-lg border border-cad-border bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 outline-none focus:border-violet-500"
            >
              <option value="x">{t('insp.split.axisX')}</option>
              <option value="y">{t('insp.split.axisY')}</option>
            </select>
          </label>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <label htmlFor="split-position" className="text-slate-300">{t('insp.split.position')}</label>
              <span className="font-mono tabular-nums text-violet-200">
                {split.effectivePosition.toFixed(1)} mm <span className="text-slate-500">· ±{split.limit.toFixed(1)}</span>
              </span>
            </div>
            <input
              id="split-position"
              type="range"
              min={-split.limit}
              max={split.limit}
              step={0.5}
              value={split.effectivePosition}
              onChange={(event: ChangeEvent<HTMLInputElement>) => split.onPosition(Number(event.target.value))}
              className="w-full accent-violet-500"
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <label htmlFor="split-clearance" className="text-slate-300">{t('insp.split.keyClearance')}</label>
              <span className="font-mono tabular-nums text-violet-200">{split.keyClearance.toFixed(2)} mm</span>
            </div>
            <input
              id="split-clearance"
              type="range"
              min={PARAM_LIMITS.keyClearance.min}
              max={PARAM_LIMITS.keyClearance.max}
              step="0.05"
              value={split.keyClearance}
              onChange={(event) => split.onKeyClearance(Number(event.target.value))}
              className="w-full accent-violet-500"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={split.separated}
              onChange={(event) => split.onSeparated(event.target.checked)}
              className="accent-violet-500"
            />
            {t('insp.split.separated')}
          </label>
          {(status || split.loading) && (
            <p role={split.error ? 'alert' : 'status'} className={`min-h-4 text-[0.75rem] ${statusTone}`}>
              {status}
            </p>
          )}
          {split.enabled && !split.error && split.notice && (
            <p role="status" className="text-[0.75rem] text-amber-300/90">
              {split.notice}
            </p>
          )}
          <div className="grid grid-cols-2 gap-2 border-t border-violet-500/15 pt-2">
            <button
              type="button"
              onClick={split.onExport3MF}
              className="rounded-lg bg-violet-600 px-2 py-2 text-[0.75rem] font-semibold text-white transition-colors duration-150 hover:bg-violet-500 cursor-pointer"
            >
              {t('insp.split.export3MF')}
            </button>
            <button
              type="button"
              onClick={split.onExportZip}
              className="rounded-lg border border-violet-500/40 bg-violet-500/10 px-2 py-2 text-[0.75rem] font-semibold text-violet-200 transition-colors duration-150 hover:bg-violet-500/20 cursor-pointer"
            >
              {t('insp.split.exportZip')}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
