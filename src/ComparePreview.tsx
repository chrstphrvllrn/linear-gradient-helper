import type { CSSProperties } from 'react';
import { fadeMask } from './css';
import type { ImageInfo } from './Stage';

export interface CompareItem {
  image: ImageInfo;
  background: string;
  fade: number;
  bg: string;
}

interface Props {
  items: CompareItem[];
  onPick: (id: string) => void;
}

/** Read-only previews of the other selected images, with the same gradient on top. */
export function ComparePreview({ items, onPick }: Props) {
  if (!items.length) return null;
  return (
    <div className="compare">
      {items.map(({ image: im, background, fade, bg }) => (
        <button key={im.id} className="cmp" title={`Edit on ${im.name}`} onClick={() => onPick(im.id)}>
          <div className="frame mini" style={{ '--ar': im.w / im.h, background: bg } as CSSProperties}>
            {!im.blank && <img src={im.url} alt={im.name} />}
            <div className="ov" style={{ background, ...(fade ? { WebkitMaskImage: fadeMask(fade), maskImage: fadeMask(fade) } : null) }} />
          </div>
          <span className="cmp-name">{im.name}</span>
        </button>
      ))}
    </div>
  );
}
