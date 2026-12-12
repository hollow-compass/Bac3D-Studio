import { AlertTriangle, CheckCircle2, Circle, LoaderCircle } from 'lucide-react';
import { MeshStats, PrinterKey, PrinterSpec, ShapeType, getPrinterSpec } from '../lib/types';
import { locale, t } from '../lib/i18n';

export interface StatusBarProps {
  printer: PrinterKey;
  customPrinters: PrinterSpec[];
  shape: ShapeType;
  stats: MeshStats;
  saveState: 'saved' | 'saving';
}

export function StatusBar({ printer, customPrinters, shape, stats, saveState }: StatusBarProps) {
  const printerSpec = getPrinterSpec(printer, customPrinters);
  const isRound = shape === 'round';
  const baseDims = isRound
    ? `Ø${stats.baseW.toFixed(1)} × ${stats.height.toFixed(1)}`
    : `${stats.baseW.toFixed(1)} × ${stats.baseL.toFixed(1)} × ${stats.height.toFixed(1)}`;
  const topDims = isRound && !stats.hasSpout
    ? `Ø${stats.topW.toFixed(1)} × ${stats.height.toFixed(1)}`
    : `${stats.topW.toFixed(1)} × ${stats.topL.toFixed(1)} × ${stats.height.toFixed(1)}`;
  const margins = [
    { axis: 'X', available: printerSpec.x, used: stats.topW },
    { axis: 'Y', available: printerSpec.y, used: stats.topL },
    { axis: 'Z', available: printerSpec.z, used: stats.height },
  ];
  const minimumMargin = Math.min(...margins.map(({ available, used }) => available - used));
  const closeToLimit = margins.some(({ available, used }) => available - used < available * 0.1);
  const fit = stats.exceeds.length > 0 ? 'over' : closeToLimit ? 'tight' : 'ok';
  const fitTitle = stats.exceeds.length > 0
    ? t('ui.status.overTitle', {
        axes: stats.exceeds.join(', '),
        printer: printerSpec.name,
        x: printerSpec.x,
        y: printerSpec.y,
        z: printerSpec.z,
      })
    : t('ui.status.fitTitle', {
        printer: printerSpec.name,
        x: printerSpec.x,
        y: printerSpec.y,
        z: printerSpec.z,
        mx: (printerSpec.x - stats.topW).toFixed(1),
        my: (printerSpec.y - stats.topL).toFixed(1),
        mz: (printerSpec.z - stats.height).toFixed(1),
      });
  const marginPercent = Math.max(0, Math.min(100, (minimumMargin / Math.max(1, Math.min(printerSpec.x, printerSpec.y, printerSpec.z))) * 100));
  const overAxes = stats.exceeds.map((item) => item.trim().charAt(0)).join(', ');
  const statusCopy = fit === 'over'
    ? t('ui.status.over', { axes: overAxes })
    : fit === 'tight'
      ? t('ui.status.tight', { margin: minimumMargin.toFixed(1) })
      : t('ui.status.fits', { printer: printerSpec.name, margin: minimumMargin.toFixed(1) });
  const statusStyle = fit === 'over'
    ? 'border-rose-500/40 bg-rose-500/10 text-rose-300'
    : fit === 'tight'
      ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
      : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300';

  return (
    <div className="bg-cad-panel border-t border-cad-border px-4 h-8 flex items-center gap-3 font-mono text-[0.71875rem] tabular-nums overflow-hidden shrink-0 whitespace-nowrap">
      <Metric label={t('ui.status.base')} value={`${baseDims} mm`} title={t('ui.status.baseTitle', { dims: baseDims })} className="max-md:hidden" />
      <Divider className="max-md:hidden" />
      <Metric label={t('ui.status.top')} value={`${topDims} mm`} tone="text-prusa-400" title={t('ui.status.topTitle', { dims: topDims })} className="max-md:hidden" />
      <Divider className="max-md:hidden" />
      <Metric
        label={stats.fillLevelPct < 100 ? t('ui.status.resinPct', { pct: stats.fillLevelPct }) : t('ui.status.resin')}
        value={`${stats.resinFillMl.toFixed(1)} mL`}
        tone="text-emerald-300"
        title={t('ui.status.resinTitle', {
          capacity: stats.capacityMl.toFixed(1),
          pct: stats.fillLevelPct,
          fill: stats.resinFillMl.toFixed(1),
        })}
      />
      <Divider />
      <Metric label={t('ui.status.volume')} value={`${stats.volumeCm3.toFixed(1)} cm³`} title={t('ui.status.volumeTitle', { volume: stats.volumeCm3.toFixed(1) })} className="hidden xl:block" />
      <Divider className="hidden xl:block" />
      <Metric
        label={t('ui.status.triangles')}
        value={stats.triangleCount.toLocaleString(locale())}
        tone="text-sky-300"
        title={t(stats.triangleCount > 1 ? 'ui.status.trianglesMany' : 'ui.status.trianglesOne', { n: stats.triangleCount.toLocaleString(locale()) })}
        className="hidden 2xl:block"
      />
      <div className="min-w-0 flex-1" />
      <div
        title={fitTitle}
        className={`relative flex h-[1.4375rem] max-w-[17.1875rem] shrink-0 items-center gap-1.5 overflow-hidden rounded-md border px-2 max-md:max-w-[12.5rem] ${statusStyle}`}
      >
        {fit === 'over' ? <AlertTriangle className="h-3 w-3 shrink-0" /> : <CheckCircle2 className="h-3 w-3 shrink-0" />}
        <span className="truncate">{statusCopy}</span>
        {fit !== 'over' && (
          <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-slate-800/80">
            <span className={`block h-full ${fit === 'tight' ? 'bg-amber-400' : 'bg-emerald-400'}`} style={{ width: `${marginPercent}%` }} />
          </span>
        )}
      </div>
      <div className="ml-1 flex shrink-0 items-center gap-1.5 border-l border-cad-border pl-3 text-slate-400 max-md:hidden" title={saveState === 'saved' ? t('ui.status.savedTitle') : t('ui.status.savingTitle')}>
        {saveState === 'saving'
          ? <LoaderCircle className="h-3 w-3 animate-spin text-sky-400" />
          : <Circle className="h-2 w-2 fill-emerald-400 text-emerald-400" />}
        <span className="hidden xl:inline">{saveState === 'saved' ? t('ui.status.saved') : t('ui.status.saving')}</span>
      </div>
    </div>
  );
}

function Metric({ label, value, title, tone = 'text-slate-100', className = '' }: { label: string; value: string; title: string; tone?: string; className?: string }) {
  return (
    <div className={`min-w-0 shrink-0 ${className}`} title={title}>
      <span className="text-slate-500">{label} </span>
      <span className={`font-semibold ${tone}`}>{value}</span>
    </div>
  );
}

function Divider({ className = '' }: { className?: string }) {
  return <span aria-hidden="true" className={`h-3.5 w-px shrink-0 bg-cad-border ${className}`} />;
}
