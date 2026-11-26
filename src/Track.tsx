import { useRef, type CSSProperties } from 'react';
import { guideColor, previewGradient, type GradientState } from './css';

interface Props {
  gradient: GradientState;
  selectedIds: number[];
  onSelect: (id: number, multi: boolean) => void;
  onMove: (id: number, pos: number) => void;
  onCommit: () => void;
  onAdd: (pos: number) => void;
}

const clampPos = (v: number) => Math.min(100, Math.max(0, Math.round(v * 10) / 10));

export function Track({ gradient, selectedIds, onSelect, onMove, onCommit, onAdd }: Props) {
  const trackRef = useRef<HTMLDivElement>(null);

  const posFromEvent = (clientX: number) => {
    const r = trackRef.current!.getBoundingClientRect();
    return clampPos(((clientX - r.left) / r.width) * 100);
  };

  return (
    <div className="trackbox">
      <div className="track-label">Gradient track · click to add a stop</div>
      <div
        className="track"
        ref={trackRef}
        onPointerDown={(e) => {
          if (e.target === e.currentTarget || (e.target as HTMLElement).classList.contains('track-fill')) onAdd(posFromEvent(e.clientX));
        }}
      >
        <div className="track-fill" style={{ background: previewGradient(gradient, 'to right') }} />
        {gradient.stops.map((s, i) => (
          <div
            key={s.id}
            className={'marker' + (selectedIds.includes(s.id) ? ' sel' : '')}
            style={{ left: `${s.pos}%`, '--g': guideColor(i) } as CSSProperties}
            tabIndex={0}
            role="slider"
            aria-label={`Stop ${i + 1} position on track`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={s.pos}
            onPointerDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
              onSelect(s.id, e.metaKey || e.ctrlKey || e.shiftKey);
            }}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) onMove(s.id, posFromEvent(e.clientX));
            }}
            onPointerUp={onCommit}
            onPointerCancel={onCommit}
            onKeyDown={(e) => {
              const d = ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<string, number>)[e.key];
              if (!d) return;
              e.preventDefault();
              onSelect(s.id, false);
              onMove(s.id, clampPos(s.pos + d * (e.shiftKey ? 5 : 0.5)));
            }}
            onKeyUp={(e) => e.key.startsWith('Arrow') && onCommit()}
          />
        ))}
      </div>
    </div>
  );
}
