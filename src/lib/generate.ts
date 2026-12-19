// Rule-based floor plan generator. A house is one or more rectangular blocks (main house, wings, garage);
// each block is cut into bands of rooms. Walls are worked out from the rooms (shared edge = interior wall,
// free edge = exterior wall), doors follow a route from every room to the exit, and all doors swing toward the exit.
import type { Floor, Item, Opening, Project, Pt, Wall } from './types';
import { blank, mkFloor, autoStairs, stairDims } from './project';
import { PROTO } from './catalog';
import { uid } from './geometry';
import { L } from './i18n';
import { applyStyle, roomKind, STYLES, type RoomKind } from './styles';
import { applyWallSys, defSpec } from './specs';
import { orientDoorsToExit } from './doors';

export interface RoomDef { name: string; w?: number; weight?: number; kind?: RoomKind }
export interface BandDef { depth: number; rooms: RoomDef[]; corridor?: boolean }
/** A rectangular block. Bands run top → bottom (dir 'h', default) or left → right (dir 'v'). */
export interface BlockDef { x: number; y: number; w: number; d: number; bands: BandDef[]; dir?: 'h' | 'v' }
export interface FloorDef { name?: string; blocks: BlockDef[]; height?: number }
export interface Rect { x0: number; y0: number; x1: number; y1: number }
export interface Built extends Rect { name: string; kind: RoomKind; corridor: boolean }

const EXT = 0.43, INT = 0.12, r2 = (v: number) => Math.round(v * 20) / 20, eq = (a: number, b: number) => Math.abs(a - b) < 1e-3;
const isStairHall = (r: Built) => /шат|stair/i.test(r.name);
const hubScore = (r: Built) => (r.corridor || r.kind === 'hall' ? 3 : r.kind === 'living' ? 2 : r.kind === 'kitchen' ? 1 : 0);

// ---------- rooms from blocks ----------
function blockRooms(b: BlockDef): Built[] {
  const out: Built[] = [], v = b.dir === 'v', W = v ? b.d : b.w, D = v ? b.w : b.d;
  const sumD = b.bands.reduce((a, x) => a + x.depth, 0), ys = [0];
  b.bands.forEach((bd, i) => ys.push(i === b.bands.length - 1 ? D : r2(ys[i] + bd.depth * D / sumD)));
  b.bands.forEach((bd, bi) => {
    const fixed = bd.rooms.reduce((a, r) => a + (r.w || 0), 0), ws = bd.rooms.reduce((a, r) => a + (r.w ? 0 : r.weight ?? 1), 0);
    let x = 0;
    bd.rooms.forEach((r, ri) => {
      const last = ri === bd.rooms.length - 1, x1 = last ? W : x + r2(r.w ?? (W - fixed) * (r.weight ?? 1) / (ws || 1));
      const loc = { x0: x, x1, y0: ys[bi], y1: ys[bi + 1] };
      const g = v ? { x0: b.x + loc.y0, x1: b.x + loc.y1, y0: b.y + loc.x0, y1: b.y + loc.x1 } : { x0: b.x + loc.x0, x1: b.x + loc.x1, y0: b.y + loc.y0, y1: b.y + loc.y1 };
      out.push({ ...g, name: r.name, kind: bd.corridor ? 'hall' : r.kind ?? roomKind(r.name), corridor: !!bd.corridor });
      x = x1;
    });
  });
  return out;
}

// ---------- walls from room edges ----------
interface Seg { h: boolean; c: number; a: number; b: number; ext: boolean; wall?: Wall }
function wallsFromRooms(rooms: Built[]): Seg[] {
  const lines = new Map<string, { h: boolean; c: number; iv: { a: number; b: number; side: number }[] }>();
  const add = (h: boolean, c: number, a: number, b: number, side: number) => { const k = (h ? 'h' : 'v') + c.toFixed(3); if (!lines.has(k)) lines.set(k, { h, c, iv: [] }); lines.get(k)!.iv.push({ a, b, side }); };
  for (const r of rooms) { add(true, r.y0, r.x0, r.x1, 1); add(true, r.y1, r.x0, r.x1, -1); add(false, r.x0, r.y0, r.y1, 1); add(false, r.x1, r.y0, r.y1, -1); }
  const segs: Seg[] = [];
  for (const { h, c, iv } of lines.values()) {
    const pts = [...new Set(iv.flatMap((i) => [i.a, i.b]).map((v) => Math.round(v * 1000) / 1000))].sort((p, q) => p - q);
    let cur: Seg | null = null;
    for (let k = 0; k < pts.length - 1; k++) {
      const a = pts[k], b = pts[k + 1], m = (a + b) / 2, cover = iv.filter((i) => i.a <= m && i.b >= m);
      if (!cover.length) { cur = null; continue; }
      const ext = !(cover.some((i) => i.side > 0) && cover.some((i) => i.side < 0));
      if (cur && cur.ext === ext && eq(cur.b, a)) cur.b = b; else { cur = { h, c, a, b, ext }; segs.push(cur); }
    }
  }
  return segs;
}

