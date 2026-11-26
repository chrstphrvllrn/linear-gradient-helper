import { useState } from 'react';

interface Props {
  /** generated CSS for the active image */
  css: string;
  /** apply pasted/typed CSS; returns an error message, or null when it was understood */
  onApply: (text: string) => string | null;
}

/**
 * One field for both directions: it shows the generated CSS, and anything you paste or
 * type into it is read back into the editor straight away.
 */
export function CssEditor({ css, onApply }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="field">
      <textarea
        className="codearea"
        spellCheck={false}
        aria-label="CSS: edit or paste to import"
        rows={Math.min(34, Math.max(12, (draft ?? css).split('\n').length + 1))}
        value={draft ?? css}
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
      {err ? <p className="err">{err}</p> : <p className="sub">Edit or paste CSS here and the stage updates as you type.</p>}
    </div>
  );
}
