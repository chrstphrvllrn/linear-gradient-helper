import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { fadeMask, fmt, guideColor, type GradientState } from './css';

export interface EdgeLine {
  label: string;
  pos: number;
  angle: number;
  color: string;
}
import { geom, handlePoint, stopPoint, tFromOffset } from './geometry';

export interface ImageInfo {
  id: string;
  /** a stage with a size and a color but no picture */
  blank?: boolean;
  url: string;
  name: string;
  w: number;
  h: number;
}

interface Props {
  gradient: GradientState;
  /** every selected stop (Cmd/Ctrl-click adds to it) */
  selectedIds: number[];
  /** CSS background for the overlay layers (already resolved), or 'none' */
  overlay: string;
  /** edge fade in percent of the width (0 = off) */
  fade: number;
  showGuides: boolean;
  /** where each layer's gradient visibly ends */
  edges: EdgeLine[];
  bg: string;
  image: ImageInfo | null;
  onSelect: (id: number, multi: boolean) => void;
  /** drag-a-box selection on the stage */
  onSelectMany: (ids: number[]) => void;
  onMove: (id: number, pos: number) => void;
  onCommit: () => void;
  onFiles: (files: File[]) => void;
}

const clampPos = (v: number) => Math.min(100, Math.max(0, Math.round(v * 10) / 10));

function arrowDelta(e: KeyboardEvent): number {
  const d = ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<string, number>)[e.key];
  return d ? d * (e.shiftKey ? 5 : 0.5) : 0;
}

