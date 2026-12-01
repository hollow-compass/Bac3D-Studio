import { LucideIcon } from 'lucide-react';

interface SectionHeaderProps {
  title: string;
  summary: string;
  Icon: LucideIcon;
}

export function SectionHeader({ title, summary, Icon }: SectionHeaderProps) {
  return (
    <div className="flex items-center justify-between gap-2">
      <h2 className="min-w-0 flex items-center gap-2 text-sm font-semibold text-slate-100">
        <Icon className="w-4 h-4 shrink-0 text-sky-400" strokeWidth={1.8} />
        <span className="truncate">{title}</span>
      </h2>
      <span className="shrink-0 rounded-full border border-cad-border bg-slate-900/70 px-2 py-0.5 font-mono text-[0.6875rem] tabular-nums text-slate-400">
        {summary}
      </span>
    </div>
  );
}
