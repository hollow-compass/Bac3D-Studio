import { ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Grid2X2 } from 'lucide-react';
import { t } from '../../lib/i18n';
import { BacConfig, PARAM_LIMITS } from '../../lib/types';
import type { NumericParamKey } from '../InspectorPanel';
import { SLIDER_COMMIT_DELAY_MS } from '../ParamSlider';
import { createCoalescedCommit } from '../NumericInput';
import { SectionHeader } from './SectionHeader';

interface DividersSectionProps {
  config: BacConfig;
  onNumericParam: (key: NumericParamKey, value: number) => void;
}

export function DividersSection({ config, onNumericParam }: DividersSectionProps) {
  const isRound = config.shape === 'round';
  const hasDividers = !isRound && (config.cols > 1 || config.rows > 1);
  const totalCases = isRound ? 1 : config.cols * config.rows;
  const onNumericParamRef = useRef(onNumericParam);
  onNumericParamRef.current = onNumericParam;

  const [colsDraft, setColsDraft] = useState(config.cols);
  const colsDraggingRef = useRef(false);
  const colsCommits = useMemo(
    () => createCoalescedCommit(SLIDER_COMMIT_DELAY_MS, (next) => onNumericParamRef.current('cols', next)),
    [],
  );
  useEffect(() => {
    if (colsDraggingRef.current) return;
    colsCommits.cancel();
    setColsDraft(config.cols);
  }, [config.cols, colsCommits]);

  const [rowsDraft, setRowsDraft] = useState(config.rows);
  const rowsDraggingRef = useRef(false);
  const rowsCommits = useMemo(
    () => createCoalescedCommit(SLIDER_COMMIT_DELAY_MS, (next) => onNumericParamRef.current('rows', next)),
    [],
  );
  useEffect(() => {
    if (rowsDraggingRef.current) return;
    rowsCommits.cancel();
    setRowsDraft(config.rows);
  }, [config.rows, rowsCommits]);

  const [divHeightDraft, setDivHeightDraft] = useState(config.dividerHeightPct);
  const divHeightDraggingRef = useRef(false);
  const divHeightCommits = useMemo(
    () => createCoalescedCommit(SLIDER_COMMIT_DELAY_MS, (next) => onNumericParamRef.current('dividerHeightPct', next)),
    [],
  );
  useEffect(() => {
    if (divHeightDraggingRef.current) return;
    divHeightCommits.cancel();
    setDivHeightDraft(config.dividerHeightPct);
  }, [config.dividerHeightPct, divHeightCommits]);

  useEffect(
    () => () => {
      colsCommits.cancel();
      rowsCommits.cancel();
      divHeightCommits.cancel();
    },
    [colsCommits, rowsCommits, divHeightCommits],
  );

  const handleChange = (
    event: ChangeEvent<HTMLInputElement>,
    setDraft: (value: number) => void,
    commits: ReturnType<typeof createCoalescedCommit>,
  ) => {
    const parsed = parseInt(event.target.value, 10);
    if (Number.isNaN(parsed)) return;
    setDraft(parsed);
    commits.schedule(parsed);
  };

  const rangeHandlers = (
    draggingRef: { current: boolean },
    commits: ReturnType<typeof createCoalescedCommit>,
  ) => ({
    onPointerDown: () => { draggingRef.current = true; },
    onPointerUp: () => { draggingRef.current = false; commits.flush(); },
    onPointerCancel: () => { draggingRef.current = false; commits.flush(); },
    onLostPointerCapture: () => { draggingRef.current = false; commits.flush(); },
    onKeyUp: () => commits.flush(),
    onBlur: () => { draggingRef.current = false; commits.flush(); },
  });

  return (
    <section className={`bg-cad-card border border-cad-border rounded-xl p-3.5 space-y-3 ${isRound ? 'opacity-45' : ''}`}>
      <SectionHeader
        Icon={Grid2X2}
        title={t('insp.dividers.title')}
        summary={isRound ? t('insp.dividers.disabled') : `${colsDraft}×${rowsDraft} · ${divHeightDraft} %`}
      />
      {isRound && (
        <p className="text-[0.75rem] text-slate-400">{t('insp.dividers.roundNote')}</p>
      )}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="range-cols" className="text-slate-300">{t('insp.dividers.cols')}</label>
            <span className="font-mono tabular-nums font-semibold text-white">{colsDraft}</span>
          </div>
          <input
            id="range-cols"
            type="range"
            min={PARAM_LIMITS.cols.min}
            max={PARAM_LIMITS.cols.max}
            step={1}
            disabled={isRound}
            value={colsDraft}
            onChange={(e) => handleChange(e, setColsDraft, colsCommits)}
            {...rangeHandlers(colsDraggingRef, colsCommits)}
            className="w-full"
          />
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="range-rows" className="text-slate-300">{t('insp.dividers.rows')}</label>
            <span className="font-mono tabular-nums font-semibold text-white">{rowsDraft}</span>
          </div>
          <input
            id="range-rows"
            type="range"
            min={PARAM_LIMITS.rows.min}
            max={PARAM_LIMITS.rows.max}
            step={1}
            disabled={isRound}
            value={rowsDraft}
            onChange={(e) => handleChange(e, setRowsDraft, rowsCommits)}
            {...rangeHandlers(rowsDraggingRef, rowsCommits)}
            className="w-full"
          />
        </div>
      </div>
      <div className={`space-y-1.5 border-t border-cad-border/70 pt-2 ${!hasDividers ? 'opacity-45' : ''}`}>
        <div className="flex items-center justify-between text-xs">
          <label htmlFor="range-div-height" className="text-slate-300">{t('insp.dividers.dividerHeight')}</label>
          <span className="font-mono tabular-nums font-semibold text-white">{divHeightDraft} %</span>
        </div>
        <input
          id="range-div-height"
          type="range"
          min={PARAM_LIMITS.dividerHeightPct.min}
          max={PARAM_LIMITS.dividerHeightPct.max}
          step={5}
          disabled={!hasDividers}
          value={divHeightDraft}
          onChange={(e) => handleChange(e, setDivHeightDraft, divHeightCommits)}
          {...rangeHandlers(divHeightDraggingRef, divHeightCommits)}
          className="w-full"
        />
      </div>
      <p className="text-[0.6875rem] text-slate-500">
        {isRound
          ? t('insp.dividers.singleCompartment')
          : t(totalCases > 1 ? 'insp.dividers.countMany' : 'insp.dividers.countOne', { count: totalCases })}
      </p>
    </section>
  );
}
