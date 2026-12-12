import { BookOpen, Box } from 'lucide-react';
import { t } from '../../lib/i18n';
import { BacConfig, MeshStats, PARAM_LIMITS } from '../../lib/types';
import type { NumericParamKey } from '../InspectorPanel';
import { ParamSlider } from '../ParamSlider';
import { SectionHeader } from './SectionHeader';

interface ShapeSectionProps {
  config: BacConfig;
  stats: MeshStats;
  onNumericParam: (key: NumericParamKey, value: number) => void;
  onToggleSpout: () => void;
  onToggleStackable: () => void;
}

export function ShapeSection({
  config,
  stats,
  onNumericParam,
  onToggleSpout,
  onToggleStackable,
}: ShapeSectionProps) {
  const isRound = config.shape === 'round';

  return (
    <>
      <section className="bg-cad-card border border-cad-border rounded-xl p-3.5 space-y-3">
        <SectionHeader
          Icon={Box}
          title={t('insp.shape.details')}
          summary={isRound ? t('insp.shape.round') : config.shape === 'square' ? t('insp.shape.square') : t('insp.shape.rect')}
        />
        <ParamSlider
          id="input-radius"
          label={t('insp.shape.cornerRadius')}
          value={config.cornerRadius}
          min={PARAM_LIMITS.cornerRadius.min}
          max={PARAM_LIMITS.cornerRadius.max}
          step={0.5}
          disabled={isRound}
          dimmed={isRound}
          onChange={(v) => onNumericParam('cornerRadius', v)}
        />
        <div className="grid grid-cols-2 gap-2 border-t border-cad-border/70 pt-2">
          <button
            type="button"
            disabled={!isRound}
            onClick={onToggleSpout}
            title={
              config.hasSpout && isRound && !stats.hasSpout
                ? t('insp.shape.spoutTooShort')
                : t('insp.shape.spoutHint')
            }
            className={`rounded-lg border px-2 py-2 text-[0.75rem] font-semibold transition-colors duration-150 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
              stats.hasSpout
                ? 'border-sky-400/60 bg-sky-500/20 text-sky-200'
                : config.hasSpout && isRound
                  ? 'border-amber-400/60 bg-amber-500/15 text-amber-200'
                  : 'border-cad-border bg-slate-900/70 text-slate-300 hover:border-slate-600'
            }`}
          >
            {stats.hasSpout
              ? t('insp.shape.spoutActive')
              : config.hasSpout && isRound
                ? t('insp.shape.spoutMin')
                : t('insp.shape.spout')}
          </button>
          <button
            type="button"
            onClick={onToggleStackable}
            title={
              config.stackable && !stats.stackable
                ? t('insp.shape.stackableTooSmall')
                : t('insp.shape.stackableHint')
            }
            className={`rounded-lg border px-2 py-2 text-[0.75rem] font-semibold transition-colors duration-150 cursor-pointer ${
              stats.stackable
                ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                : config.stackable
                  ? 'border-amber-400/60 bg-amber-500/15 text-amber-200'
                  : 'border-cad-border bg-slate-900/70 text-slate-300 hover:border-slate-600'
            }`}
          >
            {stats.stackable
              ? t('insp.shape.stackableActive')
              : config.stackable
                ? t('insp.shape.stackableMin')
                : t('insp.shape.stackable')}
          </button>
        </div>
      </section>
      <section className="bg-cad-card/70 border border-cad-border rounded-xl p-3 space-y-2">
        <h3 className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
          <BookOpen className="h-3.5 w-3.5 text-sky-400" />
          {t('insp.shape.quickGuide')}
        </h3>
        <ol className="space-y-1.5 text-[0.6875rem] leading-relaxed text-slate-400">
          <li><span className="mr-1.5 font-mono font-semibold text-prusa-400">01</span><strong className="text-slate-200">{t('insp.shape.guideExportTitle')}</strong>{t('insp.shape.guideExportPre')}<span className="font-mono text-sky-300">.3MF</span>{t('insp.shape.guideExportPost')}<span className="font-mono text-sky-300">.STL</span>{t('insp.shape.guideExportTail')}</li>
          <li><span className="mr-1.5 font-mono font-semibold text-emerald-400">02</span><strong className="text-slate-200">{t('insp.shape.guideDemoldTitle')}</strong>{t('insp.shape.guideDemoldPre')}<span className="font-mono text-emerald-300">≥ 5°</span>{t('insp.shape.guideDemoldTail')}</li>
        </ol>
      </section>
    </>
  );
}
