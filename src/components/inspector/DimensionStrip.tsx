import { t } from '../../lib/i18n';
import { BacConfig, DimensionMode, MeshStats, PARAM_LIMITS, ShapeType } from '../../lib/types';
import { NumericInput } from '../NumericInput';

interface DimensionStripProps {
  config: BacConfig;
  stats: MeshStats;
  onDimensionModeChange: (mode: DimensionMode) => void;
  onShapeChange: (shape: ShapeType) => void;
  onDimensionChange: (axis: 'width' | 'length' | 'height', value: number) => void;
}

export function DimensionStrip({
  config,
  stats,
  onDimensionModeChange,
  onShapeChange,
  onDimensionChange,
}: DimensionStripProps) {
  const round = config.shape === 'round';
  const square = config.shape === 'square';
  const inner = config.dimensionMode === 'inner';
  const dimensions = round
    ? [
        { axis: 'width' as const, label: 'Ø', value: config.width, bounds: PARAM_LIMITS.width, disabled: false },
        { axis: 'height' as const, label: 'H', value: config.height, bounds: PARAM_LIMITS.height, disabled: false },
      ]
    : [
        { axis: 'length' as const, label: 'L', value: config.length, bounds: PARAM_LIMITS.length, disabled: square },
        { axis: 'width' as const, label: 'l', value: config.width, bounds: PARAM_LIMITS.width, disabled: false },
        { axis: 'height' as const, label: 'H', value: config.height, bounds: PARAM_LIMITS.height, disabled: false },
      ];

  return (
    <section className="px-3 pb-3 space-y-2">
      <div className={`grid ${round ? 'grid-cols-2' : 'grid-cols-3'} gap-1.5`}>
        {dimensions.map(({ axis, value, bounds, disabled }) => {
          const caption = axis === 'width' ? (round ? t('insp.dim.diameter') : t('insp.dim.width')) : axis === 'length' ? t('insp.dim.length') : t('insp.dim.height');
          return (
            <label
              key={axis}
              className="min-w-0 rounded-lg border border-cad-border bg-slate-950/60 px-1.5 pb-1 pt-0.5 transition-colors focus-within:border-prusa-500"
            >
              <span className="flex items-baseline justify-between gap-1">
                <span className="truncate text-[0.625rem] uppercase tracking-wide text-slate-500">{caption}</span>
                <span className="shrink-0 font-mono text-[0.5625rem] text-slate-600" aria-hidden="true">mm</span>
              </span>
              <NumericInput
                id={`dimension-${axis}`}
                value={value}
                min={bounds.min}
                max={bounds.max}
                step={1}
                disabled={disabled}
                onValueChange={(next) => onDimensionChange(axis, next)}
                className="w-full min-w-0 border-0 bg-transparent px-0 py-0 text-center font-mono text-sm tabular-nums text-slate-100 outline-none disabled:opacity-40"
              />
            </label>
          );
        })}
      </div>
      {inner && (
        <p className="truncate text-[0.6875rem] font-mono tabular-nums text-sky-300/80" title={t('insp.dim.innerDimsTitle')}>
          {t('insp.dim.innerDimsPrefix')}{' '}{round
            ? `Ø${stats.baseW.toFixed(1)} × ${stats.height.toFixed(1)} mm`
            : `${stats.baseL.toFixed(1)} × ${stats.baseW.toFixed(1)} × ${stats.height.toFixed(1)} mm`}
        </p>
      )}
      <div className="space-y-1.5">
        <div className="flex items-center gap-2">
          <span className="w-12 shrink-0 text-[0.625rem] uppercase tracking-wide text-slate-500">{t('insp.dim.cotes')}</span>
          <div
            role="group"
            aria-label={t('insp.dim.cotesAria')}
            className="flex flex-1 rounded-lg border border-cad-border bg-slate-950/60 p-0.5"
          >
            {([
              { id: 'outer', text: t('insp.dim.outer'), title: t('insp.dim.outerTitle') },
              { id: 'inner', text: t('insp.dim.inner'), title: t('insp.dim.innerTitle') },
            ] as const).map(({ id, text, title }) => (
              <button
                key={id}
                type="button"
                title={title}
                aria-pressed={config.dimensionMode === id}
                onClick={() => onDimensionModeChange(id)}
                className={`flex-1 rounded-md px-1 py-1 text-[0.6875rem] font-semibold transition-colors duration-150 cursor-pointer ${
                  config.dimensionMode === id ? 'bg-sky-500 text-slate-950' : 'text-slate-500 hover:text-slate-200'
                }`}
              >
                {text}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-12 shrink-0 text-[0.625rem] uppercase tracking-wide text-slate-500">{t('insp.dim.shape')}</span>
          <div
            role="group"
            aria-label={t('insp.dim.shapeAria')}
            className="flex flex-1 rounded-lg border border-cad-border bg-slate-950/60 p-0.5"
          >
            {([
              { id: 'rect', text: t('insp.dim.shapeRect') },
              { id: 'square', text: t('insp.dim.shapeSquare') },
              { id: 'round', text: t('insp.dim.shapeRound') },
            ] as const).map(({ id, text }) => (
              <button
                key={id}
                type="button"
                aria-pressed={config.shape === id}
                onClick={() => onShapeChange(id)}
                className={`flex-1 rounded-md px-1 py-1 text-[0.6875rem] font-semibold transition-colors duration-150 cursor-pointer ${
                  config.shape === id ? 'bg-prusa-500 text-white' : 'text-slate-500 hover:text-slate-200'
                }`}
              >
                {text}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
