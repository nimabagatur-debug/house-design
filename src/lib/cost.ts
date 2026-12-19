import type { Project } from './types';
import { roofRects } from './project';
import { D2R, inPoly, polyArea, wallBounds, wv } from './geometry';
import { FLOORS, floorFinishName, protoName, CATALOG } from './catalog';
import { getLang, t } from './i18n';

export interface CostLine { grp: string; name: string; qty: number; unit: string; price: number; total: number; floor: string }
export interface CostResult { L: CostLine[]; sub: number; lab: number; con: number; total: number }

// Display currency: all prices are stored in ₮; USD is shown at the project's exchange rate
let cur: 'MNT' | 'USD' = 'MNT', rate = 3600;
export const DEFAULT_RATE = 3600;
export const setCurrency = (p: Project) => { cur = p.costs.currency === 'USD' ? 'USD' : 'MNT'; rate = +(p.costs.rate || DEFAULT_RATE) || DEFAULT_RATE; };
export const curSym = () => (cur === 'USD' ? '$' : '₮');
export const money = (v: number) => (cur === 'USD' ? '$' + Math.round(v / rate).toLocaleString('en-US') : Math.round(v).toLocaleString('en-US') + ' ₮');
export const moneyM = (v: number) => (cur === 'USD' ? '$' + (v / rate / 1000).toFixed(1) + 'k' : getLang() === 'mn' ? (v / 1e6).toFixed(1) + ' сая ₮' : (v / 1e6).toFixed(1) + 'M ₮');
export const fmtQ = (q: number, u: string) => (u === 'pcs' || u === 'ш' ? String(Math.round(q)) : q.toFixed(q < 10 ? 2 : 1));
export const finishPrice = (p: Project, c: string) => { const f = floorFinishName(c); return +(f ? p.costs.floors[f[0]] : p.costs.otherFloor) || 0; };

export function calcCost(p: Project): CostResult {
  const C = p.costs, L: CostLine[] = [], pcs = t('pcs');
  const add = (grp: string, name: string, qty: number, unit: string, price: number, floor: string) => { if (qty > 1e-6) L.push({ grp, name, qty, unit, price: +price || 0, total: qty * (+price || 0), floor }); };
  p.floors.forEach((f, i) => {
    let ext = 0, int = 0;
    for (const w of f.walls) {
      const v = wv(w); let a = v.L * w.height;
      for (const op of f.openings) if (op.wallId === w.id) a -= op.width * Math.min(op.height, w.height);
      if (w.thickness >= .2) ext += a; else int += a;
    }
    add(t('gStructure'), t('extWalls'), ext, 'm²', C.wallExt, f.name); add(t('gStructure'), t('intWalls'), int, 'm²', C.wallInt, f.name);
    const b = wallBounds(f);
    const apt = p.meta?.kind === 'apartment';
    if (i === 0 && apt) { /* apartment: no foundation */ }
    else if (i === 0) { const A = f.rooms.reduce((a, r) => a + Math.abs(polyArea(r.points)), 0) || (b ? b.w * b.h : 0); add(t('gStructure'), t('foundation'), A, 'm²', C.foundation, f.name); }
    else if (b) add(t('gStructure'), t('floorSlab'), b.w * b.h, 'm²', C.slab, f.name);
    add(t('gOpenings'), t('doors'), f.openings.filter((o) => o.type === 'door').length, pcs, C.door, f.name);
    add(t('gOpenings'), t('windowsArea'), f.openings.filter((o) => o.type === 'window').reduce((a, o) => a + o.width * o.height, 0), 'm²', C.window, f.name);
    for (const r of f.rooms) { const fin = floorFinishName(r.floor); add(t('gFinishes'), `${r.name} — ${fin ? (getLang() === 'mn' ? fin[1] : fin[2]) : t('customFloor')}`, Math.abs(polyArea(r.points)), 'm²', finishPrice(p, r.floor), f.name); }
    const cnt: Record<string, number> = {};
    for (const it of f.items) cnt[it.type] = (cnt[it.type] || 0) + 1;
    for (const k in cnt) add(t('gFurniture'), protoName(k), cnt[k], pcs, C.furn[k], f.name);
  });
  if (p.meta?.kind !== 'apartment') { const ro = p.roof, o = ro.type === 'flat' ? 0 : ro.overhang; let A = 0; for (const b of roofRects(p)) A += (b.w + 2 * o) * (b.h + 2 * o) / (ro.type === 'flat' ? 1 : Math.cos(ro.pitch * D2R)); add(t('gStructure'), `${t('roofItem')} — ${t(ro.type)}`, A, 'm²', C.roof, p.floors[p.floors.length - 1].name); }
  const order = [t('gStructure'), t('gOpenings'), t('gFinishes'), t('gFurniture')];
  L.sort((a, b) => order.indexOf(a.grp) - order.indexOf(b.grp));
  const sub = L.reduce((a, l) => a + l.total, 0), lab = sub * (+C.labour || 0) / 100, con = (sub + lab) * (+C.contingency || 0) / 100;
  return { L, sub, lab, con, total: sub + lab + con };
}