// ---------- one floor ----------
export function layoutFloor(f: Floor, def: FloorDef, opt: { entrance?: boolean; stairs?: boolean; reserve?: Rect[] | null; wallH?: number; above?: Built[] } = {}) {
  const wallH = opt.wallH ?? 2.7, rooms = def.blocks.flatMap(blockRooms), segs = wallsFromRooms(rooms);
  for (const s of segs) { const w: Wall = s.h ? { id: uid(), x1: s.a, y1: s.c, x2: s.b, y2: s.c, thickness: s.ext ? EXT : INT, height: wallH, color: '#f4f1ea' } : { id: uid(), x1: s.c, y1: s.a, x2: s.c, y2: s.b, thickness: s.ext ? EXT : INT, height: wallH, color: '#f4f1ea' }; s.wall = w; f.walls.push(w); }
  for (const r of rooms) f.rooms.push({ id: uid(), name: r.name, floor: '#d8b98c', points: [[r.x0, r.y0], [r.x1, r.y0], [r.x1, r.y1], [r.x0, r.y1]] as Pt[] });
  const thick = (r: Built, side: 'top' | 'bottom' | 'left' | 'right') => { const h = side === 'top' || side === 'bottom', c = side === 'top' ? r.y0 : side === 'bottom' ? r.y1 : side === 'left' ? r.x0 : r.x1, lo = h ? r.x0 : r.y0, hi = h ? r.x1 : r.y1; return segs.some((s) => s.h === h && eq(s.c, c) && s.ext && s.a < hi - .01 && s.b > lo + .01) ? EXT : INT; };
  const inner = (r: Built): Rect => ({ x0: r.x0 + thick(r, 'left') / 2, x1: r.x1 - thick(r, 'right') / 2, y0: r.y0 + thick(r, 'top') / 2, y1: r.y1 - thick(r, 'bottom') / 2 });

  // stairs: an L-shaped flight hugging two walls of the stair hall. Only the two flights are kept clear of doors
  // (also on the floor above, around the opening); the corner is chosen to leave the hall's doorways free.
  let reserve: Rect[] | null = opt.reserve || null;
  const touching = (a: Built, list = rooms) => list.filter((b) => b !== a && ((eq(a.y1, b.y0) || eq(a.y0, b.y1)) && Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > .5 || (eq(a.x1, b.x0) || eq(a.x0, b.x1)) && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > .5));
  if (opt.stairs) {
    const sh = rooms.find(isStairHall);
    if (sh) {
      const dm = stairDims('stairs_l', f.height), ir = inner(sh), fw = Math.min(1, dm.w * .45, dm.d * .45), m = .1;
      const edges: { h: boolean; c: number; lo: number; hi: number; need: number }[] = [];
      for (const b of touching(sh)) { if (eq(sh.y1, b.y0) || eq(sh.y0, b.y1)) edges.push({ h: true, c: eq(sh.y1, b.y0) ? sh.y1 : sh.y0, lo: Math.max(sh.x0, b.x0), hi: Math.min(sh.x1, b.x1), need: 1.2 }); else edges.push({ h: false, c: eq(sh.x1, b.x0) ? sh.x1 : sh.x0, lo: Math.max(sh.y0, b.y0), hi: Math.min(sh.y1, b.y1), need: 1.2 }); }
      if (opt.entrance !== false) edges.push({ h: true, c: sh.y1, lo: sh.x0, hi: sh.x1, need: 1.3 }); // front door
      // the hall above (around the stair opening) needs its doorways too
      const cx = (sh.x0 + sh.x1) / 2, cy = (sh.y0 + sh.y1) / 2, up = (opt.above || []).find((r) => r.x0 <= cx && r.x1 >= cx && r.y0 <= cy && r.y1 >= cy);
      if (up) for (const b of touching(up, opt.above!)) { if (eq(up.y1, b.y0) || eq(up.y0, b.y1)) edges.push({ h: true, c: eq(up.y1, b.y0) ? up.y1 : up.y0, lo: Math.max(up.x0, b.x0), hi: Math.min(up.x1, b.x1), need: 1.2 }); else edges.push({ h: false, c: eq(up.x1, b.x0) ? up.x1 : up.x0, lo: Math.max(up.y0, b.y0), hi: Math.min(up.y1, b.y1), need: 1.2 }); }
      let best: { sc: number; it: Item; strips: Rect[] } | null = null;
      for (const rot of [0, 90, 180, 270]) {
        const fx = rot % 180 ? dm.d : dm.w, fy = rot % 180 ? dm.w : dm.d;
        if (ir.x1 - ir.x0 < fx + .35 || ir.y1 - ir.y0 < fy + .35) continue;
        const left = rot === 0 || rot === 270, topS = rot === 0 || rot === 90;
        const X0 = left ? ir.x0 + .03 : ir.x1 - .03 - fx, Y0 = topS ? ir.y0 + .03 : ir.y1 - .03 - fy;
        const vs: Rect = left ? { x0: X0 - m, x1: X0 + fw + m, y0: Y0 - m, y1: Y0 + fy + m } : { x0: X0 + fx - fw - m, x1: X0 + fx + m, y0: Y0 - m, y1: Y0 + fy + m };
        const hs: Rect = topS ? { x0: X0 - m, x1: X0 + fx + m, y0: Y0 - m, y1: Y0 + fw + m } : { x0: X0 - m, x1: X0 + fx + m, y0: Y0 + fy - fw - m, y1: Y0 + fy + m };
        const strips = [vs, hs];
        const free = (e: typeof edges[number]) => { // longest free run along an edge
          const cut = strips.filter((r) => (e.h ? e.c > r.y0 - .25 && e.c < r.y1 + .25 : e.c > r.x0 - .25 && e.c < r.x1 + .25)).map((r) => (e.h ? [r.x0, r.x1] : [r.y0, r.y1])).sort((a, b) => a[0] - b[0]);
          let cur = e.lo, bestRun = 0; for (const [a, b] of cut) { bestRun = Math.max(bestRun, Math.min(a, e.hi) - cur); cur = Math.max(cur, b); } return Math.max(bestRun, e.hi - cur);
        };
        const sc = edges.reduce((a, e) => a + Math.min(free(e) - e.need, 0) * 10 + Math.min(free(e) - e.need, 2), 0);
        const it: Item = { id: uid(), type: 'stairs_l', x: X0 + fx / 2, y: Y0 + fy / 2, rot, w: dm.w, d: dm.d, h: f.height, color: PROTO.stairs_l.color, elev: 0 };
        if (!best || sc > best.sc) best = { sc, it, strips };
      }
      if (best) { f.items.push(best.it); reserve = best.strips; }
    }
  }
  const segOf = (h: boolean, c: number, a: number, b: number) => segs.find((s) => s.h === h && eq(s.c, c) && s.a <= a + 1e-3 && s.b >= b - 1e-3);
  const doorAt = new Map<string, number[]>();
  const op = (s: Seg, type: Opening['type'], along: number, width: number, o: Partial<Opening> = {}) => {
    const w = s.wall!, Lw = s.b - s.a; if (width > Lw - .1) width = Lw - .1; if (width < .5) return;
    const t = Math.min(1 - width / 2 / Lw, Math.max(width / 2 / Lw, (along - s.a) / Lw));
    f.openings.push({ id: uid(), wallId: w.id, type, t, width, height: type === 'door' ? 2.1 : 1.4, sill: type === 'door' ? 0 : .9, flip: 0, ...o });
    if (type === 'door') doorAt.set(w.id, [...(doorAt.get(w.id) || []), s.a + t * Lw]);
  };
  /** a door position on [lo,hi] of a line, clear of corners and the stair zone, nearest to `prefer` */
  const pick = (h: boolean, c: number, lo: number, hi: number, dw: number, prefer: number) => {
    const ok = (p: number) => {
      if (p - dw / 2 < lo + .12 || p + dw / 2 > hi - .12) return false;
      for (const rv of reserve || []) { const [a0, a1, b0, b1] = h ? [rv.x0, rv.x1, rv.y0, rv.y1] : [rv.y0, rv.y1, rv.x0, rv.x1]; if (c > b0 - .25 && c < b1 + .25 && p + dw / 2 > a0 && p - dw / 2 < a1) return false; }
      return true;
    };
    const cands: number[] = []; for (let p = lo + dw / 2 + .15; p <= hi - dw / 2 - .15 + 1e-6; p += .05) cands.push(p);
    cands.sort((a, b) => Math.abs(a - prefer) - Math.abs(b - prefer));
    return cands.find(ok) ?? null;
  };
  const shared = (a: Built, b: Built) => {
    if (eq(a.y1, b.y0) || eq(a.y0, b.y1)) { const c = eq(a.y1, b.y0) ? a.y1 : a.y0, lo = Math.max(a.x0, b.x0), hi = Math.min(a.x1, b.x1); if (hi - lo > .5) return { h: true, c, lo, hi }; }
    if (eq(a.x1, b.x0) || eq(a.x0, b.x1)) { const c = eq(a.x1, b.x0) ? a.x1 : a.x0, lo = Math.max(a.y0, b.y0), hi = Math.min(a.y1, b.y1); if (hi - lo > .5) return { h: false, c, lo, hi }; }
    return null;
  };
  const connect = (a: Built, b: Built, dw: number) => {
    const sh = shared(a, b); if (!sh) return false;
    const prefer = sh.hi - sh.lo > 2.4 ? sh.lo + .25 + dw / 2 : (sh.lo + sh.hi) / 2; // near a corner leaves a full wall for furniture
    const p = pick(sh.h, sh.c, sh.lo, sh.hi, dw, prefer); if (p == null) return false;
    const s = segOf(sh.h, sh.c, p - dw / 2, p + dw / 2); if (!s) return false;
    op(s, 'door', p, dw); return true;
  };

  // ---- route from the exit to every room ----
  const linked = new Set<Built>(), dwOf = (r: Built) => (r.kind === 'bath' ? .8 : .9);
  let entry: Built | undefined;
  if (opt.entrance !== false) {
    const front = (r: Built) => segs.some((s) => s.h && s.ext && eq(s.c, r.y1) && s.a < r.x1 - .5 && s.b > r.x0 + .5);
    entry = rooms.find((r) => r.kind === 'hall' && !r.corridor && front(r)) || rooms.find((r) => r.corridor && front(r)) || rooms.find((r) => r.kind === 'living' && front(r))
      || rooms.filter(front).sort((a, b) => b.y1 - a.y1)[0] || rooms[0];
    const e = entry!;
    let placed = false;
    for (const dw of [1.0, .9]) { if (placed) break; for (const s of segs.filter((q) => q.h && q.ext && eq(q.c, e.y1) && q.a < e.x1 && q.b > e.x0)) { const lo = Math.max(s.a, e.x0), hi = Math.min(s.b, e.x1), p = pick(true, s.c, lo, hi, dw, (lo + hi) / 2); if (p != null) { op(s, 'door', p, dw); placed = true; break; } } }
    if (!placed) { const s = segs.find((q) => q.ext && (q.h ? (eq(q.c, e.y0) || eq(q.c, e.y1)) && q.a < e.x1 && q.b > e.x0 : (eq(q.c, e.x0) || eq(q.c, e.x1)) && q.a < e.y1 && q.b > e.y0)); if (s) { const lo = Math.max(s.a, s.h ? e.x0 : e.y0), hi = Math.min(s.b, s.h ? e.x1 : e.y1); op(s, 'door', (lo + hi) / 2, 1.0); } }
  } else {
    const rc = reserve ? [(reserve[0].x0 + reserve[0].x1) / 2, (reserve[0].y0 + reserve[0].y1) / 2] : null;
    entry = (rc && rooms.find((r) => r.x0 <= rc[0] && r.x1 >= rc[0] && r.y0 <= rc[1] && r.y1 >= rc[1])) || rooms.find((r) => r.kind === 'hall') || rooms[0];
  }
  if (entry) linked.add(entry);
  const parentOk = (child: Built, par: Built, loose: boolean) => {
    if (par.kind === 'garage') return loose && child.kind !== 'bed';
    if (par.kind === 'bath') return false;
    if (par.kind === 'bed' || par.kind === 'office') return loose && child.kind === 'bath';
    if (child.kind === 'garage') return par.kind === 'hall' || par.kind === 'kitchen' || loose;
    return true;
  };
  for (const loose of [false, true]) {
    let grew = true;
    while (grew) {
      grew = false;
      const cand: { c: Built; p: Built; sc: number }[] = [];
      for (const c of rooms) if (!linked.has(c)) for (const p of linked) { if (!parentOk(c, p, loose)) continue; const sh = shared(c, p); if (!sh || sh.hi - sh.lo < dwOf(c) + .45) continue; cand.push({ c, p, sc: hubScore(p) * 10 + Math.min(3, sh.hi - sh.lo) }); }
      cand.sort((a, b) => b.sc - a.sc);
      for (const { c, p } of cand) { if (linked.has(c)) continue; if (connect(p, c, dwOf(c))) { linked.add(c); grew = true; break; } }
    }
  }
  // kitchen ↔ living door when they touch and were joined only through other rooms
  const kit = rooms.find((r) => r.kind === 'kitchen'), liv = rooms.find((r) => r.kind === 'living');
  if (kit && liv && shared(kit, liv)) connect(liv, kit, .9);

  // ---- garage door and windows ----
  for (const r of rooms) {
    if (r.kind === 'garage') { const s = segs.find((q) => q.h && q.ext && eq(q.c, r.y1) && q.a <= r.x0 + .01 && q.b >= r.x1 - .01) || segs.find((q) => q.h && q.ext && eq(q.c, r.y0) && q.a <= r.x0 + .01 && q.b >= r.x1 - .01); if (s) op(s, 'door', (r.x0 + r.x1) / 2, Math.min(2.7, r.x1 - r.x0 - .7), { height: 2.2 }); continue; }
    if (r.kind === 'hall' || r.corridor) continue;
    const bath = r.kind === 'bath', ext = segs.filter((s) => s.ext && (s.h ? (eq(s.c, r.y0) || eq(s.c, r.y1)) && s.a < r.x1 - .3 && s.b > r.x0 + .3 : (eq(s.c, r.x0) || eq(s.c, r.x1)) && s.a < r.y1 - .3 && s.b > r.y0 + .3))
      .map((s) => ({ s, lo: Math.max(s.a, s.h ? r.x0 : r.y0), hi: Math.min(s.b, s.h ? r.x1 : r.y1) })).sort((a, b) => (b.hi - b.lo) - (a.hi - a.lo));
    const n = bath ? 1 : r.kind === 'living' ? 2 : r.kind === 'bed' || r.kind === 'kitchen' ? (ext.length > 1 ? 2 : 1) : 1;
    for (const { s, lo, hi } of ext.slice(0, n)) {
      const len = hi - lo, ww = bath ? .6 : r.kind === 'living' ? Math.max(1.2, Math.min(2.4, len * .5)) : Math.max(.9, Math.min(1.8, len * .42));
      if (len < ww + .5) continue;
      let c = (lo + hi) / 2; const ds = (doorAt.get(s.wall!.id) || []).filter((d) => d > lo - .6 && d < hi + .6);
      for (let k = 0; k < 20 && ds.some((d) => Math.abs(d - c) < ww / 2 + .75); k++) c += (ds[0] < c ? .1 : -.1);
      if (c - ww / 2 < lo + .2 || c + ww / 2 > hi - .2) continue;
      op(s, 'window', c, ww, bath ? { sill: 1.4, height: .6 } : {});
    }
  }
  furnish(f, rooms, inner);
  // keep the stair zone and door swings free of furniture
  const doorPts = f.openings.filter((o) => o.type === 'door').map((o) => { const w = f.walls.find((q) => q.id === o.wallId)!; return { x: w.x1 + (w.x2 - w.x1) * o.t, y: w.y1 + (w.y2 - w.y1) * o.t, r: o.width }; });
  f.items = f.items.filter((it) => {
    if (it.type === 'stairs_l' || it.type === 'stairs' || it.type === 'rug') return true;
    if ((reserve || []).some((rv) => it.x > rv.x0 - .2 && it.x < rv.x1 + .2 && it.y > rv.y0 - .2 && it.y < rv.y1 + .2)) return false;
    return !doorPts.some((d) => Math.hypot(it.x - d.x, it.y - d.y) < d.r + Math.min(it.w, it.d) / 2 - .05);
  });
  return { rooms, reserve };
}

