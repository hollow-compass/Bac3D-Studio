import { useEffect } from 'react';
import { History, X } from 'lucide-react';
import { APP_VERSION, CHANGELOG } from '../lib/types';
import { t } from '../lib/i18n';

interface ChangelogModalProps {
  open: boolean;
  onClose: () => void;
}

export function ChangelogModal({ open, onClose }: ChangelogModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="changelog-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4"
    >
      <div className="w-full max-w-2xl max-h-[82vh] flex flex-col rounded-2xl bg-cad-panel border border-cad-border shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-cad-border bg-cad-card/70">
          <div className="flex items-center gap-2.5">
            <History className="w-4 h-4 text-prusa-400 shrink-0" />
            <h2 id="changelog-modal-title" className="text-sm font-bold text-white">
              {t('ui.changelog.title')}
            </h2>
            <span className="text-[0.75rem] font-mono px-2 py-0.5 rounded-md bg-prusa-500/15 border border-prusa-500/35 text-prusa-400">
              v{APP_VERSION}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('ui.changelog.closeAria')}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {CHANGELOG.map((entry) => (
            <section
              key={entry.version}
              className="rounded-xl bg-cad-card/85 border border-cad-border p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-cad-border/70">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-mono font-bold text-white">v{entry.version}</span>
                  {entry.tag && (
                    <span className="text-[0.6875rem] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-300">
                      {entry.tag === 'Actuelle' ? t('ui.changelog.current') : entry.tag}
                    </span>
                  )}
                </div>
                <span className="text-[0.75rem] font-mono text-slate-400">{entry.date}</span>
              </div>

              <div className="space-y-3">
                {entry.sections.map((sec) => (
                  <div key={sec.title} className="space-y-1.5">
                    <h3 className="text-[0.75rem] font-semibold tracking-wide text-sky-300">
                      {sec.title}
                    </h3>
                    <ul className="space-y-1.5 text-xs leading-relaxed text-slate-300">
                      {sec.items.map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <span className="text-prusa-400 mt-0.5 shrink-0">•</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>

        <div className="flex items-center justify-between px-5 py-3 border-t border-cad-border bg-cad-card/50">
          <span className="text-[0.75rem] font-mono text-slate-400">
            {t('ui.changelog.footer')}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-cad-border text-xs font-semibold text-white transition-colors cursor-pointer"
          >
            {t('common.close')}
          </button>
        </div>
      </div>
    </div>
  );
}
