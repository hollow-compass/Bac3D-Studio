import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import { useEffect } from 'react';
import { t } from '../lib/i18n';

export type PreflightLevel = 'ok' | 'warn' | 'block';

export interface PreflightItem {
  label: string;
  detail: string;
  level: PreflightLevel;
}

export interface ExportDialogProps {
  open: boolean;
  title: string;
  subtitle?: string;
  items: PreflightItem[];
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

const LEVEL_STYLE: Record<PreflightLevel, { icon: typeof CheckCircle2; box: string; text: string }> = {
  ok: { icon: CheckCircle2, box: 'border-emerald-500/30 bg-emerald-500/10', text: 'text-emerald-300' },
  warn: { icon: AlertTriangle, box: 'border-amber-500/35 bg-amber-500/10', text: 'text-amber-300' },
  block: { icon: ShieldAlert, box: 'border-rose-500/40 bg-rose-500/10', text: 'text-rose-300' },
};

export function ExportDialog({
  open,
  title,
  subtitle,
  items,
  confirmLabel,
  onConfirm,
  onCancel,
}: ExportDialogProps) {
  const blocked = items.some((item) => item.level === 'block');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4" role="presentation">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-dialog-title"
        className="w-full max-w-md rounded-2xl border border-cad-border bg-cad-panel shadow-2xl"
      >
        <header className="border-b border-cad-border px-5 py-4">
          <h2 id="export-dialog-title" className="text-sm font-semibold text-white">
            {title}
          </h2>
          {subtitle && <p className="mt-1 text-[0.75rem] leading-relaxed text-slate-400">{subtitle}</p>}
        </header>

        <ul className="space-y-2 px-5 py-4">
          {items.map((item) => {
            const { icon: Icon, box, text } = LEVEL_STYLE[item.level];
            return (
              <li key={item.label} className={`flex items-start gap-2.5 rounded-xl border px-3 py-2 ${box}`}>
                <Icon className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${text}`} />
                <div className="min-w-0">
                  <div className={`text-[0.75rem] font-semibold ${text}`}>{item.label}</div>
                  <div className="mt-0.5 break-words font-mono text-[0.71875rem] leading-relaxed text-slate-400">
                    {item.detail}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        <footer className="flex items-center justify-end gap-2 border-t border-cad-border px-5 py-3">
          <button
            type="button"
            onClick={onCancel}
            className="cursor-pointer rounded-lg px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800"
          >
            {blocked ? t('common.close') : t('common.cancel')}
          </button>
          {!blocked && (
            <button
              type="button"
              onClick={onConfirm}
              className="cursor-pointer rounded-lg bg-prusa-500 px-3.5 py-2 text-xs font-semibold text-white shadow-lg shadow-prusa-500/25 transition-colors hover:bg-prusa-600"
            >
              {confirmLabel}
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}
