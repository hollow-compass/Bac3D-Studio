import { useRef, type KeyboardEvent } from 'react';
import {
  Box,
  Layers3,
  Move3D,
  Scissors,
  Waves,
} from 'lucide-react';
import type { I18nKey } from '../lib/i18n';
import { t } from '../lib/i18n';
import type { InspectorSection } from './InspectorPanel';

const ITEMS = [
  { id: 'shape', labelKey: 'ui.tabs.shape', shortKey: 'ui.tabs.shapeShort', Icon: Box },
  { id: 'walls', labelKey: 'ui.tabs.walls', shortKey: 'ui.tabs.wallsShort', Icon: Layers3 },
  { id: 'resin', labelKey: 'ui.tabs.resin', shortKey: 'ui.tabs.resinShort', Icon: Waves },
  { id: 'dividers', labelKey: 'ui.tabs.dividers', shortKey: 'ui.tabs.dividersShort', Icon: Move3D },
  { id: 'split', labelKey: 'ui.tabs.split', shortKey: 'ui.tabs.splitShort', Icon: Scissors },
] as const satisfies readonly { id: InspectorSection; labelKey: I18nKey; shortKey: I18nKey; Icon: typeof Box }[];

interface SectionTabsProps {
  active: InspectorSection;
  onSelect: (section: InspectorSection) => void;
}

export const SECTION_LABEL_KEYS: Record<InspectorSection, I18nKey> = {
  shape: 'ui.tabs.shape',
  walls: 'ui.tabs.walls',
  resin: 'ui.tabs.resin',
  dividers: 'ui.tabs.dividersPanel',
  split: 'ui.tabs.split',
};

export function SectionTabs({ active, onSelect }: SectionTabsProps) {
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = ITEMS.findIndex((item) => item.id === active);
    let next = index;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % ITEMS.length;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index - 1 + ITEMS.length) % ITEMS.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = ITEMS.length - 1;
    else return;
    event.preventDefault();
    onSelect(ITEMS[next].id);
    buttons.current[next]?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label={t('ui.tabs.sectionsAria')}
      onKeyDown={handleKeyDown}
      className="flex shrink-0 gap-1 overflow-x-auto border-b border-cad-border px-2 py-1.5"
    >
      {ITEMS.map(({ id, labelKey, shortKey, Icon }, index) => {
        const selected = active === id;
        return (
          <button
            key={id}
            ref={(node) => {
              buttons.current[index] = node;
            }}
            type="button"
            role="tab"
            id={`tab-${id}`}
            aria-selected={selected}
            aria-controls={`panel-${id}`}
            tabIndex={selected ? 0 : -1}
            title={t(labelKey)}
            onClick={() => onSelect(id)}
            className={`flex min-w-0 flex-1 flex-col items-center gap-1 rounded-lg border px-1 py-1.5 text-[0.6875rem] font-semibold leading-none transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prusa-500/60 ${
              selected
                ? 'border-prusa-500/50 bg-prusa-500/15 text-prusa-300'
                : 'border-transparent text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
            <span className="w-full truncate text-center">{t(shortKey)}</span>
          </button>
        );
      })}
    </div>
  );
}