// ---------- furniture ----------
function furnish(f: Floor, rooms: Built[], inner: (r: Built) => Rect) {
  const add = (type: string, x: number, y: number, rot = 0, o: Partial<Item> = {}) => { const p = PROTO[type]; f.items.push({ id: uid(), type, x: r2(x), y: r2(y), rot, w: p.w, d: p.d, h: p.h, color: p.color, elev: 0, ...o }); };
  for (const r of rooms) {
    if (r.corridor) continue;
    const ir = inner(r), w = ir.x1 - ir.x0, d = ir.y1 - ir.y0, cx = (ir.x0 + ir.x1) / 2;
    // anchor against the top or bottom wall, whichever has fewer doors
    const doorsOn = (y: number) => f.openings.filter((o) => { if (o.type !== 'door') return false; const wl = f.walls.find((q) => q.id === o.wallId)!; const x = wl.x1 + (wl.x2 - wl.x1) * o.t; return Math.abs(wl.y1 - wl.y2) < 1e-3 && Math.abs(wl.y1 - y) < .3 && x > r.x0 && x < r.x1; }).length;
    const top = doorsOn(r.y0) <= doorsOn(r.y1);
    const Y = (v: number) => (top ? ir.y0 + .02 + v : ir.y1 - .02 - v), Rt = (a: number) => (top ? a : (a + 180) % 360);
    switch (r.kind) {
      case 'living': {
        if (w < 2.8 || d < 2.8) break; const sv = Math.min(d - .5, 3.6);
        add('tv_unit', cx, Y(.21), Rt(0)); add('sofa', cx, Y(sv), Rt(180)); add('coffee_table', cx, Y(sv - 1.05), Rt(0)); add('rug', cx, Y(sv - 1.0), 0, { w: Math.min(2.4, w - 1), d: 1.6 });
        if (w > 4.2) add('plant', ir.x0 + .35, Y(.35)); if (w > 4.6) add('armchair', ir.x0 + .55, Y(sv - 1.05), Rt(90));
        break; }
      case 'bed': {
        const dbl = w >= 2.8 && d >= 2.9, type = dbl ? 'bed_double' : 'bed_single', bw = PROTO[type].w, bd = PROTO[type].d; if (d < bd + .6 || w < 1.6) break;
        const bx = dbl ? cx : ir.x0 + .1 + bw / 2; add(type, bx, Y(bd / 2), Rt(0));
        if (dbl) { add('nightstand', bx - bw / 2 - .27, Y(.2), Rt(0)); add('nightstand', bx + bw / 2 + .27, Y(.2), Rt(0)); } else if (w > bw + .7) add('nightstand', bx + bw / 2 + .27, Y(.2), Rt(0));
        if (d >= bd + 1.3 && w >= 2.2) add('wardrobe', ir.x1 - .3, top ? ir.y1 - .62 : ir.y0 + .62, 270);
        break; }
      case 'kitchen': {
        if (w < 1.8) break; let x = ir.x0 + .02;
        for (const t of ['fridge', 'counter', 'kitchen_sink', 'stove', 'counter']) { const pw = PROTO[t].w; if (x + pw > ir.x1 - .05) break; add(t, x + pw / 2, Y(PROTO[t].d / 2), Rt(0)); x += pw; }
        if (d >= 3.2 && w >= 2.6) { const ty = Y(Math.min(d - 1.0, 2.2)); add('dining_table', cx, ty, 0, { w: 1.4 }); add('chair', cx - .4, ty - .55, 0); add('chair', cx + .4, ty - .55, 0); add('chair', cx - .4, ty + .55, 180); add('chair', cx + .4, ty + .55, 180); }
        else if (d >= 2.6) { const ty = Y(d - .9); add('round_table', cx, ty, 0, { w: .8, d: .8 }); add('chair', cx - .6, ty, 90); add('chair', cx + .6, ty, 270); }
        break; }
      case 'bath': {
        if (w < 1.3 || d < 1.3) break;
        if (w >= 1.7 && d >= 1.9) add('bathtub', ir.x0 + .38, Y(.85), Rt(0)); else if (w >= 1.5) add('shower', ir.x0 + .45, Y(.45), Rt(0));
        add('toilet', ir.x1 - .3, Y(.33), Rt(0)); if (d >= 2.0) add('basin', ir.x1 - .25, Y(1.1), Rt(270));
        if (w >= 2.2 && d >= 2.4) add('washer', cx, Y(d - .35), Rt(180));
        break; }
      case 'office': if (w >= 2 && d >= 2) { add('desk', cx, Y(.3), Rt(0)); add('office_chair', cx, Y(.9), Rt(180)); if (d > 2.6) add('bookshelf', ir.x1 - .16, Y(d - .6), 270); } break;
      case 'hall': if (w >= 2.2 && d >= 1.8 && !isStairHall(r)) add('plant', ir.x0 + .3, Y(.3)); break;
    }
  }
}

