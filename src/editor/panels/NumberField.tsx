import { useEffect, useState } from 'react';

interface Props {
  label: string;
  value: number;
  onCommit: (v: number) => void;
  step?: number;
  min?: number;
  max?: number;
  digits?: number;
  unit?: string;
}

/**
 * Numeric input that commits on Enter or blur (one undo step per commit), reverts on
 * Escape, and steps with the arrow keys (Shift = ×10).
 */
export function NumberField({ label, value, onCommit, step = 0.1, min, max, digits = 2, unit }: Props) {
  const fmt = (v: number) => (Number.isFinite(v) ? (+v.toFixed(digits)).toString() : '');
  const [draft, setDraft] = useState(fmt(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) setDraft(fmt(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, focused]);

  const clamp = (v: number) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, v));
  const commit = (text: string) => {
    const v = Number(text.replace(',', '.'));
    if (text.trim() === '' || !Number.isFinite(v)) {
      setDraft(fmt(value));
      return;
    }
    const c = clamp(+v.toFixed(6));
    setDraft(fmt(c));
    if (c !== value) onCommit(c);
  };

  return (
    <label className="numfield">
      <span>{label}</span>
      <span className="numfield-input">
        <input
          inputMode="decimal"
          value={draft}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            commit(draft);
          }}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit(draft);
            else if (e.key === 'Escape') {
              setDraft(fmt(value));
              (e.target as HTMLInputElement).blur();
            } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
              e.preventDefault();
              const k = (e.key === 'ArrowUp' ? 1 : -1) * step * (e.shiftKey ? 10 : 1);
              const base = Number(draft.replace(',', '.'));
              commit(fmt((Number.isFinite(base) ? base : value) + k));
            }
          }}
        />
        {unit && <span className="unit">{unit}</span>}
      </span>
    </label>
  );
}
