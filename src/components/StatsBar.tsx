import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { MeshStats, PrinterKey, PrinterSpec, ShapeType, getPrinterSpec } from '../lib/types';

interface StatsBarProps {
  printer: PrinterKey;
  customPrinters: PrinterSpec[];
  shape: ShapeType;
  stats: MeshStats;
}

export function StatsBar({ printer, customPrinters, shape, stats }: StatsBarProps) {
  const isRound = shape === 'round';
  const printerSpec = getPrinterSpec(printer, customPrinters);

  return (
    <div className="bg-cad-panel border-t border-cad-border px-4 py-3 z-20 shrink-0">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 sm:gap-5">
          <div>
            <div className="text-[10px] tracking-wide text-slate-400">Dimensions Base (Z=0)</div>
            <div className="text-xs sm:text-sm font-mono tabular-nums font-semibold text-white">
              {isRound
                ? `Ø ${stats.baseW.toFixed(1)} × ${stats.height.toFixed(1)} mm`
                : `${stats.baseW.toFixed(1)} × ${stats.baseL.toFixed(1)} × ${stats.height.toFixed(1)} mm`}
            </div>
          </div>

          <div className="h-7 w-px bg-cad-border hidden sm:block" />

          <div>
            <div className="text-[10px] tracking-wide text-prusa-400">
              Hors-tout Haut (Dépouille + Rebord)
            </div>
            <div className="text-xs sm:text-sm font-mono tabular-nums font-semibold text-prusa-400">
              {isRound && !stats.hasSpout
                ? `Ø ${stats.topW.toFixed(1)} × ${stats.height.toFixed(1)} mm`
                : `${stats.topW.toFixed(1)} × ${stats.topL.toFixed(1)} × ${stats.height.toFixed(1)} mm`}
            </div>
          </div>

          <div className="h-7 w-px bg-cad-border hidden sm:block" />

          <div
            className={`px-3 py-1.5 rounded-xl border text-xs font-medium flex items-center gap-2 ${
              stats.isCompatible
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-rose-500/15 border-rose-500/45 text-rose-300'
            }`}
          >
            {stats.isCompatible ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
            )}
            <span>
              {stats.isCompatible
                ? `Compatible plateau ${printerSpec.name} (${printerSpec.x}×${printerSpec.y} mm)`
                : `Dépassement du plateau sur ${stats.exceeds.join(', ')}`}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums">
          <div
            className="bg-cad-card border border-cad-border px-2.5 py-1.5 rounded-xl"
            title={`Capacité estimée totale (100 %) : ${stats.capacityMl.toFixed(1)} mL`}
          >
            <span className="text-slate-400">
              {stats.fillLevelPct < 100
                ? `Résine estimée (${stats.fillLevelPct}%) : `
                : 'Capacité estimée : '}
            </span>
            <span className="text-emerald-300 font-semibold">{stats.resinFillMl.toFixed(1)} mL</span>
          </div>
          <div className="bg-cad-card border border-cad-border px-2.5 py-1.5 rounded-xl">
            <span className="text-slate-400">Volume : </span>
            <span className="text-white font-semibold">{stats.volumeCm3.toFixed(1)} cm³</span>
          </div>
          <div className="bg-cad-card border border-cad-border px-2.5 py-1.5 rounded-xl hidden sm:block">
            <span className="text-slate-400">Triangles : </span>
            <span className="text-sky-300 font-semibold">
              {stats.triangleCount.toLocaleString('fr-FR')}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