// ---------- projects ----------
export const nm = { living: () => L('Зочны өрөө', 'Living room'), kitchen: () => L('Гал тогоо', 'Kitchen'), lk: () => L('Гал тогоо, зочны өрөө', 'Kitchen-living'), bed: (n?: number) => L('Унтлагын өрөө', 'Bedroom') + (n ? ' ' + n : ''), master: () => L('Том унтлагын өрөө', 'Main bedroom'),
  bath: () => L('Угаалгын өрөө', 'Bathroom'), wc: () => L('Ариун цэврийн өрөө', 'WC'), hall: () => L('Хонгил', 'Hall'), corr: () => L('Коридор', 'Corridor'), stair: () => L('Шатны хонгил', 'Stair hall'),
  garage: () => L('Гараж', 'Garage'), office: () => L('Ажлын өрөө', 'Study'), entry: () => L('Үүдний хонгил', 'Entrance hall'), store: () => L('Агуулах', 'Storage'), dining: () => L('Хоолны өрөө', 'Dining room') };

const same = (a: BlockDef, b: BlockDef) => eq(a.x, b.x) && eq(a.y, b.y) && eq(a.w, b.w) && eq(a.d, b.d);
function makeProject(name: string, floors: FloorDef[], o: { style?: string; kind?: 'house' | 'apartment'; veranda?: { x: number; y: number; w: number; d: number } | null; template?: string; wallSys?: string } = {}): Project {
  const p = blank(name); p.floors = []; p.meta = { kind: o.kind || 'house', template: o.template }; p.defaults = { wallT: INT, wallH: 2.7 };
  let res: Rect[] | null = null;
  floors.forEach((fd, i) => {
    const f = mkFloor(fd.name || (i ? L(`${i + 1}-р давхар`, `Floor ${i + 1}`) : L('1-р давхар', 'Ground floor')), fd.height || 3);
    const out = layoutFloor(f, fd, { entrance: i === 0, stairs: i < floors.length - 1, reserve: i > 0 ? res : null, above: floors[i + 1] ? floors[i + 1].blocks.flatMap(blockRooms) : undefined });
    res = i < floors.length - 1 ? out.reserve : null;
    if (i === 0 && o.veranda) addVeranda(f, o.veranda);
    p.floors.push(f);
  });
  for (let i = 0; i < p.floors.length - 1; i++) autoStairs(p.floors[i]); // fallback when no stair hall fitted
  // one roof per block with nothing above it → cross gables over wings and a lower roof over a one-storey garage
  if (floors.some((f) => f.blocks.length > 1)) p.roofBlocks = floors.flatMap((fd, i) => fd.blocks.filter((b) => !(floors[i + 1]?.blocks || []).some((u) => same(u, b))).map((b) => ({ x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.d, level: i })));
  if (o.kind === 'apartment') { p.roof = { ...p.roof, type: 'flat', show: false }; p.tech.basement = false; p.roofBlocks = undefined; }
  else { p.spec = defSpec(); applyWallSys(p, o.wallSys || 'block_wool'); }
  applyStyle(p, o.style || (o.kind === 'apartment' ? 'modern' : 'steppe'));
  orientDoorsToExit(p);
  p.cur = 0;
  return p;
}