export function byRoom(p: Project) {
  const out: { n: string; t: number }[] = [];
  p.floors.forEach((f) => f.rooms.forEach((r) => {
    let tt = Math.abs(polyArea(r.points)) * finishPrice(p, r.floor);
    for (const it of f.items) if (inPoly(it.x, it.y, r.points)) tt += +p.costs.furn[it.type] || 0;
    out.push({ n: r.name + (p.floors.length > 1 ? ' · ' + f.name : ''), t: tt });
  }));
  return out.sort((a, b) => b.t - a.t);
}

/** Editable unit price rows: [path in costs, label, unit] */
export function priceRows(): [string, string, string][] {
  const mn = getLang() === 'mn';
  return [
    ['wallExt', t('extWalls'), '₮/m²'], ['wallInt', t('intWalls'), '₮/m²'], ['foundation', mn ? 'Суурь' : 'Foundation', '₮/m²'], ['slab', t('floorSlab'), '₮/m²'],
    ['roof', t('roofItem'), '₮/m²'], ['door', t('door'), '₮/' + t('pcs')], ['window', t('window'), '₮/m²'],
    ...FLOORS.map((f) => ['floors.' + f[0], (mn ? 'Шал: ' : 'Floor: ') + (mn ? f[1] : f[2]), '₮/m²'] as [string, string, string]),
    ['otherFloor', (mn ? 'Шал: ' : 'Floor: ') + t('custom'), '₮/m²'],
    ...CATALOG.map((c) => ['furn.' + c.type, mn ? c.mn : c.en, '₮/' + t('pcs')] as [string, string, string]),
    ['labour', t('labour'), '%'], ['contingency', t('contingency'), '%'],
  ];
}
export const getPath = (o: any, path: string) => path.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
export function setPath(o: any, path: string, v: unknown) { const k = path.split('.'); let tt = o; while (k.length > 1) tt = tt[k.shift()!]; tt[k[0]] = v; }

export function costRows(R: CostResult): (string | number)[][] {
  return [
    [getLang() === 'mn' ? 'Бүлэг' : 'Group', t('item'), t('floor'), t('quantity'), 'Unit', t('unitPrice') + ' (MNT)', t('total') + ' (MNT)'],
    ...R.L.map((l) => [l.grp, l.name, l.floor, fmtQ(l.qty, l.unit), l.unit, Math.round(l.price), Math.round(l.total)]),
    ['', t('subtotal'), '', '', '', '', Math.round(R.sub)], ['', t('labour'), '', '', '', '', Math.round(R.lab)],
    ['', t('contingency'), '', '', '', '', Math.round(R.con)], ['', t('total'), '', '', '', '', Math.round(R.total)],
  ];
}
