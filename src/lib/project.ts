import type { Costs, Floor, Item, Opening, Project, Pt, Tech } from './types';
import { CATALOG, FLOORS, PROTO } from './catalog';
import { centroid, clamp, distSeg, inPoly, newId, polyArea, snap05, toLocal, toWorldI, uid, wallBounds, wv } from './geometry';
import { getLang } from './i18n';

export const mkFloor = (name: string, height = 3): Floor => ({ id: uid(), name, height, walls: [], rooms: [], openings: [], items: [] });
export const defCosts = (): Costs => ({
  wallExt: 120000, wallInt: 70000, foundation: 350000, slab: 180000, roof: 150000, door: 450000, window: 400000,
  floors: Object.fromEntries(FLOORS.map((f) => [f[0], f[4]])), otherFloor: 50000,
  furn: Object.fromEntries(CATALOG.map((p) => [p.type, p.price])), labour: 25, contingency: 10,
});
export const defTech = (): Tech => ({
  depth: 2.8, frost: 2.5, plinth: .45, footW: .6, footH: .4, fwall: .4, basement: false, baseH: 2.4, slab: .3,
  layers: getLang() === 'mn'
    ? [['Гипсэн шавардлага', 20, 'plaster'], ['Тоосгон өрлөг', 250, 'brick'], ['EPS дулаалга', 100, 'ins'], ['Торон дээрх фасадны шавардлага', 15, 'plaster']]
    : [['Gypsum plaster', 20, 'plaster'], ['Brick masonry', 250, 'brick'], ['EPS insulation', 100, 'ins'], ['Facade plaster on mesh', 15, 'plaster']],
  roofLayers: getLang() === 'mn'
    ? ['Төмөр дээврийн хуудас', 'Рейк, эсрэг рейк', 'Салхины мембран', 'Дам нуруу 50×200 @ 600', 'Дам хооронд чулуун хөвөн 200', 'Уурын хаалт', 'Гипсэн хавтан тааз']
    : ['Metal roof sheet', 'Battens and counter-battens', 'Breathable membrane', 'Rafters 50×200 @ 600', 'Mineral wool 200 between rafters', 'Vapour barrier', 'Gypsum board ceiling'],
  flatLayers: getLang() === 'mn'
    ? ['Битум мембран, 2 давхар', '2%-ийн налуутай цутгалга', 'EPS дулаалга 200', 'Уурын хаалт', 'Бетон дээврийн хавтан 200', 'Таазны шавардлага']
    : ['Bitumen membrane, 2 layers', 'Screed laid to 2% falls', 'EPS insulation 200', 'Vapour barrier', 'Concrete roof slab 200', 'Ceiling plaster'],
  rafter: '50×200', rafSp: .6, sheetW: 1.1,
});
const floorLabel = (n: number) => (getLang() === 'mn' ? (n === 1 ? '1-р давхар' : `${n}-р давхар`) : n === 1 ? 'Ground floor' : `Floor ${n}`);

export function blank(name?: string): Project {
  return {
    id: newId(), name: name || (getLang() === 'mn' ? 'Миний байшин' : 'My home'),
    defaults: { wallT: .15, wallH: 2.7 }, opts: { grid: true, snap: true, dims: true, tags: true },
    floors: [mkFloor(floorLabel(1))], cur: 0,
    roof: { type: 'gable', pitch: 30, overhang: .5, color: '#7b4b3a', show: true },
    costs: defCosts(), tech: defTech(),
  };
}

