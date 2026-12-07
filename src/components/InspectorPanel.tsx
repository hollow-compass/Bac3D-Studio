import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import {
  BacConfig,
  DimensionMode,
  MeshStats,
  PresetKey,
  ShapeType,
} from '../lib/types';
import { DividersSection } from './inspector/DividersSection';
import { DimensionStrip } from './inspector/DimensionStrip';
import { PresetChips } from './inspector/PresetChips';
import { ResinSection } from './inspector/ResinSection';
import { ShapeSection } from './inspector/ShapeSection';
import { SplitSection } from './inspector/SplitSection';
import { WallsSection } from './inspector/WallsSection';
import { SectionRail, SECTION_LABELS } from './SectionRail';

export type NumericParamKey =
  | 'cornerRadius'
  | 'wallThickness'
  | 'bottomThickness'
  | 'bottomChamfer'
  | 'innerFillet'
  | 'draftAngle'
  | 'lipWidth'
  | 'lipHeight'
  | 'cols'
  | 'rows'
  | 'dividerHeightPct'
  | 'fillLevelPct';

export type InspectorSection = 'shape' | 'walls' | 'resin' | 'dividers' | 'split';

export interface SplitPanelState {
  enabled: boolean;
  axis: 'x' | 'y';
  position: number;
  effectivePosition: number;
  limit: number;
  keyClearance: number;
  separated: boolean;
  loading: boolean;
  error: string;
  notice: string | null;
  hasPreview: boolean;
  onToggle: (value: boolean) => void;
  onAxis: (axis: 'x' | 'y') => void;
  onPosition: (value: number) => void;
  onKeyClearance: (value: number) => void;
  onSeparated: (value: boolean) => void;
  onExport3MF: () => void;
  onExportZip: () => void;
}

export interface InspectorPanelProps {
  config: BacConfig;
  stats: MeshStats;
  onApplyPreset: (presetKey: PresetKey) => void;
  onDimensionModeChange: (mode: DimensionMode) => void;
  onShapeChange: (shape: ShapeType) => void;
  onDimensionChange: (axis: 'width' | 'length' | 'height', value: number) => void;
  onNumericParam: (key: NumericParamKey, value: number) => void;
  onToggleSpout: () => void;
  onToggleStackable: () => void;
  split: SplitPanelState;
}

export function InspectorPanel({
  config,
  stats,
  onApplyPreset,
  onDimensionModeChange,
  onShapeChange,
  onDimensionChange,
  onNumericParam,
  onToggleSpout,
  onToggleStackable,
  split,
}: InspectorPanelProps) {
  const [section, setSection] = useState<InspectorSection>('shape');
  const [sheetOpen, setSheetOpen] = useState(false);

  return (
    <aside
      className={`w-full md:w-[23.75rem] xl:w-[26.5rem] shrink-0 flex max-md:flex-col bg-cad-panel border-b md:border-b-0 md:border-r border-cad-border min-h-0 max-md:fixed max-md:inset-x-0 max-md:bottom-8 max-md:z-40 max-md:overflow-hidden max-md:rounded-t-2xl max-md:border max-md:border-b-0 max-md:shadow-2xl max-md:transition-[max-height] max-md:duration-200 ${
        sheetOpen ? 'max-md:max-h-[62vh]' : 'max-md:max-h-[4.25rem]'
      }`}
    >
      {/* Poignée de la feuille basse (mobile uniquement) */}
      <button
        type="button"
        onClick={() => setSheetOpen((open) => !open)}
        aria-expanded={sheetOpen}
        aria-label={sheetOpen ? 'Replier les réglages' : 'Déplier les réglages'}
        className="hidden max-md:flex h-6 w-full shrink-0 cursor-pointer items-center justify-between border-b border-cad-border/60 px-3"
      >
        <span className="text-[0.6875rem] uppercase tracking-wide text-slate-400">{SECTION_LABELS[section]}</span>
        {sheetOpen ? (
          <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
        ) : (
          <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
        )}
      </button>

      <SectionRail
        active={section}
        onSelect={(next) => {
          setSection(next);
          setSheetOpen(true);
        }}
      />
      <div className={`flex-1 min-w-0 flex flex-col min-h-0 ${sheetOpen ? '' : 'max-md:hidden'}`}>
        <div className="shrink-0 border-b border-cad-border">
          <PresetChips config={config} onApplyPreset={onApplyPreset} />
          <DimensionStrip
            config={config}
            stats={stats}
            onDimensionModeChange={onDimensionModeChange}
            onShapeChange={onShapeChange}
            onDimensionChange={onDimensionChange}
          />
        </div>
        <div className="overflow-y-auto min-h-0 flex-1 p-3 space-y-3">
          <div hidden={section !== 'shape'}>
            <ShapeSection
              config={config}
              stats={stats}
              onNumericParam={onNumericParam}
              onToggleSpout={onToggleSpout}
              onToggleStackable={onToggleStackable}
            />
          </div>
          <div hidden={section !== 'walls'}>
            <WallsSection config={config} onNumericParam={onNumericParam} />
          </div>
          <div hidden={section !== 'resin'}>
            <ResinSection
              config={config}
              stats={stats}
              onNumericParam={onNumericParam}
            />
          </div>
          <div hidden={section !== 'dividers'}>
            <DividersSection config={config} onNumericParam={onNumericParam} />
          </div>
          <div hidden={section !== 'split'}>
            <SplitSection split={split} />
          </div>
        </div>
      </div>
    </aside>
  );
}
