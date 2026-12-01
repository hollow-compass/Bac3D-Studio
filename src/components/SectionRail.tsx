import {
  Box,
  Layers3,
  Move3D,
  Scissors,
  Waves,
} from 'lucide-react';
import type { InspectorSection } from './InspectorPanel';

const ITEMS = [
  { id: 'shape', label: 'Forme & dimensions', Icon: Box },
  { id: 'walls', label: 'Parois & démoulage', Icon: Layers3 },
  { id: 'resin', label: 'Résine', Icon: Waves },
  { id: 'dividers', label: 'Compartiments', Icon: Move3D },
  { id: 'split', label: 'Découpe en deux pièces', Icon: Scissors },
] as const satisfies readonly { id: InspectorSection; label: string; Icon: typeof Box }[];

interface SectionRailProps {
  active: InspectorSection;
  onSelect: (section: InspectorSection) => void;
}

export const SECTION_LABELS: Record<InspectorSection, string> = {
  shape: 'Forme & dimensions',
  walls: 'Parois & démoulage',
  resin: 'Résine',
  dividers: 'Compartiments',
  split: 'Découpe en deux pièces',
};

export function SectionRail({ active, onSelect }: SectionRailProps) {
  return (
    <nav
      aria-label="Sections des réglages"
      className="w-14 shrink-0 flex flex-col items-center border-r border-cad-border py-2 max-md:w-full max-md:h-11 max-md:flex-row max-md:justify-center max-md:gap-0.5 max-md:border-r-0 max-md:border-b max-md:py-1"
    >
      <div className="w-full flex flex-col items-center gap-1 max-md:flex-row max-md:justify-center max-md:gap-0.5">
        {ITEMS.map(({ id, label, Icon }) => {
          const selected = active === id;
          return (
            <button
              key={id}
              type="button"
              title={label}
              aria-label={label}
              aria-current={selected ? 'page' : undefined}
              onClick={() => onSelect(id)}
              className={`relative w-10 h-10 rounded-lg flex items-center justify-center transition-colors duration-150 cursor-pointer max-md:h-9 max-md:w-11 ${
                selected
                  ? 'bg-prusa-500/15 text-prusa-400'
                  : 'text-slate-500 hover:bg-slate-800/80 hover:text-slate-200'
              }`}
            >
              {selected && (
                <span className="absolute left-0 top-2 bottom-2 w-0.5 rounded-r bg-prusa-500 max-md:hidden" />
              )}
              <Icon className="w-[18px] h-[18px]" strokeWidth={1.8} />
            </button>
          );
        })}
      </div>
      <div className="mt-auto h-8 max-md:hidden" aria-hidden="true" />
    </nav>
  );
}
