import { ChangeEvent, ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { NumericInput, createCoalescedCommit } from './NumericInput';

/**
 * Délai de coalescence des commits d'un curseur (ms).
 * L'affichage local suit la souris immédiatement ; la valeur n'est propagée à l'App
 * qu'après une pause de ce délai (ou immédiatement au relâchement / au clavier).
 */
export const SLIDER_COMMIT_DELAY_MS = 90;

export interface ParamSliderProps {
  id: string;
  label: ReactNode;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  disabled?: boolean;
  dimmed?: boolean;
  dividerTop?: boolean;
  labelClassName?: string;
  inputTextClassName?: string;
  onChange: (val: number) => void;
  footer?: ReactNode;
}

export function ParamSlider({
  id,
  label,
  value,
  min,
  max,
  step,
  unit = 'mm',
  disabled = false,
  dimmed = false,
  dividerTop = false,
  labelClassName = 'text-slate-300 font-medium',
  inputTextClassName = 'text-white',
  onChange,
  footer,
}: ParamSliderProps) {
  // État local d'affichage : le curseur et la valeur numérique réagissent sans latence,
  // même si la propagation vers la géométrie est coalescée.
  const [draft, setDraft] = useState<number>(value);
  const draggingRef = useRef(false);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const commits = useMemo(
    () => createCoalescedCommit(SLIDER_COMMIT_DELAY_MS, (next) => onChangeRef.current(next)),
    [],
  );

  // Resynchronisation sur la valeur externe (préréglage, reset, chargement de réglages) :
  // une valeur externe annule tout commit local encore en attente. Ignorée pendant un glissement
  // pour ne pas faire « sauter » le curseur sous la souris.
  useEffect(() => {
    if (draggingRef.current) return;
    commits.cancel();
    setDraft(value);
  }, [value, commits]);

  // Au démontage : on abandonne un commit en attente (le parent est en train de changer de
  // configuration, ex. passage en Rond qui remplace la longueur par la largeur).
  useEffect(() => () => commits.cancel(), [commits]);

  const handleRangeChange = (e: ChangeEvent<HTMLInputElement>) => {
    const parsed = parseFloat(e.target.value);
    if (Number.isNaN(parsed)) return;
    setDraft(parsed);
    commits.schedule(parsed);
  };

  const endDrag = () => {
    draggingRef.current = false;
    commits.flush();
  };

  return (
    <div
      className={`space-y-1.5 ${dimmed ? 'opacity-45' : ''} ${
        dividerTop ? 'pt-2 border-t border-cad-border/70' : ''
      }`}
    >
      <div className="flex items-center justify-between text-xs">
        <label htmlFor={id} className={`${labelClassName} flex items-center gap-1.5`}>
          {label}
        </label>
        <div className="flex items-center gap-1">
          <NumericInput
            id={id}
            min={min}
            max={max}
            step={step}
            disabled={disabled}
            value={draft}
            onValueChange={(next) => {
              // NumericInput a déjà coalescé sa propre saisie : on applique sans délai.
              commits.cancel();
              setDraft(next);
              onChangeRef.current(next);
            }}
            className={`w-16 bg-slate-900 border border-cad-border rounded-lg px-2 py-1 text-right font-mono tabular-nums text-xs ${inputTextClassName} focus:border-prusa-500 focus:outline-none disabled:opacity-50`}
          />
          <span className="text-[0.6875rem] font-mono text-slate-400">{unit}</span>
        </div>
      </div>

      <input
        type="range"
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        value={draft}
        onChange={handleRangeChange}
        onPointerDown={() => {
          draggingRef.current = true;
        }}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onLostPointerCapture={endDrag}
        onKeyUp={() => commits.flush()}
        onBlur={endDrag}
        className="w-full"
      />

      {footer}
    </div>
  );
}
