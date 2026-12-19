import type { Floor, Item, Opening, Pt, Wall } from './types';

export const D2R = Math.PI / 180;
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const uid = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID().slice(0, 8) : Math.random().toString(36).slice(2, 10));
export const newId = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16)));
export const snap05 = (v: number, on = true) => (on ? Math.round(v * 20) / 20 : v);

export interface WV { L: number; ux: number; uy: number; nx: number; ny: number }
export function wv(w: Wall): WV {
  const dx = w.x2 - w.x1, dy = w.y2 - w.y1, L = Math.hypot(dx, dy) || 1e-9;
  return { L, ux: dx / L, uy: dy / L, nx: -dy / L, ny: dx / L };
}
export interface OpG extends WV { w: Wall; s: number; cx: number; cy: number }
export function opGeom(f: Floor, op: Pick<Opening, 'wallId' | 't'>): OpG | null {
  const w = f.walls.find((x) => x.id === op.wallId);
  if (!w) return null;
  const v = wv(w), s = op.t * v.L;
  return { w, ...v, s, cx: w.x1 + v.ux * s, cy: w.y1 + v.uy * s };
}
export function distSeg(px: number, py: number, x1: number, y1: number, x2: number, y2: number) {
  const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy || 1e-12;
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / l2, 0, 1);
  return { d: Math.hypot(px - x1 - t * dx, py - y1 - t * dy), t };
}
export function polyArea(p: Pt[]) { let a = 0; for (let i = 0; i < p.length; i++) { const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length]; a += x1 * y2 - x2 * y1; } return a / 2; }
export function centroid(p: Pt[]): Pt {
  const A = polyArea(p); if (Math.abs(A) < 1e-9) return p[0];
  let cx = 0, cy = 0;
  for (let i = 0; i < p.length; i++) { const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length]; const f = x1 * y2 - x2 * y1; cx += (x1 + x2) * f; cy += (y1 + y2) * f; }
  return [cx / (6 * A), cy / (6 * A)];
}
export function inPoly(x: number, y: number, p: Pt[]) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, yi] = p[i], [xj, yj] = p[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; }
  return c;
}
export function toLocal(it: Item, x: number, y: number): Pt { const a = it.rot * D2R, dx = x - it.x, dy = y - it.y; return [dx * Math.cos(a) + dy * Math.sin(a), -dx * Math.sin(a) + dy * Math.cos(a)]; }
export function toWorldI(it: Pick<Item, 'x' | 'y' | 'rot'>, lx: number, ly: number): Pt { const a = it.rot * D2R; return [it.x + lx * Math.cos(a) - ly * Math.sin(a), it.y + lx * Math.sin(a) + ly * Math.cos(a)]; }

export interface Box { x0: number; y0: number; x1: number; y1: number; w: number; h: number }
/** Bounds of everything on a floor (walls, rooms, items) */
export function floorBounds(f: Floor): Box | null {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  const add = (x: number, y: number) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
  f.walls.forEach((w) => { add(w.x1, w.y1); add(w.x2, w.y2); });
  f.rooms.forEach((r) => r.points.forEach((p) => add(p[0], p[1])));
  f.items.forEach((i) => { const r = Math.hypot(i.w, i.d) / 2; add(i.x - r, i.y - r); add(i.x + r, i.y + r); });
  if (x0 > x1) return null;
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}
/** Outer bounds of the walls including their thickness */
export function wallBounds(f: Floor): Box | null {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const w of f.walls) { const t = w.thickness / 2; x0 = Math.min(x0, w.x1 - t, w.x2 - t); y0 = Math.min(y0, w.y1 - t, w.y2 - t); x1 = Math.max(x1, w.x1 + t, w.x2 + t); y1 = Math.max(y1, w.y1 + t, w.y2 + t); }
  if (x0 > x1) return null;
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}
export const fmtLen = (m: number) => (m >= 1 ? m.toFixed(2) + ' m' : Math.round(m * 100) + ' cm');
export const lvS = (m: number) => (m > 1e-6 ? '+' : m < -1e-6 ? '−' : '±') + Math.abs(m).toFixed(3);
