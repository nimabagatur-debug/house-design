// Material take-off: quantities of main building materials from the plan and the construction spec.
// Prices are sample starting values in ₮ — replace them with your supplier's prices.
import type { Project } from './types';
import { D2R, polyArea, wallBounds, wv } from './geometry';
import { L } from './i18n';
import { defSpec } from './specs';
import { isStair, roofRects } from './project';

export interface MatDef { key: string; mn: string; en: string; unit: string; price: number; grp: 'found' | 'walls' | 'slabs' | 'roof' | 'open' | 'finish' }
export const MATS: MatDef[] = [
  { key: 'excav', mn: 'Шороо ухалт', en: 'Excavation', unit: 'm³', price: 25000, grp: 'found' },
  { key: 'concFound', mn: 'Бетон C20/25 — суурь', en: 'Concrete C20/25 — foundation', unit: 'm³', price: 330000, grp: 'found' },
  { key: 'rebar', mn: 'Арматур', en: 'Reinforcing steel', unit: 'kg', price: 3600, grp: 'found' },
  { key: 'gravel', mn: 'Хайрга, элс дэвсгэр', en: 'Gravel / sand bed', unit: 'm³', price: 45000, grp: 'found' },
  { key: 'xps', mn: 'XPS дулаалга (суурь, шал)', en: 'XPS insulation (foundation, floor)', unit: 'm³', price: 380000, grp: 'found' },
  { key: 'bitumen', mn: 'Битум ус тусгаарлалт', en: 'Bitumen waterproofing', unit: 'm²', price: 18000, grp: 'found' },
  { key: 'brick', mn: 'Тоосго 250×120×65', en: 'Brick 250×120×65', unit: 'pcs', price: 450, grp: 'walls' },
  { key: 'block', mn: 'Хөнгөн бетон блок 600×300×200', en: 'Aerated block 600×300×200', unit: 'pcs', price: 6500, grp: 'walls' },
  { key: 'mortar', mn: 'Өрлөгийн зуурмаг', en: 'Masonry mortar', unit: 'm³', price: 220000, grp: 'walls' },
  { key: 'concWall', mn: 'Бетон — хана', en: 'Concrete — walls', unit: 'm³', price: 330000, grp: 'walls' },
  { key: 'timber', mn: 'Мод, банз (каркас, хийц)', en: 'Timber (framing)', unit: 'm³', price: 950000, grp: 'walls' },
  { key: 'insWall', mn: 'Хананы дулаалга', en: 'Wall insulation', unit: 'm³', price: 120000, grp: 'walls' },
  { key: 'plaster', mn: 'Шавардлага', en: 'Plaster', unit: 'm²', price: 9000, grp: 'finish' },
  { key: 'paint', mn: 'Будаг (2 үе)', en: 'Paint (2 coats)', unit: 'm²', price: 6000, grp: 'finish' },
  { key: 'concSlab', mn: 'Бетон — хучилт, шал', en: 'Concrete — slabs', unit: 'm³', price: 340000, grp: 'slabs' },
  { key: 'roofSheet', mn: 'Дээврийн төмөр хуудас', en: 'Metal roof sheet', unit: 'm²', price: 38000, grp: 'roof' },
  { key: 'membrane', mn: 'Мембран, битум бүрээс', en: 'Roof membrane', unit: 'm²', price: 9000, grp: 'roof' },
  { key: 'insRoof', mn: 'Дээврийн чулуун хөвөн', en: 'Roof mineral wool', unit: 'm³', price: 120000, grp: 'roof' },
  { key: 'rafters', mn: 'Дээврийн мод (дам, рейк)', en: 'Roof timber (rafters, battens)', unit: 'm³', price: 950000, grp: 'roof' },
  { key: 'gutter', mn: 'Борооны суваг, хоолой', en: 'Gutters and downpipes', unit: 'm', price: 28000, grp: 'roof' },
  { key: 'window', mn: 'Цонх (3 давхар шил)', en: 'Windows (triple glazed)', unit: 'm²', price: 420000, grp: 'open' },
  { key: 'doorExt', mn: 'Гадна хаалга', en: 'Entrance door', unit: 'pcs', price: 1800000, grp: 'open' },
  { key: 'doorInt', mn: 'Дотор хаалга', en: 'Interior door', unit: 'pcs', price: 380000, grp: 'open' },
];
export const matName = (m: MatDef) => L(m.mn, m.en);
export const matPrice = (p: Project, k: string) => p.costs.mat?.[k] ?? MATS.find((m) => m.key === k)!.price;
export const GRP_NAME: Record<MatDef['grp'], () => string> = {
  found: () => L('Суурь', 'Foundation'), walls: () => L('Хана', 'Walls'), slabs: () => L('Хучилт', 'Slabs'), roof: () => L('Дээвэр', 'Roof'), open: () => L('Хаалга, цонх', 'Doors & windows'), finish: () => L('Өнгөлгөө', 'Finishes'),
};

export interface MatLine { key: string; name: string; grp: MatDef['grp']; qty: number; unit: string; price: number; total: number }

