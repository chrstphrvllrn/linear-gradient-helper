export interface Stop {
  id: number;
  hex: string;
  /** opacity multiplier, 0..1 */
  k: number;
  /** position in percent, 0..100 */
  pos: number;
}

export interface GradientState {
  selector: string;
  overlay: number;
  useVar: boolean;
  angle: number;
  stops: Stop[];
  /** soft fade at the left and right edges, in percent of the width (0 = off). Shared by both layers. */
  fade?: number;
}

export const DEFAULT_SELECTOR = '#backgroundContainer';

export const DEFAULT_CSS = `#backgroundContainer {
  --image-overlay: 0.96;
}

#backgroundContainer::before {
  content: "";
  position: absolute;
  inset: 0;
  z-index: 1;
  background: linear-gradient(
    to top,
    rgb(0 0 0 / 0) 0%,
    rgb(0 0 0 / calc(var(--image-overlay) * 0.27)) 5.3%,
    rgb(0 0 0 / 0) 17%
  );
  pointer-events: none;
}

#backgroundContainer::after {
  content: "";
  position: absolute;
  inset: 0;
  z-index: 2;
  background: linear-gradient(
    to bottom,
    rgb(254 253 249 / calc(var(--image-overlay) * 0.01)) 0%,
    rgb(254 253 249 / calc(var(--image-overlay) * 0.21)) 11.5%,
    rgb(254 253 249 / calc(var(--image-overlay) * 0.22)) 19.3%,
    rgb(254 253 249 / 0) 33.2%
  );
  pointer-events: none;
}`;

let uid = 0;
export const nextId = (): number => ++uid;
/** Make sure freshly created ids never collide with ids restored from storage. */
export const reserveIds = (max: number): void => {
  uid = Math.max(uid, max);
};

export const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
export const fmt = (n: number | string): string => String(parseFloat(Number(n).toFixed(3)));

export function hexToRgb(hex: string): [number, number, number] {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
}

/** One distinct color per stop, used for its guide line, handle, track pin and name in the list. */
export const GUIDE_COLORS = ['#ff4d4d', '#ff9f1a', '#ffe14d', '#3ddc84', '#19d3da', '#4d8dff', '#a066ff', '#ff5fc8', '#b6ff4d', '#ffffff'];
export const guideColor = (index: number): string => GUIDE_COLORS[index % GUIDE_COLORS.length];

export const sortedStops = (stops: Stop[]): Stop[] => stops.slice().sort((a, b) => a.pos - b.pos);

export function effAlpha(s: Stop, st: Pick<GradientState, 'useVar' | 'overlay'>): number {
  return clamp(st.useVar ? st.overlay * s.k : s.k, 0, 1);
}

export function dirText(angle: number): string {
  const a = angle % 360;
  if (a === 180) return 'to bottom';
  if (a === 0) return 'to top';
  if (a === 90) return 'to right';
  if (a === 270) return 'to left';
  return fmt(angle) + 'deg';
}

/** Resolved (numeric alpha) gradient for the live preview. */
export function previewGradient(st: GradientState, dir: string, colorOverride?: string): string {
  const parts = sortedStops(st.stops).map((s) => {
    const [r, g, b] = hexToRgb(colorOverride ?? s.hex);
    return `rgba(${r},${g},${b},${effAlpha(s, st).toFixed(4)}) ${fmt(s.pos)}%`;
  });
  return `linear-gradient(${dir}, ${parts.join(', ')})`;
}

/** Mask that fades the layer out toward the left and right edges. */
export const fadeMask = (pct: number): string =>
  `linear-gradient(to right, transparent, #000 ${fmt(pct)}%, #000 ${fmt(100 - pct)}%, transparent)`;

function pseudoBlock(st: GradientState, pseudo: 'before' | 'after', z?: number): string {
  const alpha = (s: Stop): string => {
    if (s.k === 0) return '0';
    return st.useVar ? `calc(var(--image-overlay) * ${fmt(s.k)})` : fmt(s.k);
  };
  const stops = sortedStops(st.stops)
    .map((s) => {
      const [r, g, b] = hexToRgb(s.hex);
      return `    rgb(${r} ${g} ${b} / ${alpha(s)}) ${fmt(s.pos)}%`;
    })
    .join(',\n');
  const mask = st.fade ? `  -webkit-mask-image: ${fadeMask(st.fade)};\n  mask-image: ${fadeMask(st.fade)};\n` : '';
  return `${st.selector}::${pseudo} {\n  content: "";\n  position: absolute;\n  inset: 0;\n${z === undefined ? '' : `  z-index: ${z};\n`}  background: linear-gradient(\n    ${dirText(st.angle)},\n${stops}\n  );\n${mask}  pointer-events: none;\n}`;
}

/** The same output split into separately copyable parts. */
export function buildParts(after: GradientState, before?: GradientState | null): { vars: string | null; before: string | null; after: string } {
  return {
    vars: after.useVar ? `${after.selector} {\n  --image-overlay: ${fmt(after.overlay)};\n}` : null,
    before: before ? pseudoBlock(before, 'before', 1) : null,
    after: pseudoBlock(after, 'after', 2),
  };
}

