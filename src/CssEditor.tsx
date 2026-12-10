import { useState, type CSSProperties } from 'react';
import { guideColor } from './css';

interface Props {
  /** generated CSS for the active image */
  css: string;
  /** stop lines in the CSS, keyed by line number (so each can be tinted in its stop's color) */
  marks: Map<number, { id: number; index: number }>;
  /** ids of the stops being edited right now */
  selectedIds: number[];
  /** apply pasted/typed CSS; returns an error message, or null when it was understood */
  onApply: (text: string) => string | null;
}

/**
 * One field for both directions: it shows the generated CSS, and anything you paste or
 * type into it is read back into the editor straight away. Stop lines are tinted in the
 * same color as their guide, and the stops you are editing are brighter.
 */
export function CssEditor({ css, marks, selectedIds, onApply }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [scroll, setScroll] = useState({ x: 0, y: 0 });
  const text = draft ?? css;
  const lines = text.split('\n');
  return (
    <div className="field">
      <div className="codewrap">
        <div className="codeback" aria-hidden="true">
          <div style={{ transform: `translate(${-scroll.x}px, ${-scroll.y}px)` }}>
            {lines.map((line, i) => {
              const m = draft === null ? marks.get(i) : undefined;
              const sel = !!m && selectedIds.includes(m.id);
              return <div key={i} className={'codeline' + (m ? (sel ? ' hot' : ' mark') : '')} style={m ? ({ '--g': guideColor(m.index) } as CSSProperties) : undefined}>
                  {line.split(/(::before|::after)/).map((part, j) => (part === '::before' || part === '::after' ? <mark key={j} className={'pseudo ' + part.slice(2)}>{part}</mark> : part))}
                </div>;
            })}
          </div>
        </div>
        <textarea
          className="codearea"
          spellCheck={false}
          aria-label="CSS: edit or paste to import"
          rows={Math.min(34, Math.max(12, lines.length + 1))}
          value={text}
          onScroll={(e) => setScroll({ x: e.currentTarget.scrollLeft, y: e.currentTarget.scrollTop })}
          onFocus={() => setDraft(css)}
          onChange={(e) => {
            setDraft(e.target.value);
            setErr(onApply(e.target.value));
          }}
          onBlur={() => {
            setDraft(null);
            setErr(null);
          }}
        />
      </div>
      {err && <p className="err">{err}</p>}
    </div>
  );
}
