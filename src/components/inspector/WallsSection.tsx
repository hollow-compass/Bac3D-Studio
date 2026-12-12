import { Layers3 } from 'lucide-react';
import { t } from '../../lib/i18n';
import { BacConfig, PARAM_LIMITS } from '../../lib/types';
import type { NumericParamKey } from '../InspectorPanel';
import { ParamSlider } from '../ParamSlider';
import { SectionHeader } from './SectionHeader';

const WALL_QUICK_VALUES = [1.2, 1.6, 2.0, 2.2, 3.0] as const;

interface WallsSectionProps {
  config: BacConfig;
  onNumericParam: (key: NumericParamKey, value: number) => void;
}

export function WallsSection({ config, onNumericParam }: WallsSectionProps) {
  return (
    <section className="bg-cad-card border border-cad-border rounded-xl p-3.5 space-y-3.5">
      <SectionHeader
        Icon={Layers3}
        title={t('insp.walls.title')}
        summary={`${config.wallThickness.toFixed(1).replace('.', ',')} mm`}
      />
      <ParamSlider
        id="input-wall"
        label={t('insp.walls.wallThickness')}
        value={config.wallThickness}
        min={PARAM_LIMITS.wallThickness.min}
        max={PARAM_LIMITS.wallThickness.max}
        step={0.1}
        onChange={(v) => onNumericParam('wallThickness', v)}
        footer={
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <span className="mr-1 text-[0.6875rem] text-slate-500">{t('insp.walls.shortcuts')}</span>
            {WALL_QUICK_VALUES.map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => onNumericParam('wallThickness', val)}
                className={`rounded-md border border-cad-border bg-slate-900 px-2 py-0.5 font-mono text-[0.75rem] transition-colors duration-150 cursor-pointer hover:bg-slate-800 ${
                  Math.abs(config.wallThickness - val) < 0.01
                    ? 'border-prusa-500/60 text-prusa-400'
                    : 'text-slate-300'
                }`}
              >
                {val.toFixed(1)}
              </button>
            ))}
          </div>
        }
      />
      <ParamSlider
        id="input-bottom"
        label={t('insp.walls.bottomThickness')}
        value={config.bottomThickness}
        min={PARAM_LIMITS.bottomThickness.min}
        max={PARAM_LIMITS.bottomThickness.max}
        step={0.1}
        onChange={(v) => onNumericParam('bottomThickness', v)}
      />
      <ParamSlider
        id="input-chamfer"
        label={t('insp.walls.bottomChamfer')}
        value={config.bottomChamfer}
        min={PARAM_LIMITS.bottomChamfer.min}
        max={PARAM_LIMITS.bottomChamfer.max}
        step={0.1}
        onChange={(v) => onNumericParam('bottomChamfer', v)}
      />
      <ParamSlider
        id="input-fillet"
        label={t('insp.walls.innerFillet')}
        value={config.innerFillet}
        min={PARAM_LIMITS.innerFillet.min}
        max={PARAM_LIMITS.innerFillet.max}
        step={0.5}
        inputTextClassName="text-sky-300"
        onChange={(v) => onNumericParam('innerFillet', v)}
      />
      <ParamSlider
        id="input-draft"
        label={t('insp.walls.draftAngle')}
        value={config.draftAngle}
        min={PARAM_LIMITS.draftAngle.min}
        max={PARAM_LIMITS.draftAngle.max}
        step={0.5}
        unit="°"
        dividerTop
        labelClassName="text-slate-200 font-semibold"
        inputTextClassName="text-emerald-300"
        onChange={(v) => onNumericParam('draftAngle', v)}
      />
      <div className="space-y-3 border-t border-cad-border/70 pt-2">
        <ParamSlider
          id="input-lip-width"
          label={t('insp.walls.lipWidth')}
          value={config.lipWidth}
          min={PARAM_LIMITS.lipWidth.min}
          max={PARAM_LIMITS.lipWidth.max}
          step={0.5}
          onChange={(v) => onNumericParam('lipWidth', v)}
        />
        <ParamSlider
          id="input-lip-height"
          label={t('insp.walls.lipHeight')}
          value={config.lipHeight}
          min={PARAM_LIMITS.lipHeight.min}
          max={PARAM_LIMITS.lipHeight.max}
          step={0.1}
          disabled={config.lipWidth <= 0}
          dimmed={config.lipWidth <= 0}
          onChange={(v) => onNumericParam('lipHeight', v)}
        />
      </div>
    </section>
  );
}