function addVeranda(f: Floor, v: { x: number; y: number; w: number; d: number }) {
  const rail = (x1: number, y1: number, x2: number, y2: number) => f.walls.push({ id: uid(), x1, y1, x2, y2, thickness: .1, height: 1.0, color: '#8a6446' });
  const { x, y, w, d } = v, y1 = y + d, m = x + w / 2;
  rail(x, y, x, y1); rail(x + w, y, x + w, y1); rail(x, y1, m - .6, y1); rail(m + .6, y1, x + w, y1);
  f.rooms.push({ id: uid(), name: L('Веранда', 'Veranda'), floor: '#94704f', points: [[x, y], [x + w, y], [x + w, y1], [x, y1]] });
  const c = PROTO.chair; f.items.push({ id: uid(), type: 'round_table', x: x + w * .3, y: y + d / 2, rot: 0, w: .8, d: .8, h: .75, color: '#9b6f4a', elev: 0 });
  for (const dx of [-.6, .6]) f.items.push({ id: uid(), type: 'chair', x: x + w * .3 + dx, y: y + d / 2, rot: dx < 0 ? 90 : 270, w: c.w, d: c.d, h: c.h, color: c.color, elev: 0 });
}

const R = (name: string, o: Partial<RoomDef> = {}): RoomDef => ({ name, ...o });
const corr = (depth = 1.3): BandDef => ({ depth, corridor: true, rooms: [R(nm.corr())] });

