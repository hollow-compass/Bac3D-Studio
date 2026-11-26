import { BookOpen } from 'lucide-react';
import { ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  BacConfig,
  DimensionMode,
  MeshStats,
  PARAM_LIMITS,
  PRESET_META,
  PresetKey,
  ShapeType,
} from '../lib/types';
import { SLIDER_COMMIT_DELAY_MS, ParamSlider } from './ParamSlider';
import { createCoalescedCommit } from './NumericInput';

const WALL_QUICK_VALUES = [1.2, 1.6, 2.0, 2.2, 3.0] as const;
const FILL_QUICK_VALUES = [50, 75, 85, 100] as const;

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

interface InspectorPanelProps {
  config: BacConfig;
  stats: MeshStats;
  onApplyPreset: (presetKey: PresetKey) => void;
  onDimensionModeChange: (mode: DimensionMode) => void;
  onShapeChange: (shape: ShapeType) => void;
  onDimensionChange: (axis: 'width' | 'length' | 'height', value: number) => void;
  onNumericParam: (key: NumericParamKey, value: number) => void;
  onToggleSpout: () => void;
  onToggleStackable: () => void;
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
}: InspectorPanelProps) {
  const isRound = config.shape === 'round';
  const isSquare = config.shape === 'square';
  const isInnerMode = config.dimensionMode === 'inner';
  const hasDividers = !isRound && (config.cols > 1 || config.rows > 1);

  // --- Curseurs bruts (niveau de coulée, colonnes, rangées, hauteur des cloisons) ----------
  // Même mécanique que ParamSlider : `draft` suit le curseur immédiatement, seule la
  // propagation vers l'App est coalescée (90 ms, flush au relâchement / au clavier).
  const onNumericParamRef = useRef(onNumericParam);
  onNumericParamRef.current = onNumericParam;

  const [fillDraft, setFillDraft] = useState<number>(config.fillLevelPct);
  const fillDraggingRef = useRef(false);
  const fillCommits = useMemo(
    () =>
      createCoalescedCommit(SLIDER_COMMIT_DELAY_MS, (next) =>
        onNumericParamRef.current('fillLevelPct', next),
      ),
    [],
  );
  useEffect(() => {
    if (fillDraggingRef.current) return;
    fillCommits.cancel();
    setFillDraft(config.fillLevelPct);
  }, [config.fillLevelPct, fillCommits]);

  const [colsDraft, setColsDraft] = useState<number>(config.cols);
  const colsDraggingRef = useRef(false);
  const colsCommits = useMemo(
    () =>
      createCoalescedCommit(SLIDER_COMMIT_DELAY_MS, (next) => onNumericParamRef.current('cols', next)),
    [],
  );
  useEffect(() => {
    if (colsDraggingRef.current) return;
    colsCommits.cancel();
    setColsDraft(config.cols);
  }, [config.cols, colsCommits]);

  const [rowsDraft, setRowsDraft] = useState<number>(config.rows);
  const rowsDraggingRef = useRef(false);
  const rowsCommits = useMemo(
    () =>
      createCoalescedCommit(SLIDER_COMMIT_DELAY_MS, (next) => onNumericParamRef.current('rows', next)),
    [],
  );
  useEffect(() => {
    if (rowsDraggingRef.current) return;
    rowsCommits.cancel();
    setRowsDraft(config.rows);
  }, [config.rows, rowsCommits]);

  const [divHeightDraft, setDivHeightDraft] = useState<number>(config.dividerHeightPct);
  const divHeightDraggingRef = useRef(false);
  const divHeightCommits = useMemo(
    () =>
      createCoalescedCommit(SLIDER_COMMIT_DELAY_MS, (next) =>
        onNumericParamRef.current('dividerHeightPct', next),
      ),
    [],
  );
  useEffect(() => {
    if (divHeightDraggingRef.current) return;
    divHeightCommits.cancel();
    setDivHeightDraft(config.dividerHeightPct);
  }, [config.dividerHeightPct, divHeightCommits]);

  // Au démontage : on abandonne les commits en attente (cf. ParamSlider).
  useEffect(
    () => () => {
      fillCommits.cancel();
      colsCommits.cancel();
      rowsCommits.cancel();
      divHeightCommits.cancel();
    },
    [fillCommits, colsCommits, rowsCommits, divHeightCommits],
  );

  const handleFillChange = (e: ChangeEvent<HTMLInputElement>) => {
    const parsed = parseInt(e.target.value, 10);
    if (Number.isNaN(parsed)) return;
    setFillDraft(parsed);
    fillCommits.schedule(parsed);
  };
  const endFillDrag = () => {
    fillDraggingRef.current = false;
    fillCommits.flush();
  };

  const handleColsChange = (e: ChangeEvent<HTMLInputElement>) => {
    const parsed = parseInt(e.target.value, 10);
    if (Number.isNaN(parsed)) return;
    setColsDraft(parsed);
    colsCommits.schedule(parsed);
  };
  const endColsDrag = () => {
    colsDraggingRef.current = false;
    colsCommits.flush();
  };

  const handleRowsChange = (e: ChangeEvent<HTMLInputElement>) => {
    const parsed = parseInt(e.target.value, 10);
    if (Number.isNaN(parsed)) return;
    setRowsDraft(parsed);
    rowsCommits.schedule(parsed);
  };
  const endRowsDrag = () => {
    rowsDraggingRef.current = false;
    rowsCommits.flush();
  };

  const handleDivHeightChange = (e: ChangeEvent<HTMLInputElement>) => {
    const parsed = parseInt(e.target.value, 10);
    if (Number.isNaN(parsed)) return;
    setDivHeightDraft(parsed);
    divHeightCommits.schedule(parsed);
  };
  const endDivHeightDrag = () => {
    divHeightDraggingRef.current = false;
    divHeightCommits.flush();
  };

  // Les libellés suivent la valeur LOCALE (draft) pour rester synchrones avec le curseur.
  const totalCases = isRound ? 1 : colsDraft * rowsDraft;

  return (
    <aside className="w-full lg:w-[395px] xl:w-[415px] bg-cad-panel border-b lg:border-b-0 lg:border-r border-cad-border lg:overflow-y-auto p-4 space-y-4 shrink-0">
      {/* 1. Préréglages rapides */}
      <section className="bg-cad-card/85 border border-cad-border rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold tracking-wide text-slate-200">Préréglages rapides</h2>
          <span className="text-[11px] font-mono text-slate-400">1 clic</span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(PRESET_META) as PresetKey[]).map((key) => {
            const active = config.activePreset === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onApplyPreset(key)}
                className={`text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                  active
                    ? 'border-prusa-500 bg-prusa-500/15'
                    : 'border-cad-border bg-slate-900/60 hover:border-slate-600'
                }`}
              >
                <div className={`text-xs font-semibold leading-snug ${active ? 'text-white' : 'text-slate-200'}`}>
                  {PRESET_META[key].title}
                </div>
                <div
                  className={`text-[10px] font-mono tabular-nums mt-0.5 ${
                    active ? 'text-prusa-400' : 'text-slate-400'
                  }`}
                >
                  {PRESET_META[key].subtitle}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Guide rapide */}
      <section className="bg-cad-card/85 border border-cad-border rounded-xl p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold tracking-wide text-slate-200 flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span>Guide rapide</span>
          </h2>
          <span className="text-[11px] font-mono text-slate-400">Export &amp; Résine</span>
        </div>

        <ul className="space-y-2 text-[11px] leading-relaxed text-slate-300">
          <li className="flex items-start gap-2">
            <span className="text-prusa-400 font-mono font-semibold shrink-0">01</span>
            <span>
              <strong className="text-slate-100">Exportation :</strong> préférez{' '}
              <span className="font-mono text-sky-300">.3MF</span> (centré plateau PrusaSlicer) ou{' '}
              <span className="font-mono text-sky-300">.STL</span> étanche, avec 4+ périmètres ou
              remplissage 100 %.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-emerald-400 font-mono font-semibold shrink-0">02</span>
            <span>
              <strong className="text-slate-100">Démoulage résine :</strong> utilisez du{' '}
              <span className="text-slate-100 font-medium">PP</span> anti-adhérent, une dépouille{' '}
              <span className="font-mono text-emerald-300">≥ 5°</span> et un rebord supérieur pour
              décoller sans effort.
            </span>
          </li>
        </ul>
      </section>

      {/* 3. Géométrie & Dimensions */}
      <section className="bg-cad-card/85 border border-cad-border rounded-xl p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-semibold tracking-wide text-slate-200">
            Géométrie &amp; Dimensions (mm)
          </h2>
          <div className="flex items-center gap-0.5 bg-slate-900/85 p-0.5 rounded-lg border border-cad-border">
            {(
              [
                { id: 'outer', label: 'Ext.' },
                { id: 'inner', label: 'Int.' },
              ] as const
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => onDimensionModeChange(mode.id)}
                title={
                  mode.id === 'inner'
                    ? 'Cotes intérieures utiles (pièce coulée)'
                    : 'Cotes extérieures à la base'
                }
                className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                  config.dimensionMode === mode.id
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>
        </div>

        {isInnerMode && (
          <p className="text-[11px] font-mono tabular-nums text-sky-300/90">
            Cotes utiles intérieures · Base ext. :{' '}
            {isRound
              ? `Ø${stats.baseW.toFixed(1)}×${stats.height.toFixed(1)} mm`
              : `${stats.baseW.toFixed(1)}×${stats.baseL.toFixed(1)}×${stats.height.toFixed(1)} mm`}
          </p>
        )}

        <div className="grid grid-cols-3 gap-1.5 bg-slate-900/80 p-1 rounded-lg border border-cad-border">
          {(
            [
              { id: 'rect', label: 'Rectangulaire' },
              { id: 'square', label: 'Carré' },
              { id: 'round', label: 'Rond (Ø)' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onShapeChange(item.id)}
              className={`py-1.5 px-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                config.shape === item.id
                  ? 'bg-prusa-500 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <ParamSlider
          id="input-width"
          label={
            isRound
              ? isInnerMode
                ? 'Diamètre int. (Ø)'
                : 'Diamètre base (Ø)'
              : isInnerMode
                ? 'Largeur int. (X)'
                : 'Largeur base (X)'
          }
          value={config.width}
          min={PARAM_LIMITS.width.min}
          max={PARAM_LIMITS.width.max}
          step={1}
          onChange={(v) => onDimensionChange('width', v)}
        />

        {!isRound && (
          <ParamSlider
            id="input-length"
            label={
              <>
                <span>{isInnerMode ? 'Longueur int. (Y)' : 'Longueur base (Y)'}</span>
                {isSquare && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 font-mono">
                    = X
                  </span>
                )}
              </>
            }
            value={config.length}
            min={PARAM_LIMITS.length.min}
            max={PARAM_LIMITS.length.max}
            step={1}
            disabled={isSquare}
            onChange={(v) => onDimensionChange('length', v)}
          />
        )}

        <ParamSlider
          id="input-height"
          label={isInnerMode ? 'Hauteur utile (Z)' : 'Hauteur totale (Z)'}
          value={config.height}
          min={PARAM_LIMITS.height.min}
          max={PARAM_LIMITS.height.max}
          step={1}
          onChange={(v) => onDimensionChange('height', v)}
        />

        <ParamSlider
          id="input-radius"
          label="Rayon des coins"
          value={config.cornerRadius}
          min={PARAM_LIMITS.cornerRadius.min}
          max={PARAM_LIMITS.cornerRadius.max}
          step={0.5}
          disabled={isRound}
          dimmed={isRound}
          onChange={(v) => onNumericParam('cornerRadius', v)}
        />

        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-cad-border/70">
          <button
            type="button"
            disabled={!isRound}
            onClick={onToggleSpout}
            title={
              config.hasSpout && isRound && !stats.hasSpout
                ? 'Hauteur utile insuffisante (≥ 8 mm requis pour le bec verseur)'
                : 'Ajoute un bec verseur lisse en mode Rond'
            }
            className={`px-2.5 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
              stats.hasSpout
                ? 'border-sky-400/60 bg-sky-500/20 text-sky-200'
                : config.hasSpout && isRound
                  ? 'border-amber-400/60 bg-amber-500/15 text-amber-200'
                  : 'border-cad-border bg-slate-900/70 text-slate-300 hover:border-slate-600'
            }`}
          >
            {stats.hasSpout
              ? 'Bec verseur · Actif'
              : config.hasSpout && isRound
                ? 'Bec (H min.)'
                : 'Bec verseur'}
          </button>

          <button
            type="button"
            onClick={onToggleStackable}
            title={
              config.stackable && !stats.stackable
                ? 'Dimensions insuffisantes pour un épaulement 45° sans supports'
                : 'Épaulement 45° sans supports (met dépouille et rebord à 0)'
            }
            className={`px-2.5 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
              stats.stackable
                ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                : config.stackable
                  ? 'border-amber-400/60 bg-amber-500/15 text-amber-200'
                  : 'border-cad-border bg-slate-900/70 text-slate-300 hover:border-slate-600'
            }`}
          >
            {stats.stackable
              ? 'Empilable · Actif'
              : config.stackable
                ? 'Empilable (taille min.)'
                : 'Empilable'}
          </button>
        </div>
      </section>

      {/* 4. Parois, Démoulage & Résine Époxy */}
      <section className="bg-cad-card/85 border border-cad-border rounded-xl p-4 space-y-3.5">
        <h2 className="text-xs font-semibold tracking-wide text-slate-200">
          Parois, Démoulage &amp; Résine Époxy
        </h2>

        <ParamSlider
          id="input-wall"
          label="Épaisseur des parois"
          value={config.wallThickness}
          min={PARAM_LIMITS.wallThickness.min}
          max={PARAM_LIMITS.wallThickness.max}
          step={0.1}
          onChange={(v) => onNumericParam('wallThickness', v)}
          footer={
            <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
              <span className="text-[11px] text-slate-400 mr-1">Raccourcis :</span>
              {WALL_QUICK_VALUES.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => onNumericParam('wallThickness', val)}
                  className={`px-2 py-0.5 rounded-md bg-slate-900 hover:bg-slate-800 border border-cad-border font-mono text-[11px] cursor-pointer ${
                    Math.abs(config.wallThickness - val) < 0.01
                      ? 'text-prusa-400 border-prusa-500/60'
                      : 'text-slate-300'
                  }`}
                >
                  {val.toFixed(1)}
                </button>
              ))}
            </div>
          }
        />

        <ParamSlider
          id="input-bottom"
          label="Épaisseur du fond"
          value={config.bottomThickness}
          min={PARAM_LIMITS.bottomThickness.min}
          max={PARAM_LIMITS.bottomThickness.max}
          step={0.1}
          onChange={(v) => onNumericParam('bottomThickness', v)}
        />

        <ParamSlider
          id="input-chamfer"
          label="Chanfrein inférieur (1re couche)"
          value={config.bottomChamfer}
          min={PARAM_LIMITS.bottomChamfer.min}
          max={PARAM_LIMITS.bottomChamfer.max}
          step={0.1}
          onChange={(v) => onNumericParam('bottomChamfer', v)}
        />

        <ParamSlider
          id="input-fillet"
          label="Congé intérieur fond (arrondi)"
          value={config.innerFillet}
          min={PARAM_LIMITS.innerFillet.min}
          max={PARAM_LIMITS.innerFillet.max}
          step={0.5}
          inputTextClassName="text-sky-300"
          onChange={(v) => onNumericParam('innerFillet', v)}
        />

        <ParamSlider
          id="input-draft"
          label="Angle de dépouille (démoulage)"
          value={config.draftAngle}
          min={PARAM_LIMITS.draftAngle.min}
          max={PARAM_LIMITS.draftAngle.max}
          step={0.5}
          unit="°"
          dividerTop
          labelClassName="text-slate-200 font-semibold"
          inputTextClassName="text-emerald-300"
          onChange={(v) => onNumericParam('draftAngle', v)}
        />

        <div className="space-y-2.5 pt-2 border-t border-cad-border/70">
          <ParamSlider
            id="input-lip-width"
            label="Largeur rebord supérieur"
            value={config.lipWidth}
            min={PARAM_LIMITS.lipWidth.min}
            max={PARAM_LIMITS.lipWidth.max}
            step={0.5}
            onChange={(v) => onNumericParam('lipWidth', v)}
          />

          <ParamSlider
            id="input-lip-height"
            label="Épaisseur du rebord"
            value={config.lipHeight}
            min={PARAM_LIMITS.lipHeight.min}
            max={PARAM_LIMITS.lipHeight.max}
            step={0.1}
            disabled={config.lipWidth <= 0}
            dimmed={config.lipWidth <= 0}
            onChange={(v) => onNumericParam('lipHeight', v)}
          />
        </div>

        {/* Niveau de coulée & Calculateur mL */}
        <div className="space-y-2 pt-2.5 border-t border-cad-border/70">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="range-fill-level" className="text-slate-200 font-semibold">
              Niveau de coulée résine
            </label>
            <span className="font-mono tabular-nums text-emerald-300 font-semibold">
              {fillDraft} % · {stats.resinFillMl.toFixed(1)} mL
            </span>
          </div>
          <input
            id="range-fill-level"
            type="range"
            min={PARAM_LIMITS.fillLevelPct.min}
            max={PARAM_LIMITS.fillLevelPct.max}
            step={5}
            value={fillDraft}
            onChange={handleFillChange}
            onPointerDown={() => {
              fillDraggingRef.current = true;
            }}
            onPointerUp={endFillDrag}
            onPointerCancel={endFillDrag}
            onLostPointerCapture={endFillDrag}
            onKeyUp={() => fillCommits.flush()}
            onBlur={endFillDrag}
            className="w-full"
          />
          <div className="flex items-center justify-between gap-1.5 flex-wrap">
            <div className="flex items-center gap-1">
              {FILL_QUICK_VALUES.map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => {
                    // Application immédiate : on abandonne tout commit de glissement en attente.
                    fillCommits.cancel();
                    setFillDraft(pct);
                    onNumericParam('fillLevelPct', pct);
                  }}
                  className={`px-2 py-0.5 rounded-md bg-slate-900 hover:bg-slate-800 border border-cad-border font-mono text-[11px] cursor-pointer ${
                    config.fillLevelPct === pct
                      ? 'text-emerald-300 border-emerald-500/60'
                      : 'text-slate-300'
                  }`}
                >
                  {pct}%
                </button>
              ))}
            </div>
            <span className="text-[11px] font-mono tabular-nums text-slate-400">
              Max : {stats.capacityMl.toFixed(1)} mL
            </span>
          </div>
        </div>
      </section>

      {/* 5. Compartiments internes */}
      <section
        className={`bg-cad-card/85 border border-cad-border rounded-xl p-4 space-y-3 ${
          isRound ? 'opacity-45' : ''
        }`}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold tracking-wide text-slate-200">Compartiments internes</h2>
          <span className="text-[11px] font-mono tabular-nums text-slate-400">
            {isRound
              ? '1 compartiment (Rond)'
              : `${colsDraft} × ${rowsDraft} (${totalCases} ${totalCases > 1 ? 'cases' : 'case'})`}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="range-cols" className="text-slate-300">
                Colonnes (X)
              </label>
              <span className="font-mono tabular-nums text-white font-semibold">{colsDraft}</span>
            </div>
            <input
              id="range-cols"
              type="range"
              min={PARAM_LIMITS.cols.min}
              max={PARAM_LIMITS.cols.max}
              step={1}
              disabled={isRound}
              value={colsDraft}
              onChange={handleColsChange}
              onPointerDown={() => {
                colsDraggingRef.current = true;
              }}
              onPointerUp={endColsDrag}
              onPointerCancel={endColsDrag}
              onLostPointerCapture={endColsDrag}
              onKeyUp={() => colsCommits.flush()}
              onBlur={endColsDrag}
              className="w-full"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="range-rows" className="text-slate-300">
                Rangées (Y)
              </label>
              <span className="font-mono tabular-nums text-white font-semibold">{rowsDraft}</span>
            </div>
            <input
              id="range-rows"
              type="range"
              min={PARAM_LIMITS.rows.min}
              max={PARAM_LIMITS.rows.max}
              step={1}
              disabled={isRound}
              value={rowsDraft}
              onChange={handleRowsChange}
              onPointerDown={() => {
                rowsDraggingRef.current = true;
              }}
              onPointerUp={endRowsDrag}
              onPointerCancel={endRowsDrag}
              onLostPointerCapture={endRowsDrag}
              onKeyUp={() => rowsCommits.flush()}
              onBlur={endRowsDrag}
              className="w-full"
            />
          </div>
        </div>

        <div className={`space-y-1.5 pt-2 border-t border-cad-border/70 ${!hasDividers ? 'opacity-45' : ''}`}>
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="range-div-height" className="text-slate-300">
              Hauteur des cloisons
            </label>
            <span className="font-mono tabular-nums text-white font-semibold">
              {divHeightDraft} %
            </span>
          </div>
          <input
            id="range-div-height"
            type="range"
            min={PARAM_LIMITS.dividerHeightPct.min}
            max={PARAM_LIMITS.dividerHeightPct.max}
            step={5}
            disabled={!hasDividers}
            value={divHeightDraft}
            onChange={handleDivHeightChange}
            onPointerDown={() => {
              divHeightDraggingRef.current = true;
            }}
            onPointerUp={endDivHeightDrag}
            onPointerCancel={endDivHeightDrag}
            onLostPointerCapture={endDivHeightDrag}
            onKeyUp={() => divHeightCommits.flush()}
            onBlur={endDivHeightDrag}
            className="w-full"
          />
        </div>
      </section>
    </aside>
  );
}