export function sample(): Project {
  const mn = getLang() === 'mn';
  const s = blank(mn ? 'Жишээ орон сууц' : 'Sample apartment');
  const f = s.floors[0];
  const W = (x1: number, y1: number, x2: number, y2: number, t: number) => { const w = { id: uid(), x1, y1, x2, y2, thickness: t, height: 2.7, color: '#f4f1ea' }; f.walls.push(w); return w; };
  const top = W(0, 0, 9, 0, .25), right = W(9, 0, 9, 7, .25), bot = W(9, 7, 0, 7, .25), left = W(0, 7, 0, 0, .25);
  const mid = W(0, 4.5, 9, 4.5, .12); W(5.5, 0, 5.5, 4.5, .12); const v2 = W(3.5, 4.5, 3.5, 7, .12), v3 = W(6.5, 4.5, 6.5, 7, .12);
  const R = (name: string, x0: number, y0: number, x1: number, y1: number, floor: string) => f.rooms.push({ id: uid(), name, floor, points: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] });
  R(mn ? 'Зочны өрөө' : 'Living room', 0, 0, 5.5, 4.5, '#d8b98c'); R(mn ? 'Унтлагын өрөө' : 'Bedroom', 5.5, 0, 9, 4.5, '#c9ab84');
  R(mn ? 'Гал тогоо' : 'Kitchen', 0, 4.5, 3.5, 7, '#e6e4de'); R(mn ? 'Хонгил' : 'Hall', 3.5, 4.5, 6.5, 7, '#d9cfc0'); R(mn ? 'Угаалгын өрөө' : 'Bathroom', 6.5, 4.5, 9, 7, '#cfdde3');
  const O = (w: { id: string }, type: Opening['type'], t: number, width: number, o: Partial<Opening> = {}) =>
    f.openings.push({ id: uid(), wallId: w.id, type, t, width, height: type === 'door' ? 2.1 : 1.3, sill: type === 'door' ? 0 : .9, flip: 0, ...o });
  O(bot, 'door', .444, 1.0); O(mid, 'door', .478, .9, { flip: 2 }); O(mid, 'door', .667, .8, { flip: 3 }); O(v3, 'door', .56, .8, { flip: 1 }); O(v2, 'door', .52, .9, { flip: 2 });
  O(top, 'window', .133, 1.4); O(top, 'window', .806, 1.5); O(left, 'window', .179, 1.2); O(left, 'window', .679, 1.4); O(right, 'window', .821, .6, { sill: 1.4, height: .6 });
  const I = (type: string, x: number, y: number, rot = 0, o: Partial<Item> = {}) => { const p = PROTO[type]; f.items.push({ id: uid(), type, x, y, rot, w: p.w, d: p.d, h: p.h, color: p.color, elev: 0, ...o }); };
  I('rug', 3.3, 2.2, 0, { w: 2.4, d: 1.7 }); I('tv_unit', 3.3, .34); I('sofa', 3.3, 3.55, 180); I('coffee_table', 3.3, 2.15); I('armchair', 1.15, 2.2, -90); I('bookshelf', 5.28, 2.2, 90); I('plant', 5.05, .5); I('lamp', .5, 3.95);
  I('bed_double', 7.25, 1.16); I('nightstand', 6.15, .36); I('nightstand', 8.35, .36); I('wardrobe', 8.57, 3.3, 90); I('desk', 6.3, 4.14, 180); I('office_chair', 6.3, 3.55, 180);
  I('counter', .75, 6.575, 180); I('kitchen_sink', 1.6, 6.575, 180); I('stove', 2.3, 6.575, 180); I('fridge', 2.98, 6.525, 180); I('round_table', 1.5, 5.35, 0, { w: .9, d: .9 }); I('chair', .85, 5.35, -90); I('chair', 2.15, 5.35, 90);
  I('bathtub', 8.5, 5.75); I('toilet', 7.0, 6.55, 180); I('basin', 7.65, 4.79); I('washer', 7.75, 6.575, 180); I('plant', 6.15, 6.65, 0, { w: .35, d: .35, h: .9 });
  return s;
}

/** Bring older or partial project JSON (including the single-file Orgoo format) up to date */
export function fix(raw: any): Project {
  const b = blank();
  const s: any = { ...raw };
  if (!s.floors) {
    s.floors = [{ ...mkFloor(floorLabel(1)), walls: s.walls || [], rooms: s.rooms || [], openings: s.openings || [], items: s.items || [] }];
    delete s.walls; delete s.rooms; delete s.openings; delete s.items;
  }
  s.id = s.id || b.id; s.name = s.name || b.name;
  s.defaults = { ...b.defaults, ...(s.defaults || {}) }; s.opts = { ...b.opts, ...(s.opts || {}) };
  s.roof = { ...b.roof, ...(s.roof || {}) }; s.tech = { ...b.tech, ...(s.tech || {}) };
  const c = s.costs || {};
  s.costs = { ...b.costs, ...c, floors: { ...b.costs.floors, ...(c.floors || {}) }, furn: { ...b.costs.furn, ...(c.furn || {}) } };
  for (const f of s.floors) { f.id = f.id || uid(); f.height = f.height || 3; for (const k of ['walls', 'rooms', 'openings', 'items']) f[k] = f[k] || []; }
  s.cur = clamp(s.cur | 0, 0, s.floors.length - 1);
  return s as Project;
}
export const isProjectJson = (s: any) => !!s && (Array.isArray(s.floors) || Array.isArray(s.walls));

export const baseOf = (p: Project, i: number) => { let b = 0; for (let k = 0; k < i; k++) b += p.floors[k].height; return b; };