export interface SampleDef { key: string; title: () => string; desc: () => string; make: () => Project }
export const SAMPLES: SampleDef[] = [
  { key: 's66', title: () => L('Гэр хорооллын байшин 6×6', 'Small house 6×6'), desc: () => L('1 давхар · 2 өрөө · 36 м²', '1 storey · 2 rooms · 36 m²'),
    make: () => makeProject(L('Байшин 6×6', 'House 6×6'), [{ blocks: [{ x: 0, y: 0, w: 6, d: 6, bands: [{ depth: 2.9, rooms: [R(nm.bed()), R(nm.bath(), { w: 2.1 })] }, { depth: 3.1, rooms: [R(nm.lk(), { kind: 'living' })] }] }] }], { template: 's66' }) },
  { key: 'sL', title: () => L('Г хэлбэрийн байшин, 3 өрөө', 'L-shaped house, 3 rooms'), desc: () => L('1 давхар · 2 унтлага + зочны · 113 м²', '1 storey · 2 bedrooms + living · 113 m²'),
    make: () => makeProject(L('Г хэлбэрийн байшин', 'L-shaped house'), [{ blocks: [
      { x: 0, y: 0, w: 11, d: 8, bands: [{ depth: 3.6, rooms: [R(nm.bed(1)), R(nm.bed(2)), R(nm.bath(), { w: 2.4 })] }, corr(1.3), { depth: 3.1, rooms: [R(nm.kitchen(), { w: 3.8 }), R(nm.wc(), { w: 1.6 }), R(nm.entry(), { kind: 'hall' })] }] },
      { x: 0, y: 8, w: 5.4, d: 4.6, bands: [{ depth: 1, rooms: [R(nm.living())] }] }] }], { template: 'sL', style: 'scandi' }) },
  { key: 's97', title: () => L('Хоёр давхар байшин 9×7', 'Two-storey house 9×7'), desc: () => L('2 давхар · 4 өрөө · шаттай · 126 м²', '2 storeys · 4 rooms · stairs · 126 m²'),
    make: () => makeProject(L('Хоёр давхар 9×7', 'Two-storey 9×7'), [
      { blocks: [{ x: 0, y: 0, w: 9, d: 7, bands: [{ depth: 3.0, rooms: [R(nm.living(), { weight: 1.5 }), R(nm.kitchen())] }, { depth: 4.0, rooms: [R(nm.stair(), { w: 4.8, kind: 'hall' }), R(nm.wc(), { w: 1.8 }), R(nm.office())] }] }] },
      { blocks: [{ x: 0, y: 0, w: 9, d: 7, bands: [{ depth: 3.0, rooms: [R(nm.bed(1), { w: 3.4 }), R(nm.bed(2))] }, { depth: 4.0, rooms: [R(nm.hall(), { w: 4.8 }), R(nm.bed(3)), R(nm.bath(), { w: 1.8 })] }] }] },
    ], { template: 's97', style: 'classic' }) },
  { key: 'sG', title: () => L('3 өрөө, 2.5 угаалга, гаражтай', '3 bed, 2.5 bath, garage wing'), desc: () => L('2 давхар · хажуу гараж · 227 м²', '2 storeys · side garage · 227 m²'),
    make: () => makeProject(L('Гаражтай хоёр давхар', 'Two-storey with garage'), [
      { blocks: [
        { x: 0, y: 0, w: 10, d: 10, bands: [{ depth: 4.4, rooms: [R(nm.living(), { weight: 1.5 }), R(nm.kitchen())] }, corr(1.4), { depth: 4.2, rooms: [R(nm.stair(), { w: 4.8, kind: 'hall' }), R(nm.wc(), { w: 1.8 }), R(nm.store(), { kind: 'other' })] }] },
        { x: 10, y: 3.2, w: 4, d: 6.8, bands: [{ depth: 1, rooms: [R(nm.garage(), { kind: 'garage' })] }] }] },
      { blocks: [{ x: 0, y: 0, w: 10, d: 10, bands: [{ depth: 4.4, rooms: [R(nm.bed(1)), R(nm.bed(2))] }, corr(1.4), { depth: 4.2, rooms: [R(nm.hall(), { w: 4.8 }), R(nm.bath(), { w: 2.0 }), R(nm.master())] }] }] },
    ], { template: 'sG', style: 'farmhouse' }) },
  { key: 'sW', title: () => L('Нэг давхар, хоёр жигүүртэй', 'Ranch with two wings'), desc: () => L('3 унтлага · гараж · 177 м²', '3 bedrooms · garage · 177 m²'),
    make: () => makeProject(L('Хоёр жигүүртэй байшин', 'Ranch with wings'), [{ blocks: [
      { x: 0, y: -1.5, w: 5, d: 11.5, dir: 'v', bands: [{ depth: 3.8, rooms: [R(nm.bed(1), { w: 4 }), R(nm.bath(), { w: 2.5 }), R(nm.bed(2))] }, { depth: 1.2, corridor: true, rooms: [R(nm.corr())] }] },
      { x: 5, y: 0, w: 9, d: 8.6, bands: [{ depth: 4.6, rooms: [R(nm.living(), { weight: 1.6 }), R(nm.kitchen())] }, corr(1.4), { depth: 2.6, rooms: [R(nm.master(), { w: 3.8 }), R(nm.wc(), { w: 1.8 }), R(nm.entry(), { kind: 'hall' })] }] },
      { x: 14, y: 2, w: 4, d: 7, bands: [{ depth: 1, rooms: [R(nm.garage(), { kind: 'garage' })] }] }] }], { template: 'sW', style: 'japandi' }) },
  { key: 'sT', title: () => L('Т хэлбэрийн байшин, 4 өрөө', 'T-shaped house, 4 rooms'), desc: () => L('1 давхар · 3 унтлага · ажлын өрөө · 138 м²', '1 storey · 3 bedrooms · study · 138 m²'),
    make: () => makeProject(L('Т хэлбэрийн байшин', 'T-shaped house'), [{ blocks: [
      { x: 0, y: 0, w: 14, d: 4.2, bands: [{ depth: 1, rooms: [R(nm.bed(1)), R(nm.bath(), { w: 2.4 }), R(nm.bed(2)), R(nm.bed(3))] }] },
      { x: 0, y: 4.2, w: 14, d: 1.3, bands: [corr(1)] },
      { x: 3.5, y: 5.5, w: 7, d: 6, bands: [{ depth: 3.4, rooms: [R(nm.living(), { weight: 1.4 }), R(nm.office())] }, { depth: 2.6, rooms: [R(nm.kitchen()), R(nm.entry(), { w: 2.6, kind: 'hall' })] }] }] }], { template: 'sT', style: 'modern' }) },
  { key: 's68v', title: () => L('Зуслангийн байшин 6×8 + веранда', 'Summer house 6×8 + veranda'), desc: () => L('1 давхар · 2 унтлагын өрөө · веранда', '1 storey · 2 bedrooms · veranda'),
    make: () => makeProject(L('Зуслангийн байшин', 'Summer house'), [{ blocks: [{ x: 0, y: 0, w: 6, d: 8, bands: [{ depth: 3.2, rooms: [R(nm.bed(1), { w: 2.8 }), R(nm.bed(2))] }, { depth: 4.8, rooms: [R(nm.lk(), { kind: 'living' }), R(nm.bath(), { w: 1.8 })] }] }] }], { template: 's68v', style: 'chalet', veranda: { x: 0, y: 8, w: 6, d: 2.4 } }) },
  { key: 'a54', title: () => L('Орон сууц, 2 өрөө ≈54 м²', 'Apartment, 2 rooms ≈54 m²'), desc: () => L('Зочны өрөө + 1 унтлагын өрөө', 'Living room + 1 bedroom'),
    make: () => makeProject(L('2 өрөө байр', '2-room apartment'), [{ height: 2.8, blocks: [{ x: 0, y: 0, w: 9, d: 6, bands: [{ depth: 3.6, rooms: [R(nm.bed(), { w: 4.2 }), R(nm.living())] }, { depth: 2.4, rooms: [R(nm.kitchen(), { w: 3.4 }), R(nm.entry(), { w: 3.4, kind: 'hall' }), R(nm.bath())] }] }] }], { template: 'a54', kind: 'apartment' }) },
  { key: 'a75', title: () => L('Орон сууц, 3 өрөө ≈75 м²', 'Apartment, 3 rooms ≈75 m²'), desc: () => L('Зочны өрөө + 2 унтлагын өрөө', 'Living room + 2 bedrooms'),
    make: () => makeProject(L('3 өрөө байр', '3-room apartment'), [{ height: 2.8, blocks: [{ x: 0, y: 0, w: 10, d: 7.5, bands: [{ depth: 3.7, rooms: [R(nm.bed(1), { w: 3.2 }), R(nm.bed(2), { w: 3.1 }), R(nm.living())] }, corr(1.2), { depth: 2.6, rooms: [R(nm.kitchen(), { w: 3.8 }), R(nm.bath(), { w: 2.2 }), R(nm.entry(), { kind: 'hall' })] }] }] }], { template: 'a75', kind: 'apartment', style: 'japandi' }) },
];

