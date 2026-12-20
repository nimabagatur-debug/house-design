// Automatic concept layouts for building services, worked out from the floor plan:
// electrical (board, sockets, switches, lights, circuits), water heating (boiler, radiators, pipes)
// and ventilation (heat-recovery unit, supply/extract terminals, ducts, air paths, split AC).
// Concept-stage only: a licensed electrician / heating engineer designs the real systems.
import type { Floor, Item, Opening, Project, Room } from './types';
import { centroid, inPoly, opGeom, polyArea } from './geometry';
import { roomKind, type RoomKind } from './styles';
import { L } from './i18n';
import { heatLoss } from './heat';
import { defSpec, regionOf } from './specs';
import { isStair } from './project';

export type P2 = [number, number];
export interface Dev { x: number; y: number; nx: number; ny: number; kind: string; label?: string; circuit?: string; room?: string; w?: number; watts?: number; flow?: number }
export interface Circuit { id: string; name: string; amps: number; rcd: boolean; color: string; floor: number; n: number }
export interface Line { pts: P2[]; color: string; kind: string; dash?: boolean }
export interface FloorMEP {
  sockets: Dev[]; switches: Dev[]; lights: Dev[]; board: Dev | null; elecLines: Line[];
  radiators: Dev[]; boiler: Dev | null; riser: Dev | null; pipes: Line[]; floorHeat: Room[];
  hrv: Dev | null; riser2?: Dev; terminals: Dev[]; ducts: Line[]; airArrows: { x: number; y: number; ang: number }[]; ac: Dev[]; outside: Dev[];
}
export interface MEP { floors: FloorMEP[]; circuits: Circuit[]; supply: number; extract: number; heatW: number; boilerKW: number }

const CCOL = ['#e8590c', '#1971c2', '#2f9e44', '#9c36b5', '#c2255c', '#0c8599', '#f08c00', '#5c7cfa', '#66a80f', '#862e9c'];
const dry = (k: RoomKind) => k === 'living' || k === 'bed' || k === 'office';
const wet = (k: RoomKind) => k === 'kitchen' || k === 'bath';

