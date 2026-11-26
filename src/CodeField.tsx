import { useRef } from 'react';

interface Props {
  title: string;
  code: string;
  onNotify: (msg: string) => void;
}

/** One copyable CSS field with its own Copy button. */
export function CodeField({ title, code, onNotify }: Props) {
  const ref = useRef<HTMLElement>(null);
  const copy = () => {
    const fallback = () => {
      const el = ref.current;
      if (!el) return;
      const r = document.createRange();
      r.selectNodeContents(el);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(r);
      onNotify('Selected. Press Cmd/Ctrl+C to copy');
    };
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(code).then(() => onNotify(`${title} copied`), fallback);
    else fallback();
  };
  return (
    <div className="field">
      <div className="field-head">
        <span className="stop-name">{title}</span>
        <button className="btn sm" onClick={copy}>
          Copy
        </button>
      </div>
      <pre>
        <code ref={ref}>{code}</code>
      </pre>
    </div>
  );
}
