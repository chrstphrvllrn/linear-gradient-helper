import { useCallback, useEffect, useRef, useState } from 'react';
import {
  buildCSS,
  clamp,
  defaultWork,
  hexToRgb,
  nextId,
  layerGradient,
  layersBackground,
  parseLayers,
  reserveIds,
  rgbToHex,
  sortedStops,
  type GradientState,
  type Layer,
  type Stop,
  type Version,
  type Work,
  gradientEdge,
  stopLineMarks,
} from './css';
import { NumField } from './NumField';
import { CssEditor } from './CssEditor';
import { ComparePreview } from './ComparePreview';
import { Stage, type EdgeLine, type ImageInfo } from './Stage';
import { StopRow } from './StopRow';
import { PRESETS, type Preset } from './presets';
import { Track } from './Track';
import { deleteImage, freshWorks, loadImages, loadState, saveImage, saveState } from './storage';

const SIZE_GROUPS = {
  Social: [
    ['Story', 1080, 1920],
    ['Square', 1080, 1080],
    ['Landscape', 1920, 1080],
    ['Portrait', 1080, 1350],
    ['Tall portrait', 1000, 1500],
  ],
  'Display banners': [
    ['Medium rectangle', 300, 250],
    ['Leaderboard', 728, 90],
    ['Large rectangle', 336, 280],
    ['Half page', 300, 600],
    ['Skyscraper', 120, 600],
    ['Wide skyscraper', 160, 600],
    ['Billboard', 970, 250],
    ['Large leaderboard', 970, 90],
    ['Banner', 468, 60],
    ['Large mobile banner', 320, 100],
    ['Mobile banner', 320, 50],
    ['Mobile leaderboard', 300, 50],
  ],
} as const satisfies Record<string, readonly (readonly [string, number, number])[]>;
type SizeGroup = keyof typeof SIZE_GROUPS;

// Heroicons (outline): sun, moon, computer-desktop
const THEME_ICONS = {
  light: 'M12 3v2.25m6.364.386-1.591 1.591M21 12h-2.25m-.386 6.364-1.591-1.591M12 18.75V21m-4.773-4.227-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0Z',
  dark: 'M21.752 15.002A9.72 9.72 0 0 1 18 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 0 0 3 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 0 0 9.002-5.998Z',
  system: 'M9 17.25v1.007a3 3 0 0 1-.879 2.122L7.5 21h9l-.621-.621A3 3 0 0 1 15 18.257V17.25m6-12V15a2.25 2.25 0 0 1-2.25 2.25H5.25A2.25 2.25 0 0 1 3 15V5.25m18 0A2.25 2.25 0 0 0 18.75 3H5.25A2.25 2.25 0 0 0 3 5.25m18 0V12a2.25 2.25 0 0 1-2.25 2.25H5.25A2.25 2.25 0 0 1 3 12V5.25',
} as const;

const saved = loadState();
if (saved) reserveIds(Math.max(...Object.values(saved.works).flatMap((w) => [...w.g.stops, ...(w.before?.stops ?? [])].map((x) => x.id))));

// First visit: start on a blank stage instead of the sample screen.
const firstBlank: ImageInfo | null = saved ? null : { id: crypto.randomUUID(), url: '', name: 'Blank stage', w: 1440, h: 800, blank: true };