// ---------- stairs ----------
export const isStair = (it: Item) => it.type === 'stairs' || it.type === 'stairs_l';
export function stairInfo(h: number) { const n = Math.max(4, Math.ceil(h / .18 - 1e-6)); return { n, rise: h / n }; }
export function stairDims(type: string, h: number) {
  const { n } = stairInfo(h), run = .28, fw = 1.0;
  if (type === 'stairs') return { w: fw, d: n * run };
  const n1 = Math.floor((n - 2) / 2), n2 = n - 2 - n1;
  return { w: fw + n2 * run, d: n1 * run + fw };
}
export function stairShape(it: Item): { pts: Pt[]; open: number; entry: [Pt, Pt] } {
  const w = it.w, d = it.d;
  if (it.type !== 'stairs_l') return { pts: [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], open: 0, entry: [[-w / 2, d / 2], [w / 2, d / 2]] };
  const fw = Math.min(1, w * .45, d * .45);
  return { pts: [[-w / 2, d / 2], [-w / 2 + fw, d / 2], [-w / 2 + fw, -d / 2 + fw], [w / 2, -d / 2 + fw], [w / 2, -d / 2], [-w / 2, -d / 2]], open: 3, entry: [[-w / 2, d / 2], [-w / 2 + fw, d / 2]] };
}
export const stairPoly = (it: Item): Pt[] => stairShape(it).pts.map(([a, b]) => toWorldI(it, a, b));
export function railSegs(it: Item): [Pt, Pt][] {
  const { pts, open } = stairShape(it), W = pts.map(([a, b]) => toWorldI(it, a, b)), out: [Pt, Pt][] = [];
  for (let i = 0; i < W.length; i++) if (i !== open) out.push([W[i], W[(i + 1) % W.length]]);
  return out;
}

