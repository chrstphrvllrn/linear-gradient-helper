export type Vec = [number, number];

export interface Geom {
  W: number;
  H: number;
  /** unit vector along the gradient line */
  d: Vec;
  /** unit vector across the gradient line (always points right-ish) */
  p: Vec;
  /** gradient line length in px */
  L: number;
  /** half the extent across the gradient line */
  half: number;
}

export function geom(W: number, H: number, angle: number): Geom {
  const a = (angle * Math.PI) / 180;
  const d: Vec = [Math.sin(a), -Math.cos(a)];
  let p: Vec = [Math.cos(a), Math.sin(a)];
  if (p[0] < -1e-9 || (Math.abs(p[0]) < 1e-9 && p[1] < 0)) p = [-p[0], -p[1]];
  return {
    W,
    H,
    d,
    p,
    L: Math.abs(W * Math.sin(a)) + Math.abs(H * Math.cos(a)),
    half: (Math.abs(W * Math.cos(a)) + Math.abs(H * Math.sin(a))) / 2,
  };
}

/** Where stop `t` (0..1) sits on the center line of the box. */
export function stopPoint(g: Geom, t: number): Vec {
  return [g.W / 2 + g.d[0] * (t - 0.5) * g.L, g.H / 2 + g.d[1] * (t - 0.5) * g.L];
}

/** Where to draw the drag handle: on the guide line, as close to the edge as stays inside the box. */
export function handlePoint(g: Geom, t: number): Vec {
  const P = stopPoint(g, t);
  const m = 20;
  const inside = (q: Vec) => q[0] >= m && q[0] <= g.W - m && q[1] >= m && q[1] <= g.H - m;
  const step = Math.max(4, g.half / 30);
  for (let s = g.half - m; s >= 0; s -= step) {
    const q: Vec = [P[0] + g.p[0] * s, P[1] + g.p[1] * s];
    if (inside(q)) return q;
  }
  return [Math.min(Math.max(P[0], m), g.W - m), Math.min(Math.max(P[1], m), g.H - m)];
}

/** Pointer offset from the box's top-left -> position along the gradient line (0..1 inside the box). */
export function tFromOffset(g: Geom, x: number, y: number): number {
  return 0.5 + ((x - g.W / 2) * g.d[0] + (y - g.H / 2) * g.d[1]) / g.L;
}