export function takeoff(p: Project): { lines: MatLine[]; total: number } {
  const T = p.tech, sp = p.spec || defSpec(), apt = p.meta?.kind === 'apartment', q: Record<string, number> = {};
  const add = (k: string, v: number) => { if (v > 0) q[k] = (q[k] || 0) + v; };
  const g = p.floors[0];
  // foundation under all walls of the ground floor (railings and low walls excluded)
  if (!apt && g) {
    const fw = g.walls.filter((w) => w.height > 1.5), Lall = fw.reduce((a, w) => a + wv(w).L, 0), Lext = fw.filter((w) => w.thickness >= .2).reduce((a, w) => a + wv(w).L, 0);
    const D = T.basement ? Math.max(T.depth, T.baseH - T.plinth + .25 + T.footH) : T.depth, wallH = D + T.plinth - T.footH;
    add('excav', Lall * (T.footW + .6) * (D + .1) + (T.basement ? (wallBounds(g)?.w || 0) * (wallBounds(g)?.h || 0) * T.baseH : 0));
    const cf = Lall * T.footW * T.footH + Lall * T.fwall * wallH; add('concFound', cf); add('rebar', cf * 80);
    add('gravel', Lall * (T.footW + .2) * .1);
    add('xps', Lext * wallH * .1); add('bitumen', Lext * wallH);
    const A0 = g.rooms.reduce((a, r) => a + Math.abs(polyArea(r.points)), 0) || (wallBounds(g) ? wallBounds(g)!.w * wallBounds(g)!.h : 0);
    add('concSlab', A0 * .15); add('rebar', A0 * .15 * 60); add('gravel', A0 * .15); add('xps', A0 * sp.floorIns / 1000);
  }
  p.floors.forEach((f, i) => {
    for (const w of f.walls) {
      if (w.height <= 1.5) { add('timber', wv(w).L * .1 * .1 * 3); continue; } // railing
      let a = wv(w).L * w.height; for (const o of f.openings) if (o.wallId === w.id) a -= o.width * Math.min(o.height, w.height);
      if (w.thickness >= .2) {
        for (const [, mm, mat] of T.layers) {
          const v = a * (+mm / 1000);
          if (mat === 'brick') { add('brick', v * 394); add('mortar', v * .23); }
          else if (mat === 'block') { add('block', v / (.6 * .3 * .2)); add('mortar', v * .03); }
          else if (mat === 'conc') { add('concWall', v); add('rebar', v * 90); }
          else if (mat === 'ins') add('insWall', v);
          else if (mat === 'wood') add('timber', v * (+mm >= 100 ? .15 : 1));
          else if (mat === 'plaster') add('plaster', a);
        }
        add('paint', a);
      } else {
        const v = a * w.thickness; add('brick', v * 394); add('mortar', v * .23); add('plaster', a * 2); add('paint', a * 2);
      }
    }
    if (i > 0) { const b = wallBounds(f); if (b) { add('concSlab', b.w * b.h * .2); add('rebar', b.w * b.h * .2 * 90); } }
    for (const o of f.openings) {
      if (o.type === 'window') add('window', o.width * o.height);
      else if (i === 0 && f.walls.find((w) => w.id === o.wallId)?.thickness! >= .2) add('doorExt', 1); else add('doorInt', 1);
    }
    for (const it of f.items) if (isStair(it)) add('concSlab', it.w * it.d * .2);
  });
  // roof
  for (const b of apt ? [] : roofRects(p)) {
    const ro = p.roof, flat = ro.type === 'flat', o = flat ? 0 : ro.overhang, plan = (b.w + 2 * o) * (b.h + 2 * o), area = flat ? b.w * b.h : plan / Math.cos(ro.pitch * D2R);
    if (flat) { add('membrane', area * 2.2); add('xps', area * .2); add('concSlab', area * .2 + area * .05); add('rebar', area * .2 * 90); add('gutter', 4); }
    else {
      add('roofSheet', area * 1.08); add('membrane', area * 1.1); add('insRoof', b.w * b.h * sp.roofIns / 1000);
      const sh = Math.min(b.w, b.h), raf = (sh / 2 + o) / Math.cos(ro.pitch * D2R), n = (Math.ceil((Math.max(b.w, b.h) + 2 * o) / (T.rafSp || .6)) + 1) * 2;
      add('rafters', n * raf * .05 * .2 + area / .35 * .05 * .05);
      add('gutter', ro.type === 'hip' ? 2 * (b.w + b.h + 4 * o) + 4 * 3 : 2 * (Math.max(b.w, b.h) + 2 * o) + 4 * 3);
    }
  }
  const lines: MatLine[] = MATS.filter((m) => q[m.key]).map((m) => {
    const qty = m.unit === 'pcs' ? Math.ceil(q[m.key] * (m.key === 'brick' || m.key === 'block' ? 1.05 : 1)) : q[m.key];
    const price = matPrice(p, m.key); return { key: m.key, name: matName(m), grp: m.grp, qty, unit: m.unit, price, total: qty * price };
  });
  return { lines, total: lines.reduce((a, l) => a + l.total, 0) };
}