export function App() {
  const [works, setWorks] = useState<Record<string, Work>>(() => {
    if (saved) return saved.works;
    const w = freshWorks();
    if (firstBlank) w[firstBlank.id] = structuredClone(w.sample);
    return w;
  });
  const [edgeThr, setEdgeThr] = useState(4);
  const [theme, setTheme] = useState<'system' | 'light' | 'dark'>(() => {
    const t = localStorage.getItem('lge:theme');
    return t === 'light' || t === 'dark' ? t : 'system';
  });
  useEffect(() => {
    if (theme === 'system') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.dataset.theme = theme;
    localStorage.setItem('lge:theme', theme);
  }, [theme]);
  const [sizeOpen, setSizeOpen] = useState(false);
  const [sizeQuery, setSizeQuery] = useState('');
  useEffect(() => {
    if (!sizeOpen) return;
    const f = (e: KeyboardEvent) => e.key === 'Escape' && setSizeOpen(false);
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [sizeOpen]);
  const [customW, setCustomW] = useState(728);
  const [customH, setCustomH] = useState(90);
  const [images, setImages] = useState<ImageInfo[]>(firstBlank ? [firstBlank] : []);
  const [activeId, setActiveId] = useState<string | null>(saved ? saved.activeImageId : firstBlank!.id);
  const [extraIds, setExtraIds] = useState<string[]>(saved?.compareIds ?? []);
  const [restored, setRestored] = useState(!saved?.imageIds.length);

  // Every image has its own tools and values; the sample screen has one too.
  const key = activeId ?? 'sample';
  const keyRef = useRef(key);
  keyRef.current = key;
  const cur = works[key] ?? works.sample;
  const { selectedId, palette, showGrad, showGuides } = cur;
  const afterG = cur.g;
  const beforeG = layerGradient(cur, 'before');
  const layer: Layer = beforeG && cur.layer === 'before' ? 'before' : 'after';
  /** the layer the tools are editing */
  const edgeLines: EdgeLine[] = (['after', 'before'] as const).flatMap((l) => {
    const lg = l === 'after' ? afterG : beforeG;
    const pos = lg ? gradientEdge(lg, edgeThr / 100) : null;
    return lg && pos !== null ? [{ label: `::${l}`, pos, angle: lg.angle, color: l === 'after' ? '#ff4fd8' : '#35e0ff' }] : [];
  });
  const g: GradientState = layer === 'before' && beforeG ? beforeG : afterG;
  const bg = cur.bg || '#000000';
  const updateWork = (fn: (w: Work) => Partial<Work>) =>
    setWorks((cur) => {
      const w = cur[key] ?? cur.sample;
      return { ...cur, [key]: { ...w, ...fn(w) } };
    });
  type Upd<T> = T | ((cur: T) => T);
  const resolve = <T,>(v: Upd<T>, cur: T): T => (typeof v === 'function' ? (v as (c: T) => T)(cur) : v);
  const setG = (v: Upd<GradientState>) =>
    updateWork((w) => {
      const wasBefore = w.layer === 'before' && w.before;
      const cur = wasBefore ? layerGradient(w, 'before')! : w.g;
      const n = resolve(v, cur);
      // selector, --image-overlay and the var toggle are shared by both layers
      const shared = { selector: n.selector, overlay: n.overlay, useVar: n.useVar, fade: n.fade };
      return wasBefore ? { g: { ...w.g, ...shared }, before: { angle: n.angle, stops: n.stops } } : { g: n };
    });
  /** Recolor every stop of one layer, whichever layer is being edited. */
  const setLayerColor = (l: Layer, hex: string) =>
    updateWork((w) =>
      l === 'before' && w.before
        ? { before: { ...w.before, stops: w.before.stops.map((x) => ({ ...x, hex })) } }
        : { g: { ...w.g, stops: w.g.stops.map((x) => ({ ...x, hex })) } },
    );
  const switchLayer = (l: Layer) =>
    updateWork((w) => ({ layer: l, selectedId: (layerGradient(w, l) ?? w.g).stops[0].id }));
  const addBefore = () =>
    updateWork((w) => {
      const stops: Stop[] = [
        { id: nextId(), hex: w.palette[1], k: 0.6, pos: 0 },
        { id: nextId(), hex: w.palette[1], k: 0, pos: 30 },
      ];
      return { before: { angle: 0, stops }, layer: 'before', selectedId: stops[0].id };
    });
  const resetToDefault = () => {
    const d = defaultWork();
    updateWork(() => ({ g: d.g, before: d.before, layer: 'after', selectedId: d.selectedId, palette: d.palette }));
    notify('Reset to default');
  };
  /* ---------- versions (saved per stage, so each size keeps its own) ---------- */
  const [versionName, setVersionName] = useState('');
  const versions = cur.versions ?? [];
  const versionCss = (v: Version) => buildCSS(v.g, v.before ? { ...v.g, ...v.before } : null);
  const saveVersion = () => {
    const name = versionName.trim() || `v${versions.length + 1}`;
    updateWork((w) => ({
      versions: [
        { id: crypto.randomUUID(), name, savedAt: Date.now(), g: structuredClone(w.g), before: w.before ? structuredClone(w.before) : null },
        ...(w.versions ?? []),
      ],
    }));
    setVersionName('');
    notify(`Saved ${name}`);
  };
  const restoreVersion = (id: string) => {
    const v = versions.find((x) => x.id === id);
    if (!v) return;
    const gg = structuredClone(v.g);
    updateWork(() => ({ g: gg, before: v.before ? structuredClone(v.before) : null, layer: 'after', selectedId: gg.stops[0].id }));
    notify(`Restored ${v.name}`);
  };
  const deleteVersion = (id: string) => updateWork((w) => ({ versions: (w.versions ?? []).filter((x) => x.id !== id) }));
  const copyVersion = (id: string) => {
    const v = versions.find((x) => x.id === id);
    if (!v) return;
    navigator.clipboard?.writeText(versionCss(v)).then(
      () => notify(`${v.name} CSS copied`),
      () => notify('Copy failed'),
    );
  };
  /** Opens (or creates) the stage of the preset's size and loads the preset into it. The stage's previous gradient is kept as a version. */
  const applyPreset = (p: Preset) => {
    const parsed = parseLayers(p.css, 0.96);
    const existing = images.find((i) => i.blank && i.w === p.w && i.h === p.h);
    const id = existing?.id ?? crypto.randomUUID();
    if (!existing) setImages((cur) => [...cur, { id, url: '', name: `${p.w}×${p.h}`, w: p.w, h: p.h, blank: true }]);
    setWorks((cur) => {
      const base: Work = cur[id] ?? { ...structuredClone(cur[keyRef.current] ?? cur.sample), versions: [] };
      let versions = base.versions ?? [];
      if (cur[id]) {
        const before = layerGradient(base, 'before');
        const prev = buildCSS(base.g, before);
        if (prev !== p.css) {
          versions = [{ id: crypto.randomUUID(), name: `Before ${p.name}`, savedAt: Date.now(), g: structuredClone(base.g), before: base.before ? structuredClone(base.before) : null }, ...versions];
        }
      }
      return { ...cur, [id]: { ...base, g: parsed.g, before: parsed.before, layer: 'after', selectedId: parsed.g.stops[0].id, versions } };
    });
    setActiveId(id);
    setExtraIds([]);
    notify(`Loaded ${p.name}`);
  };
  const removeBefore = () => updateWork((w) => ({ before: null, layer: 'after', selectedId: w.g.stops[0].id }));
  const setSelectedId = (id: number) => updateWork(() => ({ selectedId: id }));

  /* ---------- multi-select: Cmd/Ctrl/Shift-click adds stops, dragging one moves them all ---------- */
  // Preview-only: draws every stop in red so the shape shows on any image. Never touches the stored colors or the CSS.
  // "Move together": dragging any stop moves every stop of the layer, no modifier key needed.
  const [moveAll, setMoveAll] = useState(false);
  const [redPreview, setRedPreview] = useState(false);
  const previewColor = redPreview ? '#ff0000' : undefined;
  const [groupIds, setGroupIds] = useState<number[]>([]);
  const dragRef = useRef<{ anchor: number; anchorStart: number; starts: Map<number, number> } | null>(null);
  const picked = [selectedId, ...groupIds].filter((id, i, a) => a.indexOf(id) === i && g.stops.some((x) => x.id === id));
  const selection = moveAll ? g.stops.map((x) => x.id) : picked;
  const selectMany = (ids: number[]) => {
    setSelectedId(ids[0]);
    setGroupIds(ids.slice(1));
  };
  useEffect(() => setGroupIds([]), [key, layer]);

  const selectStop = (id: number, multi: boolean) => {
    if (multi) {
      if (selection.includes(id)) {
        if (selection.length === 1) return;
        const rest = selection.filter((x) => x !== id);
        setSelectedId(rest[0]);
        setGroupIds(rest.slice(1));
      } else setGroupIds([...selection.filter((x) => x !== selectedId), id]);
      return;
    }
    // a plain click on a stop that is already selected keeps the group so it can be dragged
    if (!selection.includes(id)) {
      setSelectedId(id);
      setGroupIds([]);
    }
  };
  const setShowGrad = (v: boolean) => updateWork(() => ({ showGrad: v }));
  const setShowGuides = (v: boolean) => updateWork(() => ({ showGuides: v }));
  const setPalette = (v: Upd<[string, string]>) => updateWork((w) => ({ palette: resolve(v, w.palette) }));
  const setBg = (v: string) => updateWork(() => ({ bg: v }));
  const [toast, setToast] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const toastTimer = useRef<number>(0);
  const urls = useRef<string[]>([]);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 1800);
  }, []);

  /* ---------- stop mutations ---------- */
  const patchStop = (id: number, patch: Partial<Stop>) =>
    setG((cur) => ({ ...cur, stops: cur.stops.map((s) => (s.id === id ? { ...s, ...patch } : s)) }));
  const setAllColors = (hex: string) => setG((cur) => ({ ...cur, stops: cur.stops.map((s) => ({ ...s, hex })) }));
  /** Moves one stop, or the whole selection by the same amount so the distances between them stay the same. */
  const movePos = (id: number, pos: number) => {
    if (selection.length < 2 || !selection.includes(id)) return patchStop(id, { pos });
    if (!dragRef.current || dragRef.current.anchor !== id) {
      const starts = new Map(g.stops.filter((x) => selection.includes(x.id)).map((x) => [x.id, x.pos] as const));
      dragRef.current = { anchor: id, anchorStart: starts.get(id) ?? pos, starts };
    }
    const { anchorStart, starts } = dragRef.current;
    const all = [...starts.values()];
    const delta = clamp(pos - anchorStart, -Math.min(...all), 100 - Math.max(...all));
    setG((cur) => ({
      ...cur,
      stops: cur.stops.map((x) => (starts.has(x.id) ? { ...x, pos: Math.round((starts.get(x.id)! + delta) * 10) / 10 } : x)),
    }));
  };
  /** Re-order the list by position once an edit finishes. */
  const commit = () => {
    dragRef.current = null;
    setG((cur) => ({ ...cur, stops: sortedStops(cur.stops) }));
  };

  const addStopAt = (pos: number) => {
    const ss = sortedStops(g.stops);
    let a = ss[0];
    let b = ss[ss.length - 1];
    for (let i = 0; i < ss.length - 1; i++) {
      if (pos >= ss[i].pos && pos <= ss[i + 1].pos) {
        a = ss[i];
        b = ss[i + 1];
        break;
      }
    }
    const t = clamp((pos - a.pos) / (b.pos - a.pos || 1), 0, 1);
    const ca = hexToRgb(a.hex);
    const cb = hexToRgb(b.hex);
    const s: Stop = {
      id: nextId(),
      hex: rgbToHex(ca[0] + (cb[0] - ca[0]) * t, ca[1] + (cb[1] - ca[1]) * t, ca[2] + (cb[2] - ca[2]) * t),
      k: Math.round((a.k + (b.k - a.k) * t) * 100) / 100,
      pos: Math.round(pos * 10) / 10,
    };
    setG({ ...g, stops: sortedStops([...g.stops, s]) });
    setSelectedId(s.id);
  };

  const addInWidestGap = () => {
    const ss = sortedStops(g.stops);
    let best = 0;
    let at = 50;
    for (let i = 0; i < ss.length - 1; i++) {
      const gap = ss[i + 1].pos - ss[i].pos;
      if (gap > best) {
        best = gap;
        at = ss[i].pos + gap / 2;
      }
    }
    addStopAt(at);
  };

  const deleteStop = (id: number) => {
    if (g.stops.length <= 2) return;
    const idx = g.stops.findIndex((s) => s.id === id);
    const stops = g.stops.filter((s) => s.id !== id);
    setG({ ...g, stops });
    setSelectedId(stops[Math.min(idx, stops.length - 1)].id);
  };

  /* ---------- images ---------- */
  const image = images.find((i) => i.id === activeId) ?? null;

  const loadFiles = useCallback(
    (files: File[]) => {
      const imgs = files.filter((f) => f.type.startsWith('image/'));
      if (!imgs.length) {
        notify('That file is not an image');
        return;
      }
      imgs.forEach((f, n) => {
        const url = URL.createObjectURL(f);
        const im = new Image();
        im.onload = () => {
          const id = crypto.randomUUID();
          const info: ImageInfo = { id, url, name: f.name || 'Pasted image', w: im.naturalWidth, h: im.naturalHeight };
          urls.current.push(url);
          setImages((cur) => [...cur, info]);
          setWorks((cur) => ({ ...cur, [id]: { ...structuredClone(cur[keyRef.current] ?? cur.sample), versions: [] } }));
          if (n === 0) setActiveId(id);
          void saveImage({ id, name: info.name, w: info.w, h: info.h, blob: f });
        };
        im.onerror = () => {
          URL.revokeObjectURL(url);
          notify(`Could not read ${f.name || 'that image'}`);
        };
        im.src = url;
      });
    },
    [notify],
  );

  const addBlank = (w = 1440, h = 800, name = 'Blank stage') => {
    const id = crypto.randomUUID();
    setImages((cur) => [...cur, { id, url: '', name, w, h, blank: true }]);
    setWorks((cur) => ({ ...cur, [id]: { ...structuredClone(cur[keyRef.current] ?? cur.sample), versions: [] } }));
    setActiveId(id);
    setExtraIds([]);
  };
  const setSize = (w: number, h: number) =>
    setImages((cur) => cur.map((i) => (i.id === activeId ? { ...i, w: Math.round(clamp(w, 16, 10000)), h: Math.round(clamp(h, 16, 10000)) } : i)));

  // There is always a stage to work on: if none is selected (first run, or all removed), open one.
  useEffect(() => {
    if (!restored || activeId) return;
    if (images.length) setActiveId(images[0].id);
    else addBlank();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restored, activeId, images]);

  const removeImages = (ids: string[]) => {
    images.filter((i) => ids.includes(i.id)).forEach((i) => URL.revokeObjectURL(i.url));
    setImages((cur) => cur.filter((i) => !ids.includes(i.id)));
    setExtraIds((cur) => cur.filter((x) => !ids.includes(x)));
    if (activeId && ids.includes(activeId)) setActiveId(null);
    setWorks((cur) => Object.fromEntries(Object.entries(cur).filter(([k]) => !ids.includes(k))));
    ids.forEach((id) => void deleteImage(id));
  };

  /** Plain click selects one image; Cmd/Ctrl/Shift-click adds or removes it from the selection. */
  const pickImage = (id: string, multi: boolean) => {
    if (!multi || !activeId) {
      setActiveId(id);
      setExtraIds([]);
      return;
    }
    if (id === activeId) {
      if (extraIds.length) {
        setActiveId(extraIds[0]);
        setExtraIds(extraIds.slice(1));
      }
      return;
    }
    setExtraIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  };
  const selectAll = () => {
    if (!images.length) return;
    const first = activeId && images.some((i) => i.id === activeId) ? activeId : images[0].id;
    setActiveId(first);
    setExtraIds(images.filter((i) => i.id !== first).map((i) => i.id));
  };
  const selectedCount = (activeId ? 1 : 0) + extraIds.length;
  const compareItems = extraIds.flatMap((id) => {
    const image = images.find((i) => i.id === id);
    const w = works[id];
    return image && w ? [{ image, background: w.showGrad ? layersBackground(w, previewColor) : 'none', fade: w.showGrad ? w.g.fade ?? 0 : 0, bg: w.bg || '#000000' }] : [];
  });
  const overlayFor = (id: string) => {
    const w = works[id];
    return w && w.showGrad ? layersBackground(w, previewColor) : 'none';
  };

  // Restore saved images after a refresh.
  useEffect(() => {
    if (!saved?.imageIds.length) return;
    let cancelled = false;
    void loadImages(saved.imageIds).then((recs) => {
      if (cancelled) return;
      const byId = new Map<string, ImageInfo>();
      recs.forEach((r) => {
        const url = URL.createObjectURL(r.blob);
        urls.current.push(url);
        byId.set(r.id, { id: r.id, url, name: r.name, w: r.w, h: r.h });
      });
      (saved.blanks ?? []).forEach((b) => byId.set(b.id, { id: b.id, url: '', name: b.name, w: b.w, h: b.h, blank: true }));
      const infos = saved.imageIds.flatMap((id) => byId.get(id) ?? []);
      setImages(infos);
      setActiveId((cur) => (cur && infos.some((i) => i.id === cur) ? cur : null));
      setExtraIds((cur) => cur.filter((id) => infos.some((i) => i.id === id)));
      setRestored(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Persist everything except the image blobs (those are saved on upload).
  useEffect(() => {
    if (!restored) return;
    const t = window.setTimeout(
      () =>
        saveState({
          works,
          imageIds: images.map((i) => i.id),
          activeImageId: activeId,
          compareIds: extraIds,
          blanks: images.filter((i) => i.blank).map((i) => ({ id: i.id, name: i.name, w: i.w, h: i.h })),
        }),
      150,
    );
    return () => window.clearTimeout(t);
  }, [restored, works, images, activeId, extraIds]);

  // Plain functions (not memoised) so they always edit the currently active image.
  const applyCss = (text: string): string | null => {
    try {
      const parsed = parseLayers(text, g.overlay);
      updateWork((w) => {
        const keepBefore = !!parsed.before && w.layer === 'before';
        const first = keepBefore ? parsed.before!.stops[0] : parsed.g.stops[0];
        return { g: parsed.g, before: parsed.before, layer: keepBefore ? 'before' : 'after', selectedId: first.id };
      });
      return null;
    } catch (ex) {
      return ex instanceof Error ? ex.message : 'Could not read that CSS.';
    }
  };
  const importCss = (text: string) => {
    const err = applyCss(text);
    notify(err ?? 'CSS imported');
  };

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const files = Array.from(e.clipboardData?.files ?? []);
      if (files.length) return loadFiles(files);
      const text = e.clipboardData?.getData('text') ?? '';
      if (text.includes('linear-gradient(')) importCss(text);
    };
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, [loadFiles, importCss]);

  /* ---------- output ---------- */
  const css = buildCSS(afterG, beforeG);
  const copy = () => {
    const fallback = () => notify('Copy failed. Use the Copy button on each field');
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(css).then(() => notify('All CSS copied'), fallback);
    else fallback();
  };
  return (
    <>
      <header className="top">
        <div className="sizebar">
          <button
            className="btn sm sizebtn"
            aria-haspopup="dialog"
            onClick={() => {
              setSizeQuery('');
              setSizeOpen(true);
            }}
          >
            {image?.blank ? `${image.w}×${image.h}` : 'Pick a size'} ▾
          </button>
        </div>
        <div className="top-actions">
          <div className="seg" role="group" aria-label="Color mode">
            {(['light', 'dark', 'system'] as const).map((t) => (
              <button key={t} className={'segbtn' + (theme === t ? ' on' : '')} aria-pressed={theme === t} aria-label={t === 'system' ? 'Auto (system)' : t === 'light' ? 'Light mode' : 'Dark mode'} title={t === 'system' ? 'Auto (system)' : t === 'light' ? 'Light mode' : 'Dark mode'} onClick={() => setTheme(t)}>
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d={THEME_ICONS[t]} />
                </svg>
              </button>
            ))}
          </div>
          <button className="btn primary" onClick={() => fileRef.current?.click()}>
            Upload images
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(e) => {
              loadFiles(Array.from(e.target.files ?? []));
              e.target.value = '';
            }}
          />
        </div>
      </header>

      <main className="grid">
        <aside className="code-col" aria-label="CSS output">
          <div className="sec">
            <h2>
              CSS{' '}
              <span className="h2-actions">
                <button className="btn sm" onClick={resetToDefault}>
                  Reset to default
                </button>
                <button className="btn sm primary" onClick={copy}>
                  Copy all
                </button>
              </span>
            </h2>
            <CssEditor css={css} marks={stopLineMarks(css, afterG, beforeG)} selectedIds={selection} onApply={applyCss} />
          </div>
        </aside>

        <section className="stage-col" aria-label="Preview">
          {sizeOpen && (
            <div className="modal-back" onPointerDown={(e) => e.target === e.currentTarget && setSizeOpen(false)}>
              <div className="modal" role="dialog" aria-modal="true" aria-label="Choose stage size">
                <div className="modal-head">
                  <b>Stage size</b>
                  <button className="del" aria-label="Close" onClick={() => setSizeOpen(false)}>
                    &times;
                  </button>
                </div>
              <input
                type="search"
                className="sizesearch"
                placeholder="Search sizes, e.g. 728, 300x250 or leaderboard"
                aria-label="Search stage sizes"
                autoFocus
                value={sizeQuery}
                onChange={(e) => setSizeQuery(e.target.value)}
              />
              {(Object.keys(SIZE_GROUPS) as SizeGroup[]).map((k) => {
                const q = sizeQuery.trim().toLowerCase().replace(/\s+/g, '');
                const list = SIZE_GROUPS[k].filter(([label, w, h]) => !q || `${w}x${h} ${w}×${h} ${label} ${k}`.toLowerCase().replace(/\s+/g, '').includes(q.replace('×', 'x')));
                if (!list.length) return null;
                return (
                <section key={k} className="sizesec">
                  <h3>{k}</h3>
                  <div className="sizetabs">
                    {list.map(([label, w, h]) => {
                      const existing = images.find((i) => i.blank && i.w === w && i.h === h);
                      const on = !!image?.blank && image.w === w && image.h === h;
                      return (
                        <button
                          key={label}
                          title={label}
                          aria-pressed={on}
                          className={'sizetab' + (on ? ' sel' : '') + (existing ? ' has' : '')}
                          onClick={() => {
                            if (existing) {
                              setActiveId(existing.id);
                              setExtraIds([]);
                            } else addBlank(w, h, label);
                            setSizeOpen(false);
                          }}
                        >
                          <b>
                            {w}×{h}
                          </b>
                        </button>
                      );
                    })}
                  </div>
                </section>
                );
              })}
              <section className="sizesec">
                <h3>Custom</h3>
                <form
                  className="sizetab custom"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const w = Math.round(clamp(customW, 16, 10000));
                    const h = Math.round(clamp(customH, 16, 10000));
                    const existing = images.find((i) => i.blank && i.w === w && i.h === h);
                    if (existing) {
                      setActiveId(existing.id);
                      setExtraIds([]);
                    } else addBlank(w, h, 'Custom');
                    setSizeOpen(false);
                  }}
                >
                  <input type="number" aria-label="Custom width" min={16} max={10000} value={customW} onChange={(e) => setCustomW(Number(e.target.value))} />
                  <span>×</span>
                  <input type="number" aria-label="Custom height" min={16} max={10000} value={customH} onChange={(e) => setCustomH(Number(e.target.value))} />
                  <button className="btn sm" type="submit">
                    Add custom
                  </button>
                </form>
              </section>
              </div>
            </div>
          )}
          <div className="toolbar">
            <div className="seg" role="group" aria-label="Layer being edited" title="::after paints on top of ::before. The CSS always includes z-index 1 (::before) and 2 (::after).">
              {(['after', 'before'] as const).map((l) => {
                const lg = l === 'after' ? afterG : beforeG;
                if (!lg) {
                  return (
                    <button key={l} className="segbtn" onClick={addBefore}>
                      + ::before
                    </button>
                  );
                }
                return (
                  <button
                    key={l}
                    className={'segbtn layerbtn ' + l + (layer === l ? ' on' : '')}
                    onClick={() => switchLayer(l)}
                  >
                    ::{l}
                  </button>
                );
              })}
              {beforeG && (
                <button className="segbtn" aria-label="Remove ::before layer" title="Remove ::before" onClick={removeBefore}>
                  &times;
                </button>
              )}
            </div>
            <label className="chk">
              <input type="checkbox" checked={showGrad} onChange={(e) => setShowGrad(e.target.checked)} /> Gradient
            </label>
            <label className="chk" title="Dragging any stop moves all stops of this layer, keeping the distances between them.">
              <input type="checkbox" checked={moveAll} onChange={(e) => setMoveAll(e.target.checked)} /> Move together
            </label>
            <button
              className={'btn sm' + ((g.fade ?? 0) > 0 ? ' on' : '')}
              title="Optional left/right edge mask: mask-image: linear-gradient(to right, transparent, #000 15%, #000 85%, transparent)"
              onClick={() => setG({ ...g, fade: (g.fade ?? 0) > 0 ? 0 : 15 })}
            >
              {(g.fade ?? 0) > 0 ? 'Remove mask' : 'Add mask'}
            </button>
            <label className="chk" title="Preview only. Your real colors and the CSS are not changed.">
              <input type="checkbox" checked={redPreview} onChange={(e) => setRedPreview(e.target.checked)} /> Preview in red
            </label>
            <label className="chk">
              <input type="checkbox" checked={showGuides} onChange={(e) => setShowGuides(e.target.checked)} /> Stop guides
            </label>
            <label className="chk" title="Edge line = where the gradient is still at least this visible (% opacity). Raise it to see where it clearly covers things.">
              Edge visibility {edgeThr}%
              <input type="range" min={1} max={50} value={edgeThr} onChange={(e) => setEdgeThr(Number(e.target.value))} style={{ width: 80, marginLeft: 6 }} />
            </label>
            <span className="hint">{image ? `${image.name} · ${image.w}×${image.h}` : ''}</span>
          </div>
          <Stage
            gradient={g}
            selectedIds={selection}
            overlay={showGrad ? layersBackground(cur, previewColor) : 'none'}
            fade={afterG.fade ?? 0}
            showGuides={showGuides}
            edges={showGrad ? edgeLines : []}
            bg={bg}
            image={image}
            onSelect={selectStop}
            onSelectMany={selectMany}
            onMove={movePos}
            onCommit={commit}
            onFiles={loadFiles}
          />
          <div className="thumbbar">
            <span className="hint-l">{selectedCount > 1 ? `${selectedCount} selected` : 'Cmd/Ctrl-click to select several'}</span>
            <button className="btn sm" onClick={() => addBlank()}>
              Blank stage
            </button>
            <button className="btn sm" disabled={images.length < 2} onClick={selectAll}>
              Select all
            </button>
            <button
              className="btn sm"
              disabled={!selectedCount}
              onClick={() => removeImages([...(activeId ? [activeId] : []), ...extraIds])}
            >
              Remove selected
            </button>
          </div>
          <div className="thumbs" role="listbox" aria-label="Images" aria-multiselectable="true">
            {images.map((im) => {
              const sel = im.id === activeId || extraIds.includes(im.id);
              return (
                <div key={im.id} className={'thumb' + (sel ? ' sel' : '') + (im.id === activeId ? ' primary' : '')}>
                  <button
                    className="thumb-pick"
                    role="option"
                    aria-selected={sel}
                    title={im.name}
                    onClick={(e) => pickImage(im.id, e.metaKey || e.ctrlKey || e.shiftKey)}
                  >
                    {im.blank ? <span className="thumb-blank" style={{ background: works[im.id]?.bg || '#000000' }} /> : <img src={im.url} alt={im.name} />}
                    <span className="thumb-ov" style={{ background: overlayFor(im.id) }} />
                  </button>
                  <button className="thumb-x" aria-label={`Remove ${im.name}`} onClick={() => removeImages([im.id])}>
                    &times;
                  </button>
                </div>
              );
            })}
          </div>
          <ComparePreview items={compareItems} onPick={(id) => pickImage(id, false)} />
          <Track gradient={g} selectedIds={selection} onSelect={selectStop} onMove={movePos} onCommit={commit} onAdd={addStopAt} />
        </section>

        <aside className="panel">
          <div className="sec">
            <h2>Direction</h2>
            <label className="f">
              <span>Angle</span>
              <input type="range" min={0} max={360} step={1} value={g.angle} onChange={(e) => setG({ ...g, angle: Number(e.target.value) })} />
              <NumField label="Angle in degrees" value={g.angle} min={0} max={360} step={1} onChange={(v) => setG({ ...g, angle: v })} />
            </label>
            <div className="dirs">
              {(
                [
                  ['To bottom', 180],
                  ['To top', 0],
                  ['To right', 90],
                  ['To left', 270],
                ] as const
              ).map(([label, angle]) => (
                <button key={label} className="btn sm" onClick={() => setG({ ...g, angle })}>
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="sec">
            <h2>
              Stops{' '}
              <button className="btn sm" onClick={addInWidestGap}>
                Add stop
              </button>
            </h2>
            <div className="stops">
              {g.stops.map((s, i) => (
                <StopRow
                  key={s.id}
                  stop={s}
                  index={i}
                  selected={selection.includes(s.id)}
                  gradient={g}
                  canDelete={g.stops.length > 2}
                  onSelect={(multi) => selectStop(s.id, multi)}
                  onChange={(patch) => patchStop(s.id, patch)}
                  onCommit={commit}
                  onDelete={() => deleteStop(s.id)}
                />
              ))}
            </div>
          </div>

          <div className="sec">
            <h2>Stage</h2>
            <label className="f two">
              <span>Background</span>
              <span className="pal">
                <input type="color" aria-label="Stage background color" value={bg} onChange={(e) => setBg(e.target.value)} />
                <span className="eff">{bg}</span>
                {[['Black', '#000000'], ['White', '#ffffff']].map(([name, hex]) => (
                  <button
                    key={hex}
                    type="button"
                    className={'bgchip' + (bg.toLowerCase() === hex ? ' on' : '')}
                    style={{ background: hex }}
                    aria-label={`${name} background`}
                    aria-pressed={bg.toLowerCase() === hex}
                    title={name}
                    onClick={() => setBg(hex)}
                  />
                ))}
              </span>
            </label>
            {image?.blank ? (
              <>
                <label className="f two">
                  <span>Width px</span>
                  <NumField label="Stage width in pixels" value={image.w} min={16} max={10000} step={1} onChange={(v) => setSize(v, image.h)} />
                </label>
                <label className="f two">
                  <span>Height px</span>
                  <NumField label="Stage height in pixels" value={image.h} min={16} max={10000} step={1} onChange={(v) => setSize(image.w, v)} />
                </label>
              </>
            ) : (
              <p className="sub">
                {image ? `Size comes from the image (${image.w}×${image.h}).` : 'Add a blank stage to set your own size.'}
              </p>
            )}
          </div>

          <div className="sec">
            <h2>Versions{image ? ` · ${image.w}×${image.h}` : ''}</h2>
            <form
              className="verform"
              onSubmit={(e) => {
                e.preventDefault();
                saveVersion();
              }}
            >
              <input type="text" aria-label="Version name" placeholder={`v${versions.length + 1}`} value={versionName} onChange={(e) => setVersionName(e.target.value)} />
              <button className="btn sm primary" type="submit">
                Save version
              </button>
            </form>
            <div className="presets" role="group" aria-label="Presets">
              <span className="hint-l">Presets</span>
              {PRESETS.map((p) => (
                <button key={p.name} className={'btn sm' + (image?.blank && image.w === p.w && image.h === p.h && css === p.css ? ' primary' : '')} onClick={() => applyPreset(p)}>
                  {p.name}
                </button>
              ))}
            </div>
            {versions.length === 0 ? (
              <p className="sub">Save a snapshot of this stage's gradient. Each size keeps its own versions.</p>
            ) : (
              <ul className="vers">
                {versions.map((v) => (
                  <li key={v.id} className="ver">
                    <div className="ver-main">
                      <span className="stop-name">{v.name}</span>
                      {versionCss(v) === css && <span className="badge">Current</span>}
                      <span className="eff">{new Date(v.savedAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                    <div className="ver-actions">
                      <button className="btn sm" onClick={() => restoreVersion(v.id)}>
                        Restore
                      </button>
                      <button className="btn sm" onClick={() => copyVersion(v.id)}>
                        Copy CSS
                      </button>
                      <button className="del" aria-label={`Delete ${v.name}`} onClick={() => deleteVersion(v.id)}>
                        &times;
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="sec">
            <h2>Container</h2>
            <label className="f two">
              <span>Selector</span>
              <input
                type="text"
                spellCheck={false}
                value={g.selector}
                onChange={(e) => setG({ ...g, selector: e.target.value || '#backgroundContainer' })}
              />
            </label>
            <label className="f">
              <span>--image-overlay</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                disabled={!g.useVar}
                value={g.overlay}
                onChange={(e) => setG({ ...g, overlay: Number(e.target.value) })}
              />
              <NumField label="--image-overlay" value={g.overlay} min={0} max={1} step={0.01} disabled={!g.useVar} onChange={(v) => setG({ ...g, overlay: v })} />
            </label>
            <label className="f">
              <span>Edge fade %</span>
              <input type="range" min={0} max={50} step={1} value={g.fade ?? 0} onChange={(e) => setG({ ...g, fade: Number(e.target.value) })} />
              <NumField label="Edge fade in percent" value={g.fade ?? 0} min={0} max={50} step={1} onChange={(v) => setG({ ...g, fade: v })} />
            </label>
            <label className="chk">
              <input type="checkbox" checked={g.useVar} onChange={(e) => setG({ ...g, useVar: e.target.checked })} /> Scale stop opacity with{' '}
              <code>--image-overlay</code>
            </label>
          </div>

          <div className="sec">
            <h2>Colors</h2>
            {(['after', 'before'] as const).map((l) => {
              const lg = l === 'after' ? afterG : beforeG;
              if (!lg) return null;
              return (
                <div className="pal" key={l}>
                  <input type="color" aria-label={`Color for all ::${l} stops`} value={lg.stops[0].hex} onChange={(e) => setLayerColor(l, e.target.value)} />
                  <span className="stop-name">::{l} color</span>
                  <span className="eff">{new Set(lg.stops.map((x) => x.hex)).size > 1 ? 'mixed' : 'same color'}</span>
                  {layer !== l && (
                    <button className="btn sm" onClick={() => switchLayer(l)}>
                      Edit
                    </button>
                  )}
                </div>
              );
            })}
            {palette.map((hex, i) => {
              const [r, gr, b] = hexToRgb(hex);
              return (
                <div className="pal" key={i}>
                  <input
                    type="color"
                    aria-label={`Color ${i + 1}`}
                    value={hex}
                    onChange={(e) => setPalette((p) => (i === 0 ? [e.target.value, p[1]] : [p[0], e.target.value]))}
                  />
                  <span className="stop-name">Color {i + 1}</span>
                  <span className="eff">
                    {r}, {gr}, {b}
                  </span>
                  <button className="btn sm" onClick={() => selection.forEach((id) => patchStop(id, { hex }))}>
                    Selected stop
                  </button>
                  <button className="btn sm" onClick={() => setAllColors(hex)}>
                    All ::{layer}
                  </button>
                </div>
              );
            })}
          </div>
        </aside>
      </main>
      <div className={'toast' + (toast ? ' on' : '')} role="status">
        {toast}
      </div>
    </>
  );
}