interface Edge { a: P2; b: P2; len: number; nx: number; ny: number; t: number; ext: boolean; ops: [number, number][] }
/** Room edges with the inward normal, wall thickness and the parts taken by doors/windows */
function edgesOf(f: Floor, r: Room): Edge[] {
  const [cx, cy] = centroid(r.points), out: Edge[] = [];
  for (let i = 0; i < r.points.length; i++) {
    const a = r.points[i], b = r.points[(i + 1) % r.points.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < .3) continue;
    const ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len; let nx = -uy, ny = ux;
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; if ((cx - mx) * nx + (cy - my) * ny < 0) { nx = -nx; ny = -ny; }
    let t = .12, ext = false;
    for (const w of f.walls) { const wl = Math.hypot(w.x2 - w.x1, w.y2 - w.y1); if (wl < .01) continue; const wx = (w.x2 - w.x1) / wl, wy = (w.y2 - w.y1) / wl;
      if (Math.abs(wx * uy - wy * ux) > .01) continue; const off = Math.abs((mx - w.x1) * -wy + (my - w.y1) * wx); if (off > .03) continue;
      const s0 = (a[0] - w.x1) * wx + (a[1] - w.y1) * wy, s1 = (b[0] - w.x1) * wx + (b[1] - w.y1) * wy; if (Math.max(s0, s1) < -.01 || Math.min(s0, s1) > wl + .01) continue;
      t = w.thickness; }
    // outside wall = nothing but outdoors (or a veranda) on the far side
    const ox = mx - nx * (t / 2 + .2), oy = my - ny * (t / 2 + .2);
    ext = !f.rooms.some((q) => roomKind(q.name) !== 'veranda' && inPoly(ox, oy, q.points));
    const ops: [number, number][] = [];
    for (const o of f.openings) { const g = opGeom(f, o); if (!g) continue; const off = Math.abs((g.cx - a[0]) * -uy + (g.cy - a[1]) * ux); if (off > .05) continue; const s = (g.cx - a[0]) * ux + (g.cy - a[1]) * uy; if (s < -o.width / 2 || s > len + o.width / 2) continue; ops.push([s - o.width / 2, s + o.width / 2]); }
    out.push({ a, b, len, nx, ny, t, ext, ops });
  }
  return out;
}
const at = (e: Edge, s: number, inset = .06): [number, number] => { const ux = (e.b[0] - e.a[0]) / e.len, uy = (e.b[1] - e.a[1]) / e.len; return [e.a[0] + ux * s + e.nx * (e.t / 2 + inset), e.a[1] + uy * s + e.ny * (e.t / 2 + inset)]; };
const free = (e: Edge, s: number, half = .15) => s > .35 && s < e.len - .35 && !e.ops.some(([a, b]) => s > a - half - .15 && s < b + half + .15);
/** n positions spread along a room's free wall length */
function spread(es: Edge[], n: number, prefer?: (e: Edge) => number): { e: Edge; s: number }[] {
  const list = [...es].sort((a, b) => (prefer ? prefer(b) - prefer(a) : 0) || b.len - a.len), out: { e: Edge; s: number }[] = [];
  const total = list.reduce((a, e) => a + e.len, 0); if (!total || n <= 0) return out;
  const step = total / n; let target = step / 2, acc = 0;
  for (const e of list) { while (target < acc + e.len && out.length < n) { let s = target - acc; for (let k = 0; k < 30 && !free(e, s); k++) s += (k % 2 ? -1 : 1) * .1 * (k + 1); if (free(e, s)) out.push({ e, s }); target += step; } acc += e.len; }
  return out;
}
const near = (it: Item, es: Edge[]) => es.map((e) => { const ux = (e.b[0] - e.a[0]) / e.len, uy = (e.b[1] - e.a[1]) / e.len, s = (it.x - e.a[0]) * ux + (it.y - e.a[1]) * uy, d = Math.abs((it.x - e.a[0]) * e.nx + (it.y - e.a[1]) * e.ny); return { e, s: Math.min(e.len - .3, Math.max(.3, s)), d }; }).sort((a, b) => a.d - b.d)[0];
/** orthogonal route a → b (x first, then y) */
const route = (a: P2, b: P2): P2[] => [a, [b[0], a[1]], b];
const routeY = (a: P2, b: P2): P2[] => [a, [a[0], b[1]], b];