// ---------- wizard ----------
export type Shape = 'rect' | 'L' | 'T' | 'wings';
export interface WizardInput { kind: 'house' | 'summer' | 'apartment'; W: number; D: number; floors: 1 | 2; bedrooms: number; baths: number; garage: boolean; veranda: boolean; office: boolean; style: string; shape?: Shape; name?: string }

export function fromWizard(o: WizardInput): Project {
  const W = Math.max(5, o.W), D = Math.max(5, o.D), nb = Math.max(0, Math.min(6, o.bedrooms)), apt = o.kind === 'apartment', two = o.floors === 2 && !apt, shape: Shape = apt || two ? 'rect' : o.shape || 'rect';
  const bed = (i: number) => R(nb > 1 ? nm.bed(i) : nm.bed(), { kind: 'bed' });
  const bathR = (i: number) => R(i ? nm.wc() : nm.bath(), { w: i ? 1.8 : 2.2, kind: 'bath' });
  const corridor = D >= 8.5, mid = corridor ? [corr(1.3)] : [];
  const gar = o.garage && !apt;
  const garBlock = (x: number, y: number): BlockDef => ({ x, y, w: 3.9, d: 6.6, bands: [{ depth: 1, rooms: [R(nm.garage(), { kind: 'garage' })] }] });
  let floors: FloorDef[];
  if (two) {
    const up = Array.from({ length: nb }, (_, i) => bed(i + 1)), botCap = Math.max(0, Math.floor((W - 6.6) / 2.8)), upTop = up.slice(0, Math.max(1, Math.min(corridor ? Math.floor(W / 3) : 2, nb - Math.min(botCap, Math.floor(nb / 2))))), upBot = up.slice(upTop.length, upTop.length + botCap);
    if (!corridor && upTop.length === 2) upTop[0] = { ...upTop[0], w: 3.4 };
    const d1 = corridor ? (D - 1.3) * .5 : D * .44, d2 = D - d1 - (corridor ? 1.3 : 0);
    const gBot: RoomDef[] = [R(nm.stair(), { w: 4.8, kind: 'hall' }), R(nm.wc(), { w: 1.8, kind: 'bath' })];
    gBot.push(o.office && W - 6.6 > 2.4 ? R(nm.office(), { kind: 'office' }) : R(nm.store(), { kind: 'other' }));
    const uBot: RoomDef[] = [R(nm.hall(), { w: 4.8, kind: 'hall' }), ...upBot, R(nm.bath(), { w: 1.8, kind: 'bath' })];
    const main = (bands: BandDef[]): BlockDef => ({ x: 0, y: 0, w: W, d: D, bands });
    const g0: BlockDef[] = [main([{ depth: d1, rooms: [R(nm.living(), { weight: 1.6, kind: 'living' }), R(nm.kitchen(), { kind: 'kitchen' })] }, ...mid, { depth: Math.max(d2, 4.1), rooms: gBot }])];
    if (gar) g0.push(garBlock(W, Math.max(0, D - 6.6)));
    floors = [{ blocks: g0 }, { blocks: [main([{ depth: d1, rooms: upTop.length ? upTop : [R(nm.office(), { kind: 'office' })] }, ...mid, { depth: Math.max(d2, 4.1), rooms: uBot }])] }];
  } else if (shape === 'rect') {
    const top: RoomDef[] = Array.from({ length: Math.min(nb, 3) }, (_, i) => bed(i + 1));
    const small = o.kind === 'summer' || W < 7;
    const bot: RoomDef[] = [R(small ? nm.lk() : nm.living(), { weight: 1.6, kind: 'living' })]; if (!small) bot.push(R(nm.kitchen(), { kind: 'kitchen' }));
    for (let i = 3; i < nb; i++) bot.push(bed(i + 1));
    if (o.office) top.push(R(nm.office(), { kind: 'office' }));
    (top.length <= bot.length ? top : bot).push(bathR(0)); if (o.baths > 1) (top.length <= bot.length ? top : bot).push(bathR(1));
    if (apt || corridor) bot.splice(1, 0, R(nm.entry(), { w: 2.4, kind: 'hall' }));
    const d1 = corridor ? (D - 1.3) * .5 : D * .46, d2 = D - d1 - (corridor ? 1.3 : 0);
    const blocks: BlockDef[] = [{ x: 0, y: 0, w: W, d: D, bands: [{ depth: d1, rooms: top.length ? top : [bed(1)] }, ...mid, { depth: d2, rooms: bot }] }];
    if (gar) blocks.push(garBlock(W, Math.max(0, D - 6.6)));
    floors = [{ height: apt ? 2.8 : 3, blocks }];
  } else {
    // shaped one-storey houses: a bedroom block, a corridor, and a living block arranged as L / T / wings
    const beds = Array.from({ length: Math.max(1, nb) }, (_, i) => bed(i + 1));
    const privRooms: RoomDef[] = [...beds.slice(0, 4), bathR(0)]; if (o.office) privRooms.push(R(nm.office(), { kind: 'office' }));
    const pubRooms: BandDef[] = [{ depth: 3.6, rooms: [R(nm.living(), { weight: 1.5, kind: 'living' }), R(nm.kitchen(), { kind: 'kitchen' })] }, { depth: 2.4, rooms: [...(o.baths > 1 ? [bathR(1)] : []), ...beds.slice(4), R(nm.dining(), { kind: 'other' }), R(nm.entry(), { w: 2.6, kind: 'hall' })] }];
    const bw = r2(Math.max(W, privRooms.length * 3.3)), pw = r2(Math.max(6.5, Math.min(W, 9))), pd = r2(Math.max(5.8, D - 5.3));
    if (shape === 'L') floors = [{ blocks: [{ x: 0, y: 0, w: bw, d: 4.0, bands: [{ depth: 1, rooms: privRooms }] }, { x: 0, y: 4.0, w: bw, d: 1.3, bands: [corr(1)] }, { x: 0, y: 5.3, w: pw, d: pd, bands: pubRooms }, ...(gar ? [garBlock(pw, r2(5.3 + pd * .6))] : [])] }];
    else if (shape === 'T') floors = [{ blocks: [{ x: 0, y: 0, w: bw, d: 4.0, bands: [{ depth: 1, rooms: privRooms }] }, { x: 0, y: 4.0, w: bw, d: 1.3, bands: [corr(1)] }, { x: r2((bw - pw) / 2), y: 5.3, w: pw, d: pd, bands: pubRooms }] }];
    else {
      const half = Math.ceil(privRooms.length / 2), mainD = r2(Math.max(7, D - 1)), wingD = r2(Math.max(mainD + 2.4, half * 3.4)), mainW = r2(Math.max(6.5, W - 4));
      floors = [{ blocks: [
        { x: 0, y: -1.2, w: 5, d: wingD, dir: 'v', bands: [{ depth: 3.8, rooms: privRooms.slice(0, half) }, { depth: 1.2, corridor: true, rooms: [R(nm.corr())] }] },
        { x: 5, y: 0, w: mainW, d: mainD, bands: [pubRooms[0], corr(1.3), pubRooms[1]] },
        { x: r2(5 + mainW), y: -1.2, w: 5, d: wingD, dir: 'v', bands: [{ depth: 1.2, corridor: true, rooms: [R(nm.corr())] }, { depth: 3.8, rooms: privRooms.slice(half).length ? privRooms.slice(half) : [R(nm.store(), { kind: 'other' })] }] },
        ...(gar ? [garBlock(r2(10 + mainW), 2)] : [])] }];
    }
  }
  const front = Math.max(...floors[0].blocks.map((b) => b.y + b.d)), fb = floors[0].blocks.find((b) => eq(b.y + b.d, front))!;
  const veranda = o.veranda && !apt && !two ? { x: fb.x, y: front, w: Math.min(6, fb.w), d: 2.4 } : null;
  return makeProject(o.name || L('Миний байшин', 'My house'), floors, { style: o.style, kind: apt ? 'apartment' : 'house', veranda, template: 'wizard' });
}