export interface StairResult { ok: boolean; room: string; type?: string; overlap?: boolean }
export function autoStairs(fl: Floor): StairResult | null {
  if (fl.items.some(isStair)) return null;
  const h = fl.height;
  const rooms = fl.rooms.map((r) => ({ r, A: Math.abs(polyArea(r.points)), hall: /hall|entr|corr|stair|lobby|коридор|хонгил|үүд|шат/i.test(r.name) }))
    .sort((a, b) => (Number(b.hall) - Number(a.hall)) || (b.A - a.A));
  const doors = fl.openings.filter((o) => o.type === 'door').map((o) => { const w = fl.walls.find((x) => x.id === o.wallId); if (!w) return null; const v = wv(w), s = o.t * v.L; return { o, w, v, cx: w.x1 + v.ux * s, cy: w.y1 + v.uy * s }; }).filter(Boolean) as any[];
  let loose = false;
  const blocked = (x: number, y: number) => {
    for (const w of fl.walls) if (distSeg(x, y, w.x1, w.y1, w.x2, w.y2).d < w.thickness / 2 + .03) return true;
    if (!loose) for (const it of fl.items) { if (it.type === 'rug' || isStair(it)) continue; const [lx, ly] = toLocal(it, x, y); if (Math.abs(lx) < it.w / 2 + .05 && Math.abs(ly) < it.d / 2 + .05) return true; }
    for (const q of doors) { const px = x - q.cx, py = y - q.cy, al = px * q.v.ux + py * q.v.uy, pe = px * q.v.nx + py * q.v.ny; if (Math.abs(al) < q.o.width / 2 + .1 && Math.abs(pe) < q.o.width + q.w.thickness / 2) return true; }
    return false;
  };
  const fits = (it: Item, room: Pt[]) => {
    const sh = stairShape(it), xs = sh.pts.map((p) => p[0]), ys = sh.pts.map((p) => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    for (const [a, b] of sh.pts) { const [x, y] = toWorldI(it, a * .98, b * .98); if (!inPoly(x, y, room) || blocked(x, y)) return false; }
    for (let a = x0 + .05; a <= x1 - .04; a += .2) for (let b = y0 + .05; b <= y1 - .04; b += .2) { if (!inPoly(a, b, sh.pts)) continue; const [x, y] = toWorldI(it, a, b); if (!inPoly(x, y, room) || blocked(x, y)) return false; }
    const [e1, e2] = sh.entry;
    for (let k = 0; k <= 4; k++) for (const dd of [.3, .6, .9]) { const [x, y] = toWorldI(it, e1[0] + (e2[0] - e1[0]) * k / 4, e1[1] + dd); if (!inPoly(x, y, room) || blocked(x, y)) return false; }
    return true;
  };
  const tw = Math.max(.1, ...fl.walls.map((w) => w.thickness)) / 2 + .04;
  for (const pass of [0, 1]) {
    loose = !!pass;
    for (const { r } of rooms) {
      for (const type of ['stairs', 'stairs_l']) {
      const dm = stairDims(type, h);
        const xs = r.points.map((p) => p[0]), ys = r.points.map((p) => p[1]);
        const bx0 = Math.min(...xs), bx1 = Math.max(...xs), by0 = Math.min(...ys), by1 = Math.max(...ys);
        const cands: { x: number; y: number; rot: number; sc: number }[] = [];
        for (const rot of [0, 90, 180, 270]) {
          const ex = (rot % 180 ? dm.d : dm.w) / 2, ey = (rot % 180 ? dm.w : dm.d) / 2;
          const lx = bx0 + tw + ex, hx = bx1 - tw - ex, ly = by0 + tw + ey, hy = by1 - tw - ey;
          if (lx > hx + 1e-6 || ly > hy + 1e-6) continue;
          const gx = [lx, hx], gy = [ly, hy];
          for (let x = lx + .1; x < hx; x += .1) gx.push(x);
          for (let y = ly + .1; y < hy; y += .1) gy.push(y);
          for (const x of gx) for (const y of gy) cands.push({ x, y, rot, sc: Math.min(x - lx, hx - x) + Math.min(y - ly, hy - y) });
        }
        cands.sort((a, b) => a.sc - b.sc);
        for (const c of cands) {
          const it: Item = { id: uid(), type, x: c.x, y: c.y, rot: c.rot, w: dm.w, d: dm.d, h, color: PROTO[type].color, elev: 0 };
          if (fits(it, r.points)) { fl.items.push(it); return { ok: true, room: r.name, type, overlap: loose }; }
        }
      }
    }
  }
  const big = rooms.slice().sort((a, b) => b.A - a.A)[0], dm = stairDims('stairs', h);
  let x = 0, y = 0;
  if (big) [x, y] = centroid(big.r.points); else { const b = wallBounds(fl); if (b) { x = b.x0 + b.w / 2; y = b.y0 + b.h / 2; } }
  fl.items.push({ id: uid(), type: 'stairs', x: snap05(x), y: snap05(y), rot: 0, w: dm.w, d: dm.d, h, color: PROTO.stairs.color, elev: 0 });
  return { ok: false, room: big ? big.r.name : '' };
}

/** Adds a floor on top, copying walls, rooms and windows, and places stairs on the floor below. Mutates the project. */
export function addFloor(p: Project) {
  const src = p.floors[p.floors.length - 1], f = mkFloor(floorLabel(p.floors.length + 1), src.height), map: Record<string, string> = {};
  for (const w of src.walls) { const n = { ...w, id: uid() }; map[w.id] = n.id; f.walls.push(n); }
  for (const r of src.rooms) f.rooms.push({ ...r, id: uid(), points: r.points.map((q) => [q[0], q[1]] as Pt) });
  for (const op of src.openings) if (op.type === 'window' && map[op.wallId]) f.openings.push({ ...op, id: uid(), wallId: map[op.wallId] });
  const res = autoStairs(src);
  p.floors.push(f); p.cur = p.floors.length - 1;
  return { floor: f, below: src, res };
}

// door / window types for tags and schedules
export interface OpType { type: 'door' | 'window'; w: number; h: number; sill: number; tag: string; list: { op: Opening; floor: Floor }[] }
export function opTypes(p: Project): OpType[] {
  const m = new Map<string, OpType>();
  for (const f of p.floors) for (const op of f.openings) {
    const sill = op.type === 'window' ? op.sill : 0;
    const k = [op.type, Math.round(op.width * 100), Math.round(op.height * 100), Math.round(sill * 100)].join('|');
    if (!m.has(k)) m.set(k, { type: op.type, w: op.width, h: op.height, sill, tag: '', list: [] });
    m.get(k)!.list.push({ op, floor: f });
  }
  const arr = [...m.values()].sort((a, b) => (a.type === b.type ? b.w * b.h - a.w * a.h : a.type < b.type ? -1 : 1));
  let d = 0, w = 0;
  for (const t of arr) t.tag = t.type === 'door' ? 'D' + ++d : 'W' + ++w;
  return arr;
}
export function opTags(p: Project) { const r = new Map<string, string>(); for (const t of opTypes(p)) for (const { op } of t.list) r.set(op.id, t.tag); return r; }

export const projectArea = (p: Project) => p.floors.reduce((a, f) => a + f.rooms.reduce((b, r) => b + Math.abs(polyArea(r.points)), 0), 0);

/** Roof rectangles (outer faces) with the floor they sit on: generated blocks, or the top floor's bounds */
export function roofRects(p: Project): { x0: number; y0: number; x1: number; y1: number; w: number; h: number; level: number }[] {
  if (p.roofBlocks?.length) return p.roofBlocks.map((b) => { const e = .215; return { x0: b.x0 - e, y0: b.y0 - e, x1: b.x1 + e, y1: b.y1 + e, w: b.x1 - b.x0 + 2 * e, h: b.y1 - b.y0 + 2 * e, level: b.level }; });
  const top = p.floors.length - 1, b = wallBounds(p.floors[top]);
  return b ? [{ ...b, level: top }] : [];
}