export function Stage({ gradient, selectedIds, overlay, fade, showGuides, edges, bg, image, onSelect, onSelectMany, onMove, onCommit, onFiles }: Props) {
  const frameRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  /** tallest the stage can be and still fit in the window below everything above it */
  const [maxH, setMaxH] = useState<number | null>(null);
  const [size, setSize] = useState({ W: 0, H: 0 });
  const [dropping, setDropping] = useState(false);
  const dragDepth = useRef(0);
  const [marquee, setMarquee] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);

  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const measure = () => setSize({ W: el.clientWidth, H: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const calc = () => {
      const el = wrapRef.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.scrollY;
      // leave room for whatever sits under the stage (thumbnails, gradient track) so it is on screen too
      let below = 0;
      for (let n = el.nextElementSibling; n; n = n.nextElementSibling) below += (n as HTMLElement).offsetHeight + 10;
      setMaxH(Math.max(200, Math.floor(window.innerHeight - top - 24 - 12 - below)));
    };
    calc();
    window.addEventListener('resize', calc);
    const ro = new ResizeObserver(calc);
    ro.observe(document.body);
    return () => {
      window.removeEventListener('resize', calc);
      ro.disconnect();
    };
  }, []);

  const g = geom(size.W, size.H, gradient.angle);
  const big = Math.hypot(g.W, g.H);
  const ar = image ? image.w / image.h : 1.6;

  const dragMove = (e: PointerEvent<HTMLElement>, id: number) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId) || !frameRef.current) return;
    const r = frameRef.current.getBoundingClientRect();
    onMove(id, clampPos(tFromOffset(g, e.clientX - r.left, e.clientY - r.top) * 100));
  };

  return (
    <div
      className="wrap"
      ref={wrapRef}
      onDragEnter={(e) => {
        e.preventDefault();
        dragDepth.current++;
        setDropping(true);
      }}
      onDragOver={(e) => e.preventDefault()}
      onDragLeave={() => {
        if (--dragDepth.current <= 0) {
          dragDepth.current = 0;
          setDropping(false);
        }
      }}
      onDrop={(e) => {
        e.preventDefault();
        dragDepth.current = 0;
        setDropping(false);
        onFiles(Array.from(e.dataTransfer.files));
      }}
    >
      <div
        className="frame"
        ref={frameRef}
        style={{ '--ar': ar, ...(maxH ? { '--maxh': `${maxH}px` } : null), background: bg } as CSSProperties}
        onPointerDown={(e) => {
          if (!showGuides || (e.target as HTMLElement).closest('.handle') || e.button !== 0) return;
          const r = e.currentTarget.getBoundingClientRect();
          e.currentTarget.setPointerCapture(e.pointerId);
          const x = e.clientX - r.left;
          const y = e.clientY - r.top;
          setMarquee({ x0: x, y0: y, x1: x, y1: y });
        }}
        onPointerMove={(e) => {
          if (!marquee) return;
          const r = e.currentTarget.getBoundingClientRect();
          setMarquee({ ...marquee, x1: e.clientX - r.left, y1: e.clientY - r.top });
        }}
        onPointerUp={() => {
          if (!marquee) return;
          const [xa, xb] = [Math.min(marquee.x0, marquee.x1), Math.max(marquee.x0, marquee.x1)];
          const [ya, yb] = [Math.min(marquee.y0, marquee.y1), Math.max(marquee.y0, marquee.y1)];
          setMarquee(null);
          if (xb - xa < 4 && yb - ya < 4) return;
          const ids = gradient.stops
            .filter((s) => {
              const p = handlePoint(g, s.pos / 100);
              return p[0] >= xa && p[0] <= xb && p[1] >= ya && p[1] <= yb;
            })
            .map((s) => s.id);
          if (ids.length) onSelectMany(ids);
        }}
        onPointerCancel={() => setMarquee(null)}
      >
        {image ? (
          image.blank ? null : <img src={image.url} alt="Uploaded preview" />
        ) : (
          <div className="sample" aria-hidden="true">
            <div className="s-nav">
              <span className="s-logo">Northwind</span>
              <span className="s-links">
                <i>Work</i>
                <i>Studio</i>
                <i>Journal</i>
                <i>Contact</i>
              </span>
            </div>
            <div className="s-hero">
              <h2>Keep the header readable</h2>
              <p>This sample screen stands in until you upload a screenshot of your own container.</p>
              <span className="s-btn">Get started</span>
            </div>
            <div className="s-cards">
              <b />
              <b />
              <b />
            </div>
          </div>
        )}
        <div className="ov" style={{ background: overlay, ...(fade ? { WebkitMaskImage: fadeMask(fade), maskImage: fadeMask(fade) } : null) }} />
        {edges.length > 0 && (
          <svg className="guides edges" viewBox={`0 0 ${size.W} ${size.H}`} aria-hidden="true">
            {edges.map((ed) => {
              const eg = geom(size.W, size.H, ed.angle);
              const eb = Math.hypot(eg.W, eg.H);
              const P = stopPoint(eg, ed.pos / 100);
              const lx = P[0] + eg.d[0] * -10;
              const ly = P[1] + eg.d[1] * -10;
              const line = { x1: P[0] - eg.p[0] * eb, y1: P[1] - eg.p[1] * eb, x2: P[0] + eg.p[0] * eb, y2: P[1] + eg.p[1] * eb };
              return (
                <g key={ed.label}>
                  <line {...line} stroke="rgba(0,0,0,.75)" strokeWidth={5} />
                  <line {...line} stroke={ed.color} strokeWidth={2.5} />
                  <text x={lx} y={ly} textAnchor="middle" className="edge-label" stroke="rgba(0,0,0,.85)" strokeWidth={3} paintOrder="stroke" fill={ed.color}>
                    {ed.label} edge {fmt(ed.pos)}%
                  </text>
                </g>
              );
            })}
          </svg>
        )}
        {showGuides && (
          <>
            <svg className="guides" viewBox={`0 0 ${g.W} ${g.H}`} aria-hidden="true">
              {gradient.stops.map((s, i) => {
                const P = stopPoint(g, s.pos / 100);
                const sel = selectedIds.includes(s.id);
                const line = { x1: P[0] - g.p[0] * big, y1: P[1] - g.p[1] * big, x2: P[0] + g.p[0] * big, y2: P[1] + g.p[1] * big };
                return (
                  <g key={s.id}>
                    <line {...line} stroke="rgba(0,0,0,.6)" strokeWidth={sel ? 4 : 3} />
                    <line {...line} stroke={guideColor(i)} strokeWidth={sel ? 2 : 1.5} strokeDasharray={sel ? undefined : '6 4'} />
                  </g>
                );
              })}
            </svg>
            <div>
              {gradient.stops.map((s, i) => {
                const HP = handlePoint(g, s.pos / 100);
                return (
                  <div
                    key={s.id}
                    className={'handle' + (selectedIds.includes(s.id) ? ' sel' : '')}
                    style={{ transform: `translate(${HP[0]}px,${HP[1]}px)`, '--g': guideColor(i) } as CSSProperties}
                    tabIndex={0}
                    role="slider"
                    aria-label={`Stop ${i + 1} position`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={s.pos}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.currentTarget.setPointerCapture(e.pointerId);
                      onSelect(s.id, e.metaKey || e.ctrlKey || e.shiftKey);
                    }}
                    onPointerMove={(e) => dragMove(e, s.id)}
                    onPointerUp={onCommit}
                    onPointerCancel={onCommit}
                    onKeyDown={(e) => {
                      const d = arrowDelta(e);
                      if (!d) return;
                      e.preventDefault();
                      onSelect(s.id, false);
                      onMove(s.id, clampPos(s.pos + d));
                    }}
                    onKeyUp={(e) => arrowDelta(e) && onCommit()}
                  >
                    <span className="chip">{fmt(s.pos)}%</span>
                  </div>
                );
              })}
            </div>
          </>
        )}
        {marquee && (
          <div
            className="marquee"
            style={{ left: Math.min(marquee.x0, marquee.x1), top: Math.min(marquee.y0, marquee.y1), width: Math.abs(marquee.x1 - marquee.x0), height: Math.abs(marquee.y1 - marquee.y0) }}
          />
        )}
        {dropping && <div className="dropmsg">Drop images to add them</div>}
      </div>
    </div>
  );
}
