import { useState } from 'react';
import { fmt } from './css';

interface Props {
  value: number;
  min: number;
  max: number;
  step: number;
  label: string;
  disabled?: boolean;
  onChange: (v: number) => void;
  onCommit?: () => void;
}

/** Number input that lets you type freely ("3.") and only snaps to the formatted value on blur. */
export function NumField({ value, min, max, step, label, disabled, onChange, onCommit }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      type="number"
      aria-label={label}
      min={min}
      max={max}
      step={step}
      disabled={disabled}
      value={draft ?? fmt(value)}
      onChange={(e) => {
        setDraft(e.target.value);
        const v = parseFloat(e.target.value);
        if (Number.isFinite(v)) onChange(Math.min(max, Math.max(min, v)));
      }}
      onBlur={() => {
        setDraft(null);
        onCommit?.();
      }}
    />
  );
}
