import { useState } from 'react';
import { ChevronDown, ChevronUp, SlidersHorizontal } from 'lucide-react';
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
import { SectionTabs, SECTION_LABEL_KEYS } from './SectionTabs';
import { t } from '../lib/i18n';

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
      className={`w-full md:w-[23.75rem] xl:w-[26.5rem] shrink-0 flex flex-col bg-cad-panel border-b md:border-b-0 md:border-r border-cad-border min-h-0 max-md:fixed max-md:inset-x-0 max-md:bottom-8 max-md:z-40 max-md:overflow-hidden max-md:rounded-t-2xl max-md:border max-md:border-b-0 max-md:shadow-2xl max-md:transition-[max-height] max-md:duration-200 ${
        sheetOpen ? 'max-md:max-h-[62vh]' : 'max-md:max-h-[5.5rem]'
      }`}
    >
      {/* Poignée de la feuille basse (mobile uniquement) */}
      <button
        type="button"
        onClick={() => setSheetOpen((open) => !open)}
        aria-expanded={sheetOpen}
        aria-label={sheetOpen ? t('ui.inspector.sheetCollapse') : t('ui.inspector.sheetExpand')}
        className="hidden max-md:flex h-6 w-full shrink-0 cursor-pointer items-center justify-between border-b border-cad-border/60 px-3"
      >
        <span className="text-[0.6875rem] uppercase tracking-wide text-slate-400">{t(SECTION_LABEL_KEYS[section])}</span>
        {sheetOpen ? (
          <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
        ) : (
          <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
        )}
      </button>

      <div className="flex min-h-0 flex-1 flex-col">
        <div className={`shrink-0 ${sheetOpen ? '' : 'max-md:hidden'}`}>
          <div className="hidden md:flex items-center gap-2 border-b border-cad-border px-3 py-2">
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden="true" />
            <h2 className="text-[0.6875rem] font-semibold uppercase tracking-wide text-slate-300">
              {t('ui.inspector.title')}
            </h2>
          </div>
          <PresetChips config={config} onApplyPreset={onApplyPreset} />
          <DimensionStrip
            config={config}
            stats={stats}
            onDimensionModeChange={onDimensionModeChange}
            onShapeChange={onShapeChange}
            onDimensionChange={onDimensionChange}
          />
        </div>

        <SectionTabs
          active={section}
          onSelect={(next) => {
            setSection(next);
            setSheetOpen(true);
          }}
        />

        <div className={`min-h-0 flex-1 space-y-3 overflow-y-auto p-3 ${sheetOpen ? '' : 'max-md:hidden'}`}>
          <div
            id="panel-shape"
            role="tabpanel"
            aria-labelledby="tab-shape"
            tabIndex={0}
            hidden={section !== 'shape'}
            className="focus-visible:outline-none"
          >
            <ShapeSection
              config={config}
              stats={stats}
              onNumericParam={onNumericParam}
              onToggleSpout={onToggleSpout}
              onToggleStackable={onToggleStackable}
            />
          </div>
          <div
            id="panel-walls"
            role="tabpanel"
            aria-labelledby="tab-walls"
            tabIndex={0}
            hidden={section !== 'walls'}
            className="focus-visible:outline-none"
          >
            <WallsSection config={config} onNumericParam={onNumericParam} />
          </div>
          <div
            id="panel-resin"
            role="tabpanel"
            aria-labelledby="tab-resin"
            tabIndex={0}
            hidden={section !== 'resin'}
            className="focus-visible:outline-none"
          >
            <ResinSection
              config={config}
              stats={stats}
              onNumericParam={onNumericParam}
            />
          </div>
          <div
            id="panel-dividers"
            role="tabpanel"
            aria-labelledby="tab-dividers"
            tabIndex={0}
            hidden={section !== 'dividers'}
            className="focus-visible:outline-none"
          >
            <DividersSection config={config} onNumericParam={onNumericParam} />
          </div>
          <div
            id="panel-split"
            role="tabpanel"
            aria-labelledby="tab-split"
            tabIndex={0}
            hidden={section !== 'split'}
            className="focus-visible:outline-none"
          >
            <SplitSection split={split} />
          </div>
        </div>
      </div>
    </aside>
  );
}
