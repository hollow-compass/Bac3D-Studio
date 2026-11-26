import { useEffect, useMemo, useRef, useState } from 'react';
import { clamp } from '../lib/types';

/**
 * Délai de coalescence d'une saisie clavier (ms). Le texte tapé reste affiché ;
 * le commit n'est propagé qu'après une pause, sur Entrée ou sur blur.
 */
export const NUMERIC_COMMIT_DELAY_MS = 250;

export interface CommitTimers {
  set: (callback: () => void, ms: number) => number;
  clear: (id: number) => void;
}

export interface CoalescedCommit {
  /** Programme le commit de `value` après le délai : le dernier programmé gagne. */
  schedule: (value: number) => void;
  /** Applique immédiatement la valeur en attente, s'il y en a une. */
  flush: () => void;
  /** Abandonne la valeur en attente sans la propager. */
  cancel: () => void;
}

/**
 * File de commit « trailing » : plusieurs appels rapprochés produisent UN SEUL commit,
 * avec la dernière valeur. `flush` force ce commit sans attendre la fin du délai.
 * `timers` est injectable pour les tests hors navigateur.
 */
export function createCoalescedCommit(
  delayMs: number,
  commit: (value: number) => void,
  timers: CommitTimers = {
    set: (callback, ms) => window.setTimeout(callback, ms),
    clear: (id) => window.clearTimeout(id),
  },
): CoalescedCommit {
  let timer: number | null = null;
  let pending: number | null = null;

  const clearTimer = () => {
    if (timer !== null) {
      timers.clear(timer);
      timer = null;
    }
  };

  return {
    schedule(value: number) {
      pending = value;
      clearTimer();
      timer = timers.set(() => {
        timer = null;
        const next = pending;
        pending = null;
        if (next !== null) commit(next);
      }, delayMs);
    },
    flush() {
      clearTimer();
      const next = pending;
      pending = null;
      if (next !== null) commit(next);
    },
    cancel() {
      clearTimer();
      pending = null;
    },
  };
}

export interface NumericInputProps {
  id: string;
  value: number;
  min: number;
  max: number;
  step: number;
  disabled?: boolean;
  className?: string;
  onValueChange: (val: number) => void;
}

export function NumericInput({
  id,
  value,
  min,
  max,
  step,
  disabled,
  className,
  onValueChange,
}: NumericInputProps) {
  const [draft, setDraft] = useState(String(value));
  const [focused, setFocused] = useState(false);
  const valueRef = useRef(value);
  valueRef.current = value;
  const onValueChangeRef = useRef(onValueChange);
  onValueChangeRef.current = onValueChange;
  const commits = useMemo(
    () =>
      createCoalescedCommit(NUMERIC_COMMIT_DELAY_MS, (next) => {
        if (next !== valueRef.current) onValueChangeRef.current(next);
      }),
    [],
  );

  useEffect(() => {
    if (!focused) {
      setDraft(String(value));
    }
  }, [value, focused]);

  useEffect(() => () => commits.cancel(), [commits]);

  const commit = (raw: string) => {
    commits.cancel();
    const parsed = parseFloat(raw);
    if (Number.isNaN(parsed)) {
      setDraft(String(valueRef.current));
      return;
    }
    const clamped = clamp(parsed, min, max);
    setDraft(String(clamped));
    if (clamped !== valueRef.current) {
      onValueChangeRef.current(clamped);
    }
  };

  return (
    <input
      id={id}
      type="number"
      min={min}
      max={max}
      step={step}
      disabled={disabled}
      value={focused ? draft : String(value)}
      onFocus={() => {
        setFocused(true);
        setDraft(String(value));
      }}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        const parsed = parseFloat(raw);
        // Hors bornes : le texte reste éditable, le bornage n'a lieu qu'au blur / Entrée
        // (comportement inchangé). Les flèches natives du navigateur passent par ici.
        if (Number.isNaN(parsed) || parsed < min || parsed > max) {
          commits.cancel();
          return;
        }
        commits.schedule(parsed);
      }}
      onBlur={(e) => {
        setFocused(false);
        commit(e.target.value);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          commit((e.target as HTMLInputElement).value);
          (e.target as HTMLInputElement).blur();
        }
      }}
      className={className}
    />
  );
}