export function computeMEP(p: Project): MEP {
  const circuits: Circuit[] = [], floors: FloorMEP[] = [];
  const sp = p.spec || defSpec(), rg = regionOf(sp.region), hl = heatLoss(p), dT = 20 - rg.tMin, fuel = p.heat?.fuel || 'coal';
  let cn = 0; const addC = (name: string, amps: number, rcd: boolean, floor: number) => { const c: Circuit = { id: (amps >= 25 ? 'K' : 'Q') + (++cn), name, amps, rcd, color: CCOL[(cn - 1) % CCOL.length], floor, n: 0 }; circuits.push(c); return c; };
  const totalA = Math.max(1, hl.area);
  let anchor: P2 | null = null, boilerPt: P2 | null = null, hrvPt: P2 | null = null, hrvFloor = -1;
  // a technical room for boiler / ventilation unit
  const techScore = (r: Room) => { const n = r.name; return /агуулах|storage|техник|utility|бойлер|boiler/i.test(n) ? 3 : roomKind(n) === 'garage' ? 2 : roomKind(n) === 'kitchen' ? 1 : 0; };
  let supplyT = 0, extractT = 0;
  // ventilation unit: a storage / utility room, else a hall on the top floor (ceiling-hung), never the garage
  const hrvPick: { fi: number; room: Room | null } = { fi: -1, room: null };
  p.floors.forEach((f, fi) => { if (hrvPick.room) return; const r = f.rooms.find((q) => /агуулах|storage|техник|utility|бойлер|boiler/i.test(q.name)); if (r) { hrvPick.fi = fi; hrvPick.room = r; } });
  if (!hrvPick.room && p.floors.length) { const fi = p.floors.length - 1, rs = p.floors[fi].rooms.filter((q) => roomKind(q.name) === 'hall').sort((a, b) => Math.abs(polyArea(b.points)) - Math.abs(polyArea(a.points))); const r = rs[0] || p.floors[fi].rooms.filter((q) => roomKind(q.name) !== 'garage')[0]; if (r) { hrvPick.fi = fi; hrvPick.room = r; } }
  p.floors.forEach((f, fi) => {
    const R = f.rooms.filter((r) => roomKind(r.name) !== 'veranda');
    const fm: FloorMEP = { sockets: [], switches: [], lights: [], board: null, elecLines: [], radiators: [], boiler: null, riser: null, pipes: [], floorHeat: [], hrv: null, terminals: [], ducts: [], airArrows: [], ac: [], outside: [] };
    const E = new Map(R.map((r) => [r.id, edgesOf(f, r)] as const));
    // ---------- electrical ----------
    const doorsOfRoom = (r: Room) => f.openings.filter((o) => o.type === 'door').map((o) => ({ o, g: opGeom(f, o)! })).filter(({ g }) => g && [1, -1].some((sg) => inPoly(g.cx + g.nx * sg * (g.w.thickness / 2 + .2), g.cy + g.ny * sg * (g.w.thickness / 2 + .2), r.points)));
    // board near the entrance (ground floor), riser point on upper floors near the stairs
    if (fi === 0) {
      const ent = f.openings.find((o) => o.type === 'door' && o.width < 2 && (() => { const g = opGeom(f, o); return g && g.w.thickness >= .2; })());
      const g = ent && opGeom(f, ent), room = g ? R.find((r) => [1, -1].some((sg) => inPoly(g.cx + g.nx * sg * .45, g.cy + g.ny * sg * .45, r.points))) : R[0];
      if (room) { const es = E.get(room.id)!.filter((e) => !e.ext), e = (es.length ? es : E.get(room.id)!).sort((a, b) => b.len - a.len)[0]; const s = free(e, .6) ? .6 : e.len / 2, [x, y] = at(e, s, .1); fm.board = { x, y, nx: e.nx, ny: e.ny, kind: 'board', label: L('Хуваарилах самбар (ЦХС)', 'Distribution board'), room: room.name }; anchor = [x, y]; }
    } else {
      const st = p.floors[fi - 1].items.find(isStair); const pt: P2 = st ? [st.x, st.y] : anchor || [0, 0];
      fm.board = { x: pt[0], y: pt[1], nx: 0, ny: 0, kind: 'riser', label: L('Босоо шугам (давхрын самбар)', 'Riser (floor board)') };
    }
    const lightC = addC(L(`Гэрэлтүүлэг — ${f.name}`, `Lighting — ${f.name}`), 10, false, fi);
    let sockC = addC(L(`Розетк — ${f.name}`, `Sockets — ${f.name}`), 16, true, fi), sockCount = 0;
    const ensureSock = () => { if (sockCount >= 8) { sockC = addC(L(`Розетк — ${f.name}`, `Sockets — ${f.name}`), 16, true, fi); sockCount = 0; } sockCount++; return sockC; };
    for (const r of R) {
      const k = roomKind(r.name), es = E.get(r.id)!, A = Math.abs(polyArea(r.points)), [cx, cy] = centroid(r.points), corr = /коридор|corridor/i.test(r.name);
      // lights
      const xs = r.points.map((q) => q[0]), ys = r.points.map((q) => q[1]), w = Math.max(...xs) - Math.min(...xs), d = Math.max(...ys) - Math.min(...ys);
      const nL = A > 22 || (corr && Math.max(w, d) > 6) ? 2 : 1;
      for (let i = 0; i < nL; i++) { const f2 = nL === 1 ? 0 : (i ? .25 : -.25); fm.lights.push({ x: cx + (w >= d ? w * f2 : 0), y: cy + (w < d ? d * f2 : 0), nx: 0, ny: 0, kind: 'light', circuit: lightC.id, room: r.name }); lightC.n++; }
      // switch at the latch side of the room's first door, inside this room
      const dr = doorsOfRoom(r).filter(({ o }) => o.width < 2)[0];
      if (dr) { const { o, g } = dr, hingeA = !(o.flip & 1), side = [1, -1].find((sg) => inPoly(g.cx + g.nx * sg * (g.w.thickness / 2 + .2), g.cy + g.ny * sg * (g.w.thickness / 2 + .2), r.points))!, s = (hingeA ? 1 : -1) * (o.width / 2 + .18);
        fm.switches.push({ x: g.cx + g.ux * s + g.nx * side * (g.w.thickness / 2 + .06), y: g.cy + g.uy * s + g.ny * side * (g.w.thickness / 2 + .06), nx: g.nx * side, ny: g.ny * side, kind: 'switch', circuit: lightC.id, room: r.name }); }
      // sockets
      if (k === 'garage') { for (const q of spread(es, 2)) { const [x, y] = at(q.e, q.s); fm.sockets.push({ x, y, nx: q.e.nx, ny: q.e.ny, kind: 'socket_ip', circuit: ensureSock().id, room: r.name, label: 'IP44' }); } continue; }
      if (k === 'kitchen') {
        const cnt = f.items.filter((it) => ['counter', 'kitchen_sink', 'stove', 'fridge', 'dishwasher'].includes(it.type) && inPoly(it.x, it.y, r.points));
        const counterE = cnt.length ? near(cnt[0], es).e : es[0];
        for (const q of spread([counterE], 3)) { const [x, y] = at(q.e, q.s); fm.sockets.push({ x, y, nx: q.e.nx, ny: q.e.ny, kind: 'socket_h', circuit: ensureSock().id, room: r.name, label: '1100' }); }
        const stove = cnt.find((it) => it.type === 'stove'); const sc = addC(L('Цахилгаан плита', 'Electric cooker'), 32, false, fi);
        if (stove) { const q = near(stove, es); const [x, y] = at(q.e, q.s); fm.sockets.push({ x, y, nx: q.e.nx, ny: q.e.ny, kind: 'socket_32', circuit: sc.id, room: r.name, label: '32A' }); sc.n++; }
        else { const q = spread(es, 1)[0]; if (q) { const [x, y] = at(q.e, q.s); fm.sockets.push({ x, y, nx: q.e.nx, ny: q.e.ny, kind: 'socket_32', circuit: sc.id, room: r.name, label: '32A' }); sc.n++; } }
        const fr = cnt.find((it) => it.type === 'fridge'); if (fr) { const q = near(fr, es); const [x, y] = at(q.e, q.s); fm.sockets.push({ x, y, nx: q.e.nx, ny: q.e.ny, kind: 'socket', circuit: ensureSock().id, room: r.name }); }
        continue;
      }
      if (k === 'bath') {
        const bc = addC(L(`Угаалгын өрөө — ${r.name}`, `Bathroom — ${r.name}`), 16, true, fi);
        const ws = f.items.find((it) => it.type === 'washer' && inPoly(it.x, it.y, r.points)), bs = f.items.find((it) => it.type === 'basin' && inPoly(it.x, it.y, r.points));
        for (const it of [ws, bs].filter(Boolean) as Item[]) { const q = near(it, es); const [x, y] = at(q.e, Math.min(q.e.len - .35, q.s + .5)); fm.sockets.push({ x, y, nx: q.e.nx, ny: q.e.ny, kind: 'socket_ip', circuit: bc.id, room: r.name, label: 'IP44' }); bc.n++; }
        if (!ws && !bs) { const q = spread(es, 1)[0]; if (q) { const [x, y] = at(q.e, q.s); fm.sockets.push({ x, y, nx: q.e.nx, ny: q.e.ny, kind: 'socket_ip', circuit: bc.id, room: r.name, label: 'IP44' }); bc.n++; } }
        continue;
      }
      const n = k === 'living' ? Math.max(4, Math.round(A / 5)) : k === 'bed' ? 3 : k === 'office' ? 4 : k === 'hall' ? (corr ? Math.max(1, Math.round(Math.max(w, d) / 6)) : 1) : 2;
      for (const q of spread(es, n, (e) => (e.ext ? 0 : 1))) { const [x, y] = at(q.e, q.s); fm.sockets.push({ x, y, nx: q.e.nx, ny: q.e.ny, kind: 'socket', circuit: ensureSock().id, room: r.name }); }
    }
    // home runs: board/riser → devices of each circuit, nearest-first chain with orthogonal segments
    if (fm.board) for (const c of circuits.filter((q) => q.floor === fi)) {
      const devs = [...fm.sockets, ...fm.lights, ...fm.switches].filter((dv) => dv.circuit === c.id); if (!devs.length) continue;
      let cur: P2 = [fm.board.x, fm.board.y]; const left = [...devs]; const pts: P2[] = [cur];
      while (left.length) { left.sort((a, b) => Math.hypot(a.x - cur[0], a.y - cur[1]) - Math.hypot(b.x - cur[0], b.y - cur[1])); const nx = left.shift()!; pts.push(...route(cur, [nx.x, nx.y]).slice(1)); cur = [nx.x, nx.y]; }
      fm.elecLines.push({ pts, color: c.color, kind: c.id, dash: true });
    }
    // ---------- heating ----------
    const tech = [...R].sort((a, b) => techScore(b) - techScore(a))[0];
    if (fi === 0 && tech) {
      const es = E.get(tech.id)!, e = [...es].sort((a, b) => Number(b.ext) - Number(a.ext) || b.len - a.len)[0], [x, y] = at(e, Math.min(e.len - .5, .6), .45);
      const name = fuel === 'electric' || fuel === 'night' ? L('Цахилгаан бойлер', 'Electric boiler') : fuel === 'heatpump' ? L('Дулааны насос (дотор блок)', 'Heat pump (indoor unit)') : fuel === 'district' ? L('Дулааны оролт (ИТП)', 'District heat inlet') : L('Нүүрсний бойлер + яндан', 'Coal boiler + chimney');
      fm.boiler = { x, y, nx: e.nx, ny: e.ny, kind: 'boiler', label: name, room: tech.name }; boilerPt = [x, y];
    } else if (boilerPt) { fm.riser = { x: boilerPt[0], y: boilerPt[1], nx: 0, ny: 0, kind: 'riser', label: L('Халаалтын босоо хоолой', 'Heating riser') }; if (!R.some((r) => inPoly(boilerPt![0], boilerPt![1], r.points))) { const st = p.floors[fi - 1].items.find(isStair); if (st) { fm.riser.x = st.x; fm.riser.y = st.y; } } }
    for (const r of R) {
      const k = roomKind(r.name); if (k === 'garage') continue;
      const es = E.get(r.id)!, A = Math.abs(polyArea(r.points)), W = hl.H * A / totalA * dT, wins = f.openings.filter((o) => o.type === 'window');
      if (k === 'bath') fm.floorHeat.push(r);
      const spots: { e: Edge; s: number; len: number }[] = [];
      for (const e of es) { const ux = (e.b[0] - e.a[0]) / e.len, uy = (e.b[1] - e.a[1]) / e.len; for (const o of wins) { const g = opGeom(f, o); if (!g) continue; if (Math.abs((g.cx - e.a[0]) * -uy + (g.cy - e.a[1]) * ux) > .05) continue; const s = (g.cx - e.a[0]) * ux + (g.cy - e.a[1]) * uy; if (s < 0 || s > e.len) continue; spots.push({ e, s, len: Math.max(.6, Math.min(1.8, o.width * .8)) }); } }
      if (!spots.length) { const q = spread(es.filter((e) => !e.ops.length || e.len > 2), 1)[0]; if (q) spots.push({ e: q.e, s: q.s, len: k === 'bath' ? .5 : .8 }); }
      for (const sp2 of spots) { const [x, y] = at(sp2.e, sp2.s, .12); fm.radiators.push({ x, y, nx: sp2.e.nx, ny: sp2.e.ny, kind: k === 'bath' ? 'towel' : 'radiator', w: sp2.len, watts: Math.round(W / spots.length / 10) * 10, room: r.name }); }
    }
    const src = fm.boiler || fm.riser;
    if (src && fm.radiators.length) {
      // loop along the outside walls: order radiators by angle around the floor centre, starting at the source
      const cxs = fm.radiators.reduce((a, q) => a + q.x, 0) / fm.radiators.length, cys = fm.radiators.reduce((a, q) => a + q.y, 0) / fm.radiators.length;
      const a0 = Math.atan2(src.y - cys, src.x - cxs), ang = (q: Dev) => ((Math.atan2(q.y - cys, q.x - cxs) - a0) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
      const ord = [...fm.radiators].sort((a, b) => ang(a) - ang(b)); let cur: P2 = [src.x, src.y]; const sup: P2[] = [cur];
      for (const q of ord) { const t: P2 = [q.x + q.nx * .15, q.y + q.ny * .15]; sup.push(...route(cur, t).slice(1)); cur = t; }
      const off = (pts: P2[], d: number) => pts.map(([x, y]) => [x + d, y + d] as P2);
      fm.pipes.push({ pts: sup, color: '#e03131', kind: 'supply' }, { pts: off(sup, .12), color: '#1c7ed6', kind: 'return' });
    }
    // ---------- ventilation ----------
    if (fi === hrvPick.fi && hrvPick.room) { const t2 = hrvPick.room, es = edgesOf(f, t2), e = [...es].sort((a, b) => Number(b.ext) - Number(a.ext) || b.len - a.len)[0], [x, y] = at(e, e.len / 2 + .8 < e.len - .4 ? e.len / 2 + .8 : e.len / 2, .5);
      fm.hrv = { x, y, nx: e.nx, ny: e.ny, kind: 'hrv', label: L('Дулаан сэргээх агааржуулагч (рекуператор)', 'Heat-recovery ventilation unit'), room: t2.name }; hrvPt = [x, y]; hrvFloor = fi;
      // intake and exhaust through the nearest outside wall, at least 1.2 m apart
      let best: { e: Edge; s: number; d: number } | null = null;
      for (const r of R) for (const e2 of edgesOf(f, r)) { if (!e2.ext) continue; const ux = (e2.b[0] - e2.a[0]) / e2.len, uy = (e2.b[1] - e2.a[1]) / e2.len; let s2 = Math.min(e2.len - .9, Math.max(.9, (x - e2.a[0]) * ux + (y - e2.a[1]) * uy)); for (let k = 0; k < 20 && (!free(e2, s2 - .6, .1) || !free(e2, s2 + .6, .1)); k++) s2 += (k % 2 ? -1 : 1) * .15 * (k + 1); const [px, py] = at(e2, s2, 0), d = Math.hypot(px - x, py - y); if (!best || d < best.d) best = { e: e2, s: s2, d }; }
      if (best) { const e2 = best.e, ux = (e2.b[0] - e2.a[0]) / e2.len, uy = (e2.b[1] - e2.a[1]) / e2.len;
        for (const [kind, sg] of [['fresh', -1], ['exhaust', 1]] as const) { const [wx, wy] = at(e2, best.s + sg * .6, 0), ox = wx - e2.nx * (e2.t + .9), oy = wy - e2.ny * (e2.t + .9);
          fm.outside.push({ x: ox, y: oy, nx: -e2.nx, ny: -e2.ny, kind, label: kind === 'fresh' ? L('Цэвэр агаар оролт', 'Fresh air in') : L('Бохир агаар гаргалт', 'Exhaust out') });
          fm.ducts.push({ pts: [[x, y + sg * .12], ...route([x, y + sg * .12], [wx - e2.nx * (e2.t / 2 + .05), wy - e2.ny * (e2.t / 2 + .05)]).slice(1)], color: kind === 'fresh' ? '#15aabf' : '#868e96', kind }); } } }
    for (const r of R) {
      const k = roomKind(r.name), [cx, cy] = centroid(r.points), A = Math.abs(polyArea(r.points));
      if (dry(k)) { const fl = k === 'living' ? Math.max(40, Math.round(A * 2.5 / 5) * 5) : k === 'bed' ? (A > 13 ? 40 : 30) : 30; fm.terminals.push({ x: cx, y: cy - .4, nx: 0, ny: 0, kind: 'supply', flow: fl, room: r.name }); supplyT += fl; }
      else if (wet(k)) { const fl = k === 'kitchen' ? 60 : /wc|ариун|бие/i.test(r.name) ? 25 : 50; fm.terminals.push({ x: cx, y: cy + .4, nx: 0, ny: 0, kind: 'extract', flow: fl, room: r.name }); extractT += fl; }
      // air moves out of dry rooms and into wet rooms through door gaps
      for (const { o, g } of doorsOfRoom(r)) { if (o.width >= 2 || !(dry(k) || wet(k))) continue; const side = [1, -1].find((sg) => inPoly(g.cx + g.nx * sg * (g.w.thickness / 2 + .2), g.cy + g.ny * sg * (g.w.thickness / 2 + .2), r.points))!, out = dry(k) ? -side : side, cx2 = g.cx - g.nx * side * .05, cy2 = g.cy - g.ny * side * .05;
        fm.airArrows.push({ x: cx2, y: cy2, ang: Math.atan2(g.ny * out, g.nx * out) }); }
      // split air conditioner (summer cooling) in the living room and the largest bedroom
      if (k === 'living' || (k === 'bed' && A >= 12 && !fm.ac.some((q) => q.room && roomKind(q.room) === 'bed'))) {
        const es = edgesOf(f, r), cand = es.filter((e) => e.ext).sort((a, b) => b.len - a.len);
        let spot: { e: Edge; s: number } | null = null;
        for (const e of cand) { for (const s0 of [e.len / 2, e.len * .3, e.len * .7, .8, e.len - .8]) if (free(e, s0, .45)) { spot = { e, s: s0 }; break; } if (spot) break; }
        if (!spot && cand[0]) spot = { e: cand[0], s: Math.min(cand[0].len - .5, .6) };
        if (spot) { const { e, s: s0 } = spot, [x, y] = at(e, s0, .12); fm.ac.push({ x, y, nx: e.nx, ny: e.ny, kind: 'ac_in', label: L(`Агааржуулагч ${(A * .1).toFixed(1)} кВт`, `Split AC ${(A * .1).toFixed(1)} kW`), room: r.name });
          const [ox, oy] = at(e, s0, 0); fm.ac.push({ x: ox - e.nx * (e.t + .45), y: oy - e.ny * (e.t + .45), nx: -e.nx, ny: -e.ny, kind: 'ac_out', label: L('Гадна блок', 'Outdoor unit'), room: r.name }); }
      }
    }
    floors.push(fm);
  });
  // ducts: from the unit on its floor; other floors connect through a shaft beside the stairs
  floors.forEach((fm, fi) => {
    if (!hrvPt) return; let hub: P2 = hrvPt;
    if (fi !== hrvFloor) { const lo = Math.min(fi, hrvFloor), st = p.floors[lo]?.items.find(isStair); hub = st ? [st.x + .6, st.y] : hrvPt; fm.riser2 = { x: hub[0], y: hub[1], nx: 0, ny: 0, kind: 'shaft', label: L('Агаарын суваг (босоо)', 'Duct shaft') }; }
    for (const tm of fm.terminals) fm.ducts.push({ pts: routeY(hub, [tm.x, tm.y]), color: tm.kind === 'supply' ? '#1c7ed6' : '#e03131', kind: tm.kind });
  });
  // the unit balances supply and extract: scale supply to the larger of the two
  const target = Math.max(supplyT, extractT); if (supplyT > 0 && supplyT < target) for (const f of floors) for (const tm of f.terminals) if (tm.kind === 'supply') tm.flow = Math.round(tm.flow! * target / supplyT / 5) * 5;
  const supply = floors.reduce((a, f) => a + f.terminals.filter((t) => t.kind === 'supply').reduce((b, t) => b + (t.flow || 0), 0), 0);
  circuits.forEach((c) => { if (!c.n) c.n = floors[c.floor] ? [...floors[c.floor].sockets, ...floors[c.floor].lights, ...floors[c.floor].switches].filter((d) => d.circuit === c.id).length : 0; });
  if (fuel === 'electric' || fuel === 'night' || fuel === 'heatpump') circuits.push({ id: 'K' + (++cn), name: L('Халаалт (бойлер / насос)', 'Heating (boiler / heat pump)'), amps: 32, rcd: false, color: '#495057', floor: 0, n: 1 });
  circuits.push({ id: 'Q' + (++cn), name: L('Агааржуулалт, агааржуулагч', 'Ventilation and AC'), amps: 16, rcd: true, color: '#495057', floor: 0, n: 1 });
  const heatW = hl.H * dT;
  return { floors, circuits, supply, extract: Math.max(extractT, supply), heatW, boilerKW: Math.ceil(heatW / 1000 * 1.2) };
}
