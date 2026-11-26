import type { CSSProperties } from 'react';
import { effAlpha, fmt, guideColor, type GradientState, type Stop } from './css';
import { NumField } from './NumField';

interface Props {
  stop: Stop;
  index: number;
  selected: boolean;
  gradient: GradientState;
  canDelete: boolean;
  onSelect: (multi: boolean) => void;
  onChange: (patch: Partial<Stop>) => void;
  onCommit: () => void;
  onDelete: () => void;
}

export function StopRow({ stop, index, selected, gradient, canDelete, onSelect, onChange, onCommit, onDelete }: Props) {
  const n = index + 1;
  return (
    <div className={'stop' + (selected ? ' sel' : '')} style={{ '--g': guideColor(index) } as CSSProperties} onFocus={() => onSelect(false)} onPointerDown={(e) => onSelect(e.metaKey || e.ctrlKey || e.shiftKey)}>
      <div className="stop-head">
        <input type="color" className="sw" aria-label={`Stop ${n} color`} value={stop.hex} onChange={(e) => onChange({ hex: e.target.value })} />
        <span className="stop-name tag">
          Stop {n}
        </span>
        <span className="eff">α {fmt(effAlpha(stop, gradient).toFixed(3))}</span>
        <button className="del" aria-label={`Remove stop ${n}`} disabled={!canDelete} onClick={onDelete}>
          &times;
        </button>
      </div>
      <label className="f">
        <span>Position</span>
        <input
          type="range"
          min={0}
          max={100}
          step={0.1}
          value={stop.pos}
          onChange={(e) => onChange({ pos: Number(e.target.value) })}
          onPointerUp={onCommit}
          onKeyUp={onCommit}
        />
        <NumField label={`Stop ${n} position`} value={stop.pos} min={0} max={100} step={0.1} onChange={(v) => onChange({ pos: v })} onCommit={onCommit} />
      </label>
      <label className="f">
        <span>Opacity &times;</span>
        <input type="range" min={0} max={1} step={0.01} value={stop.k} onChange={(e) => onChange({ k: Number(e.target.value) })} />
        <NumField label={`Stop ${n} opacity multiplier`} value={stop.k} min={0} max={1} step={0.01} onChange={(v) => onChange({ k: v })} />
      </label>
    </div>
  );
}
