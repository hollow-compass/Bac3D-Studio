import { ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Beaker } from 'lucide-react';
import { t } from '../../lib/i18n';
import { BacConfig, MeshStats, PARAM_LIMITS } from '../../lib/types';
import type { NumericParamKey } from '../InspectorPanel';
import { SLIDER_COMMIT_DELAY_MS } from '../ParamSlider';
import { createCoalescedCommit } from '../NumericInput';
import { SectionHeader } from './SectionHeader';

const FILL_QUICK_VALUES = [50, 75, 85, 100] as const;

interface ResinSectionProps {
  config: BacConfig;
  stats: MeshStats;
  onNumericParam: (key: NumericParamKey, value: number) => void;
}

export function ResinSection({ config, stats, onNumericParam }: ResinSectionProps) {
  const onNumericParamRef = useRef(onNumericParam);
  onNumericParamRef.current = onNumericParam;
  const [fillDraft, setFillDraft] = useState(config.fillLevelPct);
  const draggingRef = useRef(false);
  const commits = useMemo(
    () => createCoalescedCommit(SLIDER_COMMIT_DELAY_MS, (next) => onNumericParamRef.current('fillLevelPct', next)),
    [],
  );
  useEffect(() => {
    if (draggingRef.current) return;
    commits.cancel();
    setFillDraft(config.fillLevelPct);
  }, [config.fillLevelPct, commits]);
  useEffect(() => () => commits.cancel(), [commits]);

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const parsed = parseInt(event.target.value, 10);
    if (Number.isNaN(parsed)) return;
    setFillDraft(parsed);
    commits.schedule(parsed);
  };
  const endDrag = () => {
    draggingRef.current = false;
    commits.flush();
  };

  return (
    <section className="bg-cad-card border border-cad-border rounded-xl p-3.5 space-y-3">
      <SectionHeader
        Icon={Beaker}
        title={t('insp.resin.title')}
        summary={`${fillDraft} % · ${stats.resinFillMl.toFixed(1)} mL`}
      />
      <div className="space-y-2 rounded-lg border border-emerald-500/15 bg-emerald-500/[0.04] p-3">
        <div className="flex items-center justify-between gap-2 text-xs">
          <label htmlFor="range-fill-level" className="font-medium text-slate-200">{t('insp.resin.fillLevel')}</label>
          <span className="shrink-0 font-mono tabular-nums font-semibold text-emerald-300">
            {fillDraft} % · {stats.resinFillMl.toFixed(1)} mL
          </span>
        </div>
        <input
          id="range-fill-level"
          type="range"
          min={PARAM_LIMITS.fillLevelPct.min}
          max={PARAM_LIMITS.fillLevelPct.max}
          step={5}
          value={fillDraft}
          onChange={handleChange}
          onPointerDown={() => { draggingRef.current = true; }}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onLostPointerCapture={endDrag}
          onKeyUp={() => commits.flush()}
          onBlur={endDrag}
          className="w-full"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            {FILL_QUICK_VALUES.map((pct) => (
              <button
                key={pct}
                type="button"
                onClick={() => {
                  commits.cancel();
                  setFillDraft(pct);
                  onNumericParam('fillLevelPct', pct);
                }}
                className={`rounded-md border border-cad-border bg-slate-900 px-2 py-0.5 font-mono text-[0.75rem] transition-colors duration-150 cursor-pointer hover:bg-slate-800 ${
                  config.fillLevelPct === pct ? 'border-emerald-500/60 text-emerald-300' : 'text-slate-300'
                }`}
              >
                {pct}%
              </button>
            ))}
          </div>
          <span className="font-mono text-[0.6875rem] tabular-nums text-slate-500">{t('insp.resin.max', { value: stats.capacityMl.toFixed(1) })}</span>
        </div>
      </div>
      <p className="text-[0.6875rem] leading-relaxed text-slate-500">
        {t('insp.resin.estimate')}
      </p>
    </section>
  );
}