// ---------- random designs ----------
export function randomDesign(seed = Date.now()): Project {
  let s = Math.abs(Math.floor(seed)) % 233280; const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280), pickOf = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
  const two = rnd() < .35, shape: Shape = two ? 'rect' : pickOf<Shape>(['L', 'T', 'wings', 'rect', 'L', 'wings']);
  const o: WizardInput = { kind: 'house', W: r2(8 + rnd() * 5), D: r2(8 + rnd() * 4), floors: two ? 2 : 1, bedrooms: 2 + Math.floor(rnd() * 3), baths: rnd() < .5 ? 2 : 1, garage: rnd() < .55, veranda: !two && rnd() < .3, office: rnd() < .35, style: pickOf(STYLES).key, shape };
  const p = fromWizard(o);
  p.name = L('Санамсаргүй загвар', 'Random design') + ' #' + (s % 1000);
  return p;
}
/** A random design that passes the plan checks (tries a few seeds) */
export function randomGood(seed = Date.now(), validateFn?: (p: Project) => { level: string }[]): Project {
  let best: { p: Project; e: number } | null = null;
  for (let k = 0; k < 8; k++) { const p = randomDesign(seed + k * 7919); const e = validateFn ? validateFn(p).filter((i) => i.level === 'error').length : 0; if (!best || e < best.e) best = { p, e }; if (!e) break; }
  return best!.p;
}