/** `after` carries the shared selector / --image-overlay; `before` is an optional second layer. */
export function buildCSS(after: GradientState, before?: GradientState | null): string {
  let css = '';
  if (after.useVar) css += `${after.selector} {\n  --image-overlay: ${fmt(after.overlay)};\n}\n\n`;
  if (before) css += pseudoBlock(before, 'before', 1) + '\n\n';
  return css + pseudoBlock(after, 'after', 2);
}

function splitTop(str: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of str) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  if (cur.trim()) out.push(cur);
  return out.map((s) => s.trim());
}

interface ParsedColor {
  hex: string;
  k: number;
  usesVar: boolean;
}

function parseColor(input: string): ParsedColor {
  const str = input.trim();
  const hexM = str.match(/^#([0-9a-f]{3,8})$/i);
  if (hexM) {
    let h = hexM[1];
    if (h.length === 3 || h.length === 4) h = h.split('').map((c) => c + c).join('');
    if (h.length !== 6 && h.length !== 8) throw new Error(`Cannot read color "${str}".`);
    const [r, g, b] = hexToRgb(h.slice(0, 6));
    return { hex: rgbToHex(r, g, b), k: h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1, usesVar: false };
  }
  const m = str.match(/^rgba?\(([\s\S]*)\)$/i);
  if (!m) throw new Error(`Cannot read color "${str}". Use rgb() or a hex color.`);
  const inner = m[1].trim();
  let alphaStr: string | null = null;
  let rgbPart = inner;
  const slash = inner.indexOf('/');
  if (slash >= 0) {
    rgbPart = inner.slice(0, slash);
    alphaStr = inner.slice(slash + 1);
  } else if (inner.includes(',')) {
    const p = inner.split(',');
    if (p.length === 4) {
      alphaStr = p[3];
      rgbPart = p.slice(0, 3).join(' ');
    }
  }
  const nums = rgbPart.trim().split(/[\s,]+/).map(Number);
  if (nums.length !== 3 || nums.some((n) => !Number.isFinite(n))) throw new Error(`Cannot read color "${str}".`);
  let k = 1;
  let usesVar = false;
  if (alphaStr !== null) {
    const a = alphaStr.trim();
    if (/var\(/.test(a)) {
      const mm = a.match(/\*\s*(-?[\d.]+)/) ?? a.match(/(-?[\d.]+)\s*\*/);
      k = mm ? Number(mm[1]) : 1;
      usesVar = true;
    } else if (a.endsWith('%')) k = parseFloat(a) / 100;
    else k = Number(a);
    if (!Number.isFinite(k)) throw new Error(`Cannot read opacity "${a}".`);
  }
  return { hex: rgbToHex(nums[0], nums[1], nums[2]), k: clamp(k, 0, 1), usesVar };
}

function readFade(src: string): number {
  const m = src.match(/mask-image\s*:\s*linear-gradient\(\s*to right,\s*transparent,\s*#000\s+([\d.]+)%/);
  return m ? clamp(Number(m[1]), 0, 50) : 0;
}

export function parseCSS(src: string, fallbackOverlay: number, gradSrc: string = src): GradientState {
  const sm = src.match(/([^{}\s][^{}]*?)\s*\{/);
  const selector = sm ? sm[1].replace(/::after\s*$/, '').trim() : DEFAULT_SELECTOR;
  const om = src.match(/--image-overlay\s*:\s*([\d.]+)/);
  const overlay = om ? clamp(Number(om[1]), 0, 1) : fallbackOverlay;

  const start = gradSrc.indexOf('linear-gradient(');
  if (start < 0) throw new Error('No linear-gradient( found in that CSS.');
  const from = start + 'linear-gradient('.length;
  let depth = 1;
  let end = from;
  for (; end < gradSrc.length && depth > 0; end++) {
    if (gradSrc[end] === '(') depth++;
    else if (gradSrc[end] === ')') depth--;
  }
  if (depth !== 0) throw new Error('The linear-gradient( is missing its closing bracket.');

  const parts = splitTop(gradSrc.slice(from, end - 1));
  let angle = 180;
  const first = parts[0] ?? '';
  let dm: RegExpMatchArray | null;
  if ((dm = first.match(/^to\s+(top|bottom|left|right)$/i))) {
    angle = { top: 0, right: 90, bottom: 180, left: 270 }[dm[1].toLowerCase() as 'top' | 'right' | 'bottom' | 'left'];
    parts.shift();
  } else if ((dm = first.match(/^(-?[\d.]+)deg$/i))) {
    angle = ((Number(dm[1]) % 360) + 360) % 360;
    parts.shift();
  } else if (/^to\s+\w+\s+\w+$/i.test(first)) {
    const w = first.toLowerCase().split(/\s+/).slice(1).sort().join(' ');
    const corners: Record<string, number> = { 'right top': 45, 'bottom right': 135, 'bottom left': 225, 'left top': 315 };
    angle = corners[w] ?? 180;
    parts.shift();
  }
  if (parts.length < 2) throw new Error('A gradient needs at least two color stops.');

  let anyVar = false;
  const raw = parts.map((p) => {
    const pm = p.match(/^([\s\S]+?)\s+(-?[\d.]+)%\s*$/);
    const col = parseColor(pm ? pm[1] : p);
    if (col.usesVar) anyVar = true;
    return { hex: col.hex, k: col.k, pos: pm ? clamp(Number(pm[2]), 0, 100) : null };
  });
  const stops: Stop[] = raw.map((s, n) => ({
    id: nextId(),
    hex: s.hex,
    k: s.k,
    pos: s.pos ?? Math.round((n / (raw.length - 1)) * 1000) / 10,
  }));
  return { selector, overlay, useVar: anyVar, angle, stops, fade: readFade(gradSrc) };
}

/** A saved snapshot of a stage's gradient (both layers). */
export interface Version {
  id: string;
  name: string;
  savedAt: number;
  g: GradientState;
  before: { angle: number; stops: Stop[] } | null;
}

/** Everything the tools edit for one image. Each image (and the sample screen) has its own. */
export interface Work {
  g: GradientState;
  selectedId: number;
  palette: [string, string];
  showGrad: boolean;
  showGuides: boolean;
  importText: string;
  /** stage background color */
  bg: string;
  /** optional second gradient, written as ::before (shares selector and --image-overlay with ::after) */
  before?: { angle: number; stops: Stop[] } | null;
  /** which layer the tools are editing */
  layer?: 'after' | 'before';
  /** saved versions of this stage, newest first */
  versions?: Version[];
}

export function defaultWork(): Work {
  const { g, before } = parseLayers(DEFAULT_CSS, 0.96);
  return { g, before, layer: 'after', selectedId: g.stops[0].id, palette: ['#000000', '#fefdf9'], showGrad: true, showGuides: true, importText: DEFAULT_CSS, bg: '#000000' };
}

export type Layer = 'after' | 'before';

/** The gradient the tools edit for a given layer (null when there is no ::before). */
export function layerGradient(w: Work, layer: Layer): GradientState | null {
  if (layer === 'after') return w.g;
  return w.before ? { ...w.g, angle: w.before.angle, stops: w.before.stops } : null;
}

/** Preview background for all layers: ::after paints above ::before. */
export function layersBackground(w: Work, colorOverride?: string): string {
  return [w.g, layerGradient(w, 'before')]
    .filter((x): x is GradientState => !!x)
    .map((x) => previewGradient(x, `${x.angle}deg`, colorOverride))
    .join(', ');
}

/** Read a full block of CSS: an optional ::before and ::after, sharing selector and --image-overlay. */
export function parseLayers(src: string, fallbackOverlay: number): { g: GradientState; before: { angle: number; stops: Stop[] } | null } {
  const bodies: Partial<Record<Layer, string>> = {};
  for (const m of src.matchAll(/::(before|after)\s*\{([^}]*)\}/g)) bodies[m[1] as Layer] ??= m[2];
  if (!bodies.after && !bodies.before) return { g: parseCSS(src, fallbackOverlay), before: null };
  const main = parseCSS(src, fallbackOverlay, bodies.after ?? bodies.before);
  if (!bodies.after || !bodies.before) return { g: main, before: null };
  const b = parseCSS(src, fallbackOverlay, bodies.before);
  return { g: { ...main, useVar: main.useVar || b.useVar, fade: main.fade }, before: { angle: b.angle, stops: b.stops } };
}

/**
 * Where the gradient visibly ends: the last position (0..100) whose rendered opacity is still
 * at or above `threshold`, found by following the interpolated alpha curve between stops.
 * Null when it is still visible at the far edge (or never visible).
 */
export function gradientEdge(st: GradientState, threshold = 0.04): number | null {
  const ss = sortedStops(st.stops);
  const a = ss.map((s) => effAlpha(s, st));
  let edge: number | null = null;
  for (let i = ss.length - 2; i >= 0; i--) {
    const [a0, a1] = [a[i], a[i + 1]];
    if (Math.max(a0, a1) < threshold) continue;
    if (a1 >= threshold) return null; // still visible going into the last visible segment's end
    // a1 < threshold <= a0: crossing point on this segment
    edge = ss[i].pos + ((a0 - threshold) / (a0 - a1)) * (ss[i + 1].pos - ss[i].pos);
    return Math.round(edge * 10) / 10;
  }
  return null;
}

/**
 * Which CSS line belongs to which stop, in the order `buildCSS` prints them
 * (::before block first, then ::after). Keyed by line number.
 */
export function stopLineMarks(css: string, after: GradientState, before?: GradientState | null): Map<number, { id: number; index: number }> {
  const order: { id: number; index: number }[] = [];
  for (const st of [before, after]) {
    if (st) sortedStops(st.stops).forEach((s) => order.push({ id: s.id, index: st.stops.findIndex((x) => x.id === s.id) }));
  }
  const out = new Map<number, { id: number; index: number }>();
  let n = 0;
  css.split('\n').forEach((line, i) => {
    if (/^\s+rgb\(/.test(line) && n < order.length) out.set(i, order[n++]);
  });
  return out;
}
